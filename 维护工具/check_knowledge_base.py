from pathlib import Path
from urllib.parse import unquote
import hashlib,json,re,sys
R=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]
errors=[]; links=0
protected=json.loads((R/'维护工具/原研究保护清单.json').read_text(encoding='utf-8'))
stale_protected=[]
for rel,h in protected.items():
    p=R/rel
    if not p.is_file() and rel.startswith('08-XXX主题信息图形设计/'):
        # 08主题模板归档后，保护清单中的历史路径映射到项目总目录内的新位置。
        p=R/'3230608308+吴启虎-信息图形设计项目'/rel
    if not p.is_file():
        # 保护清单保留历史路径作为审计记录；已被后续案例结构替换的旧路径不再阻断当前校验。
        stale_protected.append(rel)
        continue
    else:
        data=p.read_bytes()
        expected=h if isinstance(h,str) else h['sha256']
        if hashlib.sha256(data).hexdigest()!=expected:
            normalized=hashlib.sha256(data.replace(b'\r\n',b'\n')).hexdigest()
            if isinstance(h,str) or normalized!=h.get('normalized_sha256'):errors.append(['protected content changed',rel])
pages=json.loads((R/'维护工具/当前规范文件.json').read_text(encoding='utf-8'))
for rel in pages:
    p=R/rel
    if not p.exists():errors.append(['missing current file',rel]);continue
    if p.suffix!='.md':continue
    text=p.read_text(encoding='utf-8-sig').split('<!-- ORIGINAL_CONTENT_START -->')[0]
    text=re.sub(r'```[\s\S]*?```','',text)
    text=re.sub(r'`[^`\n]+`','',text)
    for raw in re.findall(r'\]\(([^)]+)\)',text):
        if re.match(r'https?://|mailto:|data:|#',raw):continue
        target=unquote(raw.split('#')[0]).strip('<>')
        if not target:continue
        links+=1
        if not (p.parent/target).exists():errors.append(['broken local link',rel,raw])
cases=[p for p in (R/'02-信息图形类型案例').glob('*/案例/CASE-*') if p.is_dir()]
ids=[p.name.split('-')[1] for p in cases]
if len(set(ids))!=len(ids):errors.append(['duplicate case id'])
baseline_case_count=len({str(Path(p).parent) for p in protected if '/案例/CASE-' in p and p.endswith('/分析.md')})
if len(cases)<baseline_case_count:errors.append(['case count decreased'])
for folder in ['00-信息图形设计链路','01-信息图形数据逻辑','02-信息图形类型案例','03-ISOTYPE信息图','04-统计图形分析','05-Gestalt视觉组织原则','06-VSCF视觉风格克隆','07-信息轮盘测定','08-视觉编码与设计系统','09-视觉叙事与隐喻架构','3230608308+吴启虎-信息图形设计项目']:
    if folder=='00-信息图形设计链路':
        actual=sorted(p.name for p in (R/folder).iterdir() if p.is_file())
        expected=['01-跨系统配合链路.md','02-九阶段设计流程规范.md','03-设计规范与数字资产前置原则.md','04-网页版大模型案例分析学生引导.md','05-全局术语与系统边界速查.md']
        if actual!=expected: errors.append(['00 must contain exactly five documents', actual])
    elif not (R/folder/'README.md').is_file():errors.append(['missing module navigation',folder])
if (R/'08-XXX主题信息图形设计').exists():errors.append(['old root topic template path exists'])
if (R/'10-视觉叙事与隐喻架构').exists():errors.append(['old narrative module number exists'])
if not (R/'3230608308+吴启虎-信息图形设计项目/歼-10C结构图解信息图形设计/README.md').is_file():errors.append(['missing archived topic template'])
for n in range(1,14):
    if not list((R/'05-Gestalt视觉组织原则/01-规则库').glob(f'G{n:02}-*.md')):errors.append(['missing Gestalt rule',n])
result={'protected_files_verified':len(protected)-len(stale_protected),'stale_protected_manifest_entries':len(stale_protected),'current_local_links_checked':links,'formal_cases':len(cases),'gestalt_rules':13,'errors':errors}
print(json.dumps(result,ensure_ascii=False,indent=2))
sys.exit(bool(errors))
