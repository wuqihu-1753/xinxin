"""Offline checks for the VSCF source archive. Never modify the original files."""

import json
import math
import re
import struct
import zlib
from pathlib import Path
from urllib.parse import unquote

STYLE_LIBRARY = (
    Path(__file__).resolve().parents[1]
    / "06-VSCF视觉风格克隆"
    / "03-风格库"
)
REQUIRED_FIELDS = (
    "风格本体与立场", "色彩语法", "光线逻辑", "构图规则", "尺度关系",
    "造型与线质", "三级边缘控制", "完成度分配", "材质与肌理",
    "主体与场景规则", "信息密度", "视觉锚点", "视觉张力",
)
SECTION = "## 十三项风格解析（必填）"
PLACEHOLDER = re.compile(r"[-—–/]+|无|略|待填(?:写)?|待补(?:充)?|待定|同上|不适用|N/?A|TBD|TODO|[{}<>].+[{}<>]", re.IGNORECASE)


def validate_case(analysis: Path) -> list[str]:
    if not analysis.is_file():
        return ["缺少解析与迁移.md"]
    sections = re.split(r"(?m)(?=^## )", analysis.read_text(encoding="utf-8-sig"))
    matches = [s for s in sections if s.splitlines()[:1] == [SECTION]]
    if len(matches) != 1:
        return ["必须且只能有一个十三项风格解析小节"]

    rows = [
        [cell.strip() for cell in line.strip()[1:-1].split("|")]
        for line in matches[0].splitlines()
        if line.strip().startswith("|") and line.strip().endswith("|")
    ]
    if rows[:1] != [["编号", "字段", "参考图依据", "可复用规则"]]:
        return ["缺少规定的四列表头"]
    fields = rows[2:]
    expected = [f"{i:02}" for i in range(1, 14)]
    if [row[0] for row in fields if row] != expected:
        return ["基础字段须按顺序各填写一次 01–13"]
    errors = []
    for row, label in zip(fields, REQUIRED_FIELDS):
        if len(row) != 4 or row[1] != label:
            errors.append(f"{row[0]} 字段名称或列数有误，须填写「{label}」")
            continue
        for caption, value in zip(("参考图依据", "可复用规则"), row[2:]):
            content = value.strip("。！. `")
            if not content or PLACEHOLDER.fullmatch(content):
                errors.append(f"{row[0]} 缺少有效的{caption}")
    return errors


# Match by meaning. Legacy JSON lists density before texture and subject.
SYSTEMS = (
    "style_identity", "color", "lighting", "composition", "scale",
    "painting_language", "edges", "finish", "material_texture",
    "subject_design", "information_density", "visual_anchors", "tension",
)
EXTENSIONS = {"14": "版式与字体规范", "15": "图形符号几何约束", "16": "负向防跑偏禁令"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def filled(value):
    return (isinstance(value, str) and value.strip("。！. " + chr(96)).strip()
            and not PLACEHOLDER.fullmatch(value.strip()))


def read(path):
    return path.read_text(encoding="utf-8-sig")


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"JSON 键重复 {key}")
        result[key] = value
    return result


def decode(text, label):
    try:
        data = json.loads(text, object_pairs_hook=unique_keys)
    except ValueError as exc:
        raise ValueError(f"{label} 的 JSON 无法解析，{exc}") from exc
    require(isinstance(data, dict), f"{label} 须为 JSON 对象")
    return data


def section(md, heading):
    matches = [s for s in re.split(r"(?m)(?=^## )", md)
               if s.splitlines()[:1] == [heading]]
    require(len(matches) == 1, f"应有且仅有一个「{heading[3:]}」小节")
    return matches[0].split("\n", 1)[-1].strip()


def extra_fields(md):
    if "## 扩展字段（按需）" not in md:
        return []
    block = section(md, "## 扩展字段（按需）")
    rows = [[cell.strip() for cell in line.strip().strip("|").split("|")]
            for line in block.splitlines() if line.strip().startswith("|")]
    require(rows[:1] == [["编号", "扩展字段", "规则"]], "扩展项表头有误")
    codes = []
    for row in rows[2:]:
        require(len(row) == 3 and all(map(filled, row)), "扩展字段缺少有效的名称或规则")
        code, name, _ = row
        require(re.fullmatch(r"\d{2}", code) and int(code) >= 14 and code not in codes,
                f"扩展编号须从 14 起且不能重复，发现 {code}")
        require(EXTENSIONS.get(code, name) == name, f"扩展项 {code} 名称有误")
        codes.append(code)
    return codes


def templates(md, case_id, extensions):
    documents = []
    for version, language, slot in [(1, "中文", "{主题槽位}"), (2, "英文", "{subject_slot}")]:
        block = section(md, f"## 版本 {version}｜{language} JSON 结构化提示词")
        fence = chr(96) * 3
        values = re.findall(fence + r"json\s*(.*?)" + fence, block, re.S)
        require(len(values) == 1, f"{language}母版需要一个 JSON 代码块")
        doc = decode(values[0], f"{language}母版")
        require(doc.get("case_id") == case_id, f"{language}母版 case_id 不匹配")
        require(doc.get("theme") == slot and filled(doc.get("adaptive")),
                f"{language}母版缺少主题槽位或可变规则")
        expected = {f"{i:02}" for i in range(1, 14)} | set(extensions)
        rules = doc.get("locked")
        require(isinstance(rules, dict) and set(rules) == expected and all(map(filled, rules.values())),
                f"{language}母版的 locked 与解析中的基础项、扩展项不一致或缺少规则")
        documents.append(doc)
    zh, en = documents
    for key in ("style_id", "style_version"):
        require(filled(zh.get(key)) and zh[key] == en.get(key), f"中英文母版 {key} 不一致")
    require(re.fullmatch(r"[a-zA-Z0-9_.-]+", zh["style_id"]), "style_id 含非法文件名字符")
    require(re.fullmatch(r"\d+\.\d+\.\d+(?:[-+][\w.-]+)?", zh["style_version"]),
            "style_version 应使用主版本、次版本和补丁号")
    prose = section(md, "## 版本 3｜中文自然语言提示词")
    require("{主题槽位}" in prose and re.search("[一-龥]", prose.replace("{主题槽位}", "")),
            "中文自然语言母版缺少正文或主题槽位")
    return zh["style_id"], zh["style_version"]


def check_png(path):
    """Check the signature, framing, dimensions and checksums without Pillow."""
    data = path.read_bytes()
    require(data.startswith(b"\x89PNG\r\n\x1a\n"), f"{path.name} PNG 签名无效")
    offset = 8
    has_data = False
    while offset + 12 <= len(data):
        n, tag = struct.unpack_from(">I4s", data, offset)
        end = offset + 8 + n
        require(end + 4 <= len(data), f"{path.name} PNG 数据被截断")
        crc = struct.unpack_from(">I", data, end)[0]
        require(zlib.crc32(data[offset+4:end]) == crc, f"{path.name} PNG 校验码错误")
        if offset == 8:
            require(tag == b"IHDR" and n == 13 and min(struct.unpack_from(">II", data, 16)) > 0,
                    f"{path.name} PNG 头部或尺寸无效")
        if tag == b"IDAT" and n:
            has_data = True
        offset = end + 4
        if tag == b"IEND":
            require(n == 0 and offset == len(data) and has_data, f"{path.name} PNG 结构不完整")
            return
    raise ValueError(f"{path.name} PNG 缺少结尾")


def check_profile(profile):
    refs = set()
    for ref in profile["sources"]:
        key = ref["reference_id"]
        require(filled(key) and key not in refs and filled(ref["locator"]), "参考来源编号或定位无效")
        refs.add(key)
    require(refs, "档案未登记参考来源")
    rule_ids = set()
    for name in SYSTEMS:
        item = profile["systems"][name]
        for group in ("observations", "locked", "adaptive"):
            require(isinstance(item[group], list) and item[group], f"{name} 的 {group} 为空")
        for row in item["observations"]:
            require(row["reference_id"] in refs and filled(row["description"]),
                    f"{name} 缺少观察依据或引用未登记的来源")
        for row in item["locked"]:
            key = row["rule_id"]
            require(filled(key) and key not in rule_ids and filled(row["constraint"]),
                    f"{name} 的锁定规则重复或为空")
            rule_ids.add(key)
        for row in item["adaptive"]:
            require(all(filled(row[k]) for k in ("slot", "allowed", "boundary")),
                    f"{name} 的可变项须提供槽位、范围与边界")


def check_task(job, style_id, version):
    migration = job["migration"]
    ref = migration["base_style"]
    require(ref["style_id"] == style_id and ref["style_version"] == version,
            "迁移记录指向了不同风格或版本")
    require(filled(migration["migration_id"]) and filled(migration["theme"]["title"]),
            "缺少迁移编号或题名")
    prompt = job["compiled_prompt"]
    require(filled(prompt["zh"]) and isinstance(prompt["negative"], list)
            and prompt["negative"] and all(map(filled, prompt["negative"])), "生成任务缺少中文或负向提示")
    if style_id == "VSCF-ACADEMIC-STACK-001":
        # The original graphic has ten labelled columns. This cannot check painted heights.
        rows = migration["theme"]["data"]
        require(len(rows) == 10 and len({r["university"] for r in rows}) == 10,
                "堆叠图转录应包含十所不同高校")
        for row in rows:
            a, b = row["men_percent"], row["women_percent"]
            require(0 <= a <= 100 and 0 <= b <= 100 and math.isclose(a + b, 100, abs_tol=1e-8),
                    f"{row['university']} 的比例越界或合计不为 100%")


def links(md):
    return {unquote(match).removeprefix("./") for match in re.findall(r"\]\(([^)#]+)", md)}


def check_archive(folder, case_id, title, index_row):
    analysis = read(folder / "解析与迁移.md")
    master = read(folder / "风格母版.md")
    require(filled(read(folder / "参考图来源.md").partition("\n")[2]), "来源说明为空")
    for doc in (analysis, master):
        require(doc.startswith(f"# {case_id}｜{title}"), "文档标题与目录的编号、名称不符")
    require(index_row[1] == title, "索引名称与目录不符")
    indexed = links("|".join(index_row))
    for item in ("参考图来源.md", "解析与迁移.md", "风格母版.md"):
        require(f"{folder.name}/{item}" in indexed, f"索引未正确链接 {item}")
    extensions = extra_fields(analysis)
    require(set(extensions) == set(re.findall(r"(?<!\d)\d{2}(?!\d)", index_row[3])),
            "索引和解析登记的扩展编号不同")
    style_id, version = templates(master, case_id, extensions)
    profile_file = f"{style_id}__v{version}.profile.json"
    prompt_file = f"{style_id}__prompt.json"
    references = links(analysis)
    for item in ("参考图来源.md", profile_file, prompt_file):
        require(item in references, f"解析与迁移缺少对应链接 {item}")
    source = decode(read(folder / profile_file), profile_file)
    # SC-0005 preserves the original job envelope rather than a bare profile.
    profile = source.get("style_profile", source)
    require(profile["style_id"] == style_id and profile["style_version"] == version,
            "档案风格或版本与母版不一致")
    check_profile(profile)
    job = decode(read(folder / prompt_file), prompt_file)
    require(job["style_profile"] == profile, "任务内嵌档案与提取档案不一致")
    check_task(job, style_id, version)
    images = [name for name in references if name.lower().endswith(".png")]
    require(images, "解析缺少验证 PNG 链接")
    for name in images:
        require(Path(name).name == name, "请将验证图链接到案例目录内")
        check_png(folder / name)
    return style_id, job["validation"]["visual_review"]


def audit(library=STYLE_LIBRARY):
    """Return structural errors and review reminders separately."""
    errors, notes, indexed = [], [], {}
    try:
        index = read(library / "00-风格库索引.md")
    except OSError as exc:
        return [str(exc)], []
    for line in index.splitlines():
        if re.match(r"^\|\s*SC-\d+\s*\|", line):
            cells = [s.strip() for s in line.strip().strip("|").split("|")]
            if cells[0] in indexed:
                errors.append(f"索引编号重复 {cells[0]}")
            indexed[cells[0]] = cells
    seen, styles = set(), set()
    for folder in sorted(p for p in library.glob("SC-*") if p.is_dir()):
        case_id, title = folder.name[:7], folder.name[8:]
        if not re.fullmatch(r"SC-\d{4}-.+", folder.name):
            errors.append(f"目录命名有误 {folder.name}")
            continue
        if case_id in seen:
            errors.append(f"案例编号重复 {case_id}")
        seen.add(case_id)
        try:
            errors.extend(f"{case_id}｜{msg}" for msg in validate_case(folder / "解析与迁移.md"))
            require(case_id in indexed and len(indexed[case_id]) >= 7, "缺少完整的风格索引行")
            style, review = check_archive(folder, case_id, title, indexed[case_id])
            require(style not in styles, f"style_id 重复 {style}")
            styles.add(style)
            if review != "reviewed":
                notes.append(f"{case_id}｜历史 JSON 的 visual_review 为 {review}，未据此确认视觉验收")
        except (ValueError, KeyError, IndexError, TypeError, OSError, AttributeError) as exc:
            errors.append(f"{folder.name}｜{exc}")
    if not seen:
        errors.append("未找到 VSCF 案例")
    errors.extend(f"索引中 {code} 无对应目录" for code in sorted(indexed.keys() - seen))
    return errors, notes


def main() -> int:
    errors, notes = audit()
    for msg in notes:
        print(f"提示　{msg}")
    if errors:
        print("\n".join(errors))
        return 1
    count = sum(p.is_dir() for p in STYLE_LIBRARY.glob("SC-*"))
    print(f"VSCF 结构校验通过，{count} 个案例的 13 项解析、扩展、母版、档案、引用与 PNG 均已核对。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
