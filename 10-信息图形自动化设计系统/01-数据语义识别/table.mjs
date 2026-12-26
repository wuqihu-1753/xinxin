export function need(ok,message){ if(!ok) throw Error(message) }
export function esc(s){
  return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))
}
export function number(s){
  return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s) && Number.isFinite(+s) && Math.abs(+s)<=1e12 && (+s===0||Math.abs(+s)>=1e-10)
}
export function parse(text){
  need(typeof text==='string' && text.length<=1500000,'请使用 150 万字符以内的 UTF-8 CSV 或 TSV')
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  need(!/[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/.test(text),'文件含不可显示的控制字符')
  let quoted=false, end=false, cell='', line=[], rows=[]
  const sep=text.split('\n',1)[0].includes('\t')?'\t':','
  for(let i=0;i<=text.length;i++){
    const c=text[i]??'\n'
    if(quoted){
      if(c!=='"') cell+=c
      else if(text[i+1]==='"'){cell+='"';i++}
      else {quoted=false;end=true}
    } else if(c===sep||c==='\n'){
      line.push(cell.trim());cell='';end=false
      need(line.length<=80,'最多 80 列')
      if(c==='\n'){
        if(line.length>1||line[0])rows.push(line)
        line=[]
        need(rows.length<=5001,'最多 5000 条记录，请先筛选')
      }
    } else if(c==='"'&&!cell&&!end){quoted=true}
    else {need(!end&&c!=='"','记录 '+(rows.length+1)+' 的引号格式错误');cell+=c}
  }
  need(!quoted,'引号没有闭合')
  const fields=rows.shift()
  need(fields && rows.length,'至少需要表头和一条记录')
  need(fields.every(x=>x&&x.length<=80)&&new Set(fields).size===fields.length,'列名为空、重复或超过 80 个字符')
  rows.forEach((r,i)=>need(r.length===fields.length,'第 '+(i+1)+' 条记录的列数与表头不同'))
  const profile=fields.map((name,k)=>{
    const values=rows.map(r=>r[k]).filter(Boolean)
    const numeric=values.length>0&&values.every(number)
    const id=/(?:^id$|_id$|编号|图号|序号|printed_no)/i.test(name)||values.some(s=>/^0\d+$/.test(s))
    const time=/年份|日期|时间|月份|year|date|time/i.test(name)
    return {name,numeric,id,time,unique:new Set(values).size,missing:rows.length-values.length}
  })
  return {fields,rows,profile}
}

export function prepare(table,opt){
  const {rows,fields}=table
  const {x,y,other=-1,mode='value',kind}=opt
  need(['value','count','sum'].includes(mode),'统计方式无效')
  const pair=kind==='pair', heat=kind==='heat', trend=['line','scatter'].includes(kind)
  const field=i=>Number.isInteger(i)&&i>=0&&i<fields.length
  need(field(x) && (mode==='count'||(field(y)&&x!==y)),'请选择不同的分组和数值列')
  if(heat||pair)need(field(other)&&other!==x&&(mode==='count'||other!==y),'请为第三字段选择不同的列')
  if(pair||trend)need(mode==='value','双值对比、折线和散点只接受逐条读值')
  const warnings=[], keys=new Map(), points=[]
  const val=(v,i,k)=>{
    need(number(v),'记录 '+(i+1)+' 的「'+fields[k]+'」为空或超出数值范围，请核对单位与缺失值')
    return +v
  }
  rows.forEach((r,i)=>{
    const label=r[x], group=heat?r[other]:''
    need(label&&(!heat||group),'记录 '+(i+1)+' 缺少分类')
    const fixed=label.replace(/\s+/g,' ')
    const xx=trend?val(label,i,x):null
    const key=JSON.stringify([trend?xx:fixed,group])
    const v=mode==='count'?1:val(r[y],i,y)
    let pt=keys.get(key)
    if(pt&&kind!=='scatter'){
      need(mode!=='value','分类或横坐标重复，请改用计数、求和或拆分分组')
      pt.v+=v;pt.refs.push(i)
      need(Math.abs(pt.v)<=1e12,'汇总值超过 10¹²')
    } else {
      pt={label:fixed,group,xx,v,refs:[i]}
      if(pair)pt.v2=val(r[other],i,other)
      points.push(pt);keys.set(key,pt)
    }
  })
  if(kind==='line'){
    need(points.length>=2,'折线至少需要两个横坐标')
    points.sort((a,b)=>a.xx-b.xx)
    warnings.push('横轴按数值间距排列，未采集的时间点不会自动补零。')
  }
  if(kind==='scatter'&&new Set(points.map(p=>JSON.stringify([p.xx,p.v]))).size<points.length)warnings.push('存在重合坐标，请通过记录表核查。')
  if(mode==='sum')warnings.push('求和前请确认单位一致且记录可加，百分比通常不可相加。')
  if(mode!=='count'&&table.profile[y].id)warnings.push('数值字段疑似编号，请确认它确实表示数量。')
  if(opt.sort && !trend&&!heat)points.sort((a,b)=>b.v-a.v)
  return {points,warnings}
}
