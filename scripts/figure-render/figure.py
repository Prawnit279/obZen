"""
Draws one frame of an exercise in flat, inked anime style, on a clear background.

    blender --background <figure.blend> --python scripts/figure-render/figure.py -- \
        --lift barbell-row --maps <dir> --out <dir> [--frame 0] [--size 900]
"""

from __future__ import annotations

import argparse
import math
import sys
from dataclasses import fields
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lifts import LIFTS, Lift  # noqa: E402
from skeleton import BAR_RADIUS, Pose, Skeleton  # noqa: E402

MAP_WIDTH_M, MAP_HEIGHT_M = 0.50, 1.75  # see muscles.py
BAR_HALF, PLATE_RADIUS, PLATE_AT = 0.90, 0.225, 0.70
OUTLINE_M = 0.0055
CREASE_MM = 0.5  # how deep a dip in the hand must be to be inked

# Flat colours, darkest first: in shadow, in light, catching the light.
INK = (0.010, 0.009, 0.014)
SKIN = ((0.105, 0.100, 0.135), (0.235, 0.225, 0.275), (0.40, 0.39, 0.46))
SHORTS = ((0.018, 0.019, 0.032), (0.038, 0.040, 0.062), (0.085, 0.090, 0.130))
PRIMARY = ((0.60, 0.085, 0.006), (1.0, 0.235, 0.010), (1.0, 0.52, 0.10))
SECONDARY = ((0.030, 0.095, 0.40), (0.080, 0.27, 0.85), (0.33, 0.62, 1.0))
STEEL = ((0.10, 0.11, 0.15), (0.27, 0.29, 0.36), (0.60, 0.64, 0.74))
RUBBER = ((0.020, 0.021, 0.032), (0.048, 0.050, 0.070), (0.12, 0.13, 0.17))
SHADOW_BELOW, SHINE_ABOVE = 0.30, 0.86

class Nodes:
    """Short names for wiring a material."""

    def __init__(self, name: str) -> None:
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.tree.nodes.clear()

    def add(self, kind: str, inputs: dict | None = None, **settings):
        node = self.tree.nodes.new('ShaderNode' + kind)
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            if hasattr(value, 'is_output'):
                self.tree.links.new(value, node.inputs[key])
            else:
                node.inputs[key].default_value = value
        return node

    def math(self, operation: str, a, b=0.0, c=0.0):
        return self.add('Math', {0: a, 1: b, 2: c}, operation=operation).outputs[0]

    def smooth(self, value, low: float, high: float):
        return self.add('MapRange', {'Value': value, 'From Min': low, 'From Max': high},
                        interpolation_type='SMOOTHSTEP').outputs[0]

    def mix(self, amount, a, b):
        node = self.add('Mix', data_type='RGBA')
        for socket, value in ((node.inputs[0], amount), (node.inputs[6], a), (node.inputs[7], b)):
            if hasattr(value, 'is_output'):
                self.tree.links.new(value, socket)
            else:
                socket.default_value = value if isinstance(value, float) else (*value, 1)
        return node.outputs[2]

    def finish(self, shader) -> bpy.types.Material:
        self.add('OutputMaterial', {'Surface': shader})
        return self.material


def lit_map(maps: Path, side: str, lift: Lift) -> bpy.types.Image:
    """One picture of what this lift works: red leads, green helps."""
    channels = []
    for group in (lift.primary, lift.secondary):
        layers = [bpy.data.images.load(str(f)) for m in group if (f := maps / f'{side}-{m}.png').is_file()]
        size = bpy.data.images.load(str(maps / f'{side}-relief.png')).size
        total = np.zeros(size[0] * size[1], np.float32)
        for layer in layers:
            layer.colorspace_settings.name = 'Non-Color'
            pixels = np.empty(size[0] * size[1] * 4, np.float32)
            layer.pixels.foreach_get(pixels)
            total = np.maximum(total, pixels[::4])
        channels.append(total)
    image = bpy.data.images.new(f'{side}-lit', *size, float_buffer=False, is_data=True)
    image.pixels.foreach_set(np.column_stack([*channels, np.zeros_like(total), np.ones_like(total)]).ravel())
    return image


def light_on(n: Nodes, normal=None):
    """How brightly a point is lit, before it is flattened into three steps."""
    surface = n.add('BsdfDiffuse', {'Normal': normal} if normal else None)
    return n.add('RGBToBW', {0: n.add('ShaderToRGB', {0: surface.outputs[0]}).outputs[0]}).outputs[0]


def flat(n: Nodes, light, tones):
    """Three hard-edged tones: the look of a painted animation cel."""
    lit = n.mix(n.smooth(light, SHADOW_BELOW - 0.012, SHADOW_BELOW + 0.012), tones[0], tones[1])
    return n.mix(n.smooth(light, SHINE_ABOVE - 0.012, SHINE_ABOVE + 0.012), lit, tones[2])


def body_material(maps: Path, lift: Lift) -> bpy.types.Material:
    n = Nodes('Body')
    rest = n.add('SeparateXYZ', {0: n.add('Attribute', attribute_name='rest').outputs['Vector']}).outputs
    facing = n.add('SeparateXYZ', {0: n.add('Attribute', attribute_name='rest_normal').outputs['Vector']}).outputs
    sideways = n.math('ABSOLUTE', rest[0])
    at = n.add('CombineXYZ', {0: n.math('DIVIDE', sideways, MAP_WIDTH_M),
                              1: n.math('DIVIDE', rest[2], MAP_HEIGHT_M)}).outputs[0]
    is_back = n.smooth(facing[1], -0.03, 0.03)

    def both(images: list[bpy.types.Image]):
        front, back = (n.add('TexImage', {0: at}, image=i, extension='CLIP').outputs[0] for i in images)
        return n.add('SeparateColor', {0: n.mix(is_back, front, back)}).outputs

    reliefs = [bpy.data.images.load(str(maps / f'{s}-relief.png'), check_existing=True) for s in ('front', 'back')]
    for image in reliefs:
        image.colorspace_settings.name = 'Non-Color'
    height, fibre, muscle = both(reliefs)
    primary, secondary, _ = both([lit_map(maps, s, lift) for s in ('front', 'back')])
    worked = n.math('MAXIMUM', primary, secondary)

    # Plain shorts: idle muscle disappears under them, worked muscle shows.
    shorts = n.math('MULTIPLY', n.smooth(rest[2], 0.640, 0.642), n.smooth(rest[2], 0.978, 0.976))
    shorts = n.math('MULTIPLY', shorts, n.math('LESS_THAN', sideways, 0.24))
    bare = n.math('SUBTRACT', 1.0, n.math('MULTIPLY', shorts, n.math('SUBTRACT', 1.0, worked)))

    bump = n.add('Bump', {'Strength': 0.55, 'Distance': 0.006, 'Height': n.math('MULTIPLY', height, bare)}).outputs[0]
    light = light_on(n, bump)
    colour = n.mix(shorts, flat(n, light, SKIN), flat(n, light, SHORTS))
    colour = n.mix(n.smooth(secondary, 0.45, 0.55), colour, flat(n, light, SECONDARY))
    colour = n.mix(n.smooth(primary, 0.45, 0.55), colour, flat(n, light, PRIMARY))

    # Ink: a line round every muscle and strokes along its fibres, bolder where worked.
    border = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, n.smooth(height, 0.30, 0.42)), n.smooth(muscle, 0.35, 0.60))
    stroke = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, n.smooth(fibre, 0.24, 0.30)),
                    n.math('MULTIPLY', muscle, n.math('MULTIPLY_ADD', worked, 0.20, 0.45)))
    ink = n.math('MULTIPLY', n.math('MAXIMUM', n.math('MULTIPLY', border, 0.88), stroke), bare)
    shorts_side = n.math('MULTIPLY', n.math('LESS_THAN', sideways, 0.24), n.math('SUBTRACT', 1.0, worked))
    hems = n.math('MAXIMUM', *(n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', rest[2], z)), 0.0018)
                               for z in (0.641, 0.977)))
    ink = n.math('MAXIMUM', ink, n.math('MULTIPLY', hems, n.math('GREATER_THAN', shorts_side, 0.5)))
    crease = n.smooth(n.add('Attribute', attribute_name='crease').outputs['Fac'], CREASE_MM * 0.7, CREASE_MM * 1.3)
    ink = n.math('MAXIMUM', ink, n.math('MULTIPLY', crease, 0.8))
    return n.finish(n.add('Emission', {'Color': n.mix(ink, colour, INK)}).outputs[0])


def outline_material() -> bpy.types.Material:
    n = Nodes('Outline')
    material = n.finish(n.add('Emission', {'Color': (*INK, 1)}).outputs[0])
    material.use_backface_culling = True
    material.use_backface_culling_shadow = True  # or the shell shades the body inside it
    return material


def flat_material(name: str, tones) -> bpy.types.Material:
    n = Nodes(name)
    return n.finish(n.add('Emission', {'Color': flat(n, light_on(n), tones)}).outputs[0])


def outline(obj: bpy.types.Object, material: bpy.types.Material) -> None:
    """A thin line round the shape: a shell a hair larger, seen from inside."""
    obj.data.materials.append(material)
    shell = obj.modifiers.new('Outline', 'SOLIDIFY')
    shell.thickness, shell.offset = OUTLINE_M, 1
    shell.use_flip_normals, shell.use_rim = True, False
    shell.material_offset = len(obj.data.materials) - 1


def barbell(line: bpy.types.Material) -> bpy.types.Object:
    steel = flat_material('Steel', STEEL)
    rubber = flat_material('Plate', RUBBER)
    whole = bpy.data.objects.new('Barbell', None)
    bpy.context.collection.objects.link(whole)

    def rod(radius: float, width: float, x: float, material: bpy.types.Material, bevel: float) -> None:
        bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=width, vertices=96,
                                            rotation=(0, math.pi / 2, 0), location=(x, 0, 0))
        part = bpy.context.object
        part.data.materials.append(material)
        rounding = part.modifiers.new('Bevel', 'BEVEL')
        rounding.width, rounding.segments = bevel, 3
        bpy.ops.object.shade_auto_smooth()
        outline(part, line)
        part.parent = whole

    rod(BAR_RADIUS, 1.31, 0, steel, 0.001)
    for side in (-1, 1):
        rod(0.025, BAR_HALF - 0.655, side * (BAR_HALF + 0.655) / 2, steel, 0.003)
        rod(0.040, 0.030, side * 0.655, steel, 0.004)
        rod(PLATE_RADIUS, 0.040, side * PLATE_AT, rubber, 0.008)
        rod(PLATE_RADIUS * 0.80, 0.044, side * PLATE_AT, rubber, 0.004)
        rod(0.055, 0.054, side * PLATE_AT, steel, 0.004)
    return whole


def bench(line: bpy.types.Material) -> None:
    pad, frame = flat_material('Pad', RUBBER), flat_material('Frame', STEEL)
    for size, at, material in (
            ((0.27, 1.02, 0.075), (0, 0.82, 0.3925), pad), ((0.06, 0.85, 0.05), (0, 0.82, 0.330), frame),
            ((0.05, 0.05, 0.31), (0, 0.48, 0.155), frame), ((0.05, 0.05, 0.31), (0, 1.18, 0.155), frame),
            ((0.42, 0.06, 0.04), (0, 0.48, 0.020), frame), ((0.42, 0.06, 0.04), (0, 1.18, 0.020), frame)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=at)
        part = bpy.context.object
        part.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False)
        part.data.materials.append(material)
        rounding = part.modifiers.new('Bevel', 'BEVEL')
        rounding.width, rounding.segments = min(size) / 4, 3
        bpy.ops.object.shade_auto_smooth()
        outline(part, line)


def moment(poses: tuple[Pose, ...], done: float) -> Pose:
    """The pose part-way through, on a smooth curve through the given ones."""
    at = [i / (len(poses) - 1) for i in range(len(poses))]
    weights = [math.prod((done - b) / (a - b) for b in at if b != a) for a in at]

    def blend(values):
        if values[0] is None:
            return None
        if isinstance(values[0], tuple):
            return tuple(map(blend, zip(*values)))
        return sum(w * v for w, v in zip(weights, values))
    return Pose(**{f.name: blend([getattr(p, f.name) for p in poses]) for f in fields(Pose)})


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
    side = away.cross(Vector((0, 0, 1))).normalized()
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
    scene.eevee.taa_render_samples = 24
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--lift', required=True, choices=sorted(LIFTS))
    parser.add_argument('--maps', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--frames', type=int, default=10, help='frames from the low point of the rep to the high one')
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
    outline(body, line)
    body.modifiers['Outline'].vertex_group = 'Line'
    bar = barbell(line)
    if lift.bench:
        bench(line)
    studio(lift, args.camera or lift.camera, args.size)

    # One frame a run: on some Macs a second render in the same run is ten times slower.
    frame = args.frames - 1 if args.frame is None else args.frame
    done = (1 - math.cos(math.pi * frame / (args.frames - 1))) / 2
    bar.location = Skeleton(arm).pose(moment(lift.poses, done))
    bpy.context.scene.render.filepath = str(args.out / f'{args.lift}-{frame:02d}.png')
    bpy.ops.render.render(write_still=True)


main()
