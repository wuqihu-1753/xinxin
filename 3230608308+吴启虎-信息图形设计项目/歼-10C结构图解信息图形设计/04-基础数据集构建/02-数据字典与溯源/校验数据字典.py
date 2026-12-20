"""只读检查项目字典和溯源索引；Python 3.9+，仅使用标准库。"""
import argparse
import collections
import csv
import datetime as dt
import hashlib
import json
import posixpath
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse
from xml.etree import ElementTree as ET
from zipfile import ZipFile

SCHEMAS = {
    '歼-10C字段字典.csv': 'table_id,field_name,source_header,source_column,semantic_type,storage_type,unit,definition,allowed_values,missing_rule,transformation',
    '记录溯源.csv': 'record_id,table_id,record_label,source_file,source_locator,source_id,original_confidence,review_status,display_status,reviewed_on',
    '来源登记.csv': 'source_id,source_type,title,publisher,uri,published_on,registered_on,checked_on,verification_status,license_status,scope_note,metadata_origin',
    '证据关联.csv': 'evidence_id,record_id,source_id,relation_role,evidence_locator,review_status,checked_on,note',
    '待核验问题.csv': 'issue_id,priority,table_id,source_locator,title,observation,next_action,status',
}
OPTIONAL = {
    '记录溯源.csv': {'original_confidence'},
    '来源登记.csv': {'published_on', 'checked_on'},
    '证据关联.csv': {'checked_on'},
    '待核验问题.csv': {'source_locator'},
}
NS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}


def xlsx_cells(path):
    """读取真实工作表名、共享字符串与内联字符串；不计算公式。"""
    with ZipFile(path) as z:
        shared = []
        if 'xl/sharedStrings.xml' in z.namelist():
            shared = [''.join(n.itertext()) for n in ET.fromstring(z.read('xl/sharedStrings.xml'))]
        rels = {n.attrib['Id']: n.attrib['Target'] for n in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
        result = {}
        for sheet in ET.fromstring(z.read('xl/workbook.xml')).findall('s:sheets/s:sheet', NS):
            rid = sheet.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']
            target = rels[rid]
            filename = target.lstrip('/') if target.startswith('/') else posixpath.normpath('xl/' + target)
            cells = {}
            for cell in ET.fromstring(z.read(filename)).findall('.//s:sheetData/s:row/s:c', NS):
                if cell.find('s:f', NS) is not None:
                    raise ValueError('原表出现公式，需另核公式和缓存值: ' + cell.attrib['r'])
                raw = cell.findtext('s:v', default='', namespaces=NS)
                if cell.attrib.get('t') == 's':
                    raw = shared[int(raw)]
                elif cell.attrib.get('t') == 'inlineStr':
                    raw = ''.join(n.text or '' for n in cell.findall('.//s:t', NS))
                cells[cell.attrib['r']] = raw
            result[sheet.attrib['name']] = cells
        return result


def validate(base):
    errors = []

    def check(condition, message):
        if not condition:
            errors.append(message)

    def date(value, label, required=False):
        if not value:
            check(not required, label + ': 缺少日期')
            return
        try:
            check(bool(re.fullmatch(r'\d{4}-\d{2}-\d{2}', value)), label + ': 日期格式错误')
            dt.date.fromisoformat(value)
        except ValueError:
            errors.append(label + ': 无效日期')

    def unique(rows, fields, label):
        keys = [tuple(r.get(f) for f in fields) for r in rows]
        check(len(keys) == len(set(keys)), label + ': 重复键 ' + '+'.join(fields))

    data = {}
    for name, schema in SCHEMAS.items():
        with (base / name).open(encoding='utf-8-sig', newline='') as f:
            reader = csv.DictReader(f)
            check(reader.fieldnames == schema.split(','), name + ': 表头不匹配')
            rows = list(reader)
        for i, row in enumerate(rows, 2):
            check(None not in row and all(v is not None for v in row.values()), f'{name}:{i}: 列数错误')
            for key in set(schema.split(',')) - OPTIONAL.get(name, set()):
                check(bool(row.get(key)), f'{name}:{i}: 必填字段缺失 {key}')
        data[name] = rows
    if errors:
        return {'errors': errors}

    fields = data['歼-10C字段字典.csv']
    records = data['记录溯源.csv']
    sources = data['来源登记.csv']
    evidence = data['证据关联.csv']
    issues = data['待核验问题.csv']
    unique(fields, ['table_id', 'field_name'], '字段字典')
    for rows, key in [(records, 'record_id'), (sources, 'source_id'), (evidence, 'evidence_id'), (issues, 'issue_id')]:
        unique(rows, [key], key)
    unique(records, ['source_file', 'source_locator'], '原行覆盖')
    source_map = {r['source_id']: r for r in sources}
    record_map = {r['record_id']: r for r in records}
    manifest = json.loads((base / '输入版本清单.json').read_text(encoding='utf-8'))
    date(manifest['registered_on'], '版本登记日期', True)
    tables = {t['table_id']: t for t in manifest['tables']}
    check(len(tables) == len(manifest['tables']), '版本清单逻辑表重复')
    inputs = {}
    for item in manifest['files']:
        path = base / item['path']
        check(path.is_file(), '输入文件缺失: ' + item['path'])
        if not path.is_file():
            continue
        check(hashlib.sha256(path.read_bytes()).hexdigest() == item['sha256'], '输入版本发生变化: ' + item['path'])
        if path.suffix == '.xlsx':
            inputs[item['path']] = xlsx_cells(path)
        else:
            with path.open(encoding='utf-8-sig', newline='') as f:
                inputs[item['path']] = list(csv.reader(f))

    expected_locations = set()
    for tid, table in tables.items():
        raw = inputs.get(table['source_file'])
        if raw is None:
            continue
        width = table['column_count']
        check(1 <= width <= 26, tid + ': 本版本仅支持A-Z列')
        if table['sheet']:
            check(table['sheet'] in raw, tid + ': 工作表缺失')
            if table['sheet'] not in raw:
                continue
            cells = raw[table['sheet']]
            headers = [(chr(65+i), cells.get(f'{chr(65+i)}{table["header_row"]}', '')) for i in range(width)]
        else:
            headers = [(str(i+1), h) for i, h in enumerate(raw[table['header_row']-1])]
        actual_headers = [(r['source_column'], r['source_header']) for r in fields if r['table_id'] == tid]
        check(actual_headers == headers, tid + ': 字典字段未完整对应原表头')
        subset = [r for r in records if r['table_id'] == tid]
        check(len(subset) == table['record_count'] == table['last_row']-table['first_row']+1, tid + ': 记录数量不符')
        for number in range(table['first_row'], table['last_row']+1):
            loc = f'{table["sheet"]}!A{number}:{chr(64+width)}{number}' if table['sheet'] else f'CSV record {number}'
            key = (table['source_file'], loc)
            expected_locations.add(key)
            matched = [r for r in subset if (r['source_file'], r['source_locator']) == key]
            check(len(matched) == 1, tid + ': 原行缺失或重复 ' + loc)
            if len(matched) != 1:
                continue
            row = matched[0]
            if table['sheet']:
                check(row['record_label'] == cells.get(f'B{number}', ''), row['record_id'] + ': 名称与原行不一致')
                check(row['source_id'] == 'SRC-001', row['record_id'] + ': 工作簿来源不一致')
                expected_confidence = cells.get(f'E{number}', '') if tid == 'parameter' else ''
                check(row['original_confidence'] == expected_confidence, row['record_id'] + ': 原可信度未保留')
            else:
                event = dict(zip((h for _, h in headers), raw[number-1]))
                check(row['record_id'] == event['event_id'] and row['record_label'] == event['event'] and row['source_id'] == event['source_id'], loc + ': 事件内容或主来源不一致')
                value, precision = event['event_date'], event['date_precision']
                check(precision in {'月', '日'}, loc + ': 日期精度错误')
                if precision == '月':
                    check(bool(re.fullmatch(r'\d{4}-\d{2}', value)), loc + ': 月精度格式错误')
                    date(value + '-01', loc)
                else:
                    date(value, loc, True)
                for field, role in [('source_id', 'primary'), ('corroborating_source_id', 'corroborating')]:
                    if event[field]:
                        check(any(e['record_id'] == row['record_id'] and e['source_id'] == event[field] and e['relation_role'] == role for e in evidence), loc + ': 事件来源关系缺失')
    actual_locations = {(r['source_file'], r['source_locator']) for r in records}
    check(actual_locations == expected_locations, '记录定位存在遗漏或多余项')
    for field in fields:
        check(field['table_id'] in tables, '字典存在未登记逻辑表')
        check(field['storage_type'] == 'string', '原始字段应保留为string')
    for source in sources:
        sid = source['source_id']
        check(bool(re.fullmatch(r'SRC-\d{3}', sid)), sid + ': 来源编号格式错误')
        check(source['verification_status'] in {'local_read', 'index_only', 'page_read'}, sid + ': 来源状态错误')
        check(source['license_status'] in {'unknown', 'permitted', 'restricted'}, sid + ': 许可状态错误')
        date(source['published_on'], sid)
        date(source['registered_on'], sid, True)
        date(source['checked_on'], sid, source['verification_status'] != 'index_only')
        if source['verification_status'] == 'index_only':
            check(not source['checked_on'], sid + ': 索引来源不应填写本轮读取日期')
        uri = source['uri']
        if urlparse(uri).scheme in {'http', 'https'}:
            check(bool(urlparse(uri).netloc), sid + ': URL格式错误')
            check(source['verification_status'] != 'local_read', sid + ': 网页来源错误标为本地读取')
        else:
            check((base / uri).is_file(), sid + ': 本地来源缺失')
        check((base / source['metadata_origin']).is_file(), sid + ': 元数据依据缺失')
    for e in evidence:
        eid = e['evidence_id']
        check(e['record_id'] in record_map and e['source_id'] in source_map, eid + ': 悬空外键')
        check(e['relation_role'] in {'primary', 'corroborating', 'contradicting'}, eid + ': 关系类型错误')
        check(e['review_status'] in {'inherited', 'checked', 'insufficient'}, eid + ': 证据状态错误')
        date(e['checked_on'], eid, e['review_status'] == 'checked')
        if e['review_status'] == 'inherited':
            check(not e['checked_on'], eid + ': 沿用关系不能填写本轮核验日期')
        if e['review_status'] == 'checked' and e['source_id'] in source_map:
            check(source_map[e['source_id']]['verification_status'] != 'index_only', eid + ': 未读来源不能标已检查证据')
    for r in records:
        rid = r['record_id']
        check(r['table_id'] in tables and r['source_id'] in source_map, rid + ': 悬空外键')
        check(r['review_status'] in {'unverified', 'verified', 'conflict', 'rejected'}, rid + ': 审核状态错误')
        check(r['display_status'] in {'hold', 'ready', 'exclude'}, rid + ': 展示状态错误')
        date(r['reviewed_on'], rid, True)
        if r['review_status'] == 'verified' or r['display_status'] == 'ready':
            check(any(e['record_id'] == rid and e['review_status'] == 'checked' and e['relation_role'] in {'primary', 'corroborating'} for e in evidence), rid + ': 缺少已检查的支持证据')
        if r['display_status'] == 'ready':
            check(r['review_status'] == 'verified', rid + ': 未核验不得上图')
            check(not any(i['priority'] == 'P0' and i['status'] != 'resolved' and i['table_id'] in {'all', r['table_id']} for i in issues), rid + ': 所属表仍有未解决P0问题，需人工细分问题范围')
    def read_rows(path):
        with path.open(encoding='utf-8-sig', newline='') as f:
            return list(csv.DictReader(f))

    entries = read_rows(base.parent / '01-规范化数据表' / '基础数据集.csv')
    index = {r['record_id']: r for r in entries}
    check(len(entries) == len(index) == len(records), '基础数据集数量或主键异常')
    scopes = {'S': '结构标注', 'G': '位置分组', 'P': '参数条目', 'E': '装备条目', 'EVT': '历史事件'}
    states = {'unverified': '待核', 'conflict': '口径冲突', 'verified': '事件已核', 'rejected': '驳回'}
    for r in records:
        rid = r['record_id']
        key = rid if rid.startswith('EVT-') else {'structure':'S', 'parameter':'P', 'equipment':'E', 'hardpoint_group':'G'}.get(r['table_id'], '?') + rid[-2:]
        item = index.get(key, {})
        scope = '全机属性' if key == 'S24' else scopes.get(item.get('kind'))
        check(item.get('object_scope') == scope and scope, key + ': 对象范围错误')
        check(item.get('review') == states.get(r['review_status']), key + ': 审核状态不同步')
        check(item.get('source_id') == r['source_id'], key + ': 来源错误')
    template = read_rows(base.parents[1] / '03-数据搜集' / '来源台账模板.csv')
    check(not any(row['source_id'] in source_map for row in template), '模板来源编号冲突')
    parts = read_rows(base / '复合字段拆分.csv')
    unique(parts, ['母记录','字段'], '拆分表')
    check(collections.Counter(r['母记录'] for r in parts) == {'P27':3,'P28':7,'P29':4}, '拆分项数量错误')
    param = tables['parameter']
    sheet = inputs[param['source_file']][param['sheet']]
    for part in parts:
        parent = part['母记录']
        cell = part['来源单元格']
        check(cell == 'C'+index.get(parent, {}).get('source_row',''), parent + ': 来源错位')
        check(bool(part['原表值']) and part['原表值'] in sheet.get(cell,''), parent + ': 未匹配原文')
        check(part['关系'] == {'总压比':'大于','涡轮旋转关系':'描述'}.get(part['字段'],'等于'), parent + ': 关系错误')
        check(part['状态']=='待核' and bool(part['单位']), parent + ': 状态或单位错误')
    decisions = read_rows(base / '口径裁定.csv')
    check(collections.Counter(x['record_id'] for x in decisions) == {'P01':2,'P07':2,'E08':1}, '裁定行缺失')
    check(all(not x['规范值'] for x in decisions), '未获支持的数值不得转入规范字段')
    unique(decisions, ['record_id', '规范字段'], '裁定项')
    events = read_rows(base / '已核事件摘录.csv')
    links_ok = {(x['record_id'], x['source_id'], x['evidence_id']) for x in evidence if x['review_status']=='checked'}
    check(len(events)==4 and {x['event_id'] for x in events}=={k for k in index if k.startswith('EVT-')}, '事件缺失或重复')
    for event in events:
        key = event['event_id']
        check((key,event['source_id'],event['evidence_id']) in links_ok, key + ': 缺证据')
        check(source_map.get(event['source_id'],{}).get('uri')==event['source_url'], key + ': 网址不符')
        check(index.get(key,{}).get('label') == event['event'], key + ': 事件不符')
    for issue in issues:
        check(issue['priority'] in {'P0', 'P1', 'P2'}, issue['issue_id'] + ': 优先级错误')
        check(issue['table_id'] in set(tables) | {'all'}, issue['issue_id'] + ': 逻辑表错误')
        check(issue['status'] in {'open', 'resolved', 'deferred'}, issue['issue_id'] + ': 问题状态错误')
    links = 0
    for path in base.glob('*.md'):
        text = re.sub(r'```[\s\S]*?```', '', path.read_text(encoding='utf-8-sig'))
        for target in re.findall(r'\]\(([^)]+)\)', text):
            if re.match(r'https?://|mailto:|#', target):
                continue
            links += 1
            check((path.parent / unquote(target.split('#')[0]).strip('<>')).exists(), path.name + ': 本地链接失效 ' + target)
    return {
        'dataset_version': manifest['dataset_version'],
        'field_count': len(fields), 'record_count': len(records), 'source_count': len(sources),
        'evidence_count': len(evidence), 'open_issues': sum(i['status'] == 'open' for i in issues),
        'records_by_table': dict(collections.Counter(r['table_id'] for r in records)),
        'records_by_review_status': dict(collections.Counter(r['review_status'] for r in records)),
        'local_links_checked': links, 'external_pages_checked': 0,
        'errors': errors,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, default=Path(__file__).resolve().parent)
    args = parser.parse_args()
    try:
        result = validate(args.directory.resolve())
    except (OSError, ValueError, KeyError, IndexError, ET.ParseError) as exc:
        result = {'errors': [f'输入无法完整读取: {type(exc).__name__}: {exc}']}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    sys.exit(1 if result['errors'] else 0)
