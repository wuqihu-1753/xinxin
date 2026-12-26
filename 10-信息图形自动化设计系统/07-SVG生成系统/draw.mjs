import {need,esc,prepare} from '../01-数据语义识别/table.mjs'
import {chartTypes} from '../02-图形智能选型/choose.mjs'
import {themeFor,paletteWarnings,blend,contrast} from '../04-视觉风格系统/themes.mjs'
import {fit,scale,fmt,partition} from '../06-布局与几何计算/layout.mjs'

export function canvas(t,title,subtitle,source,h=610){
  const parts=[]
  const push=s=>parts.push(s)
  const txt=(x,y,s,size=16,fill=t.ink,anchor='start',weight=500)=>push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" text-anchor="'+anchor+'" font-weight="'+weight+'">'+esc(s)+'</text>')
  const line=(x,y,u,v,color=t.line,width=1)=>push('<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+color+'" stroke-width="'+width+'" fill="none"/>')
  const rect=(x,y,w,h,fill,extra='')=>push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" '+extra+'/>')
  const dot=(x,y,r,fill)=>push('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>')
  const group=(i,hint)=>push('<g class="mark" tabindex="0" role="button" data-index="'+i+'" aria-label="'+esc(hint)+'"><title>'+esc(hint)+'</title>')
  const end=()=>push('</g>')
  const finish=()=>{
    line(36,h-48,964,h-48)
    txt(36,h-20,fit(source,60),14,t.muted)
    txt(964,h-20,'XINXIN   /   10',13,t.accent,'end',700)
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 '+h+'" width="1000" height="'+h+'" role="img" aria-label="'+esc(title)+'" font-family="Noto Sans SC,Microsoft YaHei,Arial,sans-serif"><title>'+esc(title)+'</title><desc>'+esc(subtitle+' · '+source)+'</desc><style>.mark{cursor:pointer}.mark:hover,.mark:focus{opacity:.68;outline:none}.mark:focus-visible{outline:2px solid '+t.second+'}</style>'+parts.join('')+'</svg>'
  }
  rect(0,0,1000,h,t.paper);rect(36,32,6,53,t.accent)
  txt(58,55,fit(title,30),28,t.ink,'start',750);txt(58,84,fit(subtitle,56),15,t.muted)
  line(36,106,964,106)
  return {parts,txt,line,rect,dot,push,group,end,finish}
}

export function render(table,opts){
  const opt={theme:'editorial',kind:'bar',mode:'value',...opts}
  const {kind,mode,x,y,other}=opt,t=themeFor(opt)
  need(Object.hasOwn(chartTypes,kind),'未知图形')
  const {points:p,warnings}=prepare(table,opt)
  if(opt.unit&&opt.mode==='count')warnings.push('计数按记录行计算，请核对填入的单位。')
  const n=p.length, names=table.fields
  if(opt.theme==='custom')warnings.push(...paletteWarnings(t))
  const colors=t.series||[]
  const byClass=colors.length&&['bar','column','lollipop','unit','ring','tile'].includes(kind)&&p.every(d=>d.v>=0)
  const markColor=(i,fallback)=>byClass?colors[i%colors.length]:fallback
  if(colors.length&&!byClass)warnings.push('当前图形或负值需要保留原编码，分类色未启用。')
  if(byClass&&colors.length<n)warnings.push('分类色少于项目数，按显示顺序循环使用。')
  const cats=[...new Set(p.map(d=>d.label))],cols=[...new Set(p.map(d=>d.group))]
  const horizontal=['bar','lollipop','pair','unit'].includes(kind)
  const cap={scatter:800,line:80,column:16,heat:240,ring:10,tile:10}[kind]||40
  need(n<=cap,'此图最多 '+cap+' 个标记，请筛选或汇总')
  if(kind==='heat')need(cats.length<=24&&cols.length<=10,'矩阵上限 24 行 × 10 列')
  const h=horizontal?Math.max(510,n*39+208):kind==='heat'?Math.max(510,220+cats.length*42):600
  const metric=mode==='count'?'记录数':names[y]+(mode==='sum'?'（求和）':'')
  const sub=chartTypes[kind]+'    /    '+(kind==='pair'?'● '+names[y]+'    ◆ '+names[other]:names[x]+(kind==='heat'?' × '+names[other]:'')+'   ·   '+metric)+(opt.unit?'    /    '+opt.unit:'')
  const title=opt.title||metric+' · '+names[x],source=opt.source||'来源未填写，使用前请补充'
  if(fit(title,30)!==title.replace(/\s+/g,' ')||fit(source,60)!==source.replace(/\s+/g,' ')||fit(sub,56)!==sub.replace(/\s+/g,' '))warnings.push('标题、来源或说明过长，图面已缩写。完整内容见 SVG 描述。')
  if(!opt.source)warnings.push('未填写数据来源。')
  const c=canvas(t,title,sub,source,h),{txt,line,dot,rect,push,end}=c
  const values=p.flatMap(d=>d.v2===undefined?[d.v]:[d.v,d.v2])
  let min=Math.min(0,...values), max=Math.max(0,...values)
  if(min===max)max=1
  if(opt.domain){
    need(Array.isArray(opt.domain)&&opt.domain.length===2&&opt.domain.every(Number.isFinite)&&opt.domain[0]<=min&&opt.domain[1]>=max,'共用量尺无法容纳数值')
    ;[min,max]=opt.domain
  }
  const desc=d=>d.label+(d.group?' / '+d.group:'')+' · '+fmt(d.v)+(d.v2===undefined?'':' → '+fmt(d.v2))
  const open=d=>c.group(p.indexOf(d),desc(d))
  const clipping=(s,w)=>{const r=fit(s,w);if(r!==s)warnings.push('长标签已省略，可点选图形查看完整记录。');return r}
  const bottom=h-106, top=146
  if(horizontal){
    const sx=scale(min,max,265,833),step=(h-198)/n
    if(kind==='unit')need(p.every(d=>Number.isInteger(d.v)&&d.v>=0&&d.v<=100),'点阵只接受 0 到 100 的整数，每点代表 1')
    if(kind!=='unit')line(sx(0),126,sx(0),h-80,t.muted,1.5)
    if(kind==='unit')txt(265,135,'● = 1',14,t.muted)
    else for(const v of new Set([min,0,max]))txt(sx(v),124,fmt(v),12,t.muted,'middle')
    p.forEach((d,i)=>{
      const y=148+(i+.5)*step,x=sx(d.v),color=markColor(i,d.v<0?t.second:t.accent)
      open(d);rect(35,y-step*.47,925,step*.94,'transparent')
      txt(36,y+5,clipping(d.label,12),16)
      if(kind==='bar')rect(Math.min(x,sx(0)),y-9,Math.abs(x-sx(0)),18,color)
      if(kind==='lollipop'){line(sx(0),y,x,y,color,3);dot(x,y,7,color)}
      if(kind==='unit')for(let j=0;j<d.v;j++)dot(268+j%50*11,y+(d.v>50?Math.floor(j/50)*11-5:0),4,color)
      if(kind==='pair'){
        const x2=sx(d.v2);line(x,y,x2,y,t.muted,3);dot(x,y,8,t.accent)
        push('<path d="M'+x2+' '+(y-6)+'l6 6 -6 6 -6 -6Z" fill="'+t.second+'" stroke="'+t.paper+'"/>')
      }
      if(kind==='pair'){txt(963,y-1,fmt(d.v),13,t.accent,'end',700);txt(963,y+13,fmt(d.v2),13,t.second,'end',700)}
      else txt(963,y+5,fmt(d.v),16,t.ink,'end',700)
      end()
    })
  }else if(['line','scatter','column'].includes(kind)){
    const l=122,r=928,step=(r-l)/n,sy=scale(min,max,bottom,top)
    for(let j=0;j<=4;j++){
      const v=min+(max-min)*j/4;line(l,sy(v),r,sy(v));txt(l-10,sy(v)+4,fmt(v),13,t.muted,'end')
    }
    line(l,sy(0),r,sy(0),t.muted)
    const lo=Math.min(...p.map(d=>d.xx)),hi=Math.max(...p.map(d=>d.xx)),sx=scale(lo,hi,l,r)
    if(kind!=='column')for(let j=0;j<=(lo===hi?0:4);j++){
      const v=lo+(hi-lo)*j/4;txt(sx(v),bottom+27,fmt(v),14,t.muted,'middle')
    }
    if(kind==='line')push('<polyline points="'+p.map(d=>sx(d.xx)+','+sy(d.v)).join(' ')+'" fill="none" stroke="'+t.accent+'" stroke-width="3"/>')
    p.forEach((d,i)=>{
      open(d)
      if(kind==='column'){
        const x=l+(i+.5)*step
        rect(x-step*.32,Math.min(sy(0),sy(d.v)),step*.64,Math.abs(sy(d.v)-sy(0)),markColor(i,d.v<0?t.second:t.accent))
        txt(x,sy(d.v)+(d.v<0?16:-9),fmt(d.v),Math.min(14,step/7),t.ink,'middle',700)
        txt(x,bottom+36,clipping(d.label,Math.max(2,(step-6)/14)),14,t.ink,'middle')
      }else dot(sx(d.xx),sy(d.v),kind==='line'?5:6,t.accent)
      end()
    })
  }else if(kind==='heat'){
    const w=744/cols.length,height=(h-223)/cats.length,abs=Math.max(Math.abs(min),max)
    cols.forEach((s,i)=>txt(205+(i+.5)*w,148,clipping(s,w/14-1),14,t.muted,'middle'))
    const lookup=new Map(p.map(d=>[JSON.stringify([d.label,d.group]),d]))
    cats.forEach((s,i)=>{
      const yy=161+i*height
      txt(36,yy+height/2+5,clipping(s,10),15)
      cols.forEach((col,j)=>{
        const d=lookup.get(JSON.stringify([s,col])),x=205+j*w
        if(d)open(d)
        const bg=d?blend(t.soft,d.v<0?t.second:t.accent,Math.abs(d.v)/abs):t.paper
        rect(x,yy,w-2,height-2,bg,'stroke="'+t.line+'"')
        txt(x+w/2,yy+height/2+4,d?fmt(d.v):'—',Math.min(15,w/7),contrast(bg,'#101010')>contrast(bg,'#FFFFFF')?'#101010':'#FFFFFF','middle',600)
        if(d)end()
        else warnings.push('矩阵的空组合标为 —，与实测 0 分开。')
      })
    })
  }else{
    need(p.every(d=>d.v>0),'构成图只接受正数，请核对分母或改用横条图')
    warnings.push('构成图按所选记录总和计算，须确认各类互斥且同单位。')
    const total=values.reduce((a,b)=>a+b,0)
    let offset=0
    const tiles=kind==='tile'?partition(p,42,136,474,380):[]
    p.forEach((d,i)=>{
      const frac=d.v/total,fill=markColor(i,blend(i%2?t.second:t.accent,t.paper,.13*Math.floor(i/2)))
      open(d)
      if(kind==='ring'){
        push('<circle cx="275" cy="325" r="145" fill="none" stroke="'+fill+'" stroke-width="70" pathLength="100" stroke-dasharray="'+frac*100+' '+(100-frac*100)+'" stroke-dashoffset="'+(-offset*100)+'" transform="rotate(-90 275 325)"/>')
        const a=(offset+frac/2)*Math.PI*2
        if(frac>.043)txt(275+145*Math.sin(a),330-145*Math.cos(a),i+1,15,contrast(fill,'#fffFFF')>4.5?'#FFFFFF':'#101010','middle',700)
        offset+=frac
      }else{
        const q=tiles[i]
        rect(q.x,q.y,q.w,q.h,fill,'stroke="'+t.paper+'" stroke-width="1.5"')
        if(q.w>28&&q.h>24)txt(q.x+q.w/2,q.y+q.h/2+6,i+1,17,contrast(fill,'#FFFFFF')>4.5?'#FFFFFF':'#101010','middle',700)
        else warnings.push('存在面积很小的分区，请配合右侧图例阅读。')
      }
      const y=157+i*37
      rect(561,y-14,15,15,fill);txt(590,y,i+1+'  '+clipping(d.label,10),15)
      txt(852,y,fmt(d.v),14,t.ink,'end');txt(963,y,(frac*100).toFixed(1)+'%',15,t.muted,'end')
      end()
    })
    if(kind==='ring'){txt(275,311,'合计',15,t.muted,'middle');txt(275,347,fmt(total),26,t.ink,'middle',700)}
  }
  return {svg:c.finish(),points:p,warnings:[...new Set(warnings)],height:h,domain:[min,max],desc:p.map(desc)}
}
