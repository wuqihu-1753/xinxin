'use strict';
const $ = s => document.querySelector(s);
const {cases} = JSON.parse($('#catalog').textContent);
$('#catalog').remove();
const get = id => cases.find(c => c.id === id) || cases[0];
const esc = v => String(v ?? '').replace(/[&<>"']/g, a => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[a]);
const main = $('#main');
const mats = ['#eee4df','#e3e4eb','#ebe6dd','#dcdedc','#efe6d2','#e8dfd1'];
const mat = c => '--mat:' + (mats[cases.indexOf(c)] || '#ebe9e1');
const chip = (label,action,value,on) => '<button class="chip" data-act="'+action+'" data-v="'+esc(value)+'" aria-pressed="'+on+'">'+esc(label)+'</button>';
const buttons = (items,action,selected) => '<div class="chips">'+items.map(([v,title])=>chip(title,action,v,v===selected)).join('')+'</div>';
const options = (items,selected) => items.map(([v,title])=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(title)+'</option>').join('');
const picker = (id,selected,caption) => '<select aria-label="'+caption+'" id="'+id+'">'+options(cases.map(c=>[c.id,c.id.slice(-2)+'　'+c.name]),selected.id)+'</select>';
const heading = (num,title,subtitle,right='') => '<div class="top"><div><span class="kicker">'+num+'</span><h1>'+title+'</h1><p>'+subtitle+'</p></div>'+right+'</div>';
const swatches = c => '<span class="swatches" aria-hidden="true">'+c.palette.map(p=>'<b style="background:'+p+'"></b>').join('')+'</span>';
const figure = (c,key='image') => '<button class="figure" style="'+mat(c)+'" data-act="zoom" data-v="'+c.id+'" data-key="'+key+'" aria-label="放大'+esc(c.name)+'"><img src="'+c[key]+'" alt="'+esc(key==='image'?c.subject:key==='plate'?'十校比例底稿':'图表配色试样')+'"></button>';
let current=cases[0], other=cases[1], query='', preview='image', compareView='image', timer;
function toast(message){
  clearTimeout(timer); $('#toast').textContent=message; $('#toast').hidden=false;
  timer=setTimeout(()=>$('#toast').hidden=true,2700);
}
function save(content,name,type='text/plain'){
  const url=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function copy(s){
  try { await navigator.clipboard.writeText(s); }
  catch {
    const tmp=document.createElement('textarea');tmp.value=s;document.body.append(tmp);tmp.select();
    const ok=document.execCommand('copy');tmp.remove();
    if(!ok){toast('浏览器限制自动复制，请选中文字复制');return}
  }
  toast('已复制到剪贴板');
}
function gallery(){
  main.innerHTML=heading('01　/　STYLE ARCHIVE','风格图鉴',
    cases.length+' 套风格　·　'+cases.length*13+' 项基础解析　·　'+cases.reduce((n,c)=>n+c.fields.length-13,0)+' 项扩展规则',
    '<label class="search"><svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M15 15L22 22" stroke="currentColor" stroke-width="1.7"/></svg><input type="search" id="query" placeholder="搜索风格、画法或用途" aria-label="搜索风格、画法或用途" value="'+esc(query)+'"></label>')+
    '<div id="grid" class="grid"></div><section class="block"><details><summary>怎样选风格，怎样判断验证是否充分？</summary><p>需要比较百分比时，先看双色版画的人物柱。表现阅读顺序时，点阵强调疏密，眼球拼贴强调字阶，群像强调路径。需要远近两种读法时，看动物地景。需要单一身份焦点时，看砂粒肖像。</p><p>六案目前各有一次单主题视觉验证。配色试样用于检查可读性。每次跨题都要核对新内容、文字、数据和风格，保留可追溯的结果图与复核意见。至少两个不同题材均通过人工复核后，再评估是否升级。</p></details></section>';
  cards();
}
function cards(){
  const found=cases.filter(c=>[c.id,c.name,c.subject,c.use,c.tag,c.phrase,c.insight,c.zh.style_id,...c.fields.map(f=>f.rule)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  $('#grid').innerHTML=found.map(c=>'<a class="card" href="#case/'+c.id+'"><div class="art" style="'+mat(c)+'"><img src="'+c.image+'" alt="'+esc(c.subject)+'"><span class="expand">↗</span></div><div class="between"><h2>'+esc(c.name)+'</h2>'+swatches(c)+'</div><p><span class="id">'+c.id+'</span>　'+esc(c.tag)+'　·　'+esc(c.phrase)+'</p></a>').join('') ||
    '<div class="empty">没有匹配的案例。<br><button class="secondary" data-act="clear">显示全部</button></div>';
}
function fieldRows(a,b){
  const byCode=c=>new Map(c.fields.map(f=>[f.code,f]));
  const left=byCode(a), right=b?byCode(b):new Map();
  const keys=[...new Set([...left.keys(),...right.keys()])].sort();
  return '<div class="frow head"><strong>字段</strong><b>'+esc(b?a.name:'档案中的参考依据')+'</b><b>'+esc(b?b.name:'可复用规则')+'</b></div>'+
    keys.map(n=>{const l=left.get(n),r=right.get(n);
      return '<div class="frow"><strong><span class="id">'+n+'</span>'+esc((l||r).name)+'</strong>'+
      (b?'<span>'+esc(l?.rule||'未登记')+'</span><span>'+esc(r?.rule||'未登记')+'</span>':
      (l.evidence?'<span class="evidence">'+esc(l.evidence)+'</span><span>':'<span class="wide">')+esc(l.rule)+'</span>')+'</div>';
    }).join('');
}
function media(c){
  const views=[['image','验证图']];
  if(c.chartFile)views.push(['chartFile','图表配色']);
  if(c.plate)views.push(['plate','比例底稿']);
  if(!c[preview])preview='image';
  return figure(c,preview)+'<figcaption>'+esc(preview==='image'?c.subject+'　/　'+c.w+' × '+c.h+' px':preview==='plate'?'基于档案输入复绘。原统计年份与来源待核。':'同一份 65 案台账，仅比较配色与可读性。')+'　·　点击放大</figcaption>'+
    buttons(views,'preview',preview)+(preview!=='image'?'<p style="margin-top:12px"><button class="link" data-act="svg">下载可编辑 SVG ↓</button></p>':'');
}
function detail(c){
  const at=cases.indexOf(c);
  const near=i=>cases[(at+i+cases.length)%cases.length].id;
  const arr=[['适用场景',c.use],['本次复盘',c.caveat],['换题时',c.replace],['信息图应用',c.chart]];
  main.innerHTML='<div class="toolbar"><a href="#gallery">←　返回图鉴</a><div class="row"><a class="secondary" href="#case/'+near(-1)+'">上一案</a><a class="secondary" href="#case/'+near(1)+'">下一案</a></div></div>'+
    '<div class="panes"><figure id="media">'+media(c)+'</figure><section class="detail"><span class="kicker">'+c.id+'　/　'+esc(c.tag)+'　·　单主题记录</span><h1>'+esc(c.name)+'</h1><p class="intro">'+esc(c.insight)+'</p>'+
    '<div class="colorlist">'+c.palette.map(p=>'<button title="复制色值" data-act="color" data-v="'+p+'"><span style="--c:'+p+'"></span>'+p+'</button>').join('')+'</div><p class="hint">验证图近似配色，点击复制。印刷与图表应用需另行校色。</p>'+
    '<dl>'+arr.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+
    '<div class="row"><a class="primary" href="#studio/'+c.id+'">用这套风格迁移　↗</a><a class="secondary" href="#compare/'+c.id+'">与另一案对照</a></div></section></div>'+
    '<div class="block"><h2>下一次怎么测</h2><div class="notice"><strong>待测题材　</strong>'+esc(c.next)+'。'+esc(c.probe)+'</div>'+
    '<details><summary>来源、审核状态与原始档案</summary><p>'+esc(c.source)+'</p><p>'+esc(c.zh.style_id)+'　v'+esc(c.zh.style_version)+'　/　历史审核字段 '+esc(c.status)+'</p><div class="filename">'+Object.keys(c.docs).map((k,i)=>'<button data-act="doc" data-v="'+i+'">'+esc(k.endsWith('.md')?k.slice(0,-3):k.endsWith('profile.json')?'风格档案 JSON':'生成任务 JSON')+' ↓</button>').join('')+'</div></details>'+
    '<details><summary>查看原版中文自然语言母版</summary><p>'+esc(c.natural)+'</p></details></div>'+
    '<div class="block"><h2>逐项解析　<span class="id">13 + '+(c.fields.length-13)+'</span></h2>'+fieldRows(c)+'</div>';
}
function compare(){
  if(current===other)other=cases.find(c=>c!==current);
  const both=[current,other];
  const chart=both.every(c=>c.chartFile);
  if(!chart)compareView='image';
  const modes=[['image','归档验证图'],['chartFile','同数据配色']];
  main.innerHTML=heading('02　/　SIDE BY SIDE','双案对照','并排看构图与质感，向下逐项核对可复用规则。',chart?buttons(modes,'compare',compareView):'')+
    '<div class="compare">'+both.map((c,i)=>'<section>'+picker(i?'right':'left',c,i?'右侧案例':'左侧案例')+figure(c,compareView)+'<a class="link" href="#case/'+c.id+'">'+esc(c.name)+' ↗</a><p class="sub">'+esc(compareView==='image'?c.insight:c.chart)+'</p></section>').join('')+'</div>'+
    (compareView==='chartFile'?'<div class="notice">两张图都取自 65 案台账。17 类的排序、数值、柱长与标签位置相同，右上角色样不参与编码。</div>':'')+
    '<section class="block"><h2>迁移规则对照</h2>'+fieldRows(...both)+'</section>';
}
const levels=[['strict','严格复刻'],['balanced','均衡克隆'],['cross','跨界迁移']];
const outputs=[['text','中文提示词'],['zh','中文 JSON'],['en','English JSON']];
const targets=[['art','插画与主视觉'],['poster','海报与排版'],['chart','信息图与数据图表']];
const ratios=['自适应','1:1','3:4','4:5','5:6','9:16','16:9','1:2','2:1'];
const state=new Map();
let format='text';
function draft(c){
  if(!state.has(c.id))state.set(c.id,{theme:'',must:'',avoid:'',level:'balanced',target:'art',ratio:'自适应',evidence:'',notes:'',checks:[]});
  return state.get(c.id);
}
function tasks(c){
  return ['首要识别特征和画面层次仍然成立','未带入旧题材、旧数字、角色专属特征或标志','新主体与必留内容完整，文字和数据已逐项核对或无此项','已在实际发布尺寸及缩略图中查看',c.probe];
}
// When recoloring, release source-specific pigment rules in both languages.
const recolorRules={
  "SC-0001": [
    "08 12",
    "用透明条带、断续点列和留白形成疏密节奏，边缘保留少量实心圆。硬边切片与柔软墨尾保持反差。",
    "Alternate translucent strips, interrupted dots and open space. Keep a few solid circles near the edge and contrast hard cuts with soft ink tails."
  ],
  "SC-0002": [
    "06 07",
    "用主辅色区分两组实墨，以背景色刻出负形细线。轮廓可略有手刻起伏，数据分界和标签必须清楚。",
    "Separate the two solid inks with the primary and secondary colors. Carve with the background color and keep data boundaries and labels sharp."
  ],
  "SC-0003": [
    "01 03 07 11",
    "以主轮廓和微缩地景构成远近两层读法。用交叉排线、细点和疏线控制明暗，露出底色塑造雾和空隙。",
    "Combine a distant silhouette with a miniature landscape. Use hatching, stippling and sparse lines to model tone and expose the ground for mist and gaps."
  ],
  "SC-0004": [
    "12 14 15",
    "用硬边拼贴、大小悬殊的符号和细轨道制造动势。左侧仅裁切装饰字，右侧大圆及标题区保留高反差、完整的文字。",
    "Use hard-edged collage, bold changes in motif scale and fine orbits. Crop only decorative type at left. Keep text in the large circle and title area intact and high contrast."
  ],
  "SC-0005": [
    "04 09 13 17",
    "少量无描边色块构成主体，上方留出底色，画面下部压重。细砂纹随色版叠印变化，局部轻微洇散。",
    "Build the subject from unoutlined shapes, expose the ground above and weight the base. Use fine grain, overprinted planes and slight local bleed."
  ],
  "SC-0006": [
    "06 12",
    "以纤细线描、薄层设色和局部皴染统一多组场景，让小面积强调色分散在近中远各层，引导观看路径。",
    "Unify groups with fine outlines, thin washes and textured strokes. Distribute small color accents across near, middle and distant layers to guide the eye."
  ]
};
function colorBrief(t,english){
  if(!t)return '';
  const roles=Object.entries(colorRoles).map(([k,v])=>(english?k:v)+' '+t[k]);
  if(t.series.length)roles.push((english?'category colors ':'分类色 ')+t.series.join(english?', ':'、'));
  return (english?'Use the following palette in place of all source color names. ':'用以下配色替代原母版的颜色指定。')+roles.join(english?', ':'，')+(english?'.':'。');
}
function compile(c,d,english){
  const master=english?c.en:c.zh;
  const strict=d.level==='strict', cross=d.level==='cross', chart=d.target==='chart';
  const keys=Object.keys(master.locked).sort();
  const [omit,zhRule,enRule]=recolorRules[c.id]||['','保留原造型与肌理。','Preserve the original forms and texture.'];
  let active=strict?keys:cross?keys.filter(n=>['09','17'].includes(n)):keys.filter(n=>['03','06','07','08','09','13','16','17'].includes(n));
  if(d.palette)active=active.filter(k=>k!=='02'&&!omit.split(' ').includes(k));
  const base=english?'Use only the new subject and supplied content. Do not invent numbers, labels, logos, sources or dates.':'只使用新主题与明确提供的内容。禁止沿用旧数据、署名和活动信息，禁止补造数字、标签、来源或时间。';
  const spec=chart?(english?'Use style only in non-data areas. Preserve the supplied geometry, scale, units, values, text, contrast and legend mappings. With no data, leave the plot empty.':'只在非数据区域应用画法，保留给定几何、比例尺、单位、数值、文字、对比度与图例映射。无数据时保留空图位。'):
   d.target==='poster'?(english?'Reserve a clear type area. Keep supplied copy verbatim and within safe margins.':'为字稿预留清晰安全区，给定文字原样保留，必读内容不裁切。'):'';
  const freedom=english?'Redesign the subject, motif, layout, scale and focal points to fit the new brief.':'按新内容重排主体、图形母题、构图、尺度与焦点。';
  const adaptive=strict?(d.palette?(english?'Keep the source structure, adapting subject details to the new brief.':'保留原构图与结构，主体细节随新主题变化。'):master.adaptive):cross?freedom:freedom+(english?' Keep the original drawing technique and visual hierarchy.':'保持母版的造型手法与阅读层次。');
  return {case_id:c.id,style_id:master.style_id,style_version:master.style_version,mode:d.level,target:d.target,
    aspect_ratio:strict?'source':d.ratio==='自适应'?'auto':d.ratio,theme:d.theme.trim(),required:d.must.trim(),exclude:d.avoid.trim(),
    ...(d.palette?{palette:d.palette,palette_rule:colorBrief(d.palette,english),visual_core:english?enRule:zhRule}:!strict?{visual_core:english?c.coreEn:c.core}:{}),
    locked:Object.fromEntries(active.map(k=>[k,master.locked[k]])),released:keys.filter(k=>!active.includes(k)),
    adaptive,safeguards:[base,spec].filter(Boolean),review_status:'pending'};
}
function output(c,d,f){
  const plan=compile(c,d,f==='en');
  if(f!=='text')return JSON.stringify(plan,null,2);
  const sentences=Object.keys(plan.locked).sort().map(k=>plan.locked[k].replace(/[。！]$/,'')+'。');
  return ['围绕「'+plan.theme+'」制作'+targets.find(t=>t[0]===d.target)[1]+'。'+(d.level==='strict'?'沿用母版画幅。':plan.aspect_ratio==='auto'?'画幅随新主题调整。':'画幅为 '+d.ratio+'。'),
    d.must.trim()?'必须保留「'+d.must.trim()+'」。':'',plan.palette_rule,plan.visual_core,sentences.join(''),plan.adaptive,
    d.avoid.trim()?'避免「'+d.avoid.trim()+'」。':'',...plan.safeguards].filter(Boolean).join('\n\n');
}
// Local review images live only in memory. A draft stores the filename, not the file.
const proofs = new Map();
function removeProof(c){
  const item=proofs.get(c.id);
  if(item)URL.revokeObjectURL(item.url);
  proofs.delete(c.id);
}
function proofPane(c,d){
  const item=proofs.get(c.id);
  return '<div class="proof"><div class="row"><button class="secondary" data-act="proof">选择本地结果图</button>'+
    (item?'<button class="link" data-act="remove">移除预览</button>':'')+
    '<input type="file" id="proof" accept="image/png,image/jpeg,image/webp" hidden></div>'+
    (item?'<div class="compare"><figure>'+figure(c)+'<figcaption>归档验证图</figcaption></figure><figure>'+
      '<button class="figure" style="'+mat(c)+'" data-act="inspect" aria-label="查看本地结果图"><img src="'+item.url+'" alt="本地结果图"></button>'+
      '<figcaption>本地结果　'+item.w+' × '+item.h+' px</figcaption></figure></div>':'')+
    '<p class="hint">仅在本页并排查看 PNG、JPEG 或 WebP。草稿只记录文件名，重新打开后需再选图片。</p></div>';
}
async function reviewImage(c,file){
  if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>25*1024*1024){
    toast('请选择不超过 25 MB 的 PNG、JPEG 或 WebP 图像');return;
  }
  const url=URL.createObjectURL(file),img=new Image();
  try{
    img.src=url;await img.decode();
    if(current!==c||!$('#proof')){URL.revokeObjectURL(url);return}
    const d=draft(c);
    if((d.notes||d.checks.length||d.evidence)&&d.evidence!==file.name){
      if(!confirm('结果图已改变。清除之前的复核勾选和笔记，改用这张图？')){URL.revokeObjectURL(url);return}
      d.checks=[];d.notes='';
    }
    removeProof(c);proofs.set(c.id,{url,w:img.naturalWidth,h:img.naturalHeight,name:file.name});
    d.evidence=file.name;studio();
  }catch{URL.revokeObjectURL(url);toast('图片无法解码，请换用有效图像')}
}
function studio(){
  const c=current,d=draft(c);
  main.innerHTML=heading('03　/　TRANSFER LAB','迁移工坊','把新主题写成可复用的提示词。所有输入留在本页，关闭前可导出草稿。','<button class="secondary" data-act="import">载入本地草稿 ↑</button><input type="file" id="file" accept=".json" hidden>')+
  '<div class="studio"><section class="sheet"><div class="thumb">'+figure(c)+'<div><span class="id">'+c.id+'　·　'+esc(c.tag)+'</span><h3>'+esc(c.name)+'</h3><p>'+esc(c.phrase)+'</p></div></div>'+
  '<div class="group"><label for="choose">选择母版</label>'+picker('choose',c,'选择母版')+'</div>'+
  '<div class="group"><div class="between"><label for="theme">新主题</label><button class="link" data-act="sample">试填下一题</button></div><textarea rows="2" id="theme" maxlength="800" placeholder="写明新的主体、动作和场景">'+esc(d.theme)+'</textarea><p class="hint">'+esc(c.replace)+'</p></div>'+
  '<div class="group pair"><div><label for="target">应用场景</label><select id="target">'+options(targets,d.target)+'</select></div><div><label for="ratio">目标画幅</label><select id="ratio" '+(d.level==='strict'?'disabled':'')+'>'+(d.level==='strict'?'<option>沿用母版</option>':options(ratios.map(r=>[r,r]),d.ratio))+'</select></div></div>'+
  '<div class="group"><label>迁移强度</label>'+buttons(d.target==='chart'?[levels[2]]:levels,'level',d.level)+'<p class="hint">'+esc(d.target==='chart'?'图表固定使用跨界迁移。'+c.chart:d.level==='strict'?'同系列试验档，保留全部构图和符号约束。换主体时请用跨界迁移。':d.level==='balanced'?'适合同类题材。保留造型和肌理，按新主题重排构图与焦点。':'仅提取画法和材质。新题材自行决定主体、布局和符号。')+'</p></div>'+
  '<div class="group"><label>迁移配色</label><div class="row"><button class="palette-open" data-act="palette"><span style="background:linear-gradient(to right,'+['paper','ink','accent','second'].map((k,i)=>(d.palette||themes[c.id]||themes.editorial)[k]+' '+i*25+'% '+(i+1)*25+'%').join(',')+')"></span>自由配色</button>'+(d.palette?'<button class="link" data-act="uncolor">恢复母版色</button>':'')+'</div><p class="hint">'+(d.palette?'已换色 · '+esc(d.palette.name)+'。保留造型与材料，原色指定已放开。':'默认沿用母版。打开面板后可从图表配色出发，自由生成或混合。')+'</p></div>'+
  '<div class="group"><label for="must">必须保留的内容</label><textarea rows="3" id="must" maxlength="4000" placeholder="新角色特征、原样字稿、已核对的数据或单位">'+esc(d.must)+'</textarea></div>'+
  '<div class="group"><label for="avoid">需要避免的内容</label><input id="avoid" maxlength="800" value="'+esc(d.avoid)+'" placeholder="例如旧标志、原人物服饰或装饰刻度"></div></section>'+
  '<div><section class="sheet"><div class="between"><h3>提示词预览</h3><span class="id" id="count"></span></div><div id="formats">'+buttons(outputs,'format',format)+'</div><pre class="out" id="out" tabindex="0"></pre>'+
  '<div class="row"><button class="primary" id="copy" data-act="copy">复制提示词</button><button class="secondary" id="export" data-act="export">下载当前版本 ↓</button></div>'+
  '<p class="hint">英文版采用英文规则，输入内容原样保留。工作台只编写提示词，不调用生图服务。</p></section>'+
  '<section class="sheet" style="margin-top:16px"><div class="between"><h3>新题材复核</h3><small id="progress"></small></div>'+proofPane(c,d)+'<label for="evidence">结果图文件名或记录编号</label><input id="evidence" '+(proofs.has(c.id)?'readonly':'')+' value="'+esc(d.evidence)+'" maxlength="300" placeholder="生成并查看结果后填写">' +
  '<div style="margin:14px 0">'+tasks(c).map((v,i)=>'<label class="check"><input type="checkbox" data-check="'+i+'" '+(d.checks.includes(i)?'checked':'')+'>'+esc(v)+'</label>').join('')+'</div>'+
  '<label for="notes">复核笔记</label><textarea rows="2" id="notes" maxlength="2000" placeholder="记录偏差、修改和复测意见">'+esc(d.notes)+'</textarea>'+
  '<div class="row" style="margin-top:12px"><button class="secondary" data-act="draft">导出草稿与复核记录 ↓</button></div><p class="hint">切换风格会保留各案本页草稿。修改迁移条件会清除对应复核状态，建议先导出。勾选检查项不会改变原始评级。</p></section></div></div>';
  refresh();
}
function refresh(){
  const d=draft(current),ok=!!d.theme.trim();
  $('#out').textContent=ok?output(current,d,format):'填写左侧的新主题，或试填一条待测题材。';
  $('#copy').disabled=$('#export').disabled=!ok;
  $('#count').textContent=Object.keys(compile(current,d,false).locked).length+' 项母版约束';
  $('#progress').textContent=d.checks.length+' / '+tasks(current).length+'　'+(ok && d.evidence.trim() && d.notes.trim() && d.checks.length===tasks(current).length?'待人工复审':'未完成');
}
function change(key,val,render=false){
  const d=draft(current);
  if(d[key]!==val && !['notes','evidence'].includes(key)){
    if(d.evidence||d.notes||d.checks.length||proofs.has(current.id)){
      if(!confirm('迁移条件已改变，将清空本案复核记录。确定继续？取消可返回并先导出草稿。')){studio();return false}
      removeProof(current);d.evidence='';d.notes='';d.checks=[];render=true;
    }
  }
  d[key]=val;
  if(d.target==='chart')d.level='cross';
  if(render)studio();else refresh();
  return true;
}
async function loadDraft(file){
  if(!file)return;
  try{
    if(file.size>200000)throw Error();
    const data=JSON.parse(await file.text());
    const c=cases.find(x=>x.id===data.case_id),d=data.draft;
    if(!c||data.schema!=='vscf-local/1'||data.style_id!==c.zh.style_id||data.version!==c.zh.style_version||
       !levels.some(x=>x[0]===d.level)||!targets.some(x=>x[0]===d.target)||!ratios.includes(d.ratio)||
       (d.target==='chart'&&d.level!=='cross')||!Array.isArray(d.checks)||new Set(d.checks).size!==d.checks.length||
       !d.checks.every(i=>Number.isInteger(i)&&i>=0&&i<tasks(c).length))throw Error();
    const safe={level:d.level,target:d.target,ratio:d.ratio,checks:d.checks};
    if(d.palette!=null)safe.palette=validPalette(d.palette);
    for(const [key,len] of Object.entries({theme:800,must:4000,avoid:800,evidence:300,notes:2000})){
      if(typeof d[key]!=='string'||d[key].length>len)throw Error();
      safe[key]=d[key];
    }
    const old=draft(c);
    if((old.theme||old.must||old.avoid||old.notes||old.evidence||old.checks.length)&&!confirm('用导入内容替换本页中这套风格的草稿？'))return;
    removeProof(c);state.set(c.id,safe);current=c;location.hash='studio/'+c.id;studio();toast('已载入 '+c.id+' 本地草稿');
  }catch{toast('无法载入，请核对草稿格式和母版版本')}
}
function route(){
  const [tab,id]=location.hash.slice(1).split('/');
  if(id)current=get(id);
  const active=['studio','compare'].includes(tab)?tab:'gallery';
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+active)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if(tab==='case'){preview='image';detail(current)}
  else if(tab==='compare')compare();
  else if(tab==='studio')studio();
  else gallery();
  window.scrollTo(0,0);
}
main.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='query'){query=el.value;cards()}
  if(['theme','must','avoid','notes','evidence'].includes(el.id))change(el.id,el.value);
});
main.addEventListener('change',e=>{
  const el=e.target, d=draft(current);
  if(el.id==='left'||el.id==='right'){
    const c=get(el.value);
    if(el.id==='left'){if(c===other)other=current;current=c}
    else{if(c===current)current=other;other=c}
    history.replaceState(null,'','#compare/'+current.id);
    compare();
  }else if(el.id==='choose')location.hash='studio/'+get(el.value).id;
  else if(['target','ratio'].includes(el.id))change(el.id,el.value,true);
  else if(el.id==='proof'){reviewImage(current,el.files[0]);el.value=''}
  else if(el.id==='file'){loadDraft(el.files[0]);el.value=''}
  else if(el.hasAttribute('data-check')){
    const i=Number(el.dataset.check);
    d.checks=d.checks.filter(x=>x!==i);if(el.checked)d.checks.push(i);refresh();
  }
});
main.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  const {act,v,key}=b.dataset,c=current,d=draft(c);
  if(act==='clear'){query='';gallery();$('#query').focus()}
  if(act==='color')copy(v);
  if(act==='palette')openPalette({initial:d.palette||themes[c.id]||themes.editorial,onApply:t=>change('palette',t,true)});
  if(act==='uncolor')change('palette',null,true);
  if(act==='zoom'){
    const target=get(v);
    $('#viewer img').src=target[key];$('#viewer img').alt=target.name;
    $('#viewer p').textContent=target.id+'　'+target.name+'　/　'+(key==='image'?'归档验证图':key==='plate'?'比例底稿':'图表配色');
    $('#viewer').showModal();
  }
  if(act==='doc'){
    const [name,doc]=Object.entries(c.docs)[Number(v)];
    save(doc,name,name.endsWith('.json')?'application/json':'text/markdown');
  }
  if(act==='svg'){
    const a=document.createElement('a');a.href=c[preview];a.download=c.id+(preview==='plate'?'-比例底稿':'-图表配色')+'.svg';a.click();
  }
  if(act==='preview'){preview=v;$('#media').innerHTML=media(c)}
  if(act==='compare'){compareView=v;compare()}
  if(act==='level')change('level',v,true);
  if(act==='format'){format=v;$('#formats').innerHTML=buttons(outputs,'format',format);refresh()}
  if(act==='sample'){
    if(d.theme&&!confirm('用待测示例替换当前主题？'))return;
    if(change('theme',c.next,true))change('level','cross',true);
  }
  if(act==='copy')copy(output(c,d,format));
  if(act==='export')save(output(c,d,format),c.id+'-'+(format==='text'?'中文提示词.txt':format+'.json'),format==='text'?'text/plain':'application/json');
  if(act==='draft'){
    const record={schema:'vscf-local/1',case_id:c.id,style_id:c.zh.style_id,version:c.zh.style_version,
      saved_at:new Date().toISOString(),draft:d,review:tasks(c).map((item,i)=>({item,checked:d.checks.includes(i)})),
      status:'pending',prompts:d.theme.trim()?Object.fromEntries(outputs.map(([k])=>[k,k==='text'?output(c,d,k):compile(c,d,k==='en')])):null};
    save(JSON.stringify(record,null,2),c.id+'-迁移草稿.json','application/json');
  }
  if(act==='import')$('#file').click();
  if(act==='proof')$('#proof').click();
  if(act==='remove'){removeProof(c);studio()}
  if(act==='inspect'){
    const item=proofs.get(c.id);
    $('#viewer img').src=item.url;$('#viewer img').alt='本地结果图';$('#viewer p').textContent=item.name;
    $('#viewer').showModal();
  }
});
$('#viewer').addEventListener('close',()=>$('#viewer img').removeAttribute('src'));
$('#viewer').addEventListener('click',()=>$('#viewer').close());
window.addEventListener('hashchange',route);
route();
