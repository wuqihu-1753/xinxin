import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {parse,prepare,esc} from '../01-数据语义识别/table.mjs'
import {chartTypes,suggest} from '../02-图形智能选型/choose.mjs'
import {themes,contrast} from '../04-视觉风格系统/themes.mjs'
import {board} from '../05-创意图形变体/compare.mjs'
import {partition} from '../06-布局与几何计算/layout.mjs'
import {render} from '../07-SVG生成系统/draw.mjs'
import {root,examples,outputs} from '../10-真实案例验证/build.mjs'
import {project} from '../11-三维模型与空间编码/model.mjs'
import {anatomy,layout} from '../13-解剖图与引线布局/leaders.mjs'

const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n?/g,'\n')
const catalog='../02-信息图形类型案例/'
const index=read(catalog+'案例索引.md'),tags=read(catalog+'00-类型标签总览.md')
const ledger=JSON.parse(read(catalog+'案例完整性台账.json'))
const counts=new Map()
assert.equal(ledger.length,new Set(ledger.map(r=>r.id)).size)
assert.equal(index.split('\n').filter(row=>row.startsWith('| CASE-')).length,ledger.length)
assert(read('../README.md').includes(ledger.length+'案实际索引'))
let records=0
for(const c of ledger){
  const dir='../'+c.path+'/'
  const rows=parse(read(dir+'02-基础数据集.csv')).rows
  assert.equal(rows.length,c.csv_rows,c.id+' 行数')
  assert.equal(index.split('\n').filter(s=>s.startsWith('| '+c.name+' | '+c.tag+' |')&&s.endsWith('| '+rows.length+' |')).length,1,c.id+' 索引')
  assert(read(dir+'07-Gestalt分析.md').length>60,c.id+' 分组分析缺失')
  if(c.v4_review?.includes('2026-12-26')){
    assert.equal(new Set(rows.map(r=>r[0])).size,rows.length)
    for(const row of rows)assert(fs.existsSync(path.join(root,dir,row.at(-1))),c.id+' 图面出处')
  }
  counts.set(c.tag,(counts.get(c.tag)||0)+1)
  records+=rows.length
}
assert.equal(counts.size,17)
for(const [tag,n] of counts)assert(tags.split('\n').some(s=>s.startsWith('| '+tag+' |')&&s.includes('| '+n+' |')),tag+' 分类数量')
console.log('案例、分类、图面记录',ledger.length,counts.size,records)
const quoted=parse('\uFEFF名称,金额\r\n"甲,乙",0\r\n"丙""丁\n二",2')
assert.deepEqual(quoted.rows,[['甲,乙','0'],['丙"丁\n二','2']])
assert.equal(parse('a\tb\nx\t1').rows[0][1],'1')
for(const s of ['a,a\n1,2','a,b\n"q,3','a,b\nx,2,3','a,b\nx','x,y\n','a,b\n4\0,3'])assert.throws(()=>parse(s))
const opt={kind:'bar',x:0,y:1,mode:'value'}
const rep=parse('a,b\nT,2\nT,3')
assert.throws(()=>render(rep,opt))
assert.equal(prepare(rep,{...opt,mode:'sum'}).points[0].v,5)
assert.deepEqual(prepare(rep,{...opt,mode:'count'}).points[0].refs,[0,1])
for(const x of ['','NaN','Infinity','10%','0xFF','1e15'])assert.throws(()=>render(parse('x,y\nA,'+x),opt))
assert.equal(suggest(parse('年份,金额\n2022,0\n2023,4')).kind,'line')
assert.equal(suggest(parse('编号,分组\n001,A\n002,B')).mode,'count')
assert.throws(()=>render(parse('x,y\nA,1.1'),{...opt,kind:'unit'}))
assert.throws(()=>render(parse('x,y\nA,-1'),{...opt,kind:'tile'}))
assert.throws(()=>render(parse('x,y\nA,0'),{...opt,kind:'ring'}))
assert.equal(esc('<x&>'),'&lt;x&amp;&gt;')
const bad=render(parse('x,y\n<script>,1'),{...opt,title:'</title><script>alert(1)</script>'})
assert(!bad.svg.includes('<script>'))
const sample=examples()
const table=parse('年份,读数,对照\n2000,1,2\n2003,2,6\n2008,3,4')
const heat=render(parse(sample.matrix.csv),sample.matrix.settings)
assert(heat.svg.includes('>—<')&&heat.svg.includes('>0<'))
const signed=render(parse(sample.change.csv),sample.change.settings)
assert.deepEqual(signed.domain,[-4.27,3.42])
const area=partition([{v:1},{v:2},{v:3}],0,0,500,600)
assert.deepEqual(area.map(q=>Math.round(q.w*q.h)),[50000,100000,150000])
let figures=0
for(const [theme,t] of Object.entries(themes)){
  for(const col of [t.ink,t.muted,t.accent,t.second])assert(contrast(col,t.paper)>=4.5,theme+' 文字对比度 '+col)
  for(const kind of Object.keys(chartTypes)){
    const o={...opt,other:2,kind,theme}
    const r=render(table,o)
    assert(!/NaN|Infinity|undefined/.test(r.svg))
    assert.equal(r.points.length,3)
    assert.equal((r.svg.match(/data-index="/g)||[]).length,3)
    assert.equal((board(table,o).match(/<svg /g)||[]).length,3)
    figures++
  }
}
console.log('图形 × 配色',figures)
const j=sample.j10c
assert.equal(j.labels.length,24)
assert.equal(new Set(j.labels.map(d=>d.no)).size,24)
const preview=anatomy(j.cloud,j.labels,j.settings)
assert.equal(preview.crossings,0)
assert.throws(()=>project({...j.cloud,groups:[j.cloud.groups[0],j.cloud.groups[0]]}))
for(let yaw=-180;yaw<180;yaw+=30)for(const pitch of [-60,0,37,60]){
  const {plan}=layout(project(j.cloud,yaw,pitch))
  assert.equal(plan.length,24)
  for(const d of plan){
    assert(d.ly>=139&&d.ly<=575&&d.x>=252&&d.x<=748&&d.y>=148&&d.y<=572)
    for(const q of plan)if(d!==q&&d.right===q.right)assert(Math.abs(d.ly-q.ly)>22)
  }
}
console.log('三维分组、图面编号、展示裁定与 48 组视角标签间距通过')
for(const [file,data] of Object.entries(outputs()))assert(read(file)===data,'构建产物过期，请运行 build.mjs 并提交 '+file)
console.log('离线 HTML 与 SVG 已同步')
