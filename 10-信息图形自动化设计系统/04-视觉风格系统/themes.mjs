// These are chart-safe decisions based on each profile's systems.color.
// The APRICOT sample also checks palette_approx against the original profile.
export const vscfStyles = {
  'SC-0001': {
    name: '朱红墨迹点阵', paper: '#FBFCFE', ink: '#321C29', muted: '#68515C',
    line: '#E8C9D2', accent: '#AB2038', second: '#861A31', soft: '#F6D9E3', spot: '#F2D81B'
  },
  'SC-0002': {
    name: '双色版画感人物堆叠', paper: '#FFFFFF', ink: '#201D2B', muted: '#524E64',
    line: '#D6D1E1', accent: '#59527E', second: '#B13C19', soft: '#E6E3EF', spot: '#E46032'
  },
  'SC-0003': {
    name: '黑白细刻动物地景', paper: '#FAFAF7', ink: '#121312', muted: '#454743',
    line: '#C8C9C5', accent: '#242624', second: '#4E514C', soft: '#E3E4E0', spot: '#777975'
  },
  'SC-0004': {
    name: '黑底高彩眼球拼贴', paper: '#050505', ink: '#FBFBFB', muted: '#D4D1CC',
    line: '#4C4743', accent: '#FFC386', second: '#55E44B', soft: '#352C24', spot: '#FF8400'
  },
  'SC-0005': {
    name: '砂粒印刷几何肖像', paper: '#FAF2DF', ink: '#342014', muted: '#66462A',
    line: '#DAC4A3', accent: '#91501C', second: '#2D6052', soft: '#EED7AA', spot: '#DB9C31'
  },
  'SC-0006': {
    name: '赭金绢本工笔群像', paper: '#F1E1BF', ink: '#36271C', muted: '#604A34',
    line: '#C7B28A', accent: '#365B54', second: '#8E3523', soft: '#E5C992', spot: '#AF442C'
  }
}
export const themes={
  editorial:{name:'机稿红',paper:'#FFFCF7',ink:'#191F25',muted:'#565D64',line:'#DDDAD3',accent:'#AB2428',second:'#1D6172',soft:'#F1E9DE'},
  coast:{name:'海岸蓝',paper:'#F4FAFA',ink:'#102E3A',muted:'#425D65',line:'#C4D7DA',accent:'#006876',second:'#AD431C',soft:'#E1EEEF'},
  night:{name:'夜航',paper:'#152331',ink:'#F0F3ED',muted:'#BDCDD4',line:'#374B5F',accent:'#FF926D',second:'#76D6CB',soft:'#243648'},
  mono:{name:'黑白校样',paper:'#FFFFFF',ink:'#111111',muted:'#484848',line:'#D2D2D2',accent:'#191919',second:'#606060',soft:'#EEEEEE'},
  ...vscfStyles
}
export function contrast(a,b){
  function lum(hex){const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
    return r*.2126+g*.7152+b*.0722}
  const x=lum(a),y=lum(b)
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
export function blend(a,b,t){
  const c=[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t))
  return '#'+c.map(n=>n.toString(16).padStart(2,'0')).join('')
}

// Keep user palettes in their plan, never mutate the built-in presets.
export const colorRoles={paper:'背景',ink:'正文',muted:'注释',accent:'主色',second:'辅色',line:'网格',soft:'浅色块'}
export function validPalette(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('缺少有效配色')
  const hex=value=>{
    if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('色值需要使用 #RRGGBB 格式')
    return value.toUpperCase()
  }
  if(input.series!==undefined&&!Array.isArray(input.series))throw Error('分类色必须是色值列表')
  const name=typeof input.name==='string'?input.name.trim().slice(0,50):''
  return {name:name||'自定义配色',...Object.fromEntries(Object.keys(colorRoles).map(k=>[k,hex(input[k])])),series:(input.series||[]).map(hex)}
}
export function themeFor(opt){
  const id=opt.theme??'editorial'
  if(id==='custom')return validPalette(opt.palette)
  if(typeof id!=='string'||!Object.hasOwn(themes,id))throw Error('未知配色方案')
  return themes[id]
}
export function paletteWarnings(t){
  const weak=['ink','muted','accent','second'].filter(k=>contrast(t[k],t.paper)<4.5)
  const warnings=[]
  if(weak.length)warnings.push(weak.map(k=>colorRoles[k]).join('、')+'与背景对比不足 4.5∶1。')
  if(contrast(t.ink,t.soft)<4.5)warnings.push('正文与浅色块对比偏低。')
  const same=(a,b)=>[1,3,5].reduce((v,i)=>v+(parseInt(a.slice(i,i+2),16)-parseInt(b.slice(i,i+2),16))**2,0)<900
  if(same(t.accent,t.second))warnings.push('主辅色过于接近，请检查系列区分。')
  if(t.series?.some(c=>contrast(c,t.paper)<3))warnings.push('部分类别色与背景对比不足 3∶1。')
  if(t.series&&new Set(t.series).size!==t.series.length)warnings.push('分类色有重复。')
  return warnings
}
export function readableColor(color,paper,ratio=4.5){
  if(contrast(color,paper)>=ratio)return color
  const target=contrast('#000000',paper)>contrast('#FFFFFF',paper)?'#000000':'#FFFFFF'
  for(let step=1;step<=100;step++){
    const v=blend(color,target,step/100)
    if(contrast(v,paper)>=ratio)return v.toUpperCase()
  }
  return target
}
export function improvePalette(input,hold=new Set()){
  const t=validPalette(input)
  for(const k of ['ink','muted','accent','second'])if(!hold.has(k))t[k]=readableColor(t[k],t.paper)
  if(!hold.has('soft')&&contrast(t.ink,t.soft)<4.5&&contrast(t.ink,t.paper)>=4.5){
    for(let i=1;i<=100;i++){
      const candidate=blend(t.soft,t.paper,i/100)
      if(contrast(t.ink,candidate)>=4.5){t.soft=candidate;break}
    }
  }
  if(!hold.has('series'))t.series=t.series.map(c=>readableColor(c,t.paper,3))
  return validPalette(t)
}
export function wheelColor(h,s,l){
  const wave=n=>{
    const k=(n+h/30)%12
    const a=s*Math.min(l,1-l)
    return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')
  }
  return ('#'+[0,8,4].map(wave).join('')).toUpperCase()
}
export function newPalette(base,hold=new Set(),scheme='free',random=Math.random){
  const t=validPalette(base)
  let h=random()*360
  if(hold.has('accent')){
    const [r,g,b]=t.accent.slice(1).match(/../g).map(v=>parseInt(v,16))
    const max=Math.max(r,g,b),delta=max-Math.min(r,g,b)
    if(delta)h=(360+60*(max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta))%360
  }
  const diff=({near:40,pair:180,triad:120})[scheme]??(50+random()*250)
  const dark=random()<.32
  if(!hold.has('paper'))t.paper=wheelColor(h,.12+random()*.3,dark?.06+random()*.11:.92+random()*.08)
  const light=contrast('#000000',t.paper)>contrast('#FFFFFF',t.paper)
  const next={
    ink:wheelColor(h,.22,light?.12:.94),muted:wheelColor(h,.16,light?.36:.72),
    accent:wheelColor(h,.58+random()*.32,light?.38:.70),
    second:wheelColor(h+diff,.52+random()*.4,light?.38:.68)
  }
  for(const k of Object.keys(next))if(!hold.has(k))t[k]=next[k]
  if(!hold.has('line'))t.line=blend(t.paper,t.ink,.24)
  if(!hold.has('soft'))t.soft=blend(t.paper,t.accent,.12)
  if(!hold.has('series')){
    const count=scheme==='triad'?Math.max(3,t.series.length):t.series.length
    t.series=Array.from({length:count},(_,i)=>{
      if(i===0)return t.accent
      if(i===1)return t.second
      const offset=scheme==='triad'?120*(i%3):scheme==='pair'?180*(i%2):scheme==='near'?35*Math.sin(i):137.508*i
      return wheelColor(h+offset,.50+random()*.40,light?.30+random()*.19:.52+random()*.26)
    })
  }
  return improvePalette(t,hold)
}
