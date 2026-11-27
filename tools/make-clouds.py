#!/usr/bin/env python3
"""Paint the hero clouds (assets/art/cloud-1..3.webp) as engravings.

Each cloud is a pile of round puffs painted back to front. Every puff is a soft white
sphere lit from the upper right, engraved with concentric lines (faint on the lit side,
dense in shadow, cross-hatched where darkest), casts a contact shadow on the puffs behind
it and is outlined in navy, heavier on its shadow side. Puffs farther back are a shade
greyer; the base is flat and the whole silhouette gets a heavier contour.
Previous generator (flat three-tone): _old/make-clouds-v3.py, images in _old/clouds-v3/.
Run:  py -3 tools/make-clouds.py
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import zoom

OUT = Path(__file__).resolve().parent.parent / "assets" / "art"

LIGHT = np.array([0.45, -0.7, 0.55]); LIGHT /= np.linalg.norm(LIGHT)
WHITE = np.array([252, 253, 255], np.float32)
SHADE = np.array([150, 170, 210], np.float32)   # blue-grey shadow
NAVY = np.array([28, 44, 92], np.float32)       # ink: hatching and contours


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fbm(h, w, rng, base, octaves=3):
    """Smooth value noise in [-1, 1], features about `base` px."""
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        cell = max(4, base / 2 ** o)
        gh, gw = int(h / cell) + 3, int(w / cell) + 3
        g = rng.uniform(-1, 1, (gh, gw)).astype(np.float32)
        out += zoom(g, (h / (gh - 3), w / (gw - 3)), order=3)[:h, :w] * amp
        tot += amp; amp *= 0.5
    return out / tot


def layout(w, h, rng, n_base, n_top):
    """Puffs as (cx, cy, r) packed into a dome, in painting order: back (high) first, front (low) last."""
    base_y = h * 0.6
    j = lambda: rng.uniform(-0.015, 0.015) * w
    puffs = []
    for x in np.linspace(w * 0.12, w * 0.88, n_base * 2):                 # bottom row
        puffs.append((x + j(), base_y + rng.uniform(-0.02, 0.05) * h, h * rng.uniform(0.12, 0.21)))
    for x in np.linspace(w * 0.2, w * 0.8, n_top + 2):                    # middle row
        s = np.sin(np.pi * (x / w - 0.2) / 0.6)
        puffs.append((x + j(), base_y - h * 0.17 * (0.6 + 0.4 * s), h * rng.uniform(0.14, 0.19) * (0.8 + 0.3 * s)))
    for x in np.linspace(w * 0.32, w * 0.68, n_top):                      # crown
        s = np.sin(np.pi * (x / w - 0.32) / 0.36)
        puffs.append((x + j(), base_y - h * 0.35 * (0.7 + 0.3 * s), h * rng.uniform(0.15, 0.2) * (0.8 + 0.25 * s)))
    for _ in range(3):                                                    # shoulders
        x = w * rng.uniform(0.22, 0.78)
        puffs.append((x, base_y - h * rng.uniform(0.1, 0.26), h * rng.uniform(0.09, 0.14)))
    return sorted(puffs, key=lambda p: p[1])


def paint(name, w, h, seed, n_base, n_top, scale=0.8):
    rng = np.random.default_rng(seed)
    puffs = layout(w, h, rng, n_base, n_top)
    wob = fbm(h, w, rng, h * 0.04)
    col = np.zeros((h, w, 3), np.float32)
    alpha = np.zeros((h, w), np.float32)
    sil = np.full((h, w), -1e4, np.float32)                      # signed distance to the whole silhouette
    yy_all, xx_all = np.mgrid[0:h, 0:w].astype(np.float32)
    ink = h * 0.0045                                             # inner contour width, px

    deep = np.array([128, 150, 196], np.float32)                 # contact shadow between puffs
    n = len(puffs)
    for k, (cx, cy, r) in enumerate(puffs):
        depth = 1 - k / max(1, n - 1)                            # 1 = farthest back
        pad = r * 1.45 + 12
        x0, x1 = int(max(0, cx - pad)), int(min(w, cx + pad))
        y0, y1 = int(max(0, cy - pad)), int(min(h, cy + pad))
        xx, yy, wb = xx_all[y0:y1, x0:x1], yy_all[y0:y1, x0:x1], wob[y0:y1, x0:x1]
        dx, dy = (xx - cx) / r, (yy - cy) / r
        dist = np.hypot(dx, dy)
        sd = (1 - dist) * r + wb * r * 0.015
        a = smoothstep(-1.2, 1.2, sd)
        sil[y0:y1, x0:x1] = np.maximum(sil[y0:y1, x0:x1], sd)
        inv = 1 / np.maximum(dist, 1e-3)
        away = np.clip(0.35 - (dx * inv * LIGHT[0] + dy * inv * LIGHT[1]), 0, 1.35) / 1.35   # side turned from the sun

        # contact shadow cast on the puffs behind, mostly on the side away from the sun
        out = np.clip(-sd, 0, None)
        ao = np.exp(-out / (r * 0.22)) * (1 - a) * smoothstep(r * 0.45, r * 0.25, out) * (0.3 + 0.7 * away) * 0.8
        c = col[y0:y1, x0:x1]
        c += (deep - c) * (ao * alpha[y0:y1, x0:x1])[..., None]

        nz = np.sqrt(np.clip(1 - dist ** 2, 0, 1))
        light = np.clip((dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2] + 0.3) / 1.3, 0, 1)
        mass = np.clip(1.15 - (yy - h * 0.1) / (h * 0.75), 0, 1)       # whole cloud: lit top, shaded base
        light = (light * 0.75 + mass * 0.25) * (1 - 0.15 * depth)
        lit = WHITE + (SHADE - WHITE) * (0.12 * depth)
        pc = SHADE + (lit - SHADE) * smoothstep(0.12, 0.85, light)[..., None]

        # engraved arcs following the puff's edge: dense on its shadow side, none on the highlight
        rd = dist * r + wb * r * 0.01
        tri = np.abs(np.modf(rd / max(4.0, r * 0.03))[0] - 0.5) * 2
        weight = np.clip(smoothstep(0.5, 0.97, dist) * (0.25 + 0.75 * away) + smoothstep(0.55, 0.12, light) * 0.5, 0, 1)
        thr = 0.95 - 0.34 * weight
        line = smoothstep(thr - 0.05, thr + 0.05, tri) * weight
        pc += (NAVY - pc) * (line * 0.5)[..., None]
        # cross-hatching in the deepest shadow
        dg = (xx * 0.8 - yy * 0.6) / max(4.0, r * 0.05) + wb * 2
        tri2 = np.abs(np.modf(np.abs(dg))[0] - 0.5) * 2
        w2 = smoothstep(0.3, 0.08, light)
        pc += (NAVY - pc) * (smoothstep(0.78, 0.9, tri2) * w2 * 0.35)[..., None]

        # contour of this puff, heavier on its shadow side
        wid = ink * (0.7 + 1.1 * away)
        ol = smoothstep(wid + 1, wid - 1, sd) * a
        pc += (NAVY - pc) * (ol * 0.75)[..., None]

        ca = a[..., None]
        col[y0:y1, x0:x1] = c * (1 - ca) + pc * ca
        alpha[y0:y1, x0:x1] = alpha[y0:y1, x0:x1] * (1 - a) + a

    # flat, slightly wavy base like a real cumulus
    cut = h * 0.7 + wob * h * 0.004
    base = smoothstep(cut + 1.5, cut - 1.5, yy_all)
    alpha *= base
    sil = np.minimum(sil, cut - yy_all)
    # heavier contour around the whole cloud
    outer = smoothstep(ink * 2.2 + 1, ink * 2.2 - 1, sil) * alpha
    col += (NAVY - col) * outer[..., None]

    rgba = np.dstack([np.clip(col, 0, 255), np.clip(alpha, 0, 1) * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")
    bbox = img.getbbox()
    img = img.crop((max(0, bbox[0] - 3), max(0, bbox[1] - 3), min(w, bbox[2] + 3), min(h, bbox[3] + 3)))
    img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    img.save(OUT / f"{name}.webp", "WEBP", quality=86, method=6, alpha_quality=95)
    print(name, img.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    paint("cloud-1", 2600, 1100, 4, 5, 4)
    paint("cloud-2", 2400, 1000, 9, 4, 3)
    paint("cloud-3", 2900, 1100, 17, 6, 5)
