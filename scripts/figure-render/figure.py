"""
Draws one frame of an exercise in flat, inked anime style, on a clear background.

    blender --background <figure.blend> --python scripts/figure-render/figure.py -- \
        --lift barbell-row --maps <dir> --out <dir> [--frame 0] [--size 900]
"""

from __future__ import annotations

import argparse
import math
import sys
from dataclasses import fields, replace
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))

import gear  # noqa: E402
from bodyweight import BODYWEIGHT  # noqa: E402
from kettlebell import KETTLEBELL  # noqa: E402
from lifts import LIFTS as WEIGHTS, Lift  # noqa: E402
from machines import MACHINES  # noqa: E402
from paint import body_material, outline, outline_material  # noqa: E402
from skeleton import Pose, Skeleton  # noqa: E402


LIFTS = WEIGHTS | MACHINES | BODYWEIGHT | KETTLEBELL
EASE_ROUNDS = 200

# Degrees round from directly behind, for a view the lift does not set itself.
VIEWS = {'front': 180, 'back': 0}
# Where that view is blocked, too close or misses the muscle: camera and width.
OWN_VIEWS = {
    ('lat-pulldown', 'front'): ((145, 12), 2.75), ('face-pull', 'front'): ((140, 14), 2.9),
    ('barbell-row', 'front'): ((150, 15), 2.1), ('barbell-row', 'back'): ((0, 15), 2.2),
    ('db-lateral-raises', 'back'): ((0, 38), 2.0),
}


def station(poses: tuple[Pose, ...], done: float) -> tuple[tuple[Pose, ...], float]:
    """The two poses it is between, and how far."""
    steps = done * (len(poses) - 1)
    first = min(int(steps), len(poses) - 2)
    part = steps - first
    return poses[first:first + 2], part * part * (3 - 2 * part)


def pace(poses: tuple[Pose, ...], share: float) -> float:
    """How far the rep has got. A lift of many steps keeps an even pace; `flowing` softens its two ends."""
    return share if len(poses) > 3 else (1 - math.cos(math.pi * share)) / 2


def flowing(values: list[float], done: float, circles: bool = False) -> float:
    """On one unbroken curve through many values: it never halts on the way, nor swings past them."""
    steps = [b - a for a, b in zip(values, values[1:])]
    slopes = [2 * a * b / (a + b) if a * b > 0 else 0 for a, b in zip([steps[-1], *steps], [*steps, steps[0]])]
    if not circles:
        slopes[0] = slopes[-1] = 0
    k = min(int(done * len(steps)), len(steps) - 1)
    t = done * len(steps) - k
    return (values[k] + t * slopes[k] + t * t * (3 * steps[k] - 2 * slopes[k] - slopes[k + 1])
            + t ** 3 * (slopes[k] + slopes[k + 1] - 2 * steps[k]))


def moment(poses: tuple[Pose, ...], done: float, stops: bool = False, circles: bool = False) -> Pose:
    """The pose part-way through, on a smooth curve through the given ones."""
    if circles:
        poses = (*poses, poses[0])
    if stops:
        poses, done = station(poses, done)
    at = [i / (len(poses) - 1) for i in range(len(poses))]
    weights = [math.prod((done - b) / (a - b) for b in at if b != a) for a in at]

    def blend(values):
        if values[0] is None:
            return None
        if isinstance(values[0], Pose):
            return Pose(**{f.name: blend([getattr(p, f.name) for p in values]) for f in fields(Pose)})
        if isinstance(values[0], tuple):
            return tuple(map(blend, zip(*values)))
        if len(values) > 3:
            return flowing(values, done, circles)
        return sum(w * v for w, v in zip(weights, values))
    return blend(poses)


def studio(lift: Lift, round_up: tuple[float, float], size: int) -> None:
    scene = bpy.context.scene
    round_by, up = (math.radians(a) for a in round_up)
    target = Vector(lift.look_at)
    away = Vector((math.sin(round_by) * math.cos(up), math.cos(round_by) * math.cos(up), math.sin(up)))
    camera = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))
    camera.data.lens = 85
    camera.location = target + away * lift.width * camera.data.lens / camera.data.sensor_width
    camera.rotation_euler = (-away).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(camera)
    scene.camera = camera

    # One lamp. Flat shading wants a single, clear line between light and shade.
    # It comes from the side the figure's back, or front, is turned to, and stays
    # on that side of the camera all the way round.
    side = away.cross(Vector((0, 0, 1))).normalized() * (1 if math.cos(math.radians(lift.camera[0])) > 0 else -1)
    lamp = bpy.data.lights.new('Key', 'SUN')
    lamp.energy, lamp.angle = 3.1, 0.02
    key = bpy.data.objects.new('Key', lamp)
    key.rotation_euler = (away * 0.9 - side * 0.7 + Vector((0, 0, 1.0))).to_track_quat('Z', 'Y').to_euler()
    bpy.context.collection.objects.link(key)

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.10
    scene.world = world
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.eevee.taa_render_samples = 8  # more changes nothing once shrunk
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--lift', required=True, choices=sorted(LIFTS))
    parser.add_argument('--maps', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--view', choices=sorted(VIEWS), help='from the front or back instead of the usual side')
    parser.add_argument('--frames', type=int, default=16, help='frames from the low point of the rep to the high one, or all the way round')
    parser.add_argument('--frame', type=int, help='which one to draw; the high point if left out')
    parser.add_argument('--camera', type=float, nargs=2, help='look from elsewhere, to check a pose')
    parser.add_argument('--size', type=int, default=900)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    lift = LIFTS[args.lift]
    args.out.mkdir(parents=True, exist_ok=True)

    body, arm = bpy.data.objects['Body'], bpy.data.objects['Figure']
    line = outline_material()
    body.data.materials.clear()
    body.data.materials.append(body_material(args.maps, lift))
    for polygon in body.data.polygons:
        polygon.material_index = 0
    # Bent joints pinch the skin. This evens it out and keeps the muscles' shape.
    ease = body.modifiers.new('Ease', 'CORRECTIVE_SMOOTH')
    ease.iterations, ease.rest_source = EASE_ROUNDS, 'ORCO'
    outline(body, line)
    body.modifiers['Outline'].vertex_group = 'Line'
    name, camera = args.lift, args.camera or lift.camera
    if args.view:
        camera, width = OWN_VIEWS.get((name, args.view), ((VIEWS[args.view], lift.camera[1]), lift.width))
        name, lift = f'{name}-{args.view}', replace(lift, width=width)
    studio(lift, camera, args.size)

    # One frame a run: on some Macs a second render in the same run is ten times slower.
    frame = args.frames - 1 if args.frame is None else args.frame
    # Going round, the last frame leads into the first instead of being where it turns back.
    done = frame / args.frames if lift.circles else pace(lift.poses, frame / (args.frames - 1))
    gear.build(lift, Skeleton(arm).pose(moment(lift.poses, done, lift.stops, lift.circles)), line)
    bpy.context.scene.render.filepath = str(args.out / f'{name}-{frame:02d}.png')
    bpy.ops.render.render(write_still=True)


main()
