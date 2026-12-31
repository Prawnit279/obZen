"""
Poses the figure. A pose says where the hips, back and bar are; the arms and
legs are worked out so the hands stay on the bar and the feet on the floor.

Only right arms and legs are ever solved. The left ones are the mirror image of
a right side: the same one, or for a one-sided lift, that of a second pose.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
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
# A bar on the upper back, or across the front of the shoulders, measured on
# the standing body: Y and height.
BAR_ON_BACK = (0.102, 1.385)
BAR_ON_FRONT = (-0.098, 1.388)
MIRROR = Matrix.Diagonal((-1, 1, 1))


@dataclass(frozen=True)
class Pose:
    """One moment of a lift. Metres and degrees; the figure faces -Y."""
    hips: tuple[float, float]          # back (+Y) and height of the hip joints
    lean: float                        # torso, forward from upright
    bar: tuple[float, float]           # Y and height of what is held
    grip: float                        # half the distance between the hands
    elbows: tuple[float, float, float] # which way the right elbow points
    shoulders_back: float = 0.0        # shoulder blades drawn together, degrees
    shrug: float = 0.0                 # shoulders raised, degrees
    look_up: float = 25.0              # how much of the lean the head undoes
    on_torso: bool = False             # `bar` was measured standing, and goes where the torso goes
    hanging: bool = False              # arms straight, and the bar as high as they leave it
    locked: float = 0.0                # 1 keeps the arm almost straight, and the bar as far off as that puts it
    # The right hand's grip, from forefinger to little finger. Overhand is
    # (1, 0, 0), underhand (-1, 0, 0), palms facing with arms down (0, 1, 0).
    handle: tuple[float, float, float] = (1, 0, 0)
    wrist: float = 0.0                 # bent back, degrees
    feet: tuple[float, float, float] = (0, 0, 0)  # moved out, back and up from standing
    toes_out: float = 0.0              # turned out further than standing
    tiptoe: float = 0.0                # the sole's slope; -90 is flat against a wall in front
    sole_in: float = 0.0               # the foot tipped onto its outer edge; 90 faces the other sole
    open_hand: bool = False            # palm flat instead of closed round a bar
    roll: float = 0.0                  # the finished pose tipped onto its right side, degrees
    lift: float = 0.0                  # and then raised to rest on the floor
    side: float = 0.0                  # the trunk bent to the figure's right, degrees
    bell: float = 0.0                  # a kettlebell: 0 swings from the fingers, 115 rests on the forearm
    curl: float = 0.0                  # the back rounded forward from the hips up, degrees
    twist: float = 0.0                 # shoulders turned the way `across` moves the hands, degrees
    across: float = 0.0                # what is held, moved to the figure's right
    left: Pose | None = None           # the left arm and leg, given as if they were the right ones


@dataclass(frozen=True)
class Contact:
    """Where the figure ends up: its right hand, the ball of its right foot, its right knee."""
    hand: Vector
    handle: Vector
    fingers: Vector   # which way they point
    bell: Vector      # from the handle to a kettlebell's middle
    foot: Vector
    knee: Vector
    shin: Matrix      # how far it has turned from standing
    ankle: Vector
    ankle_rest: Vector
    torso: Matrix
    root: Vector      # what the ribcage turns about
    root_rest: Vector
    left: Contact | None = None

    def on_torso(self, y: float, z: float) -> Vector:
        return self.root + self.torso @ (Vector((0, y, z)) - self.root_rest)

    def on_shin(self, point: Vector) -> Vector:
        return self.ankle + self.shin @ (point - self.ankle_rest)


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

    def pose(self, p: Pose) -> Contact:
        turns, place, right = self._side(p)
        other = replace(p.left, hips=p.hips, lean=p.lean) if p.left else replace(p, across=-p.across)
        left_turns, left_place, left = self._side(replace(other, twist=-p.twist, side=-p.side))
        for bone in [b for b in turns if b.endswith('.R')]:
            turns[bone.replace('.R', '.L')] = MIRROR @ left_turns[bone] @ MIRROR
            place[bone.replace('.R', '.L')] = MIRROR @ left_place[bone]
        if p.roll:
            tipped, up = turn((0, 1, 0), p.roll), Vector((0, 0, p.lift))
            turns = {bone: tipped @ way for bone, way in turns.items()}
            place = {bone: tipped @ at + up for bone, at in place.items()}
        self._write(turns, place)
        flipped = {f: MIRROR @ getattr(left, f) for f in ('hand', 'handle', 'fingers', 'bell', 'foot', 'knee', 'ankle', 'ankle_rest')}
        flipped['shin'] = MIRROR @ left.shin @ MIRROR
        return replace(right, left=replace(left, **flipped))

    def _side(self, p: Pose) -> tuple[dict[str, Matrix], dict[str, Vector], Contact]:
        """The trunk and the right arm and leg."""
        turns: dict[str, Matrix] = {}
        place: dict[str, Vector] = {}

        def put(bone: str, rotation: Matrix, at: Vector | None = None) -> None:
            """Turn a bone from rest; it hangs off its parent unless placed."""
            turns[bone] = rotation
            parent = self.parent[bone]
            place[bone] = at if at is not None else (
                place[parent] + turns[parent] @ (self.head[bone] - self.head[parent]))

        def bent(share: float) -> Matrix:
            return turn((0, 1, 0), p.side * share)

        torso = bent(0.35) @ turn((1, 0, 0), p.lean)
        hip = self.head['thigh.R']
        root = Vector((0, p.hips[0], p.hips[1])) - torso @ Vector((0, hip.y, hip.z)) + torso @ self.head['pelvis']
        put('pelvis', torso, root)
        put('spine', bent(0.7) @ turn((1, 0, 0), p.lean + p.curl * 0.5))
        ribs = bent(1) @ turn((1, 0, 0), p.lean + p.curl)
        put('chest', ribs @ turn((0, 0, 1), p.twist))
        bar = Vector((p.across, *p.bar))
        if p.on_torso:
            bar = Vector((p.across, 0, 0)) + place['chest'] + ribs @ (Vector((0, *p.bar)) - self.head['chest'])
        put('neck', bent(0.8) @ turn((1, 0, 0), p.lean + p.curl - p.look_up * 0.45))
        put('head', bent(0.6) @ turn((1, 0, 0), p.lean + p.curl - p.look_up))

        foot, knee = self._leg(p, put, place)
        hand = self._arm(p, turns['chest'], bar, put, place, turns)
        hangs = self.fingers_dir * np.cos(radians(p.bell)) - self.palm * np.sin(radians(p.bell))
        return turns, place, Contact(
            hand, Vector(p.handle).normalized(), turns['hand.R'] @ self.fingers_dir, turns['hand.R'] @ hangs, foot, knee,
            turns['shin.R'], place['foot.R'], self.head['foot.R'], ribs, place['chest'], self.head['chest'])

    def _leg(self, p: Pose, put, place: dict) -> tuple[Vector, Vector]:
        """Knees go over the toes, wherever the foot is. Returns the ball of the foot and the knee."""
        rest_ankle = self.head['foot.R']
        rest_toes = (self.tail['foot.R'] - rest_ankle) * Vector((1, 1, 0))
        rest_ball = (rest_ankle + rest_toes * 0.75) * Vector((1, 1, 0))
        foot = turn((0, 0, 1), p.toes_out) @ turn((0, 1, 0), p.sole_in) @ turn((1, 0, 0), p.tiptoe)
        ball = rest_ball + Vector(p.feet)
        ankle = ball + foot @ (rest_ankle - rest_ball)
        toes = foot @ rest_toes
        side = foot @ Vector((-rest_toes.y, rest_toes.x, 0)).normalized()

        # A tipped foot takes the knee out with it.
        over = toes + foot @ Vector((0, 0, rest_toes.length * np.sin(radians(p.sole_in))))

        put('thigh.R', Matrix.Identity(3))
        start = place['thigh.R']
        self._reaches('legs', start, ankle, self.length('thigh.R') + self.length('shin.R'))
        knee = bend_joint(start, ankle, self.length('thigh.R'), self.length('shin.R'), over)
        for bone, a, b in (('thigh.R', start, knee), ('shin.R', knee, ankle)):
            rest = frame(self.tail[bone] - self.head[bone], Vector((1, 0, 0)))
            put(bone, frame(b - a, side) @ rest.transposed(), a)
        put('foot.R', foot, ankle)
        return ball, knee

    @staticmethod
    def _reaches(limbs: str, start: Vector, end: Vector, length: float) -> None:
        if (end - start).length > length:
            raise SystemExit(f'The {limbs} are {(end - start).length - length:.3f} m too short for this pose')

    def _arm(self, p: Pose, torso: Matrix, middle: Vector, put, place: dict, turns: dict) -> Vector:
        put('clavicle.R', torso @ turn((0, 1, 0), -p.shrug) @ turn((0, 0, 1), p.shoulders_back))
        put('upper_arm.R', torso)
        shoulder = place['upper_arm.R']
        bar = middle + Vector((p.grip, 0, 0))
        elbows = Vector(p.elbows)

        # Knuckles in line with the handle.
        handle = Vector(p.handle).normalized()
        hand = Matrix.Identity(3)
        wrist = bar + Vector((0, 0, 0.09))
        rest_hand = frame(self.fingers_dir, self.across)
        forearm_length = (self.head['hand.R'] - self.head['forearm.R']).length
        for _ in range(12):
            elbow = bend_joint(shoulder, wrist, self.length('upper_arm.R'), forearm_length, elbows)
            along = wrist - elbow
            along = (along - handle * along.dot(handle)).normalized()  # the wrist takes up any slant
            hand = frame(along, handle) @ rest_hand.transposed()
            back = along * np.cos(radians(p.wrist)) - (hand @ self.palm) * np.sin(radians(p.wrist))
            hand = frame(back, handle) @ rest_hand.transposed()
            wrist = bar - hand @ self.bar_from_wrist
            if p.hanging:
                reach = (self.length('upper_arm.R') + forearm_length) * 0.998
                sideways, forwards, _ = wrist - shoulder
                drop = shoulder.z - (reach**2 - sideways**2 - forwards**2) ** 0.5 - wrist.z
                bar.z += drop
                wrist.z += drop
            elif p.locked:
                reach = (self.length('upper_arm.R') + forearm_length) * 0.99
                hold = min(max(p.locked, 0), 1) ** 2  # near straight, a hair shorter is a big bend: start early
                out = ((wrist - shoulder).normalized() * reach + shoulder - wrist) * hold
                bar, wrist = bar + out, wrist + out

        self._reaches('arms', shoulder, wrist, self.length('upper_arm.R') + forearm_length)
        upper, fore = elbow - shoulder, wrist - elbow
        rest_upper = self.tail['upper_arm.R'] - self.head['upper_arm.R']
        rest_fore = self.head['hand.R'] - self.head['forearm.R']
        # The inside of the elbow faces the line from shoulder to wrist, however
        # straight the arm. Going by `elbows` alone turns the arm inside out
        # when it points nearly the way the elbow does.
        line = (wrist - shoulder).normalized()
        upper_turn = frame(upper, line * elbows.dot(line) - elbows) @ frame(rest_upper, Vector((0, -1, 0))).transposed()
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

        self._close_hand(p, hand, put)
        return bar

    def _close_hand(self, p: Pose, hand: Matrix, put) -> None:
        def point(bone: str, along: float, out: float, across: float) -> None:
            wanted = self.fingers_dir * along + self.palm * out + self.across * across
            rest = self.tail[bone] - self.head[bone]
            put(bone, hand @ frame(wanted, self.across) @ frame(rest, self.across).transposed())

        if p.open_hand:
            for bone in [f'{f}{j}.R' for f in (*FINGERS, 'thumb') for j in (1, 2, 3)]:
                put(bone, hand)
            return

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

    def _write(self, turns: dict[str, Matrix], place: dict[str, Vector]) -> None:
        posed = {name: Matrix.Translation(place[name]) @ (turns[name] @ self.rest[name].to_3x3()).to_4x4()
                 for name in turns}
        for name, matrix in posed.items():
            parent = self.parent[name]
            base = self.rest[name] if parent is None else (
                posed[parent] @ self.rest[parent].inverted() @ self.rest[name])
            self.arm.pose.bones[name].matrix_basis = base.inverted() @ matrix
