"""Build the local catalogue and workbench. All inputs live in the repository."""
import argparse
import base64
import html
import json
import re
import struct
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT.parent / "维护工具"))
from check_vscf_cases import audit, section, decode, read, require, SYSTEMS

LIB = ROOT / "03-风格库"
DATA = HERE / "案例导读.json"
CHART = "06-图表适配"
PLATE = HERE / "SC-0002-比例底稿.svg"
REVIEW = HERE / "SC-0002-比例核对.md"


def relative(path):
    return path.relative_to(ROOT).as_posix()


def encode(path):
    mime = "image/png" if path.suffix == ".png" else "image/svg+xml"
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def entries():
    errors, notes = audit()
    for note in notes:
        print(note)
    require(not errors, "\n".join(errors))
    guides = decode(read(DATA), DATA.name)
    cases = []
    for folder in sorted(p for p in LIB.glob("SC-*") if p.is_dir()):
        code, name = folder.name[:7], folder.name[8:]
        guide = guides.get(code, {})
        for key in "tag subject use phrase insight caveat replace chart next probe core coreEn".split():
            require(isinstance(guide.get(key), str) and guide[key].strip(), f"{code} 请补充导读 {key}")
        require(guide.get("palette") and all(re.fullmatch(r"#[0-9A-Fa-f]{6}", v)
                                               for v in guide["palette"]), code + " 请补充六位色值")
        doc = read(folder / "解析与迁移.md")
        master = read(folder / "风格母版.md")
        zh, en = [json.loads(block) for block in re.findall(chr(96)*3 + r"json\s*(.*?)" + chr(96)*3, master, re.S)]
        fields = []
        for line in doc.splitlines():
            if not re.match(r"^\|\s*\d{2}\s*\|", line):
                continue
            parts = [s.strip() for s in line.strip("|").split("|")]
            n = int(parts[0])
            if parts[0] not in zh["locked"]:
                continue
            fields.append(dict(code=parts[0], name=parts[1], evidence=parts[2] if n <= 13 else "",
                               rule=parts[-1], system=SYSTEMS[n-1] if n <= 13 else None))
        require(len(fields) == len(zh["locked"]), f"{code} 解析字段与母版行数不符")
        job_file = folder / (zh["style_id"] + "__prompt.json")
        task = json.loads(read(job_file))
        img = next(folder.glob("*验证-01.png"))
        width, height = struct.unpack(">II", img.read_bytes()[16:24])
        chart = ROOT / CHART / f"{code}.svg"
        docs = {k: relative(folder / k) for k in ["解析与迁移.md", "风格母版.md", "参考图来源.md",
            zh["style_id"] + "__v" + zh["style_version"] + ".profile.json", job_file.name]}
        if code == "SC-0002":
            docs[REVIEW.name] = relative(REVIEW)
        cases.append(dict(**guide, id=code, name=name, image=relative(img), w=width, h=height,
                          chartFile=relative(chart) if chart.is_file() else "", docs=docs,
                          status=task["validation"]["visual_review"], fields=fields, zh=zh, en=en,
                          natural=section(master, "## 版本 3｜中文自然语言提示词"),
                          source=read(folder / "参考图来源.md").split("\n", 1)[1].strip(),
                          plate=relative(PLATE) if code == "SC-0002" else ""))
    require(set(guides) == {c["id"] for c in cases}, "导读编号与档案目录不一致")
    return cases


def proportions(rows):
    # 500 coordinate units, one percentage point = 5. Text stays outside the bars.
    svg = ['''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="930" viewBox="0 0 1200 930" role="img" aria-labelledby="title desc">
<title id="title">西班牙十校教席性别构成 · 归档数值比例底稿</title>
<desc id="desc">每校对应一根等高柱，上段男性，下段女性。原统计年份与出处待核实，仅作几何核对。</desc>
<rect width="1200" height="930" fill="#fcfbf7"/>
<g fill="#211f2c" font-family="Arial, Microsoft YaHei, sans-serif">
<text x="52" y="51" font-size="15" letter-spacing="3" fill="#554e84">VSCF   /   SC-0002   +   GEOMETRY</text>
<text x="50" y="101" font-size="34" font-weight="bold">西班牙十校教席构成</text>
<text x="1146" y="98" text-anchor="end" font-size="17">按原任务百分比复绘　·　上段男性　/　下段女性</text>
<g font-size="14" fill="#66616c" text-anchor="end">''']
    for p in range(0, 101, 25):
        y = 150 + 5*p
        svg.append(f'<text x="74" y="{y+5}">{p}%</text><path stroke="#d8d4df" d="M85 {y}H1148"/>')
    svg.append('</g>')
    names = []
    for i, row in enumerate(rows):
        name = html.escape(row["university"])
        a, b = row["men_percent"], row["women_percent"]
        x = 98 + i*106
        boundary = 150 + a*5
        svg.append(f'''<g transform="translate({x} 0)" text-anchor="middle">
<title>{name} · {a:.2f}% / {b:.2f}%</title>
<rect width="82" y="150" height="{a*5:.3f}" fill="#4C4683"/>
<rect width="82" y="{boundary:.3f}" height="{b*5:.3f}" fill="#E0451B"/>
<text x="41" y="677" font-size="15">{i+1:02}</text>
<text x="41" y="706" font-size="18" fill="#4C4683" font-weight="bold">{a:.2f}%</text>
<text x="41" y="730" font-size="18" fill="#B43814" font-weight="bold">{b:.2f}%</text></g>''')
        names.append(f'<text x="{53+573*(i//5)}" y="{771+23*(i%5)}" font-size="15">{i+1:02}　{name}</text>')
    svg.extend(names)
    svg.append('''<path d="M52 884H1148" stroke="#ccc6c4"/><text x="52" y="911" font-size="15" fill="#605967">依据 SC-0002 生成任务中的十组数值。原统计年份与出处待核，此图仅供检查比例和排版。</text></g></svg>
''')
    return "\n".join(svg)


def report(cases):
    n = len(cases)
    ext = sum(len(c["fields"])-13 for c in cases)
    lines = ["# 风格克隆案例复盘", "", "[打开风格工作台](风格工作台.html) · [复用与验证方法](05-风格工作台/README.md) · [图表配色试样](06-图表适配/README.md)", "",
             f"首批六案各有一次单主题验证。当前共收录 {n} 套母版、{n*13} 项基础解析、{ext} 项扩展规则。每套含中文 JSON、英文 JSON 和中文自然语言。下图均为归档验证图，参考原件与授权情况见各案来源。", "",
             "## 从任务选风格", "", "| 案例 | 验证主题 | 适用场景 | 最先确认 |", "|---|---|---|---|"]
    for c in cases:
        lines.append(f"| {c['id']} {c['name']} | {c['subject']} | {c['use']} | {c['phrase']} |")
    lines.extend(["", "## 六案中反复出现的设计方法", "",
        "1. **先定阅读顺序。** 点阵用疏密引导，人物柱靠分界比较，动物地景靠远近两次观看，海报靠字号和色块，肖像靠眼口，群像靠分散的朱红。先写出观众第一眼和第二眼应该看到什么。",
        "2. **用结构容纳细节。** 条带、柱形、剪影、信息圆、几何色块和场景路径都先确定边界。拿掉墨晕、刻线和纸纹后，主体与信息仍要能读。",
        "3. **分开验证外观和内容。** 看起来像双色版画，并不能证明段高正确。先用原表计算边界。海报另核字稿，角色另核身份，长卷另核路线。",
        "4. **同一画法换一个真正不同的题材。** 下面的下一题均为待测建议。配色试样只检查图表应用，不能替代第二次克隆验证。", ""])
    for c in cases:
        doc = c["docs"]
        lines.extend([f"## {c['id']}　{c['name']}", "", f"**{c['phrase']}**　{c['insight']}", "",
                      f'<img src="{c["image"]}" alt="{c["subject"]}，归档验证图" height="380">', "",
                      f"- **验证题材**　{c['subject']}，{c['w']} × {c['h']} 像素。历史审核字段为 {c['status']}。",
                      f"- **复盘**　{c['caveat']}", f"- **换题时**　{c['replace']}",
                      f"- **用于信息图**　{c['chart']}", f"- **下一题建议**　{c['next']}。{c['probe']}", "",
                      " · ".join(f"[{k[:-3]}]({v})" for k, v in doc.items() if k.endswith(".md")) +
                      (f" · [比例底稿]({c['plate']})" if c["plate"] else "") +
                      (f" · [配色试样]({c['chartFile']})" if c["chartFile"] else ""), ""])
    return "\n".join(lines) + "\n"


def workbench(cases, portable=False):
    # file:// downloads are handled differently across browsers. Embed downloadable
    # evidence as text and chart assets as data URLs, even in the slim version.
    bundle = []
    for entry in cases:
        c = entry.copy()
        for k in ("image", "chartFile", "plate"):
            if c[k] and (portable or k != "image"):
                c[k] = encode(ROOT / c[k])
        c["docs"] = {name: read(ROOT / f) for name, f in c["docs"].items()}
        bundle.append(c)
    data = json.dumps(dict(cases=bundle), ensure_ascii=False, separators=(",", ":"))
    styles = ROOT.parent / "10-信息图形自动化设计系统" / "04-视觉风格系统"
    palette = re.sub(r"(?m)^export ", "", read(styles / "themes.mjs"))
    js = "'use strict';\n" + palette + "\n" + read(styles / "palette-ui.js") + "\n" + read(HERE / "app.js")
    css = read(HERE / "style.css") + "\n" + read(styles / "palette.css")
    return (read(HERE / "index.in.html").replace("/*STYLE*/", css)
            .replace("/*CODE*/", js).replace("/*DATA*/", data.replace("<", r"\u003c")))


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true")
    group.add_argument("--portable", type=Path, metavar="HTML")
    args = parser.parse_args()
    cases = entries()
    job = next(LIB.glob("SC-0002-*/*__prompt.json"))
    rows = json.loads(read(job))["migration"]["theme"]["data"]
    outputs = {PLATE: proportions(rows), ROOT / "风格克隆案例复盘.md": report(cases),
               ROOT / "风格工作台.html": workbench(cases)}
    if args.portable:
        require(args.portable.suffix.lower() == ".html" and not args.portable.resolve().is_relative_to(ROOT),
                "单文件版请放在模块目录之外，使用 .html 扩展名")
    for path, content in outputs.items():
        if args.check or args.portable:
            require(path.is_file() and read(path) == content, f"{path.name} 需要重新生成")
        else:
            path.write_text(content, encoding="utf8")
    if args.portable:
        args.portable.write_text(workbench(cases, True), encoding="utf8")
    print(f"工作台已{'校验' if args.check else '生成'}，共 {len(cases)} 案。")


if __name__ == "__main__":
    main()
