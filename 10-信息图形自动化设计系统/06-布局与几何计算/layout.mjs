export function measure(s){return Array.from(String(s)).reduce((n,c)=>n+(c.codePointAt(0)>255?1:/[WM@%]/.test(c)?.93:.61),0)}
export function fit(s,w){
  s=String(s).replace(/\s+/g,' ')
  if(measure(s)<=w)return s
  let out=''
  for(const c of s){if(measure(out+c)>w-1)break;out+=c}
  return out+'…'
}
export function scale(lo,hi,start,end){
  if(lo===hi)return ()=> (start+end)/2
  return v=>start+(v-lo)/(hi-lo)*(end-start)
}
export function fmt(n){
  if(n===0)return '0'
  if(Math.abs(n)>=1e6||Math.abs(n)<.001)return n.toExponential(2)
  return String(Number(n.toPrecision(6)))
}
// Binary partition by cumulative weight, then split along the longer edge.
export function partition(items,x,y,w,h){
  if(items.length===1)return [{item:items[0],x,y,w,h}]
  const total=items.reduce((s,d)=>s+d.v,0)
  let split=1,left=items[0].v
  while(split<items.length-1&&Math.abs(left+items[split].v-total/2)<Math.abs(left-total/2))left+=items[split++].v
  const a=items.slice(0,split),b=items.slice(split),f=left/total
  return w>h?[...partition(a,x,y,w*f,h),...partition(b,x+w*f,y,w*(1-f),h)]:
    [...partition(a,x,y,w,h*f),...partition(b,x,y+h*f,w,h*(1-f))]
}
