"""Silhouette check: how far a render's outline matches a reference picture, and where it does not.

    python tools/silhouette_check.py reference.png render.png [--ref-crop x,y,w,h] [--render-crop x,y,w,h] [--diff diff.png]

Each picture is cut to its crop (if given) and turned into a silhouette: the background is the most common colour
along the picture's edge, or the alpha channel where there is one. Speckle is removed, and holes inside the outline
(such as glass) are filled. The render is then scaled and moved to fit the reference's bounding box, so size and
position are ignored. Prints the overlap (IoU) as JSON. With --diff it also writes a picture: grey where both are
solid, red only in the reference, blue only in the render.

Needs opencv-python and numpy (tools/requirements-silhouette.txt). Not part of `npm test`; see tests/test_silhouette_check.py.
"""
from __future__ import annotations

import argparse
import json
import sys

import cv2
import numpy as np

# A part smaller than this share of the largest part is speckle, not a wheel or a mirror.
MIN_PART_SHARE = 0.01


def parse_crop(text: str) -> tuple[int, int, int, int]:
    x, y, w, h = (int(v) for v in text.split(","))
    return x, y, w, h


def load(path: str, crop: tuple[int, int, int, int] | None) -> np.ndarray:
    img = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if img is None:
        raise SystemExit(f"cannot read {path}")
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    if crop:
        x, y, w, h = crop
        img = img[y:y + h, x:x + w]
    return img


def silhouette(img: np.ndarray, tolerance: int = 24) -> np.ndarray:
    """0 or 255 per pixel: 255 where the picture is solid."""
    if img.shape[2] == 4 and img[:, :, 3].min() < 255:
        mask = np.where(img[:, :, 3] >= 128, 255, 0).astype(np.uint8)
    else:
        bgr = img[:, :, :3]
        border = np.concatenate([bgr[0], bgr[-1], bgr[:, 0], bgr[:, -1]]).astype(np.int32)
        # Group colours in steps of 8 so that noise or a faint gradient still gives one background.
        keys = (border // 8) @ np.array([1024, 32, 1])
        background = border[keys == np.bincount(keys).argmax()].mean(axis=0)
        differs = np.abs(bgr.astype(np.int32) - background).max(axis=2)
        mask = np.where(differs > tolerance, 255, 0).astype(np.uint8)
    return clean(mask)


def clean(mask: np.ndarray) -> np.ndarray:
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    if count <= 1:
        return mask
    areas = stats[1:, cv2.CC_STAT_AREA]
    keep = np.flatnonzero(areas >= MIN_PART_SHARE * areas.max()) + 1
    kept = np.where(np.isin(labels, keep), 255, 0).astype(np.uint8)
    # Filling the outer outline also fills any hole inside it, such as the glass.
    contours, _ = cv2.findContours(kept, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    filled = np.zeros_like(kept)
    cv2.drawContours(filled, contours, -1, 255, thickness=cv2.FILLED)
    return filled


def align(reference: np.ndarray, render: np.ndarray) -> tuple[np.ndarray, float]:
    """Scales and moves the render's silhouette to fit the reference's bounding box."""
    rx, ry, rw, rh = cv2.boundingRect(reference)
    ux, uy, uw, uh = cv2.boundingRect(render)
    if min(rw, rh, uw, uh) == 0:
        raise SystemExit("one picture has no silhouette: check the crop and the background")
    scale = min(rw / uw, rh / uh)
    tx = rx + rw / 2 - scale * (ux + uw / 2)
    ty = ry + rh / 2 - scale * (uy + uh / 2)
    moved = cv2.warpAffine(render, np.float32([[scale, 0, tx], [0, scale, ty]]), reference.shape[::-1],
                           flags=cv2.INTER_NEAREST)
    return moved, scale


def overlap(reference: np.ndarray, render: np.ndarray) -> dict:
    a, b = reference > 0, render > 0
    both = int(np.count_nonzero(a & b))
    only_reference = int(np.count_nonzero(a & ~b))
    only_render = int(np.count_nonzero(~a & b))
    union = both + only_reference + only_render
    return {
        "iou": round(both / union, 4) if union else 1.0,
        "reference_px": int(a.sum()),
        "render_px": int(b.sum()),
        "only_reference_px": only_reference,
        "only_render_px": only_render,
    }


def diff_picture(reference: np.ndarray, render: np.ndarray) -> np.ndarray:
    """BGR picture: grey where both are solid, red only in the reference, blue only in the render, white elsewhere."""
    a, b = reference > 0, render > 0
    out = np.full((*reference.shape, 3), 255, np.uint8)
    out[a & b] = (150, 150, 150)
    out[a & ~b] = (60, 60, 220)
    out[~a & b] = (220, 90, 40)
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Silhouette overlap between a reference picture and a render.")
    parser.add_argument("reference")
    parser.add_argument("render")
    parser.add_argument("--ref-crop", type=parse_crop, help="x,y,w,h of the reference to use")
    parser.add_argument("--render-crop", type=parse_crop, help="x,y,w,h of the render to use")
    parser.add_argument("--ref-flip", action="store_true", help="mirror the reference left to right (when its car faces the other way)")
    parser.add_argument("--tolerance", type=int, default=24, help="colour difference that counts as solid")
    parser.add_argument("--diff", help="where to write the diff picture")
    args = parser.parse_args(argv)

    reference = silhouette(load(args.reference, args.ref_crop), args.tolerance)
    if args.ref_flip:
        reference = np.ascontiguousarray(reference[:, ::-1])
    render = silhouette(load(args.render, args.render_crop), args.tolerance)
    moved, scale = align(reference, render)
    result = overlap(reference, moved)
    result["scale"] = round(scale, 4)
    print(json.dumps(result))
    if args.diff:
        cv2.imwrite(args.diff, diff_picture(reference, moved))
    return 0


if __name__ == "__main__":
    sys.exit(main())
