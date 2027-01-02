"""
The calisthenics moves, drawn the same way as the weights in `lifts.py`.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace
from math import asin, cos, degrees, radians, sin, sqrt

from gear import Ball, Box, Cable, Part, Rod
from lifts import OVERHAND, UNDERHAND, Lift
from reach import THIGH, Spot, foot, leg, plus, shoulder, turned
from skeleton import Pose

LEG = 0.770                          # ankle to hip
BAR_Z, DIP_Z = 2.25, 1.15
FLOOR_HAND = 0.035                   # a flat palm's grip point above the floor


def sweep(pose: Callable[[float], Pose], steps: int = 9) -> tuple[Pose, ...]:
    """Poses close enough together that a limb swinging round stays as long as it is."""
    return tuple(pose(i / (steps - 1)) for i in range(steps))


def hang(up: float, back: float, **given) -> Pose:
    """From the bar overhead, `up` metres off the floor, ankles crossed behind."""
    return Pose(**{'hips': (back, 0.862 + up), 'lean': 0, 'look_up': 0, 'bar': (0, BAR_Z), 'grip': 0.33, 'elbows': (1, -0.2, -0.3),
                   'feet': (-0.04, back + 0.16, up + 0.08), 'tiptoe': 45, **given})


def dip(up: float, **given) -> Pose:
    return Pose(**{'hips': (0.03, 0.862 + up), 'lean': 6, 'look_up': 6, 'bar': (0.0, DIP_Z), 'grip': 0.27, 'elbows': (0.3, 1, 0.2),
                   'handle': (0, 1, 0), 'feet': (-0.04, 0.42, up + 0.24), 'tiptoe': 70, **given})


def straight(lean: float, ankle: tuple[float, float], **given) -> Pose:
    """One line from ankle to shoulder: positive face down, negative face up."""
    slope = radians(lean)
    ball = -0.075 + (0.13 * cos(slope) - 0.08 * sin(slope))  # from the ankle, with the sole square to the shin
    return Pose(**{'hips': (ankle[0] - LEG * sin(slope), ankle[1] + LEG * cos(slope)), 'lean': lean, 'look_up': lean * 0.25,
                   'feet': (-0.02, ankle[0] - ball, ankle[1] - 0.08 * cos(slope) - 0.13 * sin(slope)), 'tiptoe': lean, 'bar': (0, 0), 'grip': 0.27, 'elbows': (1, 1, 0), **given})


UPRIGHTS: tuple[Part, ...] = (
    Rod((0.66, 0, 0.03), (0.66, 0, BAR_Z), 0.028, both=True), Box((0.08, 0.80, 0.05), (0.66, 0, 0.025), pad=False, both=True),
)
PULL_UP_BAR: tuple[Part, ...] = (*UPRIGHTS, Rod((-0.66, 0, BAR_Z), (0.66, 0, BAR_Z), 0.016))
DIP_BARS: tuple[Part, ...] = (
    Rod((0.27, -0.30, DIP_Z), (0.27, 0.42, DIP_Z), 0.018, both=True), Rod((0.27, 0.42, 0.03), (0.27, 0.42, DIP_Z), 0.022, both=True),
    Rod((0.27, -0.30, 0.03), (0.27, -0.30, DIP_Z), 0.022, both=True), Box((0.06, 0.95, 0.04), (0.27, 0.06, 0.02), pad=False, both=True),
)
# An assisted machine's knee pad, on a carriage that slides up and down a post.
PAD_Y = 0.03
KNEE_PAD: tuple[Part, ...] = (
    Box((0.46, 0.46, 0.07), (0, 0.13, -0.095), follows='knee line'), Box((0.08, 0.50, 0.06), (0, 0.46, -0.16), pad=False, follows='knee line'),
    Box((0.17, 0.13, 0.24), (0, 0.72, -0.12), pad=False, follows='knee line'),
    Box((0.09, 0.06, 1.55), (0, 0.75, 0.775), pad=False), Box((0.60, 0.40, 0.05), (0, 0.75, 0.025), pad=False),
)
PULL_UP = (hang(0.258, 0.0, shrug=28), hang(0.52, 0.09, lean=-8, look_up=0, shrug=8, elbows=(1, 0.1, -0.8)),
           hang(0.80, 0.13, lean=-14, look_up=-4, elbows=(0.6, 0.3, -1), shoulders_back=9))
CHIN_UP = tuple(replace(p, grip=0.20, handle=UNDERHAND, elbows=e) for p, e in
                zip(PULL_UP, ((0.6, -1, -0.3), (0.3, -1, -0.6), (0.1, -0.2, -1))))
CHIN_UP = (replace(CHIN_UP[0], hips=(0.0, 1.099)), *CHIN_UP[1:])  # a narrower grip hangs lower
NEUTRAL = tuple(replace(p, handle=(0, -1, 0), grip=0.23, elbows=e) for p, e in
                zip(PULL_UP, ((0.7, -1, -0.3), (0.4, -1, -0.6), (0.2, 0, -1))))
NEUTRAL = (replace(NEUTRAL[0], hips=(0.0, 1.099)), *NEUTRAL[1:])  # a narrower grip hangs lower
DIP = (dip(0.13, lean=24, look_up=16, elbows=(0.35, 1, 0.3), shoulders_back=9), dip(0.385))


def on_knee_pad(pose: Pose) -> Pose:
    """Knees always over the same spot, shins lying back along the pad."""
    return replace(pose, **leg(pose.hips, degrees(asin((pose.hips[0] - PAD_Y) / THIGH)), -90, point=5))


def raised(t: float, thigh: float, below: float | None = None, point: float = 0.0) -> Pose:
    """Hanging, the pelvis curling up as the legs come: their swing, from straight down."""
    hips = (0.07 * t, 1.120 + 0.032 * t)
    return hang(0.258, 0.0, shrug=28, **{'hips': hips, 'lean': -16 * t, 'curl': 14 * t, **leg(hips, thigh, below, point, out=-0.08)})


ROW_LOW, ROW_HIGH = straight(-62, (0.05, 0.09)), straight(-46, (0.05, 0.09))
ROW = dict(bar=(0.80, 1.12), grip=0.28, elbows=(0.6, 0.3, -1))

ON_TOES = 0.195  # the ankle, with the toe tips on the floor
PUSH_UP = sweep(lambda t: straight(89.5 - 17.2 * t, (0.62, ON_TOES), bar=(-0.59, FLOOR_HAND), grip=0.27, elbows=(0.8, 0.8, 0.4), wrist=85, open_hand=True))
WHEEL: tuple[Part, ...] = (
    Rod((-0.17, 0, 0), (0.17, 0, 0), 0.014, follows='hands'), Rod((-0.03, 0, 0), (0.03, 0, 0), 0.10, pad=True, follows='hands'),
)


def shins_back(ankle: float) -> dict:
    """Kneeling, the tops of the feet on the floor."""
    return {**foot((ankle, 0.075), 165), 'knees': (0, -1, -0.5)}


def roll_out(hips: Spot, lean: float, **given) -> Pose:
    """Arms straight from the shoulders to a wheel on the floor."""
    y, z = shoulder(hips, lean)
    return Pose(hips=hips, lean=lean, bar=(y - sqrt(max(0.0, 0.592 ** 2 - (z - 0.10) ** 2)), 0.10), grip=0.10, elbows=(1, 0.3, 0), **given)


KNEE = (0.06, 0.08)


def from_knees(t: float) -> Pose:
    return roll_out(plus(KNEE, turned((0, THIGH), 66 * t)), 66 + 16 * t, look_up=20, **shins_back(0.435))


def from_feet(t: float) -> Pose:
    """Folded at the hips with the heels down, opening out to one line on the toes."""
    legs, heel = -10 + 93 * t, 83 * max(0.0, t * 1.2 - 0.2)
    toes = 0.074 * sin(radians(heel))  # the ball of the foot, up on them
    ankle = plus((0.3605, toes), turned((0.1125, 0.068), heel))
    return roll_out(plus(ankle, turned((0, 0.785), legs)), 125 - 38 * t, look_up=12 + 8 * t, feet=(-0.05, 0.42, toes), tiptoe=heel)


def on_back(**given) -> Pose:
    """Lying face up, head away from -Y, hands flat beside the hips."""
    return Pose(**{'hips': (0, 0.115), 'lean': -90, 'look_up': 0, 'bar': (0.02, FLOOR_HAND + 0.01), 'grip': 0.34, 'elbows': (1, 0.2, 0.2),
                   'handle': OVERHAND, 'open_hand': True, **given})


def bridge(low: bool, **given) -> Pose:
    """Shoulders and feet on the floor, hips down or in line with the knees."""
    return on_back(**{'hips': (0.0, 0.115) if low else (0.045, 0.335), 'lean': -90 if low else -112, 'look_up': 0 if low else -20,
                      'feet': (0, -0.36, 0), **given})


SOLES = dict(feet=(-0.18, -0.40, 0.045), sole_in=85, toes_out=6)
LYING = (0, 0.115)
BESIDE = dict(bar=(-0.103, FLOOR_HAND + 0.035), grip=0.28)  # arms straight down the sides
REACH_UP = dict(bar=(0.485, 0.703), grip=0.20, elbows=(1, -0.4, 0), handle=(0, -1, 0), locked=1)
REACH_BACK = dict(bar=(1.065, 0.19), grip=0.20, elbows=(1, 0, 0.4), handle=(0, 0, 1), locked=1)
KNEE_UP, LEG_OUT = leg(LYING, 180, 90, out=-0.05), leg(LYING, 98, out=-0.05)


def dead_bug(arm: dict, leg: dict, other_arm: dict, other_leg: dict) -> Pose:
    return on_back(**arm, **leg, left=on_back(**other_arm, **other_leg))


ALL_FOURS = (0.14, 0.495)
ON_KNEE, LEG_BEHIND = shins_back(0.52), leg(ALL_FOURS, -87, point=5)
ON_HAND = dict(bar=(-0.36, FLOOR_HAND), grip=0.20, elbows=(0.6, 1, 0), wrist=85, open_hand=True, handle=OVERHAND)
ARM_AHEAD = dict(bar=(-0.925, 0.585), grip=0.20, elbows=(1, 0.3, -0.3), open_hand=True, handle=(0, 0, -1), wrist=0)


def bird_dog(arm: dict, leg_at: dict, other_arm: dict, other_leg: dict) -> Pose:
    base = dict(hips=ALL_FOURS, lean=82, look_up=12)
    return Pose(**base, **arm, **leg_at, left=Pose(**base, **other_arm, **other_leg))


def nordic(lean: float) -> Pose:
    """One line from the knees up, tipping forward with the ankles held down, and the hands going to the floor at the last."""
    hips = plus((0.05, 0.09), turned((0, 0.41), lean))
    reach = min(1.0, max(0.0, (lean - 30) / 42))
    guard = plus(hips, turned((-0.28, 0.33), lean))
    return Pose(hips=hips, lean=lean, look_up=lean * 0.3, bar=(guard[0] * (1 - reach) - 0.86 * reach, guard[1] * (1 - reach) + FLOOR_HAND * reach),
                grip=0.19 + 0.06 * reach, elbows=(0.6, 0.6, -0.6), wrist=60 + 25 * reach, open_hand=True, **shins_back(0.43))


def pistol(t: float) -> Pose:
    """Up on one leg, the other held straight out in front, arms level."""
    hips, lean = (0.225 - 0.213 * t, 0.33 + 0.532 * t), 42 - 42 * t
    y, z = shoulder(hips, lean)
    arm = dict(bar=(y - 0.594, z + 0.01), grip=0.17, elbows=(1, 0.3, -0.4), open_hand=True)
    return Pose(hips=hips, lean=lean, look_up=lean * 0.8, feet=(-0.06, 0, 0), **arm,
                left=Pose(hips=hips, lean=lean, **arm, **leg(hips, 93 - 50 * t, out=-0.06)))


def one_leg_thrust(t: float) -> Pose:
    """As the barbell one, hands on the hips and the free leg held level with the working thigh."""
    hips, lean = (0.50 - 0.08 * t, 0.265 + 0.225 * t), -50 - 38 * t
    half = Pose(hips=hips, lean=lean, look_up=-34 - 26 * t, bar=(-0.12, 0.95), on_torso=True, grip=0.17, elbows=(1, 0.5, -0.2), wrist=-8, open_hand=True)
    return replace(half, left=replace(half, **leg(hips, 112 - 24 * t, out=-0.02)))


def tuck(t: float) -> Pose:
    """Knees over the hips, then drawn to the chest as the hips curl off the floor."""
    hips = (0.03 * t, 0.115 + 0.06 * t)
    return on_back(**{'hips': hips, 'lean': -90 - 17 * t, 'curl': 14 * t, **BESIDE, 'bar': (-0.09, 0.07), **leg(hips, 180 + 38 * t, 90 + 42 * t, out=-0.07)})


def side_hold(dip: float) -> Pose:
    """Built standing, then tipped onto the right elbow and the edge of the foot."""
    under = dict(lean=0, look_up=0, feet=(-0.09, 0, 0), tiptoe=0)
    return Pose(hips=(0.012, 0.848), bar=(-0.27, 1.40), grip=0.49, elbows=(1, 0.25, 0), handle=(1, 0, 0), roll=75.5 + dip, lift=0.175, **under,
                left=Pose(hips=(0, 0), bar=(0.0, 0.93), grip=0.21, elbows=(1, 0.5, 0), handle=(0.3, 1, 0), wrist=30, open_hand=True, **{**under, 'feet': (-0.19, 0, 0)}))


BODYWEIGHT = {
    # ── Hanging and dips ─────────────────────────────────────────────────────
    'pull-ups': Lift(
        poses=PULL_UP, primary=('lats',), secondary=('biceps', 'rearDelts', 'forearms'),
        camera=(34, 4), look_at=(0, 0, 1.25), width=3.0, held=None, around=PULL_UP_BAR),
    'chin-ups': Lift(
        poses=CHIN_UP, primary=('lats', 'biceps'), secondary=('rearDelts', 'forearms'),
        camera=(60, 2), look_at=(0, 0, 1.25), width=3.0, held=None, around=PULL_UP_BAR),
    'neutral-grip-pull-ups': Lift(
        poses=NEUTRAL, primary=('lats',), secondary=('biceps', 'forearms'),
        camera=(62, 2), look_at=(0, 0, 1.25), width=3.0, held='handles',
        around=(*UPRIGHTS, Rod((-0.66, 0.10, BAR_Z), (0.66, 0.10, BAR_Z), 0.016), Rod((-0.66, -0.10, BAR_Z), (0.66, -0.10, BAR_Z), 0.016),
                Rod((0.66, -0.10, BAR_Z), (0.66, 0.10, BAR_Z), 0.03, both=True),
                Rod((0.23, -0.10, BAR_Z), (0.23, 0.10, BAR_Z), 0.0145, both=True))),
    'weighted-pull-ups': Lift(
        poses=PULL_UP, primary=('lats',), secondary=('biceps', 'rearDelts', 'forearms'),
        camera=(56, 2), look_at=(0, 0, 1.25), width=3.0, held=None,
        around=(*PULL_UP_BAR, Rod((0, -0.25, 0.44), (0, -0.29, 0.44), 0.17, pad=True, follows='torso'),
                Rod((0.14, -0.06, 0.95), (0.01, -0.27, 0.60), 0.008, follows='torso', both=True))),
    'assisted-pull-up': Lift(
        poses=tuple(map(on_knee_pad, PULL_UP)), primary=('lats',), secondary=('rearDelts', 'forearms'),  # biceps: in front
        camera=(44, 4), look_at=(0, 0.3, 1.2), width=3.25, held=None, around=(*PULL_UP_BAR, *KNEE_PAD)),
    # A band looped over the bar, down the chest and under both feet.
    'band-assisted-pull-up': Lift(
        poses=tuple(replace(p, **leg(p.hips, 14, out=-0.11, point=14)) for p in PULL_UP),
        primary=('lats',), secondary=('biceps', 'rearDelts', 'forearms'),
        camera=(56, 2), look_at=(0, 0, 1.25), width=3.0, held=None,
        around=(*PULL_UP_BAR, Cable((0.05, -0.02, BAR_Z), 'each foot', 0.012, past=((0.06, -0.17, 1.30), (0.06, -0.17, 0.90)), offset=(0, 0, -0.02)),
                Rod((-0.066, 0, -0.02), (0.066, 0, -0.02), 0.012, follows='feet'))),
    'hanging-knee-raise': Lift(
        poses=sweep(lambda t: raised(t, 4 + 116 * t, -10 + 24 * t, point=28 - 20 * t)), primary=('abs',), secondary=('obliques', 'forearms'),
        camera=(128, 4), look_at=(0, 0, 1.25), width=3.0, held=None, around=PULL_UP_BAR),
    'hanging-leg-raises': Lift(
        poses=sweep(lambda t: raised(t, 4 + 98 * t, point=30)), primary=('abs',), secondary=('obliques', 'forearms'),
        camera=(128, 4), look_at=(0, 0, 1.25), width=3.0, held=None, around=PULL_UP_BAR),
    'bar-dips': Lift(
        poses=DIP, primary=('chest', 'triceps'), secondary=('frontDelts',),
        camera=(128, 10), look_at=(0, 0, 1.0), width=2.5, held=None, around=DIP_BARS),
    'assisted-dip': Lift(
        poses=tuple(map(on_knee_pad, (replace(DIP[0], hips=(0.03, 1.027)), replace(DIP[1], hips=plus(DIP[1].hips, (0, 0.018)))))), primary=('chest', 'triceps'), secondary=('frontDelts',),
        camera=(128, 10), look_at=(0, 0.2, 1.0), width=2.7, held=None, around=(*DIP_BARS, *KNEE_PAD)),
    'bench-dip': Lift(
        poses=tuple(Pose(hips=hips, lean=lean, look_up=lean, bar=(0.46, 0.475), grip=0.24, elbows=(0.15, 1, 0.1), wrist=60, open_hand=True, shrug=shrug,
                         **foot((-0.36, 0.085), -50, out=-0.05)) for hips, lean, shrug in (((0.29, 0.28), 3, 8), ((0.29, 0.535), -3, 0))),
        primary=('triceps',), secondary=('chest', 'frontDelts'),
        camera=(74, 14), look_at=(0, 0.0, 0.6), width=2.2, held=None,
        around=(Box((0.95, 0.30, 0.08), (0, 0.58, 0.40)), Box((0.05, 0.24, 0.36), (0.38, 0.58, 0.18), pad=False, both=True))),
    'inverted-row': Lift(
        poses=(replace(ROW_LOW, **ROW, shoulders_back=-7), replace(ROW_HIGH, **ROW, shoulders_back=11)),
        primary=('lats', 'traps'), secondary=('biceps', 'rearDelts'),
        camera=(58, -3), look_at=(0, 0.6, 0.65), width=2.6, held=None,
        around=(Rod((-0.66, 0.80, 1.12), (0.66, 0.80, 1.12), 0.016), Rod((0.66, 0.80, 0.03), (0.66, 0.80, 1.45), 0.028, both=True),
                Box((0.08, 0.70, 0.05), (0.66, 0.80, 0.025), pad=False, both=True))),

    # ── Pressing and holding, face down ──────────────────────────────────────
    'push-up': Lift(
        poses=PUSH_UP, primary=('chest',), secondary=('frontDelts', 'triceps', 'abs'),
        camera=(122, 8), look_at=(0, -0.1, 0.35), width=2.4, held=None),
    'weighted-push-ups': Lift(
        poses=PUSH_UP, primary=('chest',), secondary=('frontDelts', 'triceps', 'abs'),
        camera=(122, 8), look_at=(0, -0.1, 0.35), width=2.4, held=None,
        around=(Rod((0, 0.105, 1.22), (0, 0.145, 1.22), 0.17, pad=True, follows='torso'),
                Rod((0, 0.140, 1.22), (0, 0.151, 1.22), 0.03, follows='torso'))),
    'plank': Lift(
        poses=tuple(replace(straight(83.8, (0.62, ON_TOES)), bar=(-0.943, 0.06), grip=0.17, elbows=(0.1, 0.5, -1), handle=(0, 0, -1), shoulders_back=s)
                    for s in (0, 3)),
        primary=('abs',), secondary=('obliques', 'frontDelts'),
        camera=(118, 5), look_at=(0, -0.1, 0.3), width=2.4, held=None),
    'ab-wheel-from-knees': Lift(
        poses=sweep(from_knees), primary=('abs',), secondary=('obliques', 'lats'),
        camera=(114, 3), look_at=(0, -0.3, 0.4), width=2.6, held=None, around=WHEEL),
    'ab-wheel': Lift(
        poses=sweep(from_feet), primary=('abs',), secondary=('obliques', 'lats'),
        camera=(114, 3), look_at=(0, -0.45, 0.45), width=3.0, held=None, around=WHEEL),
    # A still hold: the two poses are one breath apart.
    'side-plank': Lift(
        poses=(side_hold(0), side_hold(0.7)), primary=('obliques',), secondary=('abs',),
        camera=(146, 9), look_at=(0.75, 0, 0.35), width=2.3, held=None),
    # Opposite arm and leg, one side and then the other.
    'bird-dog': Lift(
        poses=(bird_dog(ARM_AHEAD, ON_KNEE, ON_HAND, LEG_BEHIND), bird_dog(ON_HAND, ON_KNEE, ON_HAND, ON_KNEE),
               bird_dog(ON_HAND, LEG_BEHIND, ARM_AHEAD, ON_KNEE)),
        primary=('abs', 'lowerBack'), secondary=('glutes',),
        camera=(66, 18), look_at=(0, 0.05, 0.4), width=2.5, held=None, stops=True),

    # ── On the back ──────────────────────────────────────────────────────────
    'dead-bug': Lift(
        poses=(dead_bug(REACH_BACK, KNEE_UP, REACH_UP, LEG_OUT), dead_bug(REACH_UP, KNEE_UP, REACH_UP, KNEE_UP),
               dead_bug(REACH_UP, LEG_OUT, REACH_BACK, KNEE_UP)),
        primary=('abs',), secondary=('obliques',),
        camera=(110, 14), look_at=(0, 0.2, 0.3), width=2.5, held=None, stops=True),
    'hollow-body-hold': Lift(
        poses=(on_back(bar=(1.08, 0.12), grip=0.20, elbows=(1, 0, 0.4), handle=OVERHAND, feet=(-0.05, -0.83, 0.20), tiptoe=-55),
               on_back(curl=24, bar=(1.00, 0.44), grip=0.18, elbows=(1, 0, 0.4), handle=OVERHAND, look_up=6,
                       feet=(-0.05, -0.80, 0.36), tiptoe=-48)),
        primary=('abs',), secondary=(),
        camera=(112, 14), look_at=(0, 0.1, 0.25), width=2.7, held=None),
    'leg-lowers': Lift(
        poses=sweep(lambda t: on_back(**BESIDE, **leg(LYING, 98 + 76 * t, point=8, out=-0.09))),
        primary=('abs',), secondary=('obliques',),
        camera=(108, 12), look_at=(0, 0.1, 0.4), width=2.5, held=None),
    'reverse-crunch': Lift(
        poses=sweep(tuck), primary=('abs',), secondary=('obliques',),
        camera=(108, 12), look_at=(0, 0.2, 0.35), width=2.3, held=None),
    'glute-bridge': Lift(
        poses=(bridge(True), bridge(False)), primary=('glutes',), secondary=('hamstrings',),
        camera=(96, 6), look_at=(0, 0.1, 0.3), width=2.2, held=None),
    # Soles together, knees out.
    'frog-pump': Lift(
        poses=(bridge(True, **SOLES, **BESIDE), bridge(False, hips=(0.03, 0.30), lean=-109, **SOLES, **BESIDE)),
        primary=('glutes',), secondary=('adductors',),
        camera=(118, 18), look_at=(0, 0.1, 0.25), width=2.0, held=None),
    'single-leg-hip-thrust': Lift(
        poses=sweep(one_leg_thrust),
        primary=('glutes',), secondary=('hamstrings',),
        camera=(76, 5), look_at=(0, 0.3, 0.45), width=2.3, held=None,
        around=(Box((0.95, 0.30, 0.09), (0, 0.87, 0.345)), Box((0.05, 0.24, 0.30), (0.38, 0.87, 0.15), pad=False, both=True))),
    'stability-ball-curl': Lift(
        poses=(on_back(hips=(0.045, 0.32), lean=-111, look_up=-18, feet=(-0.02, -0.72, 0.70), tiptoe=-62),
               on_back(hips=(0.06, 0.40), lean=-120, look_up=-24, feet=(-0.02, -0.33, 0.67), tiptoe=-68)),
        primary=('hamstrings',), secondary=('glutes',),
        camera=(82, 6), look_at=(0, 0, 0.35), width=2.4, held=None, around=(Ball(0.275, 0.09),)),

    # ── Legs ─────────────────────────────────────────────────────────────────
    'nordic-negative': Lift(
        poses=sweep(lambda t: nordic(74 - 72 * t)), primary=('hamstrings',), secondary=('glutes', 'calves'),
        camera=(66, 10), look_at=(0, 0, 0.6), width=2.2, held=None,
        around=(Box((0.60, 0.55, 0.05), (0, 0.10, 0.0)), Rod((-0.26, 0.37, 0.17), (0.26, 0.37, 0.17), 0.045, pad=True),
                Rod((0.30, 0.37, 0.02), (0.30, 0.37, 0.17), 0.02, both=True), Rod((0.26, 0.37, 0.17), (0.30, 0.37, 0.17), 0.02, both=True),
                Box((0.05, 0.75, 0.04), (0.30, 0.25, 0.0), pad=False, both=True))),
    'pistol-squat': Lift(
        poses=sweep(pistol),
        primary=('quads', 'glutes'), secondary=('hamstrings', 'abs'),
        camera=(118, 8), look_at=(0, -0.1, 0.82), width=2.1, held=None),
}
