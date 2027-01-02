"""Renders one wired vehicle body from the side and checks its silhouette against its reference sheet.

    BLENDER=/path/to/blender python tools/check_body.py wysh [--no-render] [--diff] [--save]
    BLENDER=/path/to/blender python tools/check_body.py --all --save

tools/silhouette_crops.json says, for each body: the GLB to render, the reference sheet, the side view's crop on that
sheet (x,y,w,h), the colour tolerance for the sheet, and the facing that scored best last time. The render is
models/render_side.py (a transparent side silhouette fitted to the body). The checker tries both facings and keeps the
better one; --save writes the scores and the chosen facing back into the table.

Needs Blender (the BLENDER environment variable, or `blender` on PATH) and the vehicle sheets, which are not in git.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import silhouette_check as sc  # noqa: E402

TABLE = ROOT / "tools" / "silhouette_crops.json"
REQUIRED = ("glb", "sheet", "crop")


def load_table(path: Path = TABLE) -> dict:
    table = json.loads(path.read_text(encoding="utf-8"))
    for body, entry in table.items():
        missing = [key for key in REQUIRED if entry.get(key) is None]
        if missing:
            raise SystemExit(f"{body}: crop table entry lacks {', '.join(missing)}")
    return table


def save_table(table: dict, path: Path = TABLE) -> None:
    path.write_text(json.dumps(table, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def glb_path(name: str) -> Path:
    world = ROOT / "node_modules" / "@thebooleanjulian" / "world" / "public" / "models" / f"{name}.glb"
    if not world.exists():
        raise SystemExit(f"{world} is missing: run npm install and npm run world:assets first")
    return world


def render(glb: Path, out_png: Path) -> None:
    blender = os.environ.get("BLENDER") or shutil.which("blender")
    if not blender:
        raise SystemExit("Blender not found: set the BLENDER environment variable to its executable")
    script = ROOT / "models" / "render_side.py"
    subprocess.run([blender, "--background", "--factory-startup", "--python", str(script), "--", str(glb), str(out_png)],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not out_png.exists():
        raise SystemExit(f"Blender wrote no picture for {out_png.stem}")


def check(entry: dict, sheets: Path, render_png: Path, diff_png: Path | None = None) -> dict:
    """Scores the render against the reference, facing both ways, and keeps the better facing."""
    reference = sc.silhouette(sc.load(str(sheets / entry["sheet"]), tuple(entry["crop"])), entry.get("tolerance", 24))
    render_mask = sc.silhouette(sc.load(str(render_png), None))
    best = None
    for flip in (False, True):
        ref = reference[:, ::-1].copy() if flip else reference
        moved, scale = sc.align(ref, render_mask)
        result = sc.overlap(ref, moved)
        if best is None or result["iou"] > best[0]["iou"]:
            best = (result, moved, scale, flip, ref)
    result, moved, scale, flip, ref = best
    if diff_png:
        sc.cv2.imwrite(str(diff_png), sc.diff_picture(ref, moved))
    return {"iou": round(result["iou"], 4), "scale": round(scale, 4), "flip": flip,
            "only_reference_px": result["only_reference_px"], "only_render_px": result["only_render_px"]}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("body", nargs="?", help="body id, for example wysh")
    parser.add_argument("--all", action="store_true", help="every body in the table")
    parser.add_argument("--no-render", action="store_true", help="reuse the last render of each body")
    parser.add_argument("--diff", action="store_true", help="also write the diff picture")
    parser.add_argument("--save", action="store_true", help="write scores and facing back into the table")
    parser.add_argument("--sheets", default=str(ROOT / "vehicle-sheets"), help="folder of reference sheets")
    parser.add_argument("--out", default=str(Path(tempfile.gettempdir()) / "silhouette-check"), help="where renders go")
    args = parser.parse_args(argv)
    if not args.body and not args.all:
        parser.error("give a body id or --all")

    table = load_table()
    bodies = list(table) if args.all else [args.body]
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    results = {}
    for body in bodies:
        if body not in table:
            raise SystemExit(f"{body} is not in tools/silhouette_crops.json")
        entry = table[body]
        render_png = out / f"{body}.png"
        if not (args.no_render and render_png.exists()):
            render(glb_path(entry["glb"]), render_png)
        diff_png = out / f"{body}_diff.png" if args.diff else None
        result = check(entry, Path(args.sheets), render_png, diff_png)
        results[body] = result
        print(json.dumps({"body": body, **result}))
        if args.save:
            entry["iou"], entry["flip"] = result["iou"], result["flip"]
    if args.save:
        save_table(table)
    return 0


if __name__ == "__main__":
    sys.exit(main())
