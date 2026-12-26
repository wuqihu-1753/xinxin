/**
 * All samples use the same count aggregation and the shared 10-module renderer.
 * The extra ink samples live wholly within the header's right-hand margin.
 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { parse, esc } from '../../10-信息图形自动化设计系统/01-数据语义识别/table.mjs'
import { contrast, vscfStyles as styles } from '../../10-信息图形自动化设计系统/04-视觉风格系统/themes.mjs'
import { render } from '../../10-信息图形自动化设计系统/07-SVG生成系统/draw.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const archives = join(here, '..', '03-风格库')
const ledger = join(here, '..', '..', '02-信息图形类型案例', '案例完整性台账.json')
const read = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')

export { styles }
export function renderWithStyle(id, table, options) {
  assert(Object.hasOwn(styles, id), '未知风格编号 ' + id)
  return render(table, { ...options, theme: id })
}

function profileFor(id) {
  const folder = join(archives, id + '-' + styles[id].name)
  const files = readdirSync(folder).filter(name => name.endsWith('.profile.json'))
  assert.equal(files.length, 1, id + ' 需要明确关联的档案版本')
  const json = JSON.parse(read(join(folder, files[0])))
  const profile = json.style_profile ?? json
  assert(profile.style_id && profile.style_version && profile.systems.color.locked[0].constraint, id)
  if (id === 'SC-0004') {
    for (const [key, source] of Object.entries({ paper: 'black', ink: 'white', accent: 'apricot', second: 'lime', spot: 'orange' })) {
      assert.equal(styles[id][key], profile.palette_approx[source], id + ' 请复核近似屏幕色 ' + source)
    }
  }
  return profile
}

function sampleMark(id) {
  const { ink, paper, soft, accent, spot, second } = styles[id]
  const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  switch (id) {
    case 'SC-0001':
      return '<path fill="' + soft + '" d="M5 8H88V22H72V38H49V53H19V32H5Z"/>' +
        seq(6, i => seq([3, 6, 4, 5, 4, 2][i], j =>
          '<circle cx="' + (14 + i * 13) + '" cy="' + (7 + 9 * j) + '" r="' + (3.3 - .31 * j) + '" fill="' + accent + '"/>')) +
        '<circle cx="93" cy="45" r="6" fill="' + spot + '"/>'
    case 'SC-0002':
      return '<path fill="' + accent + '" d="M0 22L26 0H98V26H0Z"/><path fill="' + spot + '" d="M0 29H98L72 55H0Z"/>' +
        seq(9, i => '<path stroke="' + paper + '" stroke-width="1.6" d="M' + (30+i*8) + ' 4l-13 17M' + (7+i*8) + ' 51l13-17"/>')
    case 'SC-0003':
      return seq(15, i => '<path fill="none" stroke="' + ink + '" stroke-width="' + (.6 + i*.065) +
        '" d="M0 ' + (24+i*2) + 'Q18 ' + (18+i*1.8) + ' 35 ' + (3+i*3) + 'T71 ' + (19+i*2) + 'L99 ' + (2+i*2.2) + '"/>')
    case 'SC-0004':
      return '<path d="M0 5L99 17 80 51 8 42Z" fill="#0887DE"/><circle cx="32" cy="25" r="25" fill="' + accent +
        '"/><ellipse cx="49" cy="27" rx="38" ry="17" fill="' + ink + '"/><circle cx="57" cy="27" r="15" fill="' +
        spot + '"/><circle cx="58" cy="27" r="8" fill="' + paper + '"/><circle cx="93" cy="8" r="5" fill="' + second + '"/>'
    case 'SC-0005':
      return '<path d="M0 0H99V55H0Z" fill="' + soft + '"/><path d="M0 0L96 0 39 55H0Z" fill="' + spot +
        '"/><path d="M99 9L99 55H17Z" fill="' + ink + '"/><circle cx="66" cy="21" r="11" fill="' + paper +
        '"/><circle cx="70" cy="21" r="7" fill="' + second + '"/>' +
        seq(44, i=>'<circle fill="' + ink + '" opacity=".52" cx="' + (i*13%50 + 3) + '" cy="' + ((i*i+3*i)%35+3) + '" r=".7"/>')
    case 'SC-0006':
      return '<path d="M0 51L31 3 60 51 79 16 99 51Z" fill="' + soft + '"/>' +
        seq(4, i => '<path d="M0 ' + (40+i*4) + 'Q24 ' + (6+i*4) + ' 43 ' + (27+i*4) + 'T99 ' + (15+i*4) +
          '" fill="none" stroke="' + accent + '" stroke-width="1.4"/>') +
        '<path fill="' + spot + '" d="M15 12h7v7h-7zM61 41h6v6h-6zM80 9h5v5h-5z"/>'
  }
}

function withHeader(id, svg, profile) {
  const t = styles[id]
  const subtitle = id + '　/　配色试样'
  const note = '配色试样，仅用于检查图表可读性。' + profile.style_id + ' v' + profile.style_version
  const right = '<g aria-hidden="true" text-anchor="end" fill="' + t.ink + '">' +
    '<text x="839" y="49" font-size="18" font-weight="650">' + esc(t.name) + '</text>' +
    '<text x="839" y="76" font-size="13" fill="' + t.muted + '">' + subtitle + '</text>' +
    '<g transform="translate(865 26)">' + sampleMark(id) + '</g></g>'
  // These are standalone, noninteractive figures; keep native SVG tooltips.
  return svg.replace(/<style>.*?<\/style>/, '')
    .replaceAll(' tabindex="0" role="button"', '')
    .replace('</desc>', () => ' · ' + esc(note) + '</desc>')
    .replace('</svg>', () => right + '</svg>\n')
}

export function build(check = false) {
  const cases = JSON.parse(read(ledger))
  assert(cases.length > 0 && cases.every(c => c.id && /^\d\d-.+/.test(c.tag)), '台账缺少有效编号或主标签')
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length, '案例编号重复')
  const rows = cases.map(c => [c.tag.split('-').slice(0,2).join(' '), c.id])
    .sort((a,b) => Number(a[0].slice(0,2)) - Number(b[0].slice(0,2)))
  const counts = new Map()
  for (const [name] of rows) counts.set(name, (counts.get(name) || 0) + 1)
  assert.equal(counts.size, 17, '主标签数变化，请确认分类方案')
  const table = parse('表现类型,案例编号\n' + rows.map(row => row.map(s => '"' + s.replaceAll('"','""') + '"').join(',')).join('\n'))
  const options = {
    kind: 'bar', x: 0, y: 1, mode: 'count', sort: true,
    title: cases.length + ' 个案例的主标签分布',
    source: '来源　02 案例完整性台账 · 每案只计一次，按数量降序，同值按标签编号排列'
  }
  const expected = [...counts.entries()].sort((a,b) => b[1] - a[1])
  const previews = new Map()
  let reference
  for (const [id,t] of Object.entries(styles)) {
    const profile = profileFor(id)
    const ratio = Math.min(...['ink','muted','accent','second'].map(k => contrast(t[k],t.paper)))
    assert(ratio >= 4.5, id + ' 文字或数据与底色对比不足')
    const chart = renderWithStyle(id, table, options)
    assert.deepEqual(chart.warnings, [])
    assert.deepEqual(chart.points.map(d => [d.label,d.v]), expected)
    assert.deepEqual(chart.domain, [0, expected[0][1]])
    const normalized = chart.svg.replace(/#[a-fA-F0-9]{6}/g,'#ink')
    reference ??= normalized
    assert.equal(normalized, reference, id + ' 的源图内容或几何有变化')
    const preview = withHeader(id, chart.svg, profile)
    assert(!/NaN|Infinity|undefined/.test(preview))
    assert.equal((preview.match(/class="mark"/g) || []).length, counts.size)
    const file = join(here,id+'.svg')
    if (check) assert(read(file) === preview, id + ' 文件与当前源数据或程序不一致')
    previews.set(file, preview)
    console.log(id, t.name, '最低前景对比度', ratio.toFixed(2))
  }
  if (!check) for (const [file, svg] of previews) writeFileSync(file, svg)
  console.log(check ? '已核对' : '已生成', previews.size, '个试样，', cases.length, '案，', counts.size, '个主标签。')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  assert(args.length === 0 || (args.length === 1 && args[0] === '--check'), '用法：node build.mjs [--check]')
  build(args.includes('--check'))
}
