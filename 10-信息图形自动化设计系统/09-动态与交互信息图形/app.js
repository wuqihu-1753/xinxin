const el=id=>document.getElementById(id)
const options=(id,entries)=>el(id).replaceChildren(...entries.map(([value,label])=>new Option(label,value)))
const values=['kind','mode','x','y','other','theme','title','unit','source','angle','tilt','focus']
let customPalette=null
function params(){
  const opt=Object.fromEntries(values.map(k=>[k,['x','y','other','angle','tilt'].includes(k)?Number(el(k).value):el(k).value]))
  opt.sort=el('sort').checked
  if(opt.theme==='custom')opt.palette=customPalette
  return opt
}
let model=null,labels=[],table=null,raw='',result=null,paired=false,last=''
options('theme',Object.entries(themes).map(([id,t])=>[id,t.name]).concat([['custom','＋ 自定义配色']]))
function rememberPalette(t){
  customPalette=validPalette(t)
  el('theme').querySelector('[value=custom]').textContent='自定义 · '+customPalette.name
}
function editTheme(){
  openPalette({
    initial:themeFor(params()),
    preview:palette=>{
      const opt={...params(),theme:'custom',palette}
      return model?anatomy(model,labels,opt).svg:paired?board(table,opt):render(table,opt).svg
    },
    onApply:t=>{rememberPalette(t);el('theme').value='custom';draw()}
  })
}
el('editPalette').onclick=el('paletteOpen').onclick=editTheme
options('kind',Object.entries(chartTypes))
options('sample',Object.entries(samples).map(([id,s])=>[id,s.name]).concat([['custom','自定义文件']]))
function set(o){
  for(const k of values)if(o[k]!==undefined)el(k).value=String(o[k])
  el('sort').checked=!!o.sort
}
function fail(err){
  result=null;el('art').replaceChildren();el('error').textContent=err.message;el('error').hidden=false
  el('warnings').textContent='';el('info').textContent=''
  for(const id of ['png','svg','save','print'])el(id).disabled=true
}
function renderTable(indices){
  if(!table)return
  const rows=indices||table.rows.map((_,i)=>i)
  el('summary').textContent=(indices?'所选记录':'原始记录')+' · '+rows.length+' 行'+(rows.length>100?'（预览前 100 行）':'')
  const line=(arr,tag)=>'<tr>'+arr.map(v=>'<'+tag+'>'+esc(String(v).slice(0,250))+'</'+tag+'>').join('')+'</tr>'
  el('records').innerHTML='<thead>'+line(['序号',...table.fields],'th')+'</thead><tbody>'+rows.slice(0,100).map(i=>line([i+1,...table.rows[i]],'td')).join('')+'</tbody>'
}
function draw(){
  try{
    const opt=params()
    const t=themeFor(opt)
    el('theme').dataset.previous=opt.theme
    el('themeStrip').style.background='linear-gradient(to right,'+[t.paper,t.ink,t.accent,t.second].map((c,i)=>c+' '+i*25+'% '+(i+1)*25+'%').join(',')+')'
    el('yl').hidden=opt.mode==='count'
    el('third').hidden=!['pair','heat'].includes(opt.kind)
    el('thirdName').textContent=opt.kind==='heat'?'矩阵列分类':'第二数值'
    el('az').textContent=opt.angle+'°';el('el').textContent=opt.tilt+'°'
    el('compare').textContent=paired?'返回单图':'对比方案'
    el('stats').textContent=model?'三维投影　/　'+model.groups.length+' 组':table.rows.length+' 条记录　/　'+table.fields.length+' 个字段'
    const next=model?anatomy(model,labels,opt):render(table,opt)
    if(!model&&paired){
      next.svg=board(table,opt)
      next.height=Number(next.svg.match(/height="(\d+)"/)[1])
    }
    el('error').hidden=true
    for(const id of ['png','svg','save','print'])el(id).disabled=false
    result=next;el('art').innerHTML=next.svg;el('art').className=model?'model':''
    el('warnings').textContent=next.warnings.join('　')||'字段与数值检查通过。请核对出处、单位和图面可读性。'
    if(!model){
      el('records').closest('details').open=false
      el('info').textContent=paired?'两图使用相同记录和量尺，退出对比后可逐项回查。':'选择图形标记，下方可回查对应的数据行。'
      renderTable()
    }else{
      const i=next.points.findIndex(p=>p.id===opt.focus)
      el('info').textContent=i<0?'点选图注查看分组信息。':next.desc[i]
    }
  }catch(e){fail(e)}
}
function load(input,id='custom'){
  const {csv,cloud,settings={}}=input
  if(cloud)project(cloud)
  if(settings===null||typeof settings!=='object')throw Error('方案缺少有效设置')
  const parsed=cloud?null:parse(csv)
  if(settings.theme==='custom')rememberPalette(settings.palette)
  else if(settings.theme!==undefined)themeFor(settings)
  const activeTheme=el('theme').value||'editorial'
  model=cloud||null;labels=id==='j10c'?samples.j10c.labels:[];table=parsed;paired=false
  el('modelBtn').setAttribute('aria-pressed',!!model);el('chartBtn').setAttribute('aria-pressed',!model)
  el('sample').value=id;raw=csv||'';el('paste').value=raw
  for(const node of document.querySelectorAll('.data'))node.hidden=!!model
  for(const node of document.querySelectorAll('.space'))node.hidden=!model
  if(model){
    options('focus',[['','全部分组'],...model.groups.map(g=>{const d=labels.find(l=>l.id===g.id);return [g.id,d?d.no+'  '+d.name:g.id]})])
    set({angle:26,tilt:37,focus:'',theme:activeTheme,title:'三维模型分组',source:'归一化模型采样 · 请人工检查图注',...settings})
  }else{
    const fields=table.fields.map((s,i)=>[i,s])
    for(const k of ['x','y','other'])options(k,fields)
    const rec=suggest(table)
    el('reason').textContent=rec.reason+' '+table.profile.map(d=>d.name+'（'+d.unique+' 个不同值，缺 '+d.missing+'）').join('、')
    set({title:'',unit:'',source:'',theme:activeTheme,...rec,other:fields.find(([i])=>i!==rec.x&&i!==rec.y)?.[0]??0,...settings})
    renderTable()
  }
  draw()
  el('stage').scrollLeft=(el('stage').scrollWidth-el('stage').clientWidth)/2
}
function preset(id){if(id==='custom'){el('open').click();el('sample').value=last;return}last=id;load(samples[id],id)}
el('stage').scrollLeft=0
el('modelBtn').onclick=()=>preset('j10c')
el('chartBtn').onclick=()=>preset('case')
el('sample').onchange=()=>preset(el('sample').value)
el('reset').onclick=()=>{el('theme').value='editorial';preset(last==='custom'?(model?'j10c':'case'):last)}
el('suggest').onclick=()=>{paired=false;set(suggest(table));draw()}
el('compare').onclick=()=>{paired=!paired;draw()}
for(const id of [...values,'sort'])el(id).oninput=()=>{
  if(['kind','mode','x','y','other'].includes(id))paired=false
  if(id==='theme'&&el('theme').value==='custom'&&!customPalette){
    el('theme').value=el('theme').dataset.previous||'editorial';editTheme();return
  }
  draw()
}
el('apply').onclick=()=>{try{load({csv:el('paste').value});last='custom'}catch(e){fail(e)}}
el('open').onclick=()=>el('file').click()
el('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  try{
    need(file.size<=6500000,'文件过大，请先筛选')
    const data=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(/\.json$/i.test(file.name)){
      const v=JSON.parse(data)
      if(v.format==='xinxin.plan.v1'){
        const source=v.model==='j10c'?'j10c':'custom'
        load(source==='j10c'?{...samples.j10c,settings:v.settings}:v,source);last=source
        paired=!!v.paired&&!model;draw()
      }else{load({cloud:v});last='custom'}
    }else{load({csv:data,settings:{source:file.name}});last='custom'}
  }catch(e){fail(e)}finally{el('file').value=''}
}
function save(data,type,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
el('save').onclick=()=>save(JSON.stringify({format:'xinxin.plan.v1',model:model&&last==='j10c'?'j10c':undefined,cloud:model&&last!=='j10c'?model:undefined,csv:raw,settings:params(),paired},null,2),'application/json','制图方案.json')
el('svg').onclick=()=>save(result.svg,'image/svg+xml','图形工作台.svg')
el('print').onclick=()=>window.print()
el('png').onclick=async()=>{
  const cur=result,u=URL.createObjectURL(new Blob([cur.svg],{type:'image/svg+xml'}))
  try{
    const img=new Image();img.src=u;await img.decode()
    const sheet=document.createElement('canvas');sheet.width=2000;sheet.height=cur.height*2
    sheet.getContext('2d').drawImage(img,0,0,sheet.width,sheet.height)
    sheet.toBlob(b=>{if(b)save(b,'image/png','图形工作台.png');else el('warnings').textContent='PNG 导出失败，请尝试 SVG。'})
  }catch{el('warnings').textContent='当前浏览器无法转为 PNG，请导出 SVG。'}finally{URL.revokeObjectURL(u)}
}
function selectMark(m){
  if(!result||!m||paired)return
  const i=+m.dataset.index
  if(model){
    el('focus').value=result.points[i].id===el('focus').value?'':result.points[i].id;draw()
    el('art').querySelector('[data-index="'+i+'"]')?.focus({preventScroll:true})
  }else{
    el('info').textContent=result.desc[i]+'　·　'+result.points[i].refs.length+' 条输入记录'
    renderTable(result.points[i].refs);el('records').closest('details').open=true
  }
}
let drag=null,moved=false,frame
el('art').onpointerdown=e=>{
  moved=false
  if(model&&!e.target.closest('.mark')&&e.button===0&&innerWidth>680){
    drag={x:e.clientX,y:e.clientY,...params()};el('art').setPointerCapture(e.pointerId)
  }
}
el('art').onpointermove=e=>{
  if(!drag||!model)return
  moved=true;el('angle').value=((drag.angle+(e.clientX-drag.x)*.45+3600+180)%360)-180
  el('tilt').value=drag.tilt-(e.clientY-drag.y)*.3
  cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)
}
el('art').onpointerup=el('art').onpointercancel=()=>{drag=null}
el('art').onclick=e=>{if(!moved)selectMark(e.target.closest('.mark'))}
el('art').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectMark(e.target.closest('.mark'))}}
preset('j10c')

function refreshDetail(){
  const row=libraryData.cases[Number(el('caseList').value)]
  const enabled=el('caseList').value!==''
  el('useCase').disabled=!enabled
  el('readCase').hidden=!enabled
  if(enabled)el('readCase').href='https://github.com/wuqihu-1753/xinxin/blob/main/'+row.path.split('/').map(encodeURIComponent).join('/')
  const raw=libraryData.raw[Number(el('rawList').value)]
  el('rawHint').textContent=el('rawList').value?raw.group+' · '+raw.rule+'。此处为研究索引，制图范围见图形选择器。':'没有匹配的图表。'
}
function searchLibrary(){
  const q=el('query').value.toLowerCase().trim()
  options('caseList',libraryData.cases.flatMap((c,i)=>(c.name+c.tag).toLowerCase().includes(q)?[[i,c.name+' · '+c.count+' 行']]:[]))
  options('rawList',libraryData.raw.flatMap((c,i)=>(c.name+c.group+c.rule).toLowerCase().includes(q)?[[i,c.name+' · '+c.group]]:[]))
  refreshDetail()
}
el('query').oninput=searchLibrary
el('caseList').onchange=el('rawList').onchange=refreshDetail
el('useCase').onclick=()=>{
  const row=libraryData.cases[+el('caseList').value]
  const data=parse(row.csv)
  const x=data.profile.findIndex(d=>!d.missing&&!d.id&&!d.numeric&&d.unique<=40)
  load({csv:row.csv,settings:{title:row.name+' · 图面记录数',source:'L1 图面摘录，计数单位为记录行，非原始统计量',mode:'count',x:x<0?0:x,kind:'bar'}},'custom')
  last='custom'
  el('records').closest('details').open=true
}
searchLibrary()
