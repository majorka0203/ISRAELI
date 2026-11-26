#!/usr/bin/env python3
"""Paint cartoon clouds for the hero (assets/art/cloud-1..3.webp).

Each cloud is a union of round puffs with a flat bottom, in three flat tones: the blue
silhouette, then a pale and a white copy of it shrunk and shifted to the upper left, which
leaves a scalloped shadow along the lower edges. Edges are antialiased analytically, so the
clouds stay crisp when they fly at the camera.
The previous painterly generator is kept in _old/make-clouds-v2.py.
Run:  py -3 tools/make-clouds.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "assets" / "art"


def puffs(w, h, rng, n_base, n_top):
    base_y = h * 0.78
    out = []
    # bottom row: wide, overlapping puffs sitting on the base line (in front)
    for x in np.linspace(w * 0.16, w * 0.84, n_base):
        r = h * rng.uniform(0.2, 0.26)
        out.append((x + rng.uniform(-0.02, 0.02) * w, base_y - r * 0.62, r, 0.0))
    # upper puffs: big in the middle, smaller to the sides (behind the bottom row)
    for i in range(n_top):
        t = (i + 0.5) / n_top + rng.uniform(-0.04, 0.04)
        tall = np.sin(np.pi * np.clip(t, 0, 1)) ** 1.2
        r = h * (0.16 + 0.15 * tall) * rng.uniform(0.92, 1.08)
        x = w * (0.24 + 0.52 * t)
        y = base_y - h * (0.22 + 0.24 * tall) * rng.uniform(0.92, 1.04)
        out.append((x, y, r, -0.15))
    return out


def union_sd(xx, yy, discs, shrink, ox, oy):
    """Signed distance (px, > 0 inside) to a union of discs, each shrunk and shifted."""
    sd = np.full(xx.shape, -1e4, np.float32)
    for cx, cy, r, _ in discs:
        rr = r * shrink
        sd = np.maximum(sd, rr - np.hypot(xx - (cx + ox * r), yy - (cy + oy * r)))
    return sd


def paint(name, w, h, seed, n_base, n_top):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    discs = puffs(w, h, rng, n_base, n_top)
    floor = h * 0.80
    # base silhouette with a flat bottom, then two lighter layers shifted up-left:
    # what stays uncovered along the lower right edges reads as the shadow
    base = np.minimum(union_sd(xx, yy, discs, 1.0, 0, 0), floor - yy)
    mid = np.minimum(union_sd(xx, yy, discs, 0.94, -0.02, -0.08), base)
    hi = np.minimum(union_sd(xx, yy, discs, 0.84, -0.05, -0.2), base)
    a0, a1, a2 = (np.clip(x + 0.5, 0, 1)[..., None] for x in (base, mid, hi))

    shade = np.array([170, 189, 240], np.float32)
    midc = np.array([226, 234, 255], np.float32)
    lit = np.array([255, 255, 255], np.float32)
    col = shade + (midc - shade) * a1
    col = col + (lit - col) * a2
    # thin outline just inside the silhouette
    outline = np.clip(1 - np.abs(base - 2.4) / 1.7, 0, 1) * 0.5
    col = col + (np.array([120, 142, 214], np.float32) - col) * outline[..., None]

    rgba = np.dstack([np.clip(col, 0, 255), a0[..., 0] * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")
    bbox = img.getbbox()
    img = img.crop((max(0, bbox[0] - 3), max(0, bbox[1] - 3), min(w, bbox[2] + 3), min(h, bbox[3] + 3)))
    img.save(OUT / f"{name}.webp", "WEBP", quality=90, method=6, alpha_quality=95)
    print(name, img.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    paint("cloud-1", 2400, 1000, 4, 5, 4)
    paint("cloud-2", 2200, 950, 9, 4, 3)
    paint("cloud-3", 2600, 1000, 17, 6, 5)
