import {render} from '../07-SVG生成系统/draw.mjs'
import {themeFor} from '../04-视觉风格系统/themes.mjs'
import {esc} from '../01-数据语义识别/table.mjs'

export function variants(table,opt){
  const alternate={line:'scatter',scatter:'line',lollipop:'bar',bar:'lollipop',ring:'tile',tile:'ring',column:'bar',unit:'bar'}[opt.kind]
  const second={...opt,kind:alternate||opt.kind,theme:alternate?(opt.theme??'editorial'):(opt.theme==='coast'?'editorial':'coast')}
  const a=render(table,opt)
  const b=render(table,{...second,domain:a.domain})
  return {a,b,second}
}

export function board(table,opt){
  const {a,b}=variants(table,opt), t=themeFor(opt)
  const panel=(v,y)=>v.svg.replace('<svg ','<svg x="20" y="'+y+'" ')
  const h=a.height+b.height+120
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="'+h+'" viewBox="0 0 1040 '+h+'"><title>'+esc(opt.title||'同源对照')+'</title><rect width="100%" height="100%" fill="'+t.soft+'"/><g font-family="sans-serif" font-size="16" fill="'+t.ink+'"><text x="24" y="32">A  /  原方案</text><text x="24" y="'+(a.height+85)+'">B  /  同源变体</text></g>'+panel(a,44)+panel(b,a.height+100)+'</svg>'
}
