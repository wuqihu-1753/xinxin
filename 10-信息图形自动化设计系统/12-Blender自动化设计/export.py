"""Blender background export. Read evaluated geometry, never save the scene."""
import argparse
import base64
import json
from pathlib import Path
import sys

import bpy
import numpy as np


def sample(scene, key, count, seed):
    scene_deps = bpy.context.evaluated_depsgraph_get()
    groups = {}
    for obj in sorted(scene.objects, key=lambda o: o.name):
        if obj.type != 'MESH' or obj.hide_render or key not in obj:
            continue
        tag = str(obj[key]).strip()
        if not tag or len(tag) > 32:
            raise ValueError('分组编号须为 1–32 个字符')
        evaluated = obj.evaluated_get(scene_deps)
        mesh = evaluated.to_mesh()
        try:
            mesh.calc_loop_triangles()
            xyz = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
            mesh.vertices.foreach_get('co', xyz)
            mat = np.array(evaluated.matrix_world)
            xyz = xyz.reshape(-1, 3) @ mat[:3, :3].T + mat[:3, 3]
            indices = np.empty(len(mesh.loop_triangles) * 3, dtype=np.int32)
            mesh.loop_triangles.foreach_get('vertices', indices)
            if indices.size:
                groups.setdefault(tag, []).append(xyz[indices.reshape(-1, 3)])
        finally:
            evaluated.to_mesh_clear()
    if not 1 <= len(groups) <= 40:
        raise ValueError('需要 1–40 组带有自定义属性 ' + key + ' 的可渲染网格')
    # Surface-area-weighted sampling with a small reserve per component.
    rng = np.random.default_rng(seed)
    tris = {k: np.concatenate(v) for k, v in sorted(groups.items())}
    weights = {}
    for k, tri in tris.items():
        weights[k] = np.linalg.norm(np.cross(tri[:,1]-tri[:,0], tri[:,2]-tri[:,0]), axis=1)
        if not np.isfinite(weights[k]).all() or weights[k].sum() <= 0:
            raise ValueError('无效网格 ' + k)
    total = sum(w.sum() for w in weights.values())
    clouds = {}
    for k, tri in tris.items():
        w = weights[k]
        n = int(round(count * (0.82*w.sum()/total + 0.18/len(tris))))
        a, b, c = tri[rng.choice(len(tri), n, p=w/w.sum())].transpose(1,0,2)
        u, v = rng.random((2,n,1))
        u = np.sqrt(u)
        clouds[k] = (1-u)*a + u*(1-v)*b + u*v*c
    points = np.vstack(list(clouds.values()))
    center = (points.max(axis=0)+points.min(axis=0))/2
    span = np.ptp(points,axis=0).max()
    def encode(p):
        q = np.rint((p-center) * (250/span)+127).clip(0,255).astype('uint8')
        return base64.b64encode(q.tobytes()).decode('ascii')
    return dict(format='xinxin.xyz8.v1', frame=scene.frame_current,
                groups=[dict(id=k, points=encode(p)) for k,p in clouds.items()])


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--out', required=True)
    cli.add_argument('--key', default='dataset_id')
    cli.add_argument('--frame', type=int, default=1)
    cli.add_argument('--points', type=int, default=18000, choices=range(1000,40001), metavar='1000..40000')
    args = cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    scene = bpy.context.scene
    scene.frame_set(args.frame)
    data = sample(scene, args.key, args.points, 1753)
    with Path(args.out).open('x', encoding='utf-8', newline='\n') as fp:
        json.dump(data, fp, ensure_ascii=False, indent=2)
        fp.write('\n')
    print('已导出', len(data['groups']), '组模型。坐标仅用于归一化展示。')
