"""Validate the mandatory reference evidence and rules in each VSCF case."""

import re
from pathlib import Path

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


def main() -> int:
    cases = sorted(path for path in STYLE_LIBRARY.glob("SC-*") if path.is_dir())
    if not cases:
        print("未找到 VSCF 案例")
        return 1
    errors = [
        f"{case.name}｜{error}"
        for case in cases
        for error in validate_case(case / "解析与迁移.md")
    ]
    if errors:
        print("\n".join(errors))
        return 1
    print(f"VSCF 校验通过：{len(cases)} 个案例均填写 13 项风格解析")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
