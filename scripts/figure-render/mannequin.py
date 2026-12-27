"""
Builds the grey mannequin obZen's exercise figures are rendered from.

The figure is grown from a stick skeleton rather than modelled: edges between
joints, a Skin modifier to give them thickness, subdivision to smooth the
result. The mannequin therefore stays derived from joint positions, which is the
shape the app's existing motion data already has, so a pose is a set of
coordinates rather than sculpted geometry.

Each segment is its own object carrying its own material, which is how a worked
muscle is highlighted. That also fixes the honest limit of this approach: a
segment is a limb, not a muscle. The thigh can be lit; the quads cannot be lit
apart from the hamstrings on that same thigh. Telling those apart needs an
anatomical mesh rather than a grown one.
"""

from __future__ import annotations

import bmesh
import bpy
from mathutils import Vector

Point = tuple[float, float, float]
Joints = dict[str, Point]
Rgba = tuple[float, float, float, float]

# Radii in metres, for a figure a little under 1.8 m. Wider at the trunk and
# finer at the extremities, so the Skin modifier tapers the way a body does.
RADII: dict[str, float] = {
    'head': 0.105, 'neck': 0.058, 'chest': 0.135, 'waist': 0.105,
    'pelvis': 0.095, 'clavicle': 0.070, 'upper_arm': 0.052,
    'forearm': 0.043, 'hand': 0.035, 'thigh': 0.085,
    'shin': 0.060, 'foot': 0.045,
}

BASE_GREY: Rgba = (0.78, 0.78, 0.80, 1.0)
HIGHLIGHT: Rgba = (0.95, 0.35, 0.08, 1.0)
ASSISTING: Rgba = (0.90, 0.62, 0.45, 1.0)

# Which segment a muscle lives on. Several muscles share one: a grown figure has
# a thigh, not a quadriceps, so quads and hamstrings both light the whole thigh.
# Listed in full anyway, so the map is honest about what collapses.
MUSCLE_SEGMENT: dict[str, str] = {
    'quads': 'thigh', 'hamstrings': 'thigh', 'adductors': 'thigh',
    'glutes': 'pelvis', 'hip-flexors': 'pelvis',
    'calves': 'shin',
    'lats': 'torso', 'traps': 'torso', 'rhomboids': 'torso',
    'erectors': 'torso', 'pecs': 'torso',
    'abs': 'belly', 'obliques': 'belly',
    'front-delts': 'clavicle', 'side-delts': 'clavicle', 'rear-delts': 'clavicle',
    'biceps': 'upper_arm', 'triceps': 'upper_arm',
    'forearms': 'forearm',
}

# name, from joint, to joint, radius at each end
SEGMENTS: list[tuple[str, str, str, float, float]] = [
    ('head', 'neck', 'head', RADII['neck'], RADII['head']),
    ('torso', 'chest', 'neck', RADII['chest'], RADII['neck']),
    ('belly', 'pelvis', 'chest', RADII['pelvis'], RADII['waist']),
    ('clavicle', 'chest', 'shoulder', RADII['clavicle'], RADII['upper_arm']),
    ('upper_arm', 'shoulder', 'elbow', RADII['upper_arm'], RADII['forearm']),
    ('forearm', 'elbow', 'wrist', RADII['forearm'], RADII['hand']),
    ('pelvis', 'pelvis', 'hip', RADII['pelvis'], RADII['thigh']),
    ('thigh', 'hip', 'knee', RADII['thigh'], RADII['shin']),
    ('shin', 'knee', 'ankle', RADII['shin'], RADII['foot']),
    ('foot', 'ankle', 'toe', RADII['foot'], RADII['foot']),
]


def clear_scene() -> None:
    """Blender opens with a cube, a lamp and a camera. None of them help."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            try:
                block.remove(item)
            except RuntimeError:
                pass


def make_material(name: str, rgba: Rgba) -> bpy.types.Material:
    """A matte clay material: the reference figures have no texture at all."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = 0.55
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.18
    return mat


def grow_segment(name: str, head: Point, tail: Point, radius_head: float,
                 radius_tail: float, material: bpy.types.Material) -> bpy.types.Object:
    """
    One limb segment: a single edge thickened into a tapered capsule.

    The Skin modifier works from per-vertex radii, so the taper is data rather
    than geometry, and subdivision rounds the ends into joints that read as
    shoulders and knees instead of cut tubes.
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bm.edges.new((bm.verts.new(Vector(head)), bm.verts.new(Vector(tail))))
    bm.to_mesh(mesh)
    bm.free()

    skin = obj.modifiers.new('Skin', 'SKIN')
    skin.use_smooth_shade = True
    skin_data = mesh.skin_vertices[0].data
    skin_data[0].radius = (radius_head, radius_head)
    skin_data[1].radius = (radius_tail, radius_tail)

    subsurf = obj.modifiers.new('Subdivision', 'SUBSURF')
    subsurf.levels = 2
    subsurf.render_levels = 3

    obj.data.materials.append(material)
    return obj


def segments_for(muscles: list[str]) -> set[str]:
    """The segments a list of muscles lights up."""
    return {MUSCLE_SEGMENT[m] for m in muscles if m in MUSCLE_SEGMENT}


def build(joints: Joints, primary: list[str] | None = None,
          assisting: list[str] | None = None) -> list[bpy.types.Object]:
    """
    Assemble the figure from a dict of 3D joint positions.

    Joint names are bare for centre-line parts ('pelvis', 'chest') and suffixed
    '_L'/'_R' for paired ones, so a segment spanning a paired joint is built
    twice and a centre-line one only once.
    """
    base = make_material('Mannequin', BASE_GREY)
    lit = make_material('Worked', HIGHLIGHT)
    helping = make_material('Assisting', ASSISTING)

    lit_segments = segments_for(primary or [])
    help_segments = segments_for(assisting or []) - lit_segments

    built: list[bpy.types.Object] = []
    for name, start, end, r_start, r_end in SEGMENTS:
        material = (lit if name in lit_segments
                    else helping if name in help_segments
                    else base)
        for side in ('L', 'R'):
            key_start = f'{start}_{side}' if f'{start}_{side}' in joints else start
            key_end = f'{end}_{side}' if f'{end}_{side}' in joints else end
            if key_start not in joints or key_end not in joints:
                continue
            built.append(grow_segment(
                f'{name}_{side}', joints[key_start], joints[key_end],
                r_start, r_end, material))
            if key_start == start and key_end == end:
                break  # centre-line segment, one is enough
    return built
