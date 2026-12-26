export const chartTypes={
  bar:'横条图',column:'柱状图',lollipop:'棒棒糖图',unit:'单位点阵',
  line:'折线图',scatter:'散点图',heat:'热力矩阵',pair:'双值对比',ring:'环形图',tile:'矩形树图'
}
export function suggest(table){
  const p=table.profile
  const time=p.findIndex(d=>d.time&&d.numeric&&!d.missing&&d.unique===table.rows.length)
  const quantitative=p.map((d,i)=>d.numeric&&!d.id&&!d.time&&!d.missing?i:-1).filter(i=>i>=0)
  const y=quantitative[0]??-1
  let x=p.findIndex((d,i)=>!d.id&&!d.numeric&&!d.missing&&i!==y)
  if(time>=0&&y>=0&&table.rows.length>=2&&table.rows.length<=80)
    return {x:time,y,kind:'line',mode:'value',reason:'发现互异的数值时间列，按实际间距展示变化。'}
  if(x<0&&quantitative.length>=2)
    return {x:quantitative[0],y:quantitative[1],kind:'scatter',mode:'value',reason:'两列连续数值可检视共同变化，相关不代表因果。'}
  if(x<0)x=Math.max(0,p.findIndex((d,i)=>i!==y))
  if(y<0||x===y||p[x].unique<table.rows.length)
    return {x,y:Math.max(y,0),kind:'bar',mode:'count',reason:'按类别数记录行，重复记录也计入，未擅自合并金额或比率。'}
  return {x,y,kind:'bar',mode:'value',reason:'每类对应一个数值，使用共同零线比较长短。'}
}
