import fs from 'node:fs'
import {parse,need} from './01-数据语义识别/table.mjs'
import {suggest} from './02-图形智能选型/choose.mjs'
import {render} from './07-SVG生成系统/draw.mjs'
import {anatomy} from './13-解剖图与引线布局/leaders.mjs'
import {board} from './05-创意图形变体/compare.mjs'
import {examples} from './10-真实案例验证/build.mjs'
try{
  const [source,out,config]=process.argv.slice(2)
  need(source&&out&&/\.svg$/i.test(out),'用法：node studio.mjs 输入.csv 新文件.svg [设置.json]，或将输入改为工作台方案 JSON、@j10c、@case、@review、@biomass')
  const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')
  let doc=source.startsWith('@')?examples()[source.slice(1)]:/\.json$/i.test(source)?JSON.parse(read(source)):{csv:read(source)}
  need(doc,'样本名无效')
  if(doc.format==='xinxin.xyz8.v1')doc={cloud:doc}
  if(doc.model==='j10c')doc={...examples().j10c,settings:doc.settings}
  const data=doc.cloud?null:parse(doc.csv)
  const opt={...data&&suggest(data),...doc.settings,...config&&JSON.parse(read(config))}
  const output=data?render(data,opt):anatomy(doc.cloud,doc.labels,opt)
  const svg=data&&(opt.paired??doc.paired)?board(data,opt):output.svg
  fs.writeFileSync(out,svg+'\n',{flag:'wx'})
  console.log(JSON.stringify({output:out,marks:output.points.length,warnings:output.warnings},null,2))
}catch(e){console.error(e.message);process.exitCode=1}
