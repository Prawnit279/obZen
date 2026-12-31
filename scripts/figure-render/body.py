"""
Turns the CC0 base mesh into the one body every exercise uses: faceless, with a
skeleton down to the finger joints, saved ready to pose.

    blender --background --python scripts/figure-render/body.py -- \
        --mesh <human_base_meshes_bundle.blend> --out <figure.blend>

The mesh is Blender's "Human Base Meshes" bundle, realistic male. It stands
1.69 m tall with its feet at z 0, faces -Y, and its right side is +X.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import bpy
import numpy as np

MESH_OBJECT = 'GEO-body_male_realistic'
SCULPT_LEVEL = 2

# The mesh labels its own parts. These are the labels on the right side.
UPPER_ARM, FOREARM, HAND, THIGH, SHIN, FOOT = 21, 12, 9, 24, 15, 14
FINGERS = {  # knuckle to tip, then the nail
    'thumb': (80, 81, 82, 83), 'index': (76, 77, 78, 79), 'middle': (72, 73, 74, 75),
    'ring': (68, 69, 70, 71), 'pinky': (64, 65, 66, 67),
}

# Joints no label marks, in metres.
SHOULDER = (0.172, 0.018, 1.345)
HIP = (0.092, 0.012, 0.865)
SPINE = [('pelvis', (0, 0.02, 0.865)), ('spine', (0, 0.035, 0.985)), ('chest', (0, 0.045, 1.16)),
         ('neck', (0, 0.03, 1.40)), ('head', (0, -0.005, 1.505))]
SPINE_TOP = (0, -0.01, 1.68)

HEAD_AXIS_Y, HEAD_RADIUS, CHIN_Z = -0.03, 0.08, 1.462
SHEET_STIFFNESS = 1e-3
HAND_BEYOND, HAND_LINE = (0.335, 0.885), 0.4  # out past this X, below this height
EARS = (4, 5)
ARM_BONES = ('upper_arm', 'forearm', 'hand')
FACE_LINING = (2, 3, 7)  # eyelids and lips, whose inner folds are hidden from the front


def face_sets(mesh: bpy.types.Mesh) -> dict[int, set[int]]:
    """Vertex indices of each labelled part."""
    parts: dict[int, set[int]] = {}
    for polygon, label in zip(mesh.polygons, mesh.attributes['.sculpt_face_set'].data):
        parts.setdefault(label.value, set()).update(polygon.vertices)
    return parts


def find_joints(co: np.ndarray, parts: dict[int, set[int]]) -> dict[str, np.ndarray]:
    """Every joint on the right side: the middle of the ring two parts share."""
    def between(a: int, b: int) -> np.ndarray:
        ring = co[list(parts[a] & parts[b])]
        return (ring.min(0) + ring.max(0)) / 2

    joints = {'shoulder': np.array(SHOULDER), 'hip': np.array(HIP),
              'elbow': between(UPPER_ARM, FOREARM), 'wrist': between(FOREARM, HAND),
              'knee': between(THIGH, SHIN), 'ankle': between(SHIN, FOOT)}
    joints['toe'] = joints['ankle'] + np.array([0.045, -0.15, -0.06])
    for name, (first, second, third, nail) in FINGERS.items():
        joints[f'{name}1'] = between(HAND, first)
        joints[f'{name}2'] = between(first, second)
        joints[f'{name}3'] = between(second, third)
        joints[f'{name}4'] = co[list(parts[nail])].mean(0)
    joints['knuckles'] = (joints['index1'] + joints['pinky1']) / 2
    joints['midforearm'] = (joints['elbow'] + joints['wrist']) / 2
    return joints


def bone_table(joints: dict[str, np.ndarray]) -> list[tuple[str, np.ndarray, np.ndarray, str | None]]:
    """name, head, tail, parent; right side only, plus the centre line."""
    table: list[tuple[str, np.ndarray, np.ndarray, str | None]] = []
    points = [np.array(p, float) for _, p in SPINE] + [np.array(SPINE_TOP, float)]
    for i, (name, _) in enumerate(SPINE):
        table.append((name, points[i], points[i + 1], SPINE[i - 1][0] if i else None))
    j = joints
    table += [
        ('clavicle.R', np.array([0.025, 0.0, 1.365]), j['shoulder'], 'chest'),
        ('upper_arm.R', j['shoulder'], j['elbow'], 'clavicle.R'),
        ('forearm.R', j['elbow'], j['midforearm'], 'upper_arm.R'),
        ('forearm_twist.R', j['midforearm'], j['wrist'], 'forearm.R'),
        ('hand.R', j['wrist'], j['knuckles'], 'forearm_twist.R'),
        ('thigh.R', j['hip'], j['knee'], 'pelvis'),
        ('shin.R', j['knee'], j['ankle'], 'thigh.R'),
        ('foot.R', j['ankle'], j['toe'], 'shin.R'),
    ]
    for finger in FINGERS:
        for i in (1, 2, 3):
            parent = 'hand.R' if i == 1 else f'{finger}{i - 1}.R'
            table.append((f'{finger}{i}.R', j[f'{finger}{i}'], j[f'{finger}{i + 1}'], parent))
    return table


def build_armature(table: list) -> bpy.types.Object:
    arm = bpy.data.objects.new('Figure', bpy.data.armatures.new('Figure'))
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    bones = arm.data.edit_bones
    for name, head, tail, parent in table:
        for side in ('.R', '.L') if name.endswith('.R') else ('',):
            flip = np.array([-1 if side == '.L' else 1, 1, 1])
            bone = bones.new(name.replace('.R', side))
            bone.head, bone.tail = head * flip, tail * flip
            if parent:
                bone.parent = bones[parent.replace('.R', side)]
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def bind(body: bpy.types.Object, arm: bpy.types.Object, parts: dict[int, set[int]]) -> None:
    """Automatic weights for the body; the fingers' own labels for the fingers."""
    fingers = [b for b in arm.data.bones if b.name[:-3] in FINGERS]
    for bone in fingers:
        bone.use_deform = False
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for bone in fingers:
        bone.use_deform = True

    # The left hand's labels differ, so each left vertex borrows from its mirror.
    co = np.array([v.co for v in body.data.vertices])
    right = {i: [] for labels in FINGERS.values() for k in labels for i in parts[k]}
    for finger, (first, second, third, nail) in FINGERS.items():
        for i, labels in enumerate(((first,), (second,), (third, nail)), 1):
            for label in labels:
                for v in parts[label]:
                    right[v].append(f'{finger}{i}.R')
    in_palm = parts[HAND]
    keys = np.array(list(right))
    left_pool = np.where(co[:, 0] < -0.3)[0]
    owners: dict[int, list[str]] = {}
    for v, names in right.items():
        names = sorted(set(names)) + (['hand.R'] if v in in_palm else [])
        owners[v] = names
        mirrored = left_pool[np.argmin(np.abs(co[left_pool] - co[v] * [-1, 1, 1]).sum(1))]
        owners[int(mirrored)] = [n.replace('.R', '.L') for n in names]
    for bone in fingers:
        body.vertex_groups.new(name=bone.name)
    for v, names in owners.items():
        for group in list(body.data.vertices[v].groups):
            body.vertex_groups[group.group].remove([v])
        for name in names:
            body.vertex_groups[name].add([v], 1 / len(names), 'REPLACE')
    print('finger vertices', len(keys), 'unweighted',
          sum(1 for v in body.data.vertices if not v.groups))


def neighbours_of(mesh: bpy.types.Mesh) -> list[set[int]]:
    neighbours: list[set[int]] = [set() for _ in mesh.vertices]
    for edge in mesh.edges:
        i, j = edge.vertices
        neighbours[i].add(j)
        neighbours[j].add(i)
    return neighbours


def spread_evenly(neighbours: list[set[int]], chosen: np.ndarray, values: np.ndarray) -> np.ndarray:
    """New values for the chosen points, each the average of its neighbours', running smoothly in from the edge."""
    column = {int(v): k for k, v in enumerate(np.where(chosen)[0])}
    system, known = np.eye(len(column)), np.zeros((len(column), values.shape[1]))
    for v, r in column.items():
        for n in neighbours[v]:
            if n in column:
                system[r, column[n]] -= 1 / len(neighbours[v])
            else:
                known[r] += values[n] / len(neighbours[v])
    return np.linalg.solve(system, known)


def even_weights(body: bpy.types.Object, face: np.ndarray) -> None:
    """
    Points that lined the mouth were bound to the neck and shoulders. Now that
    they are skin they must move with the skin around them, or they poke out.
    """
    weights = np.zeros((len(body.data.vertices), len(body.vertex_groups)))
    for v in body.data.vertices:
        for g in v.groups:
            weights[v.index, g.group] = g.weight
    new = spread_evenly(neighbours_of(body.data), face, weights)
    for v, row in zip(np.where(face)[0].tolist(), new):
        for group, weight in zip(body.vertex_groups, row):
            if weight > 0:
                group.add([v], float(weight), 'REPLACE')


def blank_face(mesh: bpy.types.Mesh, co: np.ndarray, parts: dict[int, set[int]]) -> tuple[np.ndarray, np.ndarray]:
    """
    The base mesh with a smooth skin where its face was, and which points moved.

    Points are read as if the head were a cylinder: how far round, how high,
    how far out. The face's points are first spread evenly inside their outline,
    which unfolds the lips, nostrils and eyelids. How far out they sit then
    comes from a thin sheet bent to fit the skin around the face, so the head
    keeps its shape without anyone having to draw one.
    """
    x, y, z = co.T
    face = (y < -0.05) & (z > 1.468) & (z < 1.632) & (np.abs(x) < 0.066)
    for label in FACE_LINING:
        face[list(parts[label])] = True
    for label in EARS:
        face[list(parts[label])] = False

    round_by = np.arctan2(x, HEAD_AXIS_Y - y)
    out_by = np.hypot(x, HEAD_AXIS_Y - y)
    spread = np.column_stack([round_by * HEAD_RADIUS, z])

    neighbours = neighbours_of(mesh)
    flat = spread_evenly(neighbours, face, spread)

    inside = set(np.where(face)[0].tolist())
    rim = {n for v in inside for n in neighbours[v]} - inside
    for _ in range(3):
        rim |= {n for v in rim for n in neighbours[v]} - inside
    # Not the underside of the chin, which folds away from the face.
    rim -= set().union(*(parts[k] for k in EARS))
    around = [v for v in rim if z[v] > CHIN_Z and abs(round_by[v]) < 1.9]

    def bend(points: np.ndarray) -> np.ndarray:
        d2 = ((points[:, None] - spread[around][None]) ** 2).sum(2)
        return np.hstack([d2 * np.log(d2 + 1e-12), np.ones((len(points), 1)), points])

    size = len(around)
    fit = np.zeros((size + 3, size + 3))
    fit[:size] = bend(spread[around])
    fit[size:, :size] = fit[:size, size:].T
    fit[range(size), range(size)] += SHEET_STIFFNESS
    weights = np.linalg.solve(fit, np.r_[out_by[around], 0, 0, 0])

    angle, radius = flat[:, 0] / HEAD_RADIUS, bend(flat) @ weights
    out = co.copy()
    out[face] = np.column_stack([radius * np.sin(angle), HEAD_AXIS_Y - radius * np.cos(angle), flat[:, 1]])
    return out, face


def subdivided(body: bpy.types.Object, co: np.ndarray, levels: int) -> np.ndarray:
    """Point positions after plain smoothing subdivision, in the sculpt's order."""
    copy = body.data.copy()
    copy.vertices.foreach_set('co', co.ravel())
    obj = bpy.data.objects.new('Smooth', copy)
    bpy.context.collection.objects.link(obj)
    modifier = obj.modifiers.new('Subdivide', 'SUBSURF')
    modifier.levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    result = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get('co', result)
    bpy.data.objects.remove(obj)
    return result.reshape(-1, 3)


def smoothed(mesh: bpy.types.Mesh, values: np.ndarray, rounds: int = 60) -> np.ndarray:
    """
    Values averaged with their neighbours'.
    """
    edges = np.empty(len(mesh.edges) * 2, np.int32)
    mesh.edges.foreach_get('vertices', edges)
    a, b = edges.reshape(-1, 2).T
    count = len(values)
    degree = np.bincount(a, minlength=count) + np.bincount(b, minlength=count) + 1
    for _ in range(rounds):
        values = np.column_stack([
            (v + np.bincount(a, v[b], count) + np.bincount(b, v[a], count)) / degree for v in values.T])
    return values


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--mesh', required=True)
    parser.add_argument('--out', required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if not Path(args.mesh).is_file():
        raise SystemExit(f'No base mesh at {args.mesh}')

    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj)
    with bpy.data.libraries.load(args.mesh, link=False) as (_, wanted):
        wanted.objects = [MESH_OBJECT]
    body = wanted.objects[0]
    bpy.context.collection.objects.link(body)
    body.location = (0, 0, 0)

    parts = face_sets(body.data)
    base = np.array([v.co for v in body.data.vertices])
    joints = find_joints(base, parts)
    arm = build_armature(bone_table(joints))
    bind(body, arm, parts)

    blank, face = blank_face(body.data, base, parts)
    even_weights(body, face)
    blank = subdivided(body, blank, SCULPT_LEVEL)
    # The same subdivision on a 0-or-1 'coordinate' says how much of each new
    # point belongs to the face.
    amount = subdivided(body, np.repeat(face[:, None], 3, 1).astype(float), SCULPT_LEVEL)

    # Bake the sculpted detail in, so the skeleton moves the finished surface.
    sculpt = next(m for m in body.modifiers if m.type == 'MULTIRES')
    sculpt.levels = SCULPT_LEVEL
    bpy.context.view_layer.objects.active = body
    body.modifiers.move(body.modifiers.find(sculpt.name), 0)
    bpy.ops.object.modifier_apply(modifier=sculpt.name)
    detailed = body.data
    body.modifiers['Armature'].use_deform_preserve_volume = True

    count = len(detailed.vertices)
    co = np.empty(count * 3)
    detailed.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    co = co + (blank - co) * np.clip(amount, 0, 1)
    # The seam under the jaw would otherwise be inked in, and look like a mouth.
    jaw = (co[:, 1] < -0.05) & (co[:, 2] > 1.43) & (co[:, 2] < 1.52)
    share = smoothed(detailed, np.repeat(jaw[:, None], 3, 1).astype(float), 20)
    co = (co + (smoothed(detailed, co, 80) - co) * share).ravel()
    detailed.vertices.foreach_set('co', co)
    detailed.update()
    for polygon in detailed.polygons:
        polygon.use_smooth = True

    # Where each point rested, so the muscle maps stay put however it is posed.
    normals = np.empty(count * 3)
    detailed.vertices.foreach_get('co', co)
    detailed.vertices.foreach_get('normal', normals)
    # The figure's front and back meet where the normals turn, and a rough turn
    # leaves flecks of the wrong muscle.
    normals = smoothed(detailed, normals.reshape(-1, 3))
    normals = (normals / np.linalg.norm(normals, axis=1, keepdims=True)).ravel()
    for name, values in (('rest', co), ('rest_normal', normals)):
        detailed.attributes.new(name, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', values)

    # The maps are flat, so the arm's colours would also land on the ribs behind it.
    limbs = [g.index for g in body.vertex_groups if g.name.startswith(ARM_BONES)]
    on_arm = [sum(g.weight for g in v.groups if g.group in limbs) for v in detailed.vertices]
    detailed.attributes.new('on_arm', 'FLOAT', 'POINT').data.foreach_set('value', on_arm)

    # Hands are small: they get a finer outline, and ink in the dips between the
    # fingers and knuckles, or they close into a lump.
    co = co.reshape(-1, 3)
    normals = normals.reshape(-1, 3)
    is_hand = (np.abs(co[:, 0]) > HAND_BEYOND[0]) & (co[:, 2] < HAND_BEYOND[1])
    dip = ((smoothed(detailed, co, 12) - co) * normals).sum(1) * is_hand
    detailed.attributes.new('crease', 'FLOAT', 'POINT').data.foreach_set('value', dip * 1000)
    print('hand dips, mm', np.percentile(dip[is_hand] * 1000, (50, 80, 90, 95, 99)).round(2))
    line = body.vertex_groups.new(name='Line')
    line.add(np.where(~is_hand)[0].tolist(), 1.0, 'REPLACE')
    line.add(np.where(is_hand)[0].tolist(), HAND_LINE, 'REPLACE')

    # What posing needs to know about the hands.
    for name in ('knuckles', 'index1', 'pinky1'):
        arm[name] = joints[name].tolist()
    body.name = 'Body'
    print('verts', count, {k: v.round(3).tolist() for k, v in joints.items() if not k[-1].isdigit()})
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args.out).resolve()), compress=True)


main()
