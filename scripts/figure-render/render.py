"""
Renders one exercise figure to a PNG sequence with a transparent background.

Run through Blender, never directly:

    blender --background --python scripts/figure-render/render.py -- \
        --out /tmp/squat --frames 1

Transparent film rather than the references' white card, because obZen themes
the surface behind the figure and a baked white backdrop would be a bright slab
on every dark palette.
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))

import mannequin  # noqa: E402
import poses  # noqa: E402

RESOLUTION = 512
BAR_RADIUS = 0.022
PLATE_RADIUS = 0.22
PLATE_WIDTH = 0.05
BAR_HALF_LENGTH = 0.85


def parse_args() -> argparse.Namespace:
    """Blender swallows its own argv, so ours is whatever follows '--'."""
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', required=True, help='output directory')
    parser.add_argument('--frames', type=int, default=1)
    parser.add_argument('--primary', default='quads,glutes')
    parser.add_argument('--assisting', default='hamstrings,erectors')
    return parser.parse_args(argv)


def add_barbell(joints: poses.Joints) -> None:
    """A bar across the back, with a plate at each end."""
    z = (joints['wrist_L'][2] + joints['wrist_R'][2]) / 2
    y = joints['neck'][1] - 0.11
    iron = mannequin.make_material('Iron', (0.26, 0.27, 0.30, 1.0))

    bpy.ops.mesh.primitive_cylinder_add(
        radius=BAR_RADIUS, depth=BAR_HALF_LENGTH * 2,
        rotation=(0, math.pi / 2, 0), location=(0, y, z))
    bpy.context.object.data.materials.append(iron)

    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(
            radius=PLATE_RADIUS, depth=PLATE_WIDTH,
            rotation=(0, math.pi / 2, 0),
            location=(side * (BAR_HALF_LENGTH - 0.10), y, z))
        bpy.context.object.data.materials.append(iron)


def setup_scene() -> None:
    """Three-quarter front view, soft studio light, transparent background."""
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.resolution_x = RESOLUTION
    scene.render.resolution_y = RESOLUTION
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

    bpy.ops.object.camera_add(location=(2.45, -3.30, 1.55),
                              rotation=(math.radians(80), 0, math.radians(36)))
    camera = bpy.context.object
    camera.data.lens = 70
    scene.camera = camera

    key = bpy.data.lights.new('Key', 'AREA')
    key.energy, key.size = 420.0, 3.0
    key_obj = bpy.data.objects.new('Key', key)
    key_obj.location = (2.6, -3.2, 3.6)
    key_obj.rotation_euler = (math.radians(38), 0, math.radians(38))
    bpy.context.collection.objects.link(key_obj)

    fill = bpy.data.lights.new('Fill', 'AREA')
    fill.energy, fill.size = 140.0, 4.0
    fill_obj = bpy.data.objects.new('Fill', fill)
    fill_obj.location = (-3.0, -2.2, 1.8)
    fill_obj.rotation_euler = (math.radians(74), 0, math.radians(-54))
    bpy.context.collection.objects.link(fill_obj)

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.55
    scene.world = world


def render_frame(joints: poses.Joints, primary: list[str],
                 assisting: list[str], path: Path) -> None:
    """Rebuild the figure at this pose and render it. Cheap enough to redo."""
    mannequin.clear_scene()
    setup_scene()
    mannequin.build(joints, primary, assisting)
    add_barbell(joints)
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main() -> None:
    args = parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    primary = [m for m in args.primary.split(',') if m]
    assisting = [m for m in args.assisting.split(',') if m]

    if args.frames == 1:
        render_frame(poses.SQUAT_BOTTOM, primary, assisting, out / 'frame_000.png')
        return

    # Down then back up, so the loop closes on the pose it opened with.
    for i in range(args.frames):
        phase = i / args.frames
        t = phase * 2 if phase < 0.5 else (1 - phase) * 2
        joints = poses.lerp(poses.SQUAT_TOP, poses.SQUAT_BOTTOM, t)
        render_frame(joints, primary, assisting, out / f'frame_{i:03d}.png')


main()
