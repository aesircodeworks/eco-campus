"""Regression tests. All mutations are applied to private copies of a fresh build."""

import json
import shutil
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import ezdxf
from PIL import Image
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "master-plan"))
from build_plan import build
from export_pdf import load_fonts
from verify_plan import verify


class PlanTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = TemporaryDirectory()
        cls.addClassCleanup(root.cleanup)
        cls.baseline = Path(root.name) / "baseline"
        build(cls.baseline, True)

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name) / "review"
        shutil.copytree(self.baseline, self.folder)

    def mutate_pdf(self, index, old, new):
        path = self.folder / "EC-P01-Master-Plan.pdf"
        writer = PdfWriter(clone_from=path)
        pg = writer.pages[index]
        contents = pg.get_contents().get_data()
        self.assertIn(old, contents)
        replacement = DecodedStreamObject()
        replacement.set_data(contents.replace(old, new, 1))
        pg.replace_contents(replacement)
        writer.write(path)
        writer.close()

    def rejected(self, pattern):
        with self.assertRaisesRegex(ValueError, pattern):
            verify(self.folder, require_png=True)

    def test_forum_gap(self):
        self.mutate_pdf(2, b"342 225.85 m 427", b"352 225.85 m 427")
        self.rejected("MP-03 paving")

    def test_crown_box(self):
        self.mutate_pdf(2, b"162 280 80 35 re", b"162 279 80 36 re")
        self.rejected("MP-03 crown box")

    def test_table_cannot_mask_omitted_map_id(self):
        for i in (0, 1):
            with self.subTest(sheet=i + 1):
                name = "EC-P01-Master-Plan.pdf"
                shutil.copyfile(self.baseline / name, self.folder / name)
                # Leave the matching schedule entry in the right-hand panel.
                self.mutate_pdf(i, b"(B03) Tj", b"(XXX) Tj")
                self.rejected(f"MP-0{i + 1} missing map label B03")

    def test_scale_bar(self):
        self.mutate_pdf(0, b"29 19.45 20 2.55 re", b"29 19.45 19 2.55 re")
        self.rejected("MP-01 scale bar")

    def test_plan_span(self):
        self.mutate_pdf(1, b"29 35 360 320 re", b"29 35 359 320 re")
        self.rejected("MP-02 site boundary")

    def test_section_span(self):
        self.mutate_pdf(2, b"342 225 l 427 225 l\nS", b"342 225 l 426 225 l\nS")
        self.rejected("MP-03 ground profile")

    def test_cad_crown(self):
        path = self.folder / "EC-P01-Heights-3D.dxf"
        drawing = ezdxf.readfile(path)
        ring = drawing.modelspace().query('CIRCLE[layer=="L-TREE"]')[0]
        ring.dxf.center = (0, 0, 21.6)
        drawing.saveas(path)
        self.rejected("L-TREE rings")

    def test_reloaded_json(self):
        path = self.folder / "EC-P01-Geometry.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        data["tree"]["crown_base_z"] = 21.6
        path.write_text(json.dumps(data), encoding="utf-8")
        self.rejected("L-TREE rings")

    def test_reserve(self):
        path = self.folder / "EC-P01-Geometry.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        data["areas_m2"]["Landscape reserve"] -= 0.1
        path.write_text(json.dumps(data), encoding="utf-8")
        self.rejected("Polygonal landscape")

    def test_stale_png(self):
        path = self.folder / "EC-P01-Plan.png"
        with Image.open(path) as source:
            altered = source.copy()
        altered.putpixel((20, 20), (0, 0, 0))
        altered.save(path, dpi=(100, 100))
        self.rejected("PNG pixels")

    def test_refuses_overwrite(self):
        with self.assertRaises(FileExistsError):
            build(self.folder, True)

    def test_missing_font_fails(self):
        with (
            patch("export_pdf.FONTS", {"Bold": ("absent.ttf", "")}),
            self.assertRaisesRegex(ValueError, "bundled font"),
        ):
            load_fonts()

    def test_optional_preview(self):
        outputs = self.folder / "without-preview"
        report = build(outputs)
        self.assertFalse((outputs / "EC-P01-Plan.png").exists())
        self.assertIn("Preview omitted", str(report))
        with self.assertRaises(FileNotFoundError):
            verify(outputs, require_png=True)


if __name__ == "__main__":
    unittest.main()
