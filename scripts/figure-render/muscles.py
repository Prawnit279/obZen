"""
Paints the muscles the exercise figure wears, onto its skin.

    blender --background <figure.blend> --python scripts/figure-render/muscles.py -- --out <dir>

Each muscle is two edges, both running from where the muscle starts to where it
attaches, on one of six charts of the resting body (right half; the left is its
mirror). `front` and `back` look straight at it: centimetres sideways from the
midline and up from the floor. The others wrap round it, so a muscle on the side
of a limb is as true as one on its front: degrees (0 is the front, 90 the outer
side, 180 the back, -90 the inner side), and then centimetres up from the floor
for `leg` and `trunk`, or down from the shoulder joint for `arm` and
`shoulder`, which also reaches the trunk around the joint.

Writes `muscles.png`, laid out as the body's own skin map. Red: how far the
muscle bulges. Green: ink. Blue: which muscle it is, a step of 10 for each name
in `NAMES`, or 0 for none.
"""

from __future__ import annotations

import argparse
import sys
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))

from anatomy import AB_BREAKS_CM, MUSCLES, NAMES, Edge  # noqa: E402

TILES_WIDE, TILES_HIGH = 9, 2  # the skin map's tiles; the left half repeats the right two rows down
TILE_PX = 640
CHART_PX_PER_CM = 16
BULGE_CM = 1.3
BORDER_CM = 0.10           # half a border line; the neighbour draws the other half
FIBRE_GAP_CM = 0.95        # between two fibre strokes where the muscle is widest
FIBRE_CM = 0.065           # half a stroke at its thickest
CLOSEST_FIBRES_CM = 0.42   # nearer than this, every other stroke stops
GROW_PX = 5                # past the seams of the skin map

# For the charts that wrap: a radius that turns degrees into rough centimetres.
CHART_RADIUS = {'leg': 7.5, 'arm': 4.8, 'shoulder': 4.8, 'trunk': 14.0}
TRUNK_AXIS_Y = -0.015
ON_LIMB = 0.5
ALL_ARM = 0.8  # the skin of the armpit is part arm, part trunk; the trunk's muscles have it
ARM_BONES = ('upper_arm', 'forearm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')
ID_STEP = 10


@dataclass(frozen=True)
class Skin:
    """Every painted pixel: where it lies on the resting body, which way it faces, and what it belongs to."""
    row: np.ndarray
    col: np.ndarray
    at: np.ndarray
    facing: np.ndarray
    on_arm: np.ndarray
    on_leg: np.ndarray


def read(mesh: bpy.types.Mesh, name: str) -> np.ndarray:
    values = np.empty(len(mesh.vertices) * 3)
    mesh.attributes[name].data.foreach_get('vector', values)
    return values.reshape(-1, 3)


def weight_of(body: bpy.types.Object, bones: tuple[str, ...]) -> np.ndarray:
    groups = {g.index for g in body.vertex_groups if g.name.startswith(bones)}
    return np.array([sum(g.weight for g in v.groups if g.group in groups) for v in body.data.vertices])


def lay_out(body: bpy.types.Object) -> Skin:
    """Fills every quad of the right half's skin map with the point of the body each pixel shows."""
    mesh = body.data
    corner = np.empty(len(mesh.loops), np.int32)
    mesh.loops.foreach_get('vertex_index', corner)
    uv = np.empty(len(mesh.loops) * 2)
    mesh.uv_layers[0].data.foreach_get('uv', uv)
    corner, uv = corner.reshape(-1, 4), uv.reshape(-1, 4, 2)
    right = uv[:, :, 1].min(1) >= TILES_HIGH
    corner, uv = corner[right], (uv[right] - (0, TILES_HIGH)) * TILE_PX

    values = np.column_stack([read(mesh, 'rest'), read(mesh, 'rest_normal'),
                              weight_of(body, ARM_BONES), weight_of(body, ('thigh', 'shin'))])
    longest = np.abs(uv - np.roll(uv, 1, axis=1)).max((1, 2))
    steps = np.ceil(longest * 1.5).astype(int) + 1
    picture = np.zeros((TILES_HIGH * TILE_PX, TILES_WIDE * TILE_PX, values.shape[1]), np.float32)
    painted = np.zeros(picture.shape[:2], bool)
    for count in np.unique(steps):
        quads = steps == count
        t = (np.arange(count) + 0.5) / count
        a, b = (g.ravel() for g in np.meshgrid(t, t))
        share = np.stack([(1 - a) * (1 - b), a * (1 - b), a * b, (1 - a) * b])
        place = np.einsum('kq,nkc->nqc', share, uv[quads]).reshape(-1, 2).astype(int)
        filled = np.einsum('kq,nkc->nqc', share, values[corner[quads]]).reshape(-1, values.shape[1])
        picture[place[:, 1], place[:, 0]] = filled
        painted[place[:, 1], place[:, 0]] = True
    row, col = np.nonzero(painted)
    found = picture[row, col]
    return Skin(row, col, found[:, :3], found[:, 3:6], found[:, 6], found[:, 7])


def middle(along: np.ndarray, across: np.ndarray, wanted: np.ndarray, low: float, high: float) -> np.ndarray:
    """The middle of a limb at each point of its length, held still past its two ends."""
    levels = np.arange(low, high, 0.02)
    centres = []
    for level in levels:
        ring = across[np.abs(along - level) < 0.01]
        centres.append((ring.min(0) + ring.max(0)) / 2)
    centres = np.array(centres)
    return np.column_stack([np.interp(wanted, levels, centres[:, k]) for k in range(centres.shape[1])])


def charts(skin: Skin, arm: bpy.types.Object) -> dict[str, tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]]:
    """For each chart: every pixel's two coordinates in centimetres, its distance from the axis, and whether it counts."""
    x, y, z = skin.at.T
    flat = np.full(len(x), np.nan)
    limb = skin.on_arm > ALL_ARM
    found = {
        'front': (x * 100, z * 100, flat, (skin.facing[:, 1] < 0.12) & ~limb),
        'back': (x * 100, z * 100, flat, (skin.facing[:, 1] > -0.12) & ~limb),
    }

    def wrapped(name: str, outward: np.ndarray, forward: np.ndarray, along: np.ndarray, counts: np.ndarray) -> None:
        angle = np.degrees(np.arctan2(outward, forward))
        found[name] = (np.radians(angle) * CHART_RADIUS[name], along * 100, np.hypot(outward, forward) * 100, counts)

    wrapped('trunk', x, TRUNK_AXIS_Y - y, z, ~limb)
    on_leg = skin.on_leg > ON_LIMB
    centre = middle(z[on_leg], skin.at[on_leg][:, :2], z, 0.10, 0.74)
    wrapped('leg', x - centre[:, 0], centre[:, 1] - y, z, ~limb & (z < 1.0))

    shoulder, elbow = (np.array(arm.data.bones[b].head_local) for b in ('upper_arm.R', 'forearm.R'))
    wrist = np.array(arm.data.bones['hand.R'].head_local)
    down = (wrist - shoulder) / np.linalg.norm(wrist - shoulder)
    front = np.array([0, -1, 0]) - down * -down[1]
    front /= np.linalg.norm(front)
    out = np.cross(front, down)
    out *= np.sign(out[0])
    rel = skin.at - shoulder
    along, sides = rel @ down, np.column_stack([rel @ out, rel @ front])
    centre = middle(along[limb], sides[limb], along, 0.10, 0.52)
    near = np.linalg.norm(rel, axis=1) < 0.125
    outward, forward = sides[:, 0] - centre[:, 0], sides[:, 1] - centre[:, 1]
    wrapped('arm', outward, forward, along, limb)
    wrapped('shoulder', outward, forward, along, limb | (near & (x > 0.10)))
    return found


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


def fibres(across: np.ndarray, along: np.ndarray, width: np.ndarray, widest: float, seed: int) -> np.ndarray:
    """Fine strokes that run in from both ends and thin out before the belly, as a pen would draw them."""
    count = max(2, round(widest / FIBRE_GAP_CM))
    rng = np.random.default_rng(seed)
    which = np.clip((across * count).astype(int), 0, count - 1)
    spot = (np.arange(count) + 0.5 + rng.uniform(-0.18, 0.18, count)) / count
    from_start, from_end = rng.uniform(0.16, 0.42, count), rng.uniform(0.20, 0.48, count)
    away = np.abs(across - spot[which]) * width
    left = np.maximum(1 - along / from_start[which], 1 - (1 - along) / from_end[which])
    thick = FIBRE_CM * np.clip(left * 1.6, 0, 1)
    gap = width / count
    stops = ((which % 2 == 1) & (gap < CLOSEST_FIBRES_CM)) | ((which % 4 == 2) & (gap < CLOSEST_FIBRES_CM / 2))
    return np.clip((thick - away) / 0.03 + 0.5, 0, 1) * (left > 0) * ~stops


def paint(skin: Skin, arm: bpy.types.Object) -> np.ndarray:
    """Bulge, ink and which muscle, for every pixel."""
    on_chart = charts(skin, arm)
    size = len(skin.row)
    bulge, ink, which = (np.zeros(size, np.float32) for _ in range(3))
    for seed, (name, chart, first, second) in enumerate(MUSCLES):
        u, v, radius, counts = on_chart[chart]
        turn = CHART_RADIUS.get(chart)
        if turn:
            first, second = ([(np.radians(a) * turn, h) for a, h in e] for e in (first, second))
        length = max(np.hypot(*np.diff(np.array(e), axis=0).T).sum() for e in (first, second))
        rows = int(length * CHART_PX_PER_CM * 2)
        a, b = curve(first, rows), curve(second, rows)
        span = b - a
        way = np.gradient((a + b) / 2, axis=0)
        way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9
        width = np.abs(span[:, 0] * way[:, 1] - span[:, 1] * way[:, 0])
        cols = int(np.linalg.norm(span, axis=1).max() * CHART_PX_PER_CM * 2) + 2
        across, along = np.linspace(0, 1, cols), np.linspace(0, 1, rows)
        points = a[:, None] + span[:, None] * across[None, :, None]
        low = points.min((0, 1)) - 0.2
        grid = np.ceil((points.max((0, 1)) + 0.2 - low) * CHART_PX_PER_CM).astype(int) + 1
        cell = np.floor((points - low) * CHART_PX_PER_CM).astype(int)
        lookup = np.full((3, *grid), np.nan, np.float32)
        for layer, value in zip(lookup, np.broadcast_arrays(across[None], along[:, None], width[:, None])):
            layer[cell[..., 0], cell[..., 1]] = value

        for lap in (0, 1, -1) if turn else (0,):
            i = np.floor((u + lap * 2 * np.pi * (turn or 0) - low[0]) * CHART_PX_PER_CM)
            j = np.floor((v - low[1]) * CHART_PX_PER_CM)
            hit = np.nonzero(counts & (i >= 0) & (i < grid[0]) & (j >= 0) & (j < grid[1]))[0]
            s, t, wide = lookup[:, i[hit].astype(int), j[hit].astype(int)]
            real = ~np.isnan(s)
            hit, s, t, wide = hit[real], s[real], t[real], wide[real]
            if turn:
                wide = wide * radius[hit] / turn
            edge = np.minimum(np.minimum(s, 1 - s) * wide, np.minimum(t, 1 - t) * length)
            swell = np.sqrt(1 - (1 - np.clip(edge / BULGE_CM, 0, 1)) ** 2)
            line = np.clip((BORDER_CM - edge) / 0.04 + 0.5, 0, 1)
            if name == 'abs':
                gap = np.min([np.abs(v[hit] - z - 0.10 * u[hit]) for z in AB_BREAKS_CM], axis=0)
                swell = swell * np.clip(gap / 0.9, 0.05, 1) ** 0.5
                line = np.maximum(line, np.clip((BORDER_CM - gap) / 0.04 + 0.5, 0, 1))
            bulge[hit], which[hit] = swell, (NAMES.index(name) + 1) * ID_STEP / 255
            ink[hit] = np.maximum(line, 0.62 * fibres(s, t, wide, width.max(), seed))
    return np.column_stack([bulge, ink, which])


def spread(picture: np.ndarray, known: np.ndarray) -> np.ndarray:
    """Runs the colours on past the seams, so none shows as a line."""
    for _ in range(GROW_PX):
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            new = np.roll(known, step, axis) & ~known
            picture[new] = np.roll(picture, step, axis)[new]
            known = known | new
    return picture


def save(skin: Skin, values: np.ndarray, path: Path) -> None:
    picture = np.zeros((TILES_HIGH * TILE_PX, TILES_WIDE * TILE_PX, 4), np.float32)
    picture[skin.row, skin.col, :3] = values
    known = np.zeros(picture.shape[:2], bool)
    known[skin.row, skin.col] = True
    picture = spread(picture, known)
    picture[..., 3] = 1
    image = bpy.data.images.new(path.stem, picture.shape[1], picture.shape[0], is_data=True)
    image.pixels.foreach_set(picture.ravel())
    image.filepath_raw, image.file_format = str(path), 'PNG'
    image.save()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', required=True, type=Path)
    out = parser.parse_args(sys.argv[sys.argv.index('--') + 1:]).out
    out.mkdir(parents=True, exist_ok=True)
    skin = lay_out(bpy.data.objects['Body'])
    save(skin, paint(skin, bpy.data.objects['Figure']), out / 'muscles.png')


if __name__ == '__main__':
    main()
