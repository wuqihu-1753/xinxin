import {need} from '../01-数据语义识别/table.mjs'

export function project(model,angle=26,tilt=37){
  need(model?.format==='xinxin.xyz8.v1'&&Array.isArray(model.groups)&&model.groups.length>=1&&model.groups.length<=40,'模型格式不符，请用配套 Blender 脚本导出')
  need(Number.isFinite(angle)&&Number.isFinite(tilt),'视角必须是数字')
  const a=angle*Math.PI/180,b=tilt*Math.PI/180
  const seen=new Set()
  let count=0,x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  const groups=model.groups.map(g=>{
    need(typeof g.id==='string'&&g.id.trim()&&g.id.length<=32&&!seen.has(g.id),'模型编号为空、重复或太长')
    seen.add(g.id)
    need(typeof g.points==='string'&&g.points.length<=170000&&/^[A-Za-z0-9+/]+$/.test(g.points)&&g.points.length%4===0,'三维采样数据不完整')
    const bytes=atob(g.points), pts=[]
    count+=bytes.length/3
    need(count<=40500,'模型超过 40500 个采样点')
    for(let i=0;i<bytes.length;i+=3){
      const x=bytes.charCodeAt(i)-127,y=bytes.charCodeAt(i+1)-127,z=bytes.charCodeAt(i+2)-127
      const u=x*Math.cos(a)+y*Math.sin(a),v=(x*Math.sin(a)-y*Math.cos(a))*Math.sin(b)-z*Math.cos(b)
      x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v)
      pts.push([u,v])
    }
    return {id:g.id,pts}
  })
  need(x1>x0&&y1>y0,'当前投影没有面积，请换视角')
  const k=Math.min(494/(x1-x0),423/(y1-y0))
  return groups.map(g=>{
    const pts=g.pts.map(([u,v])=>[Math.round(500+(u-(x0+x1)/2)*k),Math.round(360+(v-(y0+y1)/2)*k)])
    const cx=pts.reduce((s,q)=>s+q[0],0)/pts.length,cy=pts.reduce((s,q)=>s+q[1],0)/pts.length
    const dist=p=>(p[0]-cx)**2+(p[1]-cy)**2
    const [x,y]=pts.reduce((a,p)=>dist(p)<dist(a)?p:a)
    return {id:g.id,x,y,path:pts.map(([x,y])=>'M'+x+' '+y+'h0.1').join('')}
  })
}
