"""
Draws the muscle maps the exercise figure wears: one for the front of the body,
one for the back.

    <Blender>/Contents/Resources/4.5/python/bin/python3.11 \
        scripts/figure-render/muscles.py --out <dir>

Blender's own Python, because it is the one here that has numpy.

A map is a flat picture laid over the resting body, right half only; the shader
mirrors it. Each muscle is two edges, both running from where the muscle starts
to where it attaches, in centimetres (sideways from the midline, up from the
floor), measured off the base mesh. The fibres are the lines in between, so they
follow the muscle without being drawn one by one.

Writes, for each side: `<side>-relief.png` (red: how far the muscle bulges,
green: fibre streaks, blue: inside any muscle) and `<side>-<muscle>.png`, the
shape of each muscle the app names.
"""

from __future__ import annotations

import argparse
import struct
import zlib
from pathlib import Path

import numpy as np

Edge = list[tuple[float, float]]

PX_PER_CM = 22
WIDTH_CM, HEIGHT_CM = 50, 175
FIBRES = 90
BULGE_CM = 1.5

# The app's muscle ids; `other` is drawn on the body but never lit.
# Later entries sit on top of earlier ones.
BACK: list[tuple[str, Edge, Edge]] = [
    ('lowerBack', [(0.4, 118), (0.4, 108), (0.4, 91)], [(1.8, 118), (4.4, 108), (6.6, 99), (4.6, 91.5)]),
    ('obliques', [(16, 107), (17.5, 102), (17.5, 95)], [(9.5, 101), (9.8, 98), (8.5, 95)]),
    ('other', [(6.4, 131), (13, 129.5), (20, 127.2)], [(7.8, 120.8), (13, 121.4), (17.5, 124), (20.3, 126.6)]),
    ('lats', [(1.6, 118.5), (8, 120.4), (14, 121.2), (19, 124.6)],
     [(6.9, 98.5), (11, 101.8), (16, 108), (18.6, 115), (20, 124.2)]),
    ('traps', [(0.3, 151.5), (2.6, 148.6), (5.4, 145.8), (10, 144.2), (18, 140.4)],
     [(0.3, 111.5), (2.3, 117.5), (4.4, 124.5), (6.8, 131.6)]),
    ('triceps', [(20.5, 126.5), (23.5, 119), (26, 112.5), (29.2, 107)],
     [(17, 124.5), (18, 117), (22.5, 110), (28.3, 105.5)]),
    ('triceps', [(26.6, 121), (30.5, 118), (32, 112.5), (30.8, 107.6)],
     [(20.9, 126.5), (23.9, 119), (26.4, 112.5), (29.6, 107)]),
    ('rearDelts', [(17.5, 138.9), (21.6, 134), (24.6, 128), (26.8, 120.8)],
     [(8.2, 132.4), (14, 129.7), (20, 127.4), (24.4, 123.4), (26.3, 120.8)]),
    ('sideDelts', [(18, 142), (26, 139), (30, 130), (28.5, 119.5)],
     [(17.8, 139), (22, 134), (25, 128), (27.1, 120.4)]),
    ('forearms', [(32, 113.5), (38, 105), (40.5, 98), (40.5, 89.5)],
     [(30.9, 108.6), (34.6, 102), (37.2, 96), (38.6, 89.5)]),
    ('forearms', [(30.6, 107.8), (34.3, 101.5), (36.9, 96), (38.3, 89.5)],
     [(29, 105.2), (31.4, 99.6), (34.3, 94.5), (37.2, 89)]),
    ('forearms', [(28.7, 105), (31.1, 99.5), (34, 94.4), (36.9, 88.8)],
     [(25, 107), (26, 99), (31.5, 92), (35.5, 88)]),
    ('adductors', [(3.4, 75.5), (5.8, 64), (7.2, 54)], [(-0.5, 77), (-0.5, 68), (3, 60), (6.4, 52)]),
    ('quads', [(18.6, 78), (22, 66), (21, 55), (19.4, 46)], [(16.6, 73.5), (17.6, 64), (17.6, 54), (18, 46)]),
    ('hamstrings', [(16.2, 74), (17.3, 64), (17.3, 54), (18.3, 43)],
     [(9.6, 76), (11.4, 64), (12.9, 54), (16.4, 43)]),
    ('hamstrings', [(9.2, 76), (11, 64), (12.5, 54), (11.6, 42)],
     [(3.6, 76), (6.1, 64), (7.4, 54), (8.8, 47), (9.8, 41)]),
    ('glutes', [(7.4, 96.5), (13, 96.5), (18, 92), (19.5, 82)], [(6.8, 94.8), (11.6, 91.4), (15.8, 86), (18, 80)]),
    ('glutes', [(6.4, 94.4), (11.3, 91), (15.6, 85.4), (18.6, 75.5)],
     [(0.5, 91.5), (0.5, 82), (2, 77), (7, 75.2), (12, 76), (16.6, 72.6)]),
    ('calves', [(10, 28), (12.5, 20), (16.3, 11)], [(22, 29), (21, 20), (18.4, 11)]),
    ('calves', [(15, 43.5), (15.4, 34), (16, 26.5)], [(10.4, 43), (7.5, 35), (8.8, 28.5), (13.5, 23.8)]),
    ('calves', [(18.6, 43.5), (23, 36), (23, 30.5), (18.6, 25)], [(15.4, 43.5), (15.8, 34), (16.4, 26.5)]),
]

FRONT: list[tuple[str, Edge, Edge]] = [
    ('traps', [(7.6, 145.5), (9, 145.1), (12, 144.5), (18, 141.5)], [(7.7, 143.4), (8.6, 141.8), (11, 140), (15.4, 139)]),
    ('other', [(4.6, 144.6), (3.4, 142), (1.2, 138.6)], [(2.8, 144.4), (1.8, 142), (0.5, 138.6)]),
    ('lats', [(17.4, 125), (15.8, 119), (14, 112), (14.6, 106.5)], [(21, 124), (20, 116), (18, 109), (17, 106.5)]),
    ('other', [(16.6, 122.4), (14.2, 119.4), (10.4, 117.6)], [(16.2, 113.4), (13, 111.6), (8.4, 111.8)]),
    ('obliques', [(6.8, 117.4), (7.1, 108), (6.9, 97), (3.6, 88.5)], [(16.4, 113), (18, 104), (18, 97), (11.5, 91.5)]),
    ('abs', [(0.35, 119.6), (0.35, 105), (0.35, 83)], [(5.6, 118), (6.5, 105), (6, 95), (1.6, 83)]),
    ('triceps', [(20, 126), (20.8, 119), (23.8, 112.5), (27.4, 107)], [(15.8, 124), (16, 118), (21, 110), (25.6, 105)]),
    ('biceps', [(25.6, 121), (28.8, 117), (30.2, 112), (29.8, 107.4)],
     [(20.4, 126.6), (21.2, 119), (24.2, 112.5), (28.4, 106.6)]),
    ('triceps', [(29, 121), (33, 116), (34.5, 110)], [(26.6, 120), (29.2, 117), (30.6, 112), (31, 108.4)]),
    ('chest', [(0.5, 136.2), (6, 137.2), (13, 135.4), (21, 130)],
     [(0.5, 121.8), (4, 118.8), (9, 117.9), (14, 119.6), (17.2, 124.6), (20.8, 128)]),
    ('frontDelts', [(14.6, 138.9), (19.8, 136.6), (23.4, 130.4), (26.8, 120.4)],
     [(11.8, 137), (16, 132), (20.8, 127), (25.4, 120.6)]),
    ('sideDelts', [(17, 142), (26, 139), (30, 130), (28.5, 119)],
     [(15, 139.1), (20.2, 136.7), (23.8, 130.4), (27.2, 120)]),
    ('forearms', [(31, 113), (37, 106), (41, 99), (41.5, 89)], [(29.4, 108), (32.4, 102), (35, 96), (37.8, 88.6)]),
    ('forearms', [(29.1, 107.8), (32.1, 102), (34.7, 96), (37.5, 88.6)],
     [(24.5, 107), (25.5, 100), (30.4, 93), (35, 87.6)]),
    ('adductors', [(7.2, 86), (8.4, 77), (8.6, 71), (6.4, 63)], [(2.6, 80), (-0.5, 74), (-0.5, 68), (3.8, 56)]),
    ('quads', [(9, 71.5), (10.1, 61), (11.6, 50.5), (11.6, 44.6)], [(6.6, 68), (5.4, 60), (5, 52), (8.2, 45.4)]),
    ('quads', [(13.6, 87), (22, 76), (22, 62), (18.8, 46)], [(10.4, 87), (14, 75), (15.2, 62), (15.4, 51), (16.8, 46)]),
    ('quads', [(10, 90), (13.7, 76), (14.9, 62), (14.8, 50.4)], [(8.2, 87), (8.9, 76), (10.4, 62), (12, 50.4)]),
    ('calves', [(12.8, 41), (13, 32), (14.6, 20)], [(9, 41), (8, 33), (11.6, 20)]),
    ('calves', [(20.4, 40), (20.6, 30), (19.2, 16)], [(22, 41), (24, 32), (21, 16)]),
    ('other', [(15.4, 40.4), (16.6, 28), (16.6, 12)], [(20.2, 40.4), (20.3, 28), (18.8, 12)]),
]

# The straps of tendon that break the abs into blocks.
AB_BREAKS_CM = (113.6, 107.6, 101.6)


def curve(edge: Edge, steps: int) -> np.ndarray:
    """A smooth line through an edge's points (Catmull-Rom), evenly stepped."""
    pts = np.array(edge, float)
    pts = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    t = np.linspace(0, 1, 60, endpoint=False)[:, None]
    fine = [0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t**2 + (3 * q - p - 3 * r + s) * t**3)
            for p, q, r, s in zip(pts, pts[1:], pts[2:], pts[3:])]
    line = np.vstack([*fine, pts[-2]])
    dist = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    at = np.linspace(0, dist[-1], steps)
    return np.column_stack([np.interp(at, dist, line[:, k]) for k in (0, 1)])


def blur(image: np.ndarray, sigma: float) -> np.ndarray:
    reach = int(3 * sigma) + 1
    kernel = np.exp(-0.5 * (np.arange(-reach, reach + 1) / sigma) ** 2)
    kernel /= kernel.sum()
    for axis in range(image.ndim):
        pad = [(reach, reach) if k == axis else (0, 0) for k in range(image.ndim)]
        wide = np.pad(image, pad, mode='edge')
        size = image.shape[axis]
        image = sum(w * np.take(wide, range(k, k + size), axis=axis) for k, w in enumerate(kernel))
    return image


def draw_side(muscles: list[tuple[str, Edge, Edge]], seed: int) -> tuple[np.ndarray, dict[str, np.ndarray]]:
    rng = np.random.default_rng(seed)
    w, h = WIDTH_CM * PX_PER_CM, HEIGHT_CM * PX_PER_CM
    height, fibre = np.zeros((h, w)), np.full((h, w), 0.5)
    drawn = np.zeros((h, w), bool)
    shapes: dict[str, np.ndarray] = {}

    for name, first, second in muscles:
        # Sample the muscle by how far along (rows) and across (columns) it is,
        # densely enough that every pixel it covers is hit.
        length = max(np.hypot(*np.diff(np.array(e), axis=0).T).sum() for e in (first, second))
        rows = int(length * PX_PER_CM * 1.8)
        a, b = curve(first, rows), curve(second, rows)
        width = np.hypot(*(b - a).T)
        cols = int(width.max() * PX_PER_CM * 1.8)
        across = np.linspace(0, 1, cols)
        along = np.linspace(0, 1, rows)[:, None]
        at = a[:, None] + (b - a)[:, None] * across[None, :, None]
        x = np.floor(at[..., 0] * PX_PER_CM).astype(int)
        y = np.floor((HEIGHT_CM - at[..., 1]) * PX_PER_CM).astype(int)
        ok = (x >= 0) & (x < w) & (y >= 0) & (y < h)

        edge_cm = np.minimum(np.minimum(across, 1 - across) * width[:, None],
                             np.minimum(along, 1 - along) * length)
        bulge = np.sqrt(1 - (1 - np.clip(edge_cm / BULGE_CM, 0, 1)) ** 2)
        if name == 'abs':
            gap = np.min([np.abs(at[..., 1] - z) for z in AB_BREAKS_CM], axis=0)
            bulge = bulge * np.clip(gap / 0.9, 0.05, 1) ** 0.5

        # Streaks: uneven bundles that run the muscle's length.
        tone = blur(rng.normal(size=FIBRES), 0.8) + 1.2 * blur(rng.normal(size=FIBRES), 3)
        tone = (tone - tone.min()) / np.ptp(tone)
        streak = np.interp(across * (FIBRES - 1), np.arange(FIBRES), tone)

        inside = np.zeros((h, w), bool)
        inside[y[ok], x[ok]] = True
        height[y[ok], x[ok]] = bulge[ok]
        fibre[y[ok], x[ok]] = np.broadcast_to(streak, x.shape)[ok]
        drawn |= inside
        shapes = {k: v & ~inside for k, v in shapes.items()}
        shapes[name] = shapes.get(name, np.zeros_like(inside)) | inside

    return np.dstack([blur(height, 2.2), blur(fibre, 0.7), blur(drawn.astype(float), 1.5)]), shapes


def save(image: np.ndarray, path: Path) -> None:
    """A PNG, grey or RGB."""
    data = (np.clip(image, 0, 1) * 255).astype(np.uint8)
    h, w = data.shape[:2]
    lines = np.hstack([np.zeros((h, 1), np.uint8), data.reshape(h, -1)]).tobytes()

    def chunk(kind: bytes, body: bytes) -> bytes:
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body))

    header = struct.pack('>IIBBBBB', w, h, 8, 2 if data.ndim == 3 else 0, 0, 0, 0)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header)
                     + chunk(b'IDAT', zlib.compress(lines, 6)) + chunk(b'IEND', b''))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', required=True, type=Path)
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    for seed, (side, muscles) in enumerate((('front', FRONT), ('back', BACK))):
        relief, shapes = draw_side(muscles, seed)
        save(relief, out / f'{side}-relief.png')
        for name, shape in shapes.items():
            if name != 'other':
                save(blur(shape.astype(float), 1.5), out / f'{side}-{name}.png')
        print(side, sorted(set(shapes) - {'other'}))


if __name__ == '__main__':
    main()
