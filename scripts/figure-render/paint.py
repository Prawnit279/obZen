"""
The anime look: flat colours in three hard-edged tones, and ink.
"""

from __future__ import annotations

from pathlib import Path

import bpy
import numpy as np

from anatomy import NAMES
from muscles import ID_STEP, TILES_HIGH, TILES_WIDE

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


def lit_map(muscles: bpy.types.Image, lift) -> bpy.types.Image:
    """What this lift works, on the same skin map: red leads, green helps."""
    pixels = np.empty(len(muscles.pixels), np.float32)
    muscles.pixels.foreach_get(pixels)
    which = np.rint(pixels[2::4] * 255 / ID_STEP).astype(int)
    lit = np.ones((len(which), 4), np.float32)
    for channel, group in enumerate((lift.primary, lift.secondary)):
        lit[:, channel] = np.array([False, *(name in group for name in NAMES)])[which]
    image = bpy.data.images.new('Lit', *muscles.size, is_data=True)
    image.pixels.foreach_set(lit.ravel())
    return image


def light_on(n: Nodes, normal=None):
    """How brightly a point is lit, before it is flattened into three steps."""
    surface = n.add('BsdfDiffuse', {'Normal': normal} if normal else None)
    return n.add('RGBToBW', {0: n.add('ShaderToRGB', {0: surface.outputs[0]}).outputs[0]}).outputs[0]


def flat(n: Nodes, light, tones):
    """Three hard-edged tones: the look of a painted animation cel."""
    lit = n.mix(n.smooth(light, SHADOW_BELOW - 0.012, SHADOW_BELOW + 0.012), tones[0], tones[1])
    return n.mix(n.smooth(light, SHINE_ABOVE - 0.012, SHINE_ABOVE + 0.012), lit, tones[2])


def body_material(maps: Path, lift) -> bpy.types.Material:
    n = Nodes('Body')
    rest = n.add('SeparateXYZ', {0: n.add('Attribute', attribute_name='rest').outputs['Vector']}).outputs
    sideways = n.math('ABSOLUTE', rest[0])
    skin = n.add('SeparateXYZ', {0: n.add('UVMap').outputs[0]}).outputs
    at = n.add('CombineXYZ', {0: n.math('DIVIDE', skin[0], TILES_WIDE),
                              1: n.math('DIVIDE', n.math('FLOORED_MODULO', skin[1], TILES_HIGH), TILES_HIGH)}).outputs[0]

    def read(image: bpy.types.Image):
        return n.add('SeparateColor', {0: n.add('TexImage', {0: at}, image=image).outputs[0]}).outputs

    muscles = bpy.data.images.load(str(maps / 'muscles.png'))
    muscles.colorspace_settings.name = 'Non-Color'  # on a filled-in image this would empty it
    height, strokes, _ = read(muscles)
    primary, secondary, _ = read(lit_map(muscles, lift))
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

    ink = n.math('MULTIPLY', n.math('MULTIPLY', strokes, n.math('MULTIPLY_ADD', worked, -0.10, 0.95)), bare)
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
