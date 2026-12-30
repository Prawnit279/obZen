"""
Poses the figure. A pose says where the hips, back and bar are; the arms and
legs are worked out so the hands stay on the bar and the feet on the floor.

Only the right side is solved. The left is its mirror image, which is what a
barbell lift is.
"""

from __future__ import annotations

from dataclasses import dataclass
from math import radians

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

FINGERS = ('index', 'middle', 'ring', 'pinky')
# Where the bar sits in a closed hand, from the knuckles, in metres:
# back towards the wrist, and out from the palm, resting on the skin.
BAR_IN_HAND = (-0.008, 0.026)
BAR_RADIUS = 0.014
# From the middle of a finger bone out to its skin, knuckle to tip.
FINGER_DEPTH = (0.0095, 0.009, 0.008)
# Which way each thumb joint points: along the fingers, out of the palm, towards
# the little finger. It closes round the other side, over the fingertips.
THUMB = ((0.13, 0.95, -0.20), (0.66, 0.75, 0.0), (0.88, 0.30, 0.36))
# A bar on the upper back, measured on the standing body: Y and height.
BAR_ON_BACK = (0.102, 1.385)
MIRROR = Matrix.Diagonal((-1, 1, 1))


@dataclass(frozen=True)
class Pose:
    """One moment of a lift. Metres and degrees; the figure faces -Y."""
    hips: tuple[float, float]          # back (+Y) and height of the hip joints
    lean: float                        # torso, forward from upright
    bar: tuple[float, float] | None    # Y and height of its centre; None is on the back
    grip: float                        # half the distance between the hands
    elbows: tuple[float, float, float] # which way the right elbow points
    shoulders_back: float = 0.0        # shoulder blades drawn together, degrees
    look_up: float = 25.0              # how much of the lean the head undoes
    hanging: bool = False              # arms straight, and the bar as high as they leave it


def turn(axis: tuple[float, float, float] | Vector, degrees: float) -> Matrix:
    return Matrix.Rotation(radians(degrees), 3, Vector(axis))


def frame(along: Vector, side: Vector) -> Matrix:
    """An orientation from a direction and a rough sideways."""
    a = along.normalized()
    s = (side - a * side.dot(a)).normalized()
    return Matrix((a, s, a.cross(s))).transposed()


def bend_joint(start: Vector, end: Vector, first: float, second: float, towards: Vector) -> Vector:
    """The elbow or knee between two fixed points."""
    line = end - start
    reach = min(line.length, (first + second) * 0.999)
    along = line.normalized()
    d = (first**2 - second**2 + reach**2) / (2 * reach)
    out = (towards - along * towards.dot(along)).normalized()
    return start + along * d + out * max(first**2 - d**2, 0) ** 0.5


class Skeleton:
    def __init__(self, arm: bpy.types.Object) -> None:
        self.arm = arm
        self.rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
        self.head = {b.name: b.head_local.copy() for b in arm.data.bones}
        self.tail = {b.name: b.tail_local.copy() for b in arm.data.bones}
        self.parent = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}

        wrist, knuckles = self.head['hand.R'], Vector(arm['knuckles'])
        self.fingers_dir = (knuckles - wrist).normalized()
        across = Vector(arm['pinky1']) - Vector(arm['index1'])
        self.across = (across - self.fingers_dir * across.dot(self.fingers_dir)).normalized()
        palm = self.fingers_dir.cross(self.across)
        self.palm = palm if palm.x < 0 else -palm
        self.bar_from_wrist = (knuckles + self.fingers_dir * BAR_IN_HAND[0]
                               + self.palm * BAR_IN_HAND[1] - wrist)

    def length(self, bone: str) -> float:
        return (self.tail[bone] - self.head[bone]).length

    def pose(self, p: Pose) -> Vector:
        """Pose the figure and return where the bar ends up."""
        turns: dict[str, Matrix] = {}
        place: dict[str, Vector] = {}

        def put(bone: str, rotation: Matrix, at: Vector | None = None) -> None:
            """Turn a bone from rest; it hangs off its parent unless placed."""
            turns[bone] = rotation
            parent = self.parent[bone]
            place[bone] = at if at is not None else (
                place[parent] + turns[parent] @ (self.head[bone] - self.head[parent]))

        torso = turn((1, 0, 0), p.lean)
        hip = self.head['thigh.R']
        root = Vector((0, p.hips[0], p.hips[1])) - torso @ Vector((0, hip.y, hip.z)) + torso @ self.head['pelvis']
        put('pelvis', torso, root)
        bar = Vector((0, *p.bar)) if p.bar else root + torso @ (Vector((0, *BAR_ON_BACK)) - self.head['pelvis'])
        put('spine', torso)
        put('chest', torso)
        put('neck', turn((1, 0, 0), p.lean - p.look_up * 0.45))
        put('head', turn((1, 0, 0), p.lean - p.look_up))

        # Legs: feet where they stand at rest, knees over the toes.
        ankle = self.head['foot.R']
        toes = (self.tail['foot.R'] - ankle) * Vector((1, 1, 0))
        put('thigh.R', Matrix.Identity(3))
        start = place['thigh.R']
        self._reaches('legs', start, ankle, self.length('thigh.R') + self.length('shin.R'))
        knee = bend_joint(start, ankle, self.length('thigh.R'), self.length('shin.R'), toes)
        rest_side = Vector((1, 0, 0))
        for bone, a, b in (('thigh.R', start, knee), ('shin.R', knee, ankle)):
            side = toes.normalized().cross(Vector((0, 0, -1)))
            side = side if side.x > 0 else -side
            put(bone, frame(b - a, side) @ frame(self.tail[bone] - self.head[bone], rest_side).transposed(), a)
        put('foot.R', Matrix.Identity(3), ankle)

        bar = self._arm(p, torso, bar, put, place, turns)
        self._write(turns, place)
        return bar

    @staticmethod
    def _reaches(limbs: str, start: Vector, end: Vector, length: float) -> None:
        if (end - start).length > length:
            raise SystemExit(f'The {limbs} are {(end - start).length - length:.3f} m too short for this pose')

    def _arm(self, p: Pose, torso: Matrix, middle: Vector, put, place: dict, turns: dict) -> Vector:
        put('clavicle.R', torso @ turn((0, 0, 1), p.shoulders_back))
        put('upper_arm.R', torso)
        shoulder = place['upper_arm.R']
        bar = middle + Vector((p.grip, 0, 0))
        elbows = Vector(p.elbows)

        # Overhand: knuckles in line with the bar, little finger outwards.
        hand = Matrix.Identity(3)
        wrist = bar + Vector((0, 0, 0.09))
        rest_hand = frame(self.fingers_dir, self.across)
        forearm_length = (self.head['hand.R'] - self.head['forearm.R']).length
        for _ in range(12):
            elbow = bend_joint(shoulder, wrist, self.length('upper_arm.R'), forearm_length, elbows)
            along = wrist - elbow
            along.x = 0  # the bar stays level, so the wrist takes up any slant
            hand = frame(along, Vector((1, 0, 0))) @ rest_hand.transposed()
            wrist = bar - hand @ self.bar_from_wrist
            if p.hanging:
                reach = (self.length('upper_arm.R') + forearm_length) * 0.998
                sideways, forwards, _ = wrist - shoulder
                drop = shoulder.z - (reach**2 - sideways**2 - forwards**2) ** 0.5 - wrist.z
                bar.z += drop
                wrist.z += drop

        self._reaches('arms', shoulder, wrist, self.length('upper_arm.R') + forearm_length)
        upper, fore = elbow - shoulder, wrist - elbow
        rest_upper = self.tail['upper_arm.R'] - self.head['upper_arm.R']
        rest_fore = self.head['hand.R'] - self.head['forearm.R']
        # The inside of the elbow faces away from where the elbow points.
        upper_turn = frame(upper, -elbows) @ frame(rest_upper, Vector((0, -1, 0))).transposed()
        put('upper_arm.R', upper_turn, shoulder)
        lined_up = (upper_turn @ rest_fore).rotation_difference(fore).to_matrix() @ upper_turn
        # Turning the palm over happens along the forearm, not at the wrist.
        axis = fore.normalized()
        flat = lambda v: (v - axis * v.dot(axis)).normalized()
        now, wanted = flat(lined_up @ self.across), flat(hand @ self.across)
        roll = np.degrees(np.arctan2(now.cross(wanted).dot(axis), now.dot(wanted)))
        put('forearm.R', turn(axis, roll * 0.35) @ lined_up, elbow)
        put('forearm_twist.R', turn(axis, roll * 0.8) @ lined_up)
        put('hand.R', hand, wrist)

        def point(bone: str, along: float, out: float, across: float) -> None:
            wanted = self.fingers_dir * along + self.palm * out + self.across * across
            rest = self.tail[bone] - self.head[bone]
            put(bone, hand @ frame(wanted, self.across) @ frame(rest, self.across).transposed())

        # Each finger bone turns until it just touches the bar, so the hand
        # closes round whatever thickness it is given.
        knuckles = Vector(self.arm['knuckles'])
        for finger in FINGERS:
            offset = self.head[f'{finger}1.R'] - knuckles
            at = np.array([offset.dot(self.fingers_dir), offset.dot(self.palm)]) - BAR_IN_HAND
            for joint, depth in enumerate(FINGER_DEPTH, 1):
                bone = f'{finger}{joint}.R'
                to_bar = np.arctan2(-at[1], -at[0])
                angle = to_bar - np.arcsin(min(1, (BAR_RADIUS + depth) / np.hypot(*at)))
                step = np.array([np.cos(angle), np.sin(angle)])
                point(bone, *step, 0)
                at = at + step * self.length(bone)
        for joint, direction in enumerate(THUMB, 1):
            point(f'thumb{joint}.R', *direction)
        return Vector((0, bar.y, bar.z))

    def _write(self, turns: dict[str, Matrix], place: dict[str, Vector]) -> None:
        for bone in [b for b in turns if b.endswith('.R')]:
            left = bone.replace('.R', '.L')
            turns[left] = MIRROR @ turns[bone] @ MIRROR
            place[left] = MIRROR @ place[bone]
        posed = {name: Matrix.Translation(place[name]) @ (turns[name] @ self.rest[name].to_3x3()).to_4x4()
                 for name in turns}
        for name, matrix in posed.items():
            parent = self.parent[name]
            base = self.rest[name] if parent is None else (
                posed[parent] @ self.rest[parent].inverted() @ self.rest[name])
            self.arm.pose.bones[name].matrix_basis = base.inverted() @ matrix
