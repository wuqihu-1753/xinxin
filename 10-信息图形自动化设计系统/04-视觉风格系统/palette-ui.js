// Shared by both offline workbenches. Editing stays in this dialog until Apply.
function openPalette({initial,onApply,preview}){
  const roleKeys=Object.keys(colorRoles), hold=new Set(), original=validPalette(initial)
  let value=validPalette(initial),mixStart=null,previous=[],favorites=[]
  const storageKey='xinxin.palettes.v1'
  try{favorites=JSON.parse(localStorage.getItem(storageKey)||'[]').map(validPalette)}catch{favorites=[]}
  const dialog=document.createElement('dialog')
  dialog.className='palette-dialog'
  dialog.setAttribute('aria-label','自由配色')
  dialog.innerHTML='<div class="pc-head"><strong>自由配色</strong><span>PALETTE　/　色彩组合</span><button data-p="close" aria-label="关闭配色">×</button></div>'+
  '<div class="pc-body"><div class="pc-set">'+
  '<div class="pc-row"><label>配色起点<select data-p="start"></select></label><label>混合对象<select data-p="end"></select></label></div>'+
  '<label class="pc-slider">混合比例<input type="range" min="0" max="100" value="0" data-p="mix"><b data-p="ratio">0%</b></label>'+
  '<div class="pc-row pc-gen"><select data-p="scheme" aria-label="生成方式"><option value="free">自由组合</option><option value="near">邻近色</option><option value="pair">互补色</option><option value="triad">三等分色</option></select>'+
  '<button data-p="random" class="pc-action">换一组 ↻</button><button data-p="undo">撤销</button></div>'+
  '<div class="pc-sub">单独调色 <span>勾选保留，混合或生成时不变</span></div>'+
  '<div class="pc-roles">'+roleKeys.map(k=>'<div class="pc-role"><input type="color" data-swatch="'+k+'" aria-label="'+colorRoles[k]+'取色"><span>'+colorRoles[k]+'</span><input type="text" data-hex="'+k+'" aria-label="'+colorRoles[k]+'色值" maxlength="7" spellcheck="false"><label><input type="checkbox" data-hold="'+k+'">保留</label></div>').join('')+'</div>'+
  '<div class="pc-sub">分类色 <span>选填，可增减</span><label><input type="checkbox" data-hold="series">保留</label></div>'+
  '<div class="pc-series" data-p="chips"></div><div class="pc-row"><input data-p="series" type="text" aria-label="分类色列表" placeholder="#1A6073, #BE431F" spellcheck="false"><button data-p="add">＋ 添加</button></div>'+
  '<p>可粘贴多个色值，用逗号或空格分隔。分类色按显示顺序循环，用于非负条形、柱形、点阵、棒棒糖和构成图。</p></div>'+
  '<div class="pc-view"><div class="pc-strip" data-p="strip"></div><div data-p="preview" class="pc-preview"></div>'+
  '<div class="pc-contrast"><strong data-p="score"></strong><button data-p="repair">优化对比</button></div><p data-p="risk"></p>'+
  '<label>方案名称<input data-p="name" type="text" maxlength="50"></label>'+
  '<div class="pc-row pc-io"><button data-p="store">收藏到本机</button><button data-p="export">导出配色</button><button data-p="import">导入配色</button></div>'+
  '<input data-p="file" type="file" accept=".json" hidden><p data-p="msg" role="status">收藏保存在当前浏览器。跨工作台使用请导出配色文件。</p></div></div>'+
  '<div class="pc-foot"><button data-p="reset">恢复初始配色</button><span></span><button data-p="cancel">取消</button><button data-p="apply" class="pc-action">应用配色</button></div>'
  document.body.appendChild(dialog)
  const q=k=>dialog.querySelector('[data-p="'+k+'"]')
  const msg=s=>{q('msg').textContent=s}
  const pick=id=>id==='original'?original:id.startsWith('saved-')?favorites[Number(id.slice(6))]:themes[id]
  function choices(){
    for(const k of ['start','end']){
      const old=q(k).value
      q(k).replaceChildren(new Option('当前方案','original'))
      for(const [id,t] of Object.entries(themes))q(k).add(new Option(t.name,id))
      favorites.forEach((t,i)=>q(k).add(new Option('★ '+t.name,'saved-'+i)))
      q(k).value=old||(k==='start'?'original':'coast')
      if(!q(k).value)q(k).value='original'
    }
  }
  function swatch(k){return dialog.querySelector('[data-swatch="'+k+'"]')}
  function hex(k){return dialog.querySelector('[data-hex="'+k+'"]')}
  function record(){
    previous.push(validPalette(value))
    if(previous.length>60)previous.shift()
  }
  function restartMix(){
    mixStart=null;q('mix').value=0;q('ratio').textContent='0%'
  }
  function edit(t,remember=true){
    if(remember)record()
    value=validPalette(t)
    restartMix()
    sync()
  }
  function sample(){
    if(preview){
      try{
        const svg=preview(value)
        const img=document.createElement('img')
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
        img.alt='当前图面配色预览';q('preview').replaceChildren(img);return
      }catch{ /* Show a test strip when the current table is incomplete. */ }
    }
    const c=value
    q('preview').innerHTML='<div class="pc-sample" style="background:'+c.paper+';color:'+c.ink+'"><b>色彩与层次</b><p style="color:'+c.muted+'">主题预览　/　示意色样</p>'+
      [85,62,72,39].map((v,i)=>'<div style="background:'+c.soft+';border-right:1px solid '+c.line+'"><span style="display:block;width:'+v+'%;background:'+(c.series[i%c.series.length]||(i%2?c.second:c.accent))+'"></span></div>').join('')+'</div>'
  }
  function paint(){
    q('strip').innerHTML=['paper','soft','line','muted','ink','accent','second'].map(k=>'<span title="'+colorRoles[k]+' '+value[k]+'" style="background:'+value[k]+'"></span>').join('')
    const ratio=Math.min(...['ink','muted','accent','second'].map(k=>contrast(value[k],value.paper)))
    q('score').textContent='最低前景对比 '+ratio.toFixed(2)+'∶1'
    const issues=paletteWarnings(value)
    q('risk').textContent=issues.join(' ')||'四种主要前景与背景的对比均达到 4.5∶1。请在成图上再检查系列区分。'
    q('risk').classList.toggle('pc-warn',issues.length>0)
    q('undo').disabled=!previous.length
    sample()
  }
  function series(){
    q('series').value=value.series.join(', ')
    q('chips').replaceChildren()
    value.series.forEach((c,i)=>{
      const box=document.createElement('span'),input=document.createElement('input'),remove=document.createElement('button')
      input.type='color';input.value=c;input.setAttribute('aria-label','分类色 '+(i+1))
      input.onchange=()=>{const list=value.series.slice();list[i]=input.value;edit({...value,series:list})}
      remove.textContent='×';remove.title='移除分类色 '+(i+1);remove.setAttribute('aria-label',remove.title)
      remove.onclick=()=>edit({...value,series:value.series.filter((_,j)=>j!==i)})
      box.append(input,remove);q('chips').append(box)
    })
  }
  function sync(){
    for(const k of roleKeys){swatch(k).value=hex(k).value=value[k];hex(k).setCustomValidity('')}
    q('name').value=value.name;q('series').setCustomValidity('')
    series();paint()
  }
  function readHex(v){
    const raw=v.trim().replace(/^#/,'')
    if(!/^(?:[A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/.test(raw))throw Error('请填写三位或六位十六进制色值')
    return '#'+(raw.length===3?[...raw].map(c=>c+c).join(''):raw).toUpperCase()
  }
  function commitInput(input,update){
    try{input.setCustomValidity('');update()}
    catch(e){input.setCustomValidity(e.message);input.reportValidity()}
  }
  function ok(){
    const bad=dialog.querySelector(':invalid')
    if(bad){bad.reportValidity();return false}
    value.name=q('name').value.trim()||'自定义配色'
    return true
  }
  function selectStart(){
    const base=validPalette(pick(q('start').value))
    for(const k of hold)base[k]=value[k]
    edit(base)
  }
  for(const k of roleKeys){
    let busy=false
    swatch(k).oninput=()=>{
      if(!busy)record()
      busy=true;restartMix();value[k]=hex(k).value=swatch(k).value.toUpperCase()
      hex(k).setCustomValidity('');paint()
    }
    swatch(k).onchange=()=>{busy=false}
    hex(k).onchange=()=>commitInput(hex(k),()=>edit({...value,[k]:readHex(hex(k).value)}))
  }
  dialog.querySelectorAll('[data-hold]').forEach(box=>box.onchange=()=>{
    if(box.checked)hold.add(box.dataset.hold);else hold.delete(box.dataset.hold)
    restartMix()
  })
  dialog.querySelectorAll('input[type=text]').forEach(input=>input.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();input.blur()}
  }))
  q('name').oninput=()=>{value.name=q('name').value.trim()||'自定义配色'}
  q('series').onchange=()=>commitInput(q('series'),()=>{
    const list=q('series').value.split(/[,，\s、;；]+/).filter(Boolean).map(readHex)
    edit({...value,series:list})
  })
  q('add').onclick=()=>{
    if(!ok())return
    const n=value.series.length
    const c=n===0?value.accent:n===1?value.second:readableColor(wheelColor(Math.random()*360,.72,.51),value.paper,3)
    edit({...value,series:[...value.series,c]})
  }
  q('start').onchange=selectStart
  q('end').onchange=()=>{if(mixStart)mix()}
  function mix(){
    if(!mixStart){record();mixStart=validPalette(value)}
    const rate=Number(q('mix').value)/100,other=pick(q('end').value)
    q('ratio').textContent=q('mix').value+'%'
    for(const k of roleKeys)if(!hold.has(k))value[k]=blend(mixStart[k],other[k],rate).toUpperCase()
    if(!hold.has('series')){
      const a=mixStart.series,b=other.series||[],count=Math.max(a.length,b.length)
      const tone=(list,base,i)=>list.length?list[i%list.length]:i%2?base.second:base.accent
      value.series=rate===0?a.slice():rate===1?b.slice():Array.from({length:count},(_,i)=>blend(tone(a,mixStart,i),tone(b,other,i),rate).toUpperCase())
    }
    sync()
  }
  q('mix').oninput=mix
  q('random').onclick=()=>edit(newPalette(value,hold,q('scheme').value))
  q('repair').onclick=()=>{edit(improvePalette(value,hold));msg('已调节未保留的低对比色。若仍有提示，请检查保留项。')}
  q('undo').onclick=()=>{if(previous.length)edit(previous.pop(),false)}
  q('reset').onclick=()=>{hold.clear();dialog.querySelectorAll('[data-hold]').forEach(box=>box.checked=false);q('start').value='original';edit(original)}
  q('store').onclick=()=>{
    if(!ok())return
    const list=favorites.slice()
    if(list.some(t=>t.name===value.name)){msg('收藏中已有同名方案，请换一个名称。');q('name').focus();return}
    list.push(validPalette(value))
    try{localStorage.setItem(storageKey,JSON.stringify(list));favorites=list;choices();msg('已收藏，在配色起点或混合对象中选择带星号的方案。')}
    catch{msg('浏览器无法保存收藏，请使用导出配色。')}
  }
  q('export').onclick=()=>{
    if(!ok())return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'xinxin.palette.v1',palette:validPalette(value)},null,2)],{type:'application/json'}))
    a.download=value.name.replace(/[\\/:*?"<>|]/g,'_')+'-配色.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  q('import').onclick=()=>q('file').click()
  q('file').onchange=async()=>{
    const file=q('file').files[0];if(!file)return
    try{
      const d=JSON.parse(await file.text())
      if(d.format!=='xinxin.palette.v1')throw Error('请选择由配色面板导出的 JSON')
      edit(validPalette(d.palette));msg('配色已载入，点击应用后生效。')
    }catch(e){msg('无法导入。'+e.message)}
    finally{q('file').value=''}
  }
  q('apply').onclick=()=>{
    if(!ok())return
    if(onApply(validPalette(value))!==false)dialog.close()
  }
  q('cancel').onclick=q('close').onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  choices();sync();dialog.showModal()
}
