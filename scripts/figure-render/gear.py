"""
What the figure lifts, and what it sits, lies or stands on.

Positions are metres, Y and Z as in `skeleton.py`. A part that `follows` the
hands, feet, knees, shins or torso is placed from there instead of from the floor.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

from paint import RUBBER, STEEL, flat_material, outline
from skeleton import BAR_RADIUS, MIRROR, Contact

Point = tuple[float, float, float]
SLEEVE_FROM, BAR_HALF, PLATE_AT = 0.655, 0.90, 0.70
BIG_PLATE, SMALL_PLATE = 0.225, 0.14
EZ_SLEEVE_FROM, EZ_HALF, EZ_PLATE_AT = 0.42, 0.60, 0.46
# One half of a bent bar: out from the middle, and how far it dips.
EZ_BENDS = ((0, 0), (0.055, 0), (0.115, -0.034), (0.175, 0.0), (0.27, -0.045), (0.33, 0), (EZ_SLEEVE_FROM, 0))


@dataclass(frozen=True)
class Box:
    size: Point
    at: Point
    tilt: float = 0.0           # degrees about X; positive tips the back up
    pad: bool = True            # dark padding, or bare steel
    follows: str | None = None  # a key of `carriers`
    both: bool = False          # one each side


@dataclass(frozen=True)
class Rod:
    start: Point
    end: Point
    radius: float = 0.02
    pad: bool = False
    follows: str | None = None
    both: bool = False


@dataclass(frozen=True)
class Cable:
    """A line from a fixed pulley to what is held; thick enough, it is a machine's arm."""
    pulley: Point
    to: str = 'middle'          # a key of `cable_paths`
    radius: float = 0.004
    past: tuple[Point, ...] = ()  # where it bends round the front of the body, as the body stands at rest
    offset: Point = (0, 0, 0)     # ends this far from there
    both: bool = False            # its mirror image too, where one line would do


@dataclass(frozen=True)
class Band:
    """Stretched between the two hands or ankles."""
    between: str                # 'hand' or 'ankle'


@dataclass(frozen=True)
class Ball:
    """Resting on the floor, under the feet."""
    radius: float
    behind_toes: float


Part = Box | Rod | Cable | Band | Ball

FLAT_BENCH: tuple[Part, ...] = (
    Box((0.27, 1.02, 0.075), (0, 0.82, 0.3925)), Box((0.06, 0.85, 0.05), (0, 0.82, 0.330), pad=False),
    Box((0.05, 0.05, 0.31), (0, 0.48, 0.155), pad=False), Box((0.05, 0.05, 0.31), (0, 1.18, 0.155), pad=False),
    Box((0.42, 0.06, 0.04), (0, 0.48, 0.020), pad=False), Box((0.42, 0.06, 0.04), (0, 1.18, 0.020), pad=False),
)


def cable_tower(height: float, reach: float, to: str = 'middle') -> tuple[Part, ...]:
    """A post in front of the figure, or behind, with its pulley at this height and Y."""
    post = reach + 0.22 if reach > 0.5 else min(reach, -0.42) - 0.22
    top = max(height + 0.10, 1.30)
    return (Box((0.12, 0.09, top), (0, post, top / 2), pad=False), Box((0.62, 0.34, 0.05), (0, post, 0.025), pad=False),
            Box((0.05, abs(reach - post), 0.05), (0, (reach + post) / 2, height), pad=False),
            Rod((-0.022, reach, height), (0.022, reach, height), 0.045, pad=True), Cable((0, reach, height), to))


def levers(y: float, z: float, post: float, half: float = 0.42) -> tuple[Part, ...]:
    """A machine's two arms, from pivots at this Y and height to the hands; the post may stand elsewhere."""
    return (Box((0.12, 0.09, z), (0, post, z / 2), pad=False), Box((0.62, 0.30, 0.04), (0, post, 0.02), pad=False),
            Rod((-half, post, z), (half, post, z), 0.028),
            *((Rod((half, post, z), (half, y, z), 0.028, both=True),) if post != y else ()),
            Cable((half, y, z), 'each hand', 0.018))


class Workshop:
    """Makes parts in the two materials, each with its ink line."""

    def __init__(self, line: bpy.types.Material) -> None:
        self.line = line
        self.steel, self.rubber = flat_material('Steel', STEEL), flat_material('Rubber', RUBBER)

    def _finish(self, part: bpy.types.Object, pad: bool, bevel: float) -> bpy.types.Object:
        part.data.materials.append(self.rubber if pad else self.steel)
        rounding = part.modifiers.new('Bevel', 'BEVEL')
        rounding.width, rounding.segments = bevel, 3
        bpy.ops.object.shade_auto_smooth()
        outline(part, self.line)
        return part

    def rod(self, start: Vector, end: Vector, radius: float, pad: bool = False,
            bevel: float | None = None) -> bpy.types.Object:
        along = end - start
        bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=along.length, vertices=96, location=(start + end) / 2)
        part = bpy.context.object
        part.rotation_euler = along.to_track_quat('Z', 'Y').to_euler()
        return self._finish(part, pad, bevel if bevel is not None else min(radius, along.length) * 0.12)

    def box(self, size: Point, at: Vector, turned: Matrix, pad: bool) -> bpy.types.Object:
        bpy.ops.mesh.primitive_cube_add(size=1, location=at)
        part = bpy.context.object
        part.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False)
        part.rotation_euler = turned.to_euler()
        return self._finish(part, pad, min(min(size) / 4, 0.02))

    def bent(self, points: list[Vector], radius: float) -> bpy.types.Object:
        """A rod through several points, rounded at the bends."""
        curve = bpy.data.curves.new('Bent', 'CURVE')
        curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', radius, 8
        spline = curve.splines.new('POLY')
        spline.points.add(len(points) - 1)
        for point, at in zip(spline.points, points):
            point.co = (*at, 1)
        part = bpy.data.objects.new('Bent', curve)
        bpy.context.collection.objects.link(part)
        bpy.context.view_layer.objects.active = part
        part.select_set(True)
        bpy.ops.object.convert(target='MESH')
        part = bpy.context.object
        part.data.materials.append(self.steel)
        bpy.ops.object.shade_smooth()
        outline(part, self.line)
        return part


def _loaded(shop: Workshop, at: Vector, plate: float, sleeve_from: float, half: float, plate_at: float) -> None:
    """Sleeves, collars and a plate at each end of a bar."""
    for side in (-1, 1):
        def rod(radius: float, middle: float, width: float, pad: bool = False, bevel: float = 0.004) -> None:
            reach = Vector((width / 2, 0, 0))
            centre = at + Vector((side * middle, 0, 0))
            shop.rod(centre - reach, centre + reach, radius, pad, bevel)
        rod(0.025, (half + sleeve_from) / 2, half - sleeve_from, bevel=0.003)
        rod(0.040, sleeve_from, 0.030)
        rod(plate, plate_at, 0.040, True, 0.008)
        rod(plate * 0.80, plate_at, 0.044, True)
        rod(0.055, plate_at, 0.054)


def barbell(shop: Workshop, at: Vector, plate: float = BIG_PLATE) -> None:
    shop.rod(at - Vector((SLEEVE_FROM, 0, 0)), at + Vector((SLEEVE_FROM, 0, 0)), BAR_RADIUS, bevel=0.001)
    _loaded(shop, at, plate, SLEEVE_FROM, BAR_HALF, PLATE_AT)


def ez_bar(shop: Workshop, hold: Contact) -> None:
    """Turned so that the bend in each hand lies along that hand's grip."""
    slope = Vector((0, hold.handle.y, hold.handle.z))
    up = -slope.normalized()
    xs, zs = zip(*EZ_BENDS)
    hands_dip = float(np.interp(abs(hold.hand.x), xs, zs))
    middle = Vector((0, hold.hand.y, hold.hand.z)) - up * hands_dip
    half = [Vector((x, 0, 0)) + up * z for x, z in EZ_BENDS]
    points = [p * Vector((-1, 1, 1)) for p in half[:0:-1]] + half
    shop.bent([middle + p for p in points], BAR_RADIUS)
    _loaded(shop, middle, SMALL_PLATE, EZ_SLEEVE_FROM, EZ_HALF, EZ_PLATE_AT)


def trap_bar(shop: Workshop, at: Vector) -> None:
    """A six-sided frame to stand inside, handles at the hands."""
    x = abs(at.x)
    middle = Vector((0, at.y, at.z))
    corners = [(-0.56, 0), (-x, -0.30), (x, -0.30), (0.56, 0), (x, 0.30), (-x, 0.30), (-0.56, 0)]
    shop.bent([middle + Vector((cx, cy, 0)) for cx, cy in corners], 0.017)
    for side in (-1, 1):
        shop.rod(middle + Vector((side * x, -0.30, 0)), middle + Vector((side * x, 0.30, 0)), BAR_RADIUS)
    _loaded(shop, middle, BIG_PLATE, 0.57, 0.84, 0.64)


def dumbbell(shop: Workshop, at: Vector, along: Vector, size: float = 1.0) -> None:
    shop.rod(at - along * 0.075 * size, at + along * 0.075 * size, BAR_RADIUS)
    for end in (-1, 1):
        for radius, near, far in ((0.050, 0.062, 0.088), (0.042, 0.088, 0.108)):
            shop.rod(at + along * end * near * size, at + along * end * far * size, radius * size, True, 0.005)


def kettlebell(shop: Workshop, at: Vector, along: Vector, to_bell: Vector, half: float = 0.058) -> None:
    centre = at + to_bell * 0.165
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.095, segments=96, ring_count=48, location=centre)
    shop._finish(bpy.context.object, True, 0.001)
    shop.bent([centre - along * half * 0.9, at - along * half * 1.05 + to_bell * 0.025, at - along * half * 0.75,
               at + along * half * 0.75, at + along * half * 1.05 + to_bell * 0.025, centre + along * half * 0.9], BAR_RADIUS)


def landmine(shop: Workshop, middle: Vector, pivot: Point, past_hands: float) -> None:
    """A bar with one end held to the floor, and a plate where the other one's sleeve starts."""
    start = Vector(pivot)
    along = (middle - start).normalized()
    past = middle + along * past_hands
    shop.rod(start, past, BAR_RADIUS)
    shop.rod(past, past + along * 0.34, 0.025)
    shop.rod(past - along * 0.015, past + along * 0.015, 0.040)
    shop.rod(past + along * 0.03, past + along * 0.07, SMALL_PLATE * 1.2, True, 0.008)
    shop.box((0.16, 0.16, 0.05), Vector((start.x, start.y, 0.025)), Matrix.Identity(3), False)


def short_bar(shop: Workshop, at: Vector, half: float = 0.27) -> None:
    """The straight handle on a cable."""
    reach = Vector((half, 0, 0))
    shop.rod(at - reach, at + reach, BAR_RADIUS)
    for side in (-1, 1):
        shop.rod(at + reach * side * 0.97, at + reach * side * 1.05, 0.020)


def shared_handle(shop: Workshop, near: Vector, far: Vector) -> None:
    """One handle with a hand above the other."""
    past = (near - far).normalized() * 0.07
    shop.rod(far - past, near + past, BAR_RADIUS)


def hold_weight(shop: Workshop, held: str | None, hold: Contact, middle: Vector) -> None:
    """Whatever is in the hands."""
    {
        'barbell': lambda: barbell(shop, middle),
        'light barbell': lambda: barbell(shop, middle, SMALL_PLATE),
        'ez bar': lambda: ez_bar(shop, hold),
        'trap bar': lambda: trap_bar(shop, hold.hand),
        'dumbbells': lambda: [dumbbell(shop, side.hand, side.handle) for side in (hold, hold.left)],
        'one dumbbell': lambda: dumbbell(shop, hold.hand, hold.handle),
        # Gripped by its top plate, in line with the arms; or hanging from there, whichever way they point.
        'shared dumbbell': lambda: dumbbell(shop, middle - hold.fingers * 0.115, hold.fingers, 1.35),
        'hung dumbbell': lambda: dumbbell(shop, middle - Vector((0, 0, 0.115)), Vector((0, 0, 1)), 1.35),
        'shared handle': lambda: shared_handle(shop, hold.hand, hold.left.hand),
        'kettlebell': lambda: kettlebell(shop, hold.hand, hold.handle, hold.bell),
        'kettlebells': lambda: [kettlebell(shop, side.hand, side.handle, side.bell) for side in (hold, hold.left)],
        'shared kettlebell': lambda: kettlebell(shop, middle, hold.handle, hold.bell, 0.10),
        # Changes hands where they meet.
        'passed kettlebell': lambda: kettlebell(shop, *(lambda side: (side.hand, side.handle, side.bell))(
            max(hold, hold.left, key=lambda side: abs(side.hand.x)))),
        't-bar': lambda: landmine(shop, middle - Vector((0, 0, 0.07)), (0, 1.25, 0.05), 0.16),
        'landmine': lambda: landmine(shop, middle, (0, -1.55, 0.05), -0.27),
        'cable bar': lambda: short_bar(shop, middle),
        'lat bar': lambda: short_bar(shop, middle, 0.52),
        'handles': lambda: [shop.rod(side.hand - side.handle * 0.065, side.hand + side.handle * 0.065, BAR_RADIUS)
                            for side in (hold, hold.left)],
        'one handle': lambda: shop.rod(hold.hand - hold.handle * 0.065, hold.hand + hold.handle * 0.065, BAR_RADIUS),
        None: lambda: None,
    }[held]()


def cable_paths(part: Cable, hold: Contact, middle: Vector) -> list[list[Vector]]:
    """The points each line of a cable runs through, from the pulley to what it pulls."""
    pulley = Vector(part.pulley)
    bends = [Vector((p[0], 0, 0)) + hold.on_torso(p[1], p[2]) for p in part.past]
    under_pad = Vector((-0.02, 0.28, -0.12))
    ends = {
        'middle': [middle],
        'each hand': [hold.hand, hold.left.hand],
        'right hand': [hold.hand],
        'each knee': [hold.knee, hold.left.knee],
        'each pad': [hold.knee + under_pad, hold.left.knee + MIRROR @ under_pad],
        'right ankle': [hold.ankle],
        'right foot': [hold.foot],
        'each foot': [hold.foot, hold.left.foot],
    }[part.to]
    if part.both:
        ends = ends * 2
    off = Vector(part.offset)
    return [[start, *bends, end + away] for start, end, away in zip((pulley, MIRROR @ pulley), ends, (off, MIRROR @ off))]


def run_cable(shop: Workshop, part: Cable, hold: Contact, middle: Vector) -> None:
    for path in cable_paths(part, hold, middle):
        for start, end in zip(path, path[1:]):
            shop.rod(start, end, part.radius)


def carriers(near: Contact, hold: Contact, middle: Vector) -> dict[str | None, Callable[[Vector], tuple[Vector, Matrix]]]:
    """What a part can move with: where each puts a point of it, and how far it has turned."""
    still = Matrix.Identity(3)
    shin, thigh = near.ankle - near.knee, near.knee - near.hip
    swing = Matrix.Rotation(math.atan2(shin.y, -shin.z), 3, 'X')
    spread = Matrix.Rotation(math.atan2(thigh.x, -thigh.y), 3, 'Z')
    pivot = Vector((0, near.knee.y, near.knee.z))
    return {
        None: lambda p: (p, still),
        'hands': lambda p: (middle + p, still),
        'feet': lambda p: (Vector((0, near.foot.y, near.foot.z)) + p, still),
        'each foot': lambda p: (near.foot + p, still),
        'knees': lambda p: (near.knee + p, still),
        'each hand': lambda p: (near.hand + p, still),
        # From the line through both knees; the second swings with the shins, and is given as they hang.
        'knee line': lambda p: (pivot + p, still),
        'shin lever': lambda p: (pivot + swing @ p, swing),
        # From the knee, turned out as far as the thigh is.
        'thighs': lambda p: (near.knee + spread @ p, spread),
        'torso': lambda p: (Vector((p.x, 0, 0)) + hold.on_torso(p.y, p.z), hold.torso),
    }


def fit(shop: Workshop, part: Box | Rod, hold: Contact, middle: Vector) -> None:
    """A pad or a post, on both sides if it has a twin, moving with whatever it follows."""
    for side in (1, -1) if part.both else (1,):
        flip = Vector((side, 1, 1))
        near = hold if side == 1 else hold.left
        carry = carriers(near, hold, middle)[part.follows]

        def at(point: Point) -> Vector:
            return carry(Vector(point) * flip)[0]
        if isinstance(part, Rod):
            shop.rod(at(part.start), at(part.end), part.radius, part.pad)
        else:
            turned = Euler((math.radians(part.tilt), 0, 0)).to_matrix()
            shop.box(part.size, at(part.at), carry(Vector())[1] @ turned, part.pad)


def build(lift, hold: Contact, line: bpy.types.Material) -> None:
    """Everything in the picture that is not the body."""
    shop = Workshop(line)
    middle = (hold.hand + hold.left.hand) / 2
    if lift.rests_at:
        middle = hold.on_torso(*lift.rests_at)
    hold_weight(shop, lift.held, hold, middle)
    for part in lift.around:
        if isinstance(part, Cable):
            run_cable(shop, part, hold, middle)
        elif isinstance(part, Ball):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=part.radius, segments=96, ring_count=48,
                                                 location=(0, hold.foot.y + part.behind_toes, part.radius))
            shop._finish(bpy.context.object, True, 0.001)
        elif isinstance(part, Band):
            shop.rod(getattr(hold, part.between), getattr(hold.left, part.between), 0.013)
        else:
            fit(shop, part, hold, middle)
