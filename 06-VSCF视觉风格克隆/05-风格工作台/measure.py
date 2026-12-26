"""Read-only diagnostics on the archived SC-0002 PNG. Requires numpy and Pillow."""
from pathlib import Path
import json
import sys

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
folder = next((HERE.parent / "03-风格库").glob("SC-0002-*"))
rows = json.loads(next(folder.glob("*__prompt.json")).read_text(encoding="utf8"))["migration"]["theme"]["data"]
with Image.open(next(folder.glob("*验证-01.png"))) as im:
    if im.size != (1303, 1207) or im.mode != "RGB":
        raise ValueError("本次观测窗口只适用于归档验证图，请重新选取坐标。")
    r, g, b = np.asarray(im, dtype=np.int32).transpose(2, 0, 1)
cold = (b-r > 25) & (b-g > 20) & (r < 160)
warm = (r-g > 90) & (g < 135) & (r-b > 90)
delta = np.diff(np.r_[0, cold[80:670].sum(axis=0) > 70, 0])
spans = list(zip(np.flatnonzero(delta == 1), np.flatnonzero(delta == -1)))
if len(spans) != len(rows) or any(x1 - x0 < 75 for x0, x1 in spans):
    raise ValueError("未能可靠分出十个柱体")
top, base = 51, 1063
header = """# SC-0002｜人物分界与百分比核对

[查看验证图](../03-风格库/SC-0002-双色版画感人物堆叠/西班牙大学教席性别比例-克隆验证-01.png) · [查看按数值绘制的比例底稿](SC-0002-比例底稿.svg)

十组数据来自本案生成任务。每组两数之和均为 100%。下表只检查视觉分界与输入数值的关系，统计年份与原始出处另待核实。

| 列 | 档案名称 | 上段 % | 下段 % | 横向窗口 [起,止) | 预期分界 y | 橙色起点 y | 估计下段偏差（百分点） |
|---|---|---:|---:|---|---:|---:|---:|
"""
diffs = []
for i, (row, (x0, x1)) in enumerate(zip(rows, spans), 1):
    men, women = row["men_percent"], row["women_percent"]
    if not (0 <= men <= 100 and 0 <= women <= 100 and abs(men + women - 100) < 1e-8):
        raise ValueError(row)
    active = warm[top:base, x0:x1].sum(axis=1) > 8
    start = top + np.flatnonzero(active[:-2] & active[1:-1] & active[2:])[0]
    target = top + (base - top) * men / 100
    d = (base - start) / (base - top) * 100 - women
    if abs(d) < 0.005:
        d = 0.0
    diffs.append(abs(d))
    header += f"| {i} | {row['university']} | {men:.2f} | {women:.2f} | {x0}–{x1} | {target:.2f} | {start} | {d:+.2f} |\n"
report = header + f"""
按这组窗口估算，偏差绝对值最大为 **{max(diffs):.2f} 个百分点**（第 {diffs.index(max(diffs))+1} 列）。正值表示橙段看起来更高。人物头顶、衣袍留白和印墨边缘都会改变结果，不能据此断定绘制误差或统计准确性。

## 如何复算

- 在 1303 × 1207 原验证图上，以左上角为原点，向下为正。根据柱顶、底部目测选取统一范围 [51, 1063)，有效高度 1012 像素。每偏移 1 像素，对应约 0.10 个百分点。
- 在 y 为 [80, 670) 的范围按紫色像素数量定位十列。每列首次连续三行各超过 8 个橙色像素的首行记为橙色起点。颜色阈值详见 [measure.py](measure.py)。底部双色圆只承载读数，不参与测量。
- 预期分界为 51 + 1012 × 上段百分数 ÷ 100。估计偏差为 (1063 − 橙色起点) ÷ 1012 × 100 − 下段百分数。
- 交付时以底稿的等宽柱形及精确边界为准。人物可作为裁切蒙版内的纹理，不允许插画撑开段高。原验证图保持不变。
"""
out = HERE / "SC-0002-比例核对.md"
if "--check" in sys.argv:
    if out.read_text(encoding="utf8") != report:
        raise SystemExit("比例核对记录有变化")
else:
    out.write_text(report, encoding="utf8")
print("已核对十列，最大表观偏差", round(max(diffs), 2), "个百分点")
