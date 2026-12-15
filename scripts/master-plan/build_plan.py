"""Build the Eco Campus P01 exchange files in a new or empty directory."""

import argparse
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from export_data import export_data
from export_dxf import export_dxf
from export_pdf import export_pdf
from model import build_model
# Use the same standalone verifier as the repository checks.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "verification"))
from verify_plan import render_preview, verify


def build(out_dir: Path, render_png: bool = False):
    out = Path(out_dir).expanduser().absolute()
    if out.exists() and (not out.is_dir() or any(out.iterdir())):
        raise FileExistsError(f"Refusing to overwrite {out}. Choose a new or empty --out-dir.")
    out.parent.mkdir(parents=True, exist_ok=True)
    # Finish all exports and checks before publishing. An interrupted or failed
    # build should never put a passing report beside stale exchange files.
    with TemporaryDirectory(dir=out.parent, prefix=".ec-p01-") as temp:
        stage = Path(temp)
        plan = build_model()
        export_data(plan, stage)
        export_dxf(plan, stage)
        export_pdf(plan, stage)
        if render_png:
            with render_preview(stage / "EC-P01-Master-Plan.pdf") as preview:
                preview.save(stage / "EC-P01-Plan.png", dpi=(100, 100))
        report = verify(stage, require_png=render_png)
        log = stage / "EC-P01-Check-log.txt"
        log.write_text(str(report), encoding="utf-8", newline="\n")
        out.mkdir(exist_ok=True)
        if any(out.iterdir()):
            raise FileExistsError(f"Output directory changed during build: {out}")
        for file in sorted(stage.iterdir(), key=lambda f: (f == log, f.name)):
            # Exclusive creation avoids replacing a concurrent writer's files.
            with (out / file.name).open("xb") as f:
                f.write(file.read_bytes())
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("build/EC-P01"),
        help="Destination for exchange files (default build/EC-P01)",
    )
    parser.add_argument(
        "--render-png", action="store_true", help="Write and verify the 100 dpi preview of MP-01"
    )
    args = parser.parse_args()
    try:
        report = build(args.out_dir, args.render_png)
    except (OSError, ValueError) as err:
        parser.error(str(err))
    print(f"{len(report.checks)} checks passed. Saved to {args.out_dir.resolve()}")


if __name__ == "__main__":
    main()
