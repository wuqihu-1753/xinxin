"""Regression tests for the local VSCF collection. No edits to archived files."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from check_vscf_cases import (STYLE_LIBRARY, audit, check_png, check_profile,
                               check_task, decode, extra_fields, read, templates, validate_case)


def job(code):
    return json.loads(read(next(STYLE_LIBRARY.glob(code + "-*/*__prompt.json"))))


class ArchiveTests(unittest.TestCase):
    def test_collection(self):
        errors, notes = audit()
        self.assertFalse(errors, errors)
        self.assertTrue(any("SC-0001" in note and "not_reviewed" in note for note in notes))

    def test_duplicate_key(self):
        with self.assertRaises(ValueError):
            decode('{"style_id":"x","style_id":"y"}', "重复")

    def test_break_reference(self):
        profile = job("SC-0005")["style_profile"]
        profile["systems"]["color"]["observations"][0]["reference_id"] = "unknown"
        with self.assertRaises(ValueError):
            check_profile(profile)

    def test_semantic_field(self):
        doc = read(next(STYLE_LIBRARY.glob("SC-0003-*/解析与迁移.md")))
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "analysis.md"
            path.write_text(doc.replace("09 | 材质与肌理", "09 | 信息密度"), encoding="utf8")
            self.assertTrue(validate_case(path))

    def test_missing_extension(self):
        folder = next(STYLE_LIBRARY.glob("SC-0006-*"))
        ext = extra_fields(read(folder / "解析与迁移.md"))
        master = read(folder / "风格母版.md")
        with self.assertRaises(ValueError):
            templates(master.replace('"17":', '"18":', 1), "SC-0006", ext)

    def test_percentage(self):
        data = job("SC-0002")
        data["migration"]["theme"]["data"][0]["men_percent"] += 0.1
        profile = data["style_profile"]
        with self.assertRaises(ValueError):
            check_task(data, profile["style_id"], profile["style_version"])

    def test_truncated_image(self):
        with TemporaryDirectory() as tmp:
            png = Path(tmp) / "bad.png"
            png.write_bytes(next(STYLE_LIBRARY.glob("SC-0001-*/*.png")).read_bytes()[:46])
            with self.assertRaises(ValueError):
                check_png(png)


if __name__ == "__main__":
    unittest.main()
