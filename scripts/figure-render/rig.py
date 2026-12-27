"""
Rigs the CC0 base mesh and poses it, so one figure can perform every exercise.

The armature is built from landmarks measured off the mesh itself rather than
from invented proportions, because automatic weighting only behaves when the
bones actually sit inside the limbs they drive.

Posing works in directions, not positions: each bone is turned to point the way
the target pose says, and the chain places itself. That keeps every bone its
measured length, so a pose cannot stretch the figure, and it means a pose only
has to be roughly right to be usable. The legs are then grounded by shifting
the whole armature until the feet are back on the floor — cheaper and steadier
than solving IK, and exact for the symmetrical poses lifting is made of.
"""

from __future__ import annotations

import bpy
from mathutils import Matrix, Vector

Point = tuple[float, float, float]
Joints = dict[str, Point]

# Measured off GEO-body_male_realistic: 1.69 m, A-pose, feet apart, FACING -Y
# (toes reach y -0.134, nose -0.164). Right side only; the left is mirrored.
REST: Joints = {
    'pelvis': (0.0, 0.0, 0.90),
    'chest': (0.0, 0.0, 1.25),
    'neck': (0.0, 0.0, 1.45),
    'head': (0.0, -0.02, 1.60),
    'shoulder': (0.18, 0.0, 1.32),
    'elbow': (0.30, 0.0, 1.05),
    'wrist': (0.39, 0.0, 0.84),
    'hand': (0.43, 0.0, 0.73),
    'hip': (0.10, 0.0, 0.80),
    'knee': (0.14, -0.01, 0.45),
    'ankle': (0.155, 0.04, 0.10),
    'toe': (0.165, -0.11, 0.03),
}

# name, head joint, tail joint, parent, mirrored
BONES: list[tuple[str, str, str, str | None, bool]] = [
    ('spine', 'pelvis', 'chest', None, False),
    ('neck', 'chest', 'neck', 'spine', False),
    ('head', 'neck', 'head', 'neck', False),
    ('clavicle', 'chest', 'shoulder', 'spine', True),
    ('upper_arm', 'shoulder', 'elbow', 'clavicle', True),
    ('forearm', 'elbow', 'wrist', 'upper_arm', True),
    ('hand', 'wrist', 'hand', 'forearm', True),
    ('thigh', 'hip', 'knee', 'spine', True),
    ('shin', 'knee', 'ankle', 'thigh', True),
    ('foot', 'ankle', 'toe', 'shin', True),
]

GROUND_EPSILON = 0.004


def side_point(joints: Joints, name: str, side: int) -> Vector:
    """A joint on one side: +1 is the figure's right, -1 its left."""
    x, y, z = joints[name]
    return Vector((x * side, y, z))


def build_armature(rest: Joints) -> bpy.types.Object:
    """An armature whose bones sit where the mesh's limbs actually are."""
    arm_data = bpy.data.armatures.new('Figure')
    arm = bpy.data.objects.new('Figure', arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')

    for name, head, tail, parent, mirrored in BONES:
        for side, suffix in ((1, '.R'), (-1, '.L')) if mirrored else ((1, ''),):
            bone = arm_data.edit_bones.new(name + suffix)
            bone.head = side_point(rest, head, side)
            bone.tail = side_point(rest, tail, side)
            if parent:
                # A mirrored parent carries the same suffix; a centre-line one
                # (the spine) has none, and both sides hang off it.
                parent_mirrored = next(b[4] for b in BONES if b[0] == parent)
                bone.parent = arm_data.edit_bones[
                    parent + suffix if parent_mirrored else parent]
            bone.use_connect = False

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def bind(mesh: bpy.types.Object, arm: bpy.types.Object) -> None:
    """Parent with automatic (bone heat) weights."""
    bpy.ops.object.select_all(action='DESELECT')
    mesh.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')


def aim(pose_bone: bpy.types.PoseBone, direction: Vector) -> None:
    """
    Turn a bone to point along `direction`, keeping its length.

    A bone's own axis is +Y, so the rotation is whatever takes the bone's
    current world direction onto the target one.
    """
    if direction.length < 1e-6:
        return
    current = (pose_bone.tail - pose_bone.head)
    if current.length < 1e-6:
        return
    rot = current.normalized().rotation_difference(direction.normalized()).to_matrix().to_4x4()
    pose_bone.matrix = (
        Matrix.Translation(pose_bone.head) @ rot
        @ Matrix.Translation(-pose_bone.head) @ pose_bone.matrix
    )
    bpy.context.view_layer.update()


def apply_pose(arm: bpy.types.Object, target: Joints) -> None:
    """Aim every bone, parents before children so the chain carries through."""
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    for name, head, tail, _parent, mirrored in BONES:
        for side, suffix in ((1, '.R'), (-1, '.L')) if mirrored else ((1, ''),):
            if head not in target or tail not in target:
                continue
            pb = arm.pose.bones[name + suffix]
            aim(pb, side_point(target, tail, side) - side_point(target, head, side))
    bpy.ops.object.mode_set(mode='OBJECT')


def ground(arm: bpy.types.Object, mesh: bpy.types.Object) -> None:
    """
    Drop the figure until its lowest point rests on the floor.

    Posing by rotation alone leaves the feet wherever the hips put them, so the
    whole rig is shifted rather than the ankles being solved for.
    """
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    evaluated = mesh.evaluated_get(depsgraph)
    world = evaluated.matrix_world
    low = min((world @ v.co).z for v in evaluated.to_mesh().vertices)
    arm.location.z -= low - GROUND_EPSILON
    bpy.context.view_layer.update()


BAR_RADIUS = 0.018
BAR_HALF_LENGTH = 0.95
PLATE_RADIUS = 0.22
PLATE_WIDTH = 0.045


def add_back_barbell(arm: bpy.types.Object, iron: bpy.types.Material) -> list[bpy.types.Object]:
    """
    A bar resting across the back, placed from the posed skeleton.

    Read off the figure rather than written down, so the bar follows it through
    the lift instead of needing its own keyframes. It sits between the shoulders
    and a little behind them — the figure faces -Y, so behind is +Y.
    """
    import math

    # Through the hands, not near them. The grip is what actually determines
    # where a bar sits, so reading the posed wrists puts it there by
    # construction and keeps it there for every pose of the lift.
    wrists = [arm.matrix_world @ arm.pose.bones[f'forearm.{s}'].tail for s in ('R', 'L')]
    y = sum(w.y for w in wrists) / 2
    z = sum(w.z for w in wrists) / 2

    made: list[bpy.types.Object] = []
    bpy.ops.mesh.primitive_cylinder_add(
        radius=BAR_RADIUS, depth=BAR_HALF_LENGTH * 2, vertices=24,
        rotation=(0, math.pi / 2, 0), location=(0, y, z))
    made.append(bpy.context.object)

    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(
            radius=PLATE_RADIUS, depth=PLATE_WIDTH, vertices=32,
            rotation=(0, math.pi / 2, 0),
            location=(side * (BAR_HALF_LENGTH - 0.09), y, z))
        made.append(bpy.context.object)

    for obj in made:
        obj.data.materials.append(iron)
    return made
