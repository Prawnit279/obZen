"""
Rig the base mesh, drop it into a squat and render it. A look, not a product.

Run through Blender, never directly:

    blender --background --python scripts/figure-render/squat_preview.py -- \
        --mesh ~/assets/human_base_meshes_bundle.blend --out /tmp/squat3d

The mesh is the CC0 "Human Base Meshes Bundle"; it is not in this repository,
so its path is yours to supply rather than something this script can guess.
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
import rig  # noqa: E402

POSE = {'top': poses.FIGURE_SQUAT_TOP, 'bottom': poses.FIGURE_SQUAT_BOTTOM}

#: The one object taken out of the bundle; the rest of the file is left behind.
MESH_OBJECT = 'GEO-body_male_realistic'


def parse_args() -> argparse.Namespace:
    """Blender swallows its own argv, so ours is whatever follows '--'."""
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument('--mesh', required=True, help='path to the base-mesh .blend')
    parser.add_argument('--out', required=True, help='output directory')
    parser.add_argument('--pose', choices=sorted(POSE), default='bottom')
    return parser.parse_args(argv)


args = parse_args()

BLEND = str(Path(args.mesh).expanduser())
if not Path(BLEND).is_file():
    raise SystemExit(f'No base mesh at {BLEND} — pass --mesh <path to the .blend>')

OUT = str(Path(args.out).expanduser()) + '/'
which = args.pose

mannequin.clear_scene()
with bpy.data.libraries.load(BLEND, link=False) as (src, dst):
    dst.objects = [MESH_OBJECT]
mesh = dst.objects[0]
bpy.context.collection.objects.link(mesh)
mesh.location = (0, 0, 0)
# Multires at full level is 677k polys; level 1 is plenty at this size.
for m in mesh.modifiers:
    if m.type == 'MULTIRES':
        m.levels = m.render_levels = 1

grey = mannequin.make_material('Clay', mannequin.BASE_GREY)
mesh.data.materials.clear()
mesh.data.materials.append(grey)

arm = rig.build_armature(rig.REST)
rig.bind(mesh, arm)
print('BOUND vertex_groups=%d' % len(mesh.vertex_groups))

rig.apply_pose(arm, POSE[which])
rig.ground(arm, mesh)
iron = mannequin.make_material('Iron', (0.24, 0.25, 0.28, 1.0))
rig.add_back_barbell(arm, iron)

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.render.resolution_x = scene.render.resolution_y = 640
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.eevee.taa_render_samples = 24

# One camera for every pose of the lift, aimed at a fixed point rather than
# the figure, so the frame does not jump between the top and the bottom.
target = bpy.data.objects.new('Aim', None)
target.location = (0, 0, 1.02)
bpy.context.collection.objects.link(target)

bpy.ops.object.camera_add(location=(2.9, -4.3, 1.45))
cam = bpy.context.object
cam.data.lens = 60
track = cam.constraints.new('TRACK_TO')
track.target = target
track.track_axis = 'TRACK_NEGATIVE_Z'
track.up_axis = 'UP_Y'
scene.camera = cam

for name, loc, rot, energy, size in [
    ('Key', (2.6, -3.2, 3.2), (38, 0, 38), 420.0, 3.0),
    ('Fill', (-3.0, -2.2, 1.6), (74, 0, -54), 160.0, 4.0),
]:
    light = bpy.data.lights.new(name, 'AREA')
    light.energy, light.size = energy, size
    o = bpy.data.objects.new(name, light)
    o.location = loc
    o.rotation_euler = tuple(math.radians(a) for a in rot)
    bpy.context.collection.objects.link(o)

world = bpy.data.worlds.new('W')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.55
scene.world = world

Path(OUT).mkdir(parents=True, exist_ok=True)
scene.render.filepath = OUT + which + '.png'
bpy.ops.render.render(write_still=True)
print('RENDERED', which)
