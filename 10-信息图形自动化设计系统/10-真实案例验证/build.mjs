import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {parse} from '../01-数据语义识别/table.mjs'
import {render} from '../07-SVG生成系统/draw.mjs'
import {anatomy} from '../13-解剖图与引线布局/leaders.mjs'

export const root=fileURLToPath(new URL('../',import.meta.url))
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n?/g,'\n')
const project='../3230608308+吴启虎-信息图形设计项目/歼-10C结构图解信息图形设计/'
const catalog='../02-信息图形类型案例/'
const data='04-基础数据集构建/'
const assets='08-设计实施/分项数字资产/数据轨资产/'
const encode=rows=>rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n')
const unique=(rows,i)=>{const ids=new Set(rows.map(r=>r[i]));assert(!ids.has('')&&ids.size===rows.length,'空白或重复主键');return ids}
const labelsByGroup=['机头罩','雷达阵面','机头光电','座舱盖','座舱','前机身舱段','前翼','进气道','机身局部','机身舱段','主翼','翼面','起落架','动力组件 A','动力组件 B','动力组件 C','动力组件 D','垂尾','尾部组件','机腹组件','尾设备舱','翼下组件','腹部组件','整机外形']
export function examples(){
  const cloud=JSON.parse(read('11-三维模型与空间编码/j10c.json'))
  const ledger=JSON.parse(read(catalog+'案例完整性台账.json'))
  const base=parse(read(project+data+'01-规范化数据表/基础数据集.csv')).rows
  const review=parse(read(project+data+'02-数据字典与溯源/展示裁定.csv')).rows
  const pos=parse(read(project+assets+'位置表.csv')).rows
  const ids=parse(read(project+'06-视觉编码/01-视觉编码矩阵/图面编号与原始结构ID对照.csv')).rows
  const leads=[...read(project+assets+'引线层.svg').matchAll(/id="lead_(\d+)"/g)].map(m=>m[1])
  assert.equal(base.length,88);assert.deepEqual(unique(base,0),unique(review,0))
  assert.equal(ids.length,24);assert.deepEqual(unique(ids,1),unique(pos,0))
  assert.deepEqual(unique(ids,0),unique(pos,1));assert.deepEqual(unique(ids,0),unique(leads.map(v=>[v]),0))
  assert.deepEqual(unique(ids,1),unique(cloud.groups.map(g=>['S'+g.id]),0))
  const labels=ids.map(([no,record])=>{
    const id=record.slice(1),row=review.find(r=>r[0]===record)
    assert.equal(row[1],'图'+no)
    assert.equal(base.find(r=>r[0]===record)[6],no)
    const loc=pos.find(r=>r[0]===record)
    assert.equal(loc[1],no)
    assert(+loc[2]>=0&&+loc[2]<=297&&+loc[3]>=0&&+loc[3]<=420)
    const detail=[record,row[3],row[4],row[6],row[5]?'来源键 '+row[5]:'','证据限制 · '+row[7]].filter(Boolean).join('　')
    return {id,no,name:labelsByGroup[+id-1],detail}
  })
  return {
    j10c:{name:'歼-10C · 三维拆解',cloud,labels,settings:{title:'歼-10C　结构索引',source:'吴启虎 · Blender 课程模型 / 图号沿用原稿，仅供示意，非实机测量'}},
    case:{name:'案例库 · 17 类分布',csv:encode([['类型','编号','标题'],...ledger.map(v=>[v.tag.split('-').slice(0,2).join(' '),v.id,v.name])]),settings:{title:'信息图形的 17 种表现类型',source:'02 案例完整性台账 · 按主表现标签计数，每案一次',kind:'bar',mode:'count',x:0,y:1,sort:true}},
    review:{name:'歼-10C · 证据类别',csv:encode([['证据类别','编号','展示决定'],...review.map(r=>[r[3],r[0],r[4]])]),settings:{title:'歼-10C　图注证据分布',source:'04 展示裁定 · 按原表记录计数，非独立事实数',kind:'unit',mode:'count',x:0,y:1,sort:true}},
    biomass:{name:'动物生物量 · 11 类读数',csv:read(catalog+'16-三维型-3D/案例/CASE-0071-动物生物量立方块比较/02-基础数据集.csv'),settings:{title:'动物生物量对照',source:'CASE-0071 · 图面转录值，原始统计口径待核',unit:'Gt C',kind:'lollipop',mode:'value',x:1,y:2}},
    change:{name:'地区对比 · 正负变化',csv:read(catalog+ledger.find(v=>v.id==='CASE-0027').path.split('/').slice(1).join('/')+'/02-基础数据集.csv'),settings:{title:'西班牙各区失业率环比变化',source:'CASE-0027 · 图 2.7 的 10 月标注，年份未注明',unit:'%',x:0,y:2,mode:'value',kind:'bar'}},
    example:{name:'示例 · 连续与双值',csv:'年份,方案甲,方案乙\n2018,16,34\n2019,27,25\n2021,22,38\n2022,45,40\n2023,37,30\n2024,59,49',settings:{title:'两组样本的变化',source:'教学演示 · 模拟数据',x:0,y:1,other:2,kind:'pair'}},
    matrix:{name:'示例 · 交叉矩阵',csv:'组别,轮次,读数\n甲,初稿,5\n甲,复核,8\n乙,初稿,0\n乙,复核,6\n丙,复核,9',settings:{title:'两次观察的记录',source:'教学演示 · 模拟数据，— 为缺失',x:0,y:2,other:1,kind:'heat'}}
  }
}

export function library(){
  const cases=JSON.parse(read(catalog+'案例完整性台账.json')).map(r=>({
    name:r.name,tag:r.tag,csv:read('../'+r.path+'/02-基础数据集.csv'),
    path:r.path+'/00-案例概览与原图来源.md',count:r.csv_rows
  })).sort((a,b)=>a.name.localeCompare(b.name,'en'))
  const mapping=read('../04-统计图形分析/RAWGraphs源码与风格研究/03-32种图表的机制与风格图谱.md')
  const raw=mapping.split('## B.')[0].split('\n').filter(s=>s.startsWith('| ')&&s.includes('`')).flatMap(s=>{
    const [,name,keys,rule]=s.split('|').map(v=>v.trim())
    return [...keys.matchAll(/`([a-zA-Z]+)`/g)].map(m=>({name:m[1],group:name.split('（')[0],rule:rule.replaceAll('**','')}))
  })
  assert.equal(raw.length,32)
  return {cases,raw}
}
export function outputs(){
  const samples=examples()
  const files=['01-数据语义识别/table.mjs','02-图形智能选型/choose.mjs','04-视觉风格系统/themes.mjs','04-视觉风格系统/palette-ui.js','06-布局与几何计算/layout.mjs','07-SVG生成系统/draw.mjs','05-创意图形变体/compare.mjs','11-三维模型与空间编码/model.mjs','13-解剖图与引线布局/leaders.mjs']
  const bundle=files.map(p=>read(p).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
  const code="'use strict';\n"+bundle+'\nconst samples='+JSON.stringify(samples).replaceAll('<','\\u003c')+';\nconst libraryData='+JSON.stringify(library()).replaceAll('<','\\u003c')+';\n'+read('09-动态与交互信息图形/app.js')
  const html=read('09-动态与交互信息图形/shell.html').replace('/*CSS*/',()=>read('09-动态与交互信息图形/studio.css')+'\n'+read('04-视觉风格系统/palette.css')).replace('/*BUNDLE*/',()=>code)
  const s=samples.j10c
  return {'图形工作台.html':html,'10-真实案例验证/结构预览.svg':anatomy(s.cloud,s.labels,s.settings).svg+'\n',
    '10-真实案例验证/证据分布.svg':render(parse(samples.review.csv),samples.review.settings).svg+'\n'}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  for(const [p,data] of Object.entries(outputs())){
    fs.writeFileSync(path.join(root,p),data)
    console.log('已构建',p,data.length)
  }
}
