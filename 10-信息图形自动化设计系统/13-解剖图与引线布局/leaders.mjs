import {canvas} from '../07-SVG生成系统/draw.mjs'
import {project} from '../11-三维模型与空间编码/model.mjs'
import {themes} from '../04-视觉风格系统/themes.mjs'
import {need} from '../01-数据语义识别/table.mjs'
import {fit} from '../06-布局与几何计算/layout.mjs'

function crossed(a,b,c,d){
  const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
  return turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0
}
export function layout(points){
  need(points.length>0&&points.length<=40&&points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)),'引线需要 1–40 个有效锚点')
  const sorted=[...points].sort((a,b)=>a.x-b.x||a.y-b.y)
  let best=null
  for(let split=Math.max(0,points.length-20);split<=Math.min(20,points.length);split++){
    const plan=[]
    for(const right of [false,true]){
      const side=(right?sorted.slice(split):sorted.slice(0,split)).sort((a,b)=>a.y-b.y||a.x-b.x)
      const gap=Math.min(36,436/Math.max(1,side.length-1))
      let last=139-gap
      side.forEach((p,i)=>{
        const y=Math.min(Math.max(p.y,last+gap),575-(side.length-1-i)*gap)
        last=y
        plan.push({...p,right,ly:y,lx:right?780:220})
      })
    }
    let crossings=0,length=0
    plan.forEach((p,i)=>{
      length+=Math.hypot(p.lx-p.x,p.ly-p.y)
      for(const q of plan.slice(0,i))if(crossed([p.x,p.y],[p.lx,p.ly],[q.x,q.y],[q.lx,q.ly]))crossings++
    })
    const score=crossings*1600+length+Math.abs(2*split-points.length)*10
    if(!best||best.score>score)best={plan,crossings,score}
  }
  return best
}

export function anatomy(model,labels=[],opt={}){
  const t=themes[opt.theme||'editorial']
  need(!!t&&Object.hasOwn(themes,opt.theme||'editorial'),'主题无效')
  const {plan,crossings}=layout(project(model,opt.angle??26,opt.tilt??37))
  const title=opt.title||'模型分组索引'
  const c=canvas(t,title,plan.length+' 组  /  正交投影    ·    连线取组内近中心样点，部分组可能重叠',opt.source||'课程模型采样，仅用于图形定位，不代表工程测量。',663)
  const {push,txt,group,end,rect,line,dot}=c
  const rows=plan.map(p=>labels.find(l=>l.id===p.id)||{id:p.id,no:p.id,name:'模型分组',detail:'仅按分组编号显示'})
  for(let j=0;j<2;j++)plan.forEach((p,i)=>{
    const active=opt.focus===p.id
    if(Number(active)!==j)return
    push('<path d="'+p.path+'" fill="none" stroke="'+(active?t.accent:t.ink)+'" stroke-linecap="round" stroke-width="'+(active?2.65:1.65)+'" opacity="'+(active?.96:opt.focus?.18:.66)+'" data-cloud="'+i+'"/>')
  })
  const desc=rows.map(v=>v.no+' · '+v.name+' / '+v.detail)
  plan.forEach((p,i)=>{
    const d=rows[i],active=opt.focus===p.id
    const color=active?t.accent:t.muted
    group(i,desc[i]);line(p.x,p.y,p.lx,p.ly,t.paper,3)
    line(p.x,p.y,p.lx,p.ly,color,active?2.2:1)
    dot(p.x,p.y,4.5,t.paper);dot(p.x,p.y,3,t.accent)
    const x=p.right?787:32
    rect(x,p.ly-11,182,22,active?t.accent:'transparent')
    txt(x+4,p.ly+5,fit(d.no,3),14,active?t.paper:t.accent,'start',750)
    txt(x+41,p.ly+5,fit(d.name,9),15,active?t.paper:t.ink,'start',active?700:500)
    end()
  })
  return {svg:c.finish(),points:plan,desc,rows,crossings,warnings:[crossings+' 处引线内部交叉。请人工检查遮挡、端点和组名。'],height:663}
}
