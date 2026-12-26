export const themes={
  editorial:{name:'机稿红',paper:'#FFFCF7',ink:'#191F25',muted:'#565D64',line:'#DDDAD3',accent:'#AB2428',second:'#1D6172',soft:'#F1E9DE'},
  coast:{name:'海岸蓝',paper:'#F4FAFA',ink:'#102E3A',muted:'#425D65',line:'#C4D7DA',accent:'#006876',second:'#AD431C',soft:'#E1EEEF'},
  night:{name:'夜航',paper:'#152331',ink:'#F0F3ED',muted:'#BDCDD4',line:'#374B5F',accent:'#FF926D',second:'#76D6CB',soft:'#243648'},
  mono:{name:'黑白校样',paper:'#FFFFFF',ink:'#111111',muted:'#484848',line:'#D2D2D2',accent:'#191919',second:'#606060',soft:'#EEEEEE'}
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
