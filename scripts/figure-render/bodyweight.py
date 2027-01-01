"""
The calisthenics moves, drawn the same way as the weights in `lifts.py`.
"""

from __future__ import annotations

from dataclasses import replace
from math import cos, radians, sin

from gear import Ball, Box, Cable, Part, Rod
from lifts import HIP_THRUST, OVERHAND, UNDERHAND, Lift, kneeling, standing
from skeleton import Pose

LEG = 0.770                          # ankle to hip
BAR_Z, DIP_Z = 2.25, 1.15
FLOOR_HAND = 0.035                   # a flat palm's grip point above the floor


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
# An assisted machine's knee pad, and the arm that carries it.
KNEE_PAD: tuple[Part, ...] = (
    Box((0.34, 0.40, 0.07), (-0.02, 0.12, -0.095), follows='knees', both=True), Cable((0.20, 0.93, 0.40), 'each pad', 0.02),
    Box((0.50, 0.08, 0.80), (0, 0.95, 0.40), pad=False), Box((0.70, 0.40, 0.05), (0, 0.95, 0.025), pad=False),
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


def on_knee_pad(pose: Pose, up: float) -> Pose:
    return replace(pose, feet=(0, pose.hips[0] + 0.40, up + 0.40), tiptoe=95)


HANG = hang(0.258, 0.0, shrug=28, feet=(-0.03, 0.0, 0.273), tiptoe=28)
KNEES_UP = replace(HANG, hips=(0.06, 1.145), lean=-14, curl=16, look_up=0, feet=(-0.03, -0.33, 0.80), tiptoe=10)
LEGS_UP = replace(HANG, hips=(0.07, 1.152), lean=-16, curl=14, look_up=0, feet=(-0.03, -0.66, 1.20), tiptoe=-66)

ROW_LOW, ROW_HIGH = straight(-62, (0.05, 0.09)), straight(-46, (0.05, 0.09))
ROW = dict(bar=(0.80, 1.12), grip=0.28, elbows=(0.6, 0.3, -1))

PUSH_UP_LOW, PUSH_UP_HIGH = straight(87, (0.62, 0.135)), straight(70.5, (0.62, 0.135))
PUSH_UP = tuple(replace(p, bar=(-0.70, FLOOR_HAND), grip=0.27, elbows=(0.8, 0.8, 0.4), wrist=85, open_hand=True) for p in (PUSH_UP_LOW, PUSH_UP_HIGH))
WHEEL: tuple[Part, ...] = (
    Rod((-0.17, 0, 0), (0.17, 0, 0), 0.014, follows='hands'), Rod((-0.03, 0, 0), (0.03, 0, 0), 0.10, pad=True, follows='hands'),
)


def on_back(**given) -> Pose:
    """Lying face up, head away from -Y, hands flat beside the hips."""
    return Pose(**{'hips': (0, 0.115), 'lean': -90, 'look_up': 0, 'bar': (0.02, FLOOR_HAND + 0.01), 'grip': 0.34, 'elbows': (1, 0.2, 0.2),
                   'handle': OVERHAND, 'open_hand': True, **given})


def bridge(low: bool, **given) -> Pose:
    """Shoulders and feet on the floor, hips down or in line with the knees."""
    return on_back(**{'hips': (0.0, 0.115) if low else (0.045, 0.335), 'lean': -90 if low else -112, 'look_up': 0 if low else -20,
                      'feet': (0, -0.36, 0), **given})


SOLES = dict(feet=(-0.18, -0.40, 0.045), sole_in=85, toes_out=6)
REACH_UP = dict(bar=(0.56, 0.675), grip=0.20, elbows=(1, -0.4, 0), handle=(0, -1, 0))
REACH_BACK = dict(bar=(1.06, 0.24), grip=0.20, elbows=(1, 0, 0.4), handle=(0, 0, 1))
KNEE_UP = dict(feet=(0, -0.42, 0.62), tiptoe=-60)
LEG_OUT = dict(feet=(0, -0.76, 0.24), tiptoe=-72)


def dead_bug(arm: dict, leg: dict, other_arm: dict, other_leg: dict) -> Pose:
    return on_back(**arm, **leg, left=on_back(**other_arm, **other_leg))


ON_KNEE = dict(feet=(0, 0.53, 0), tiptoe=85)
ON_HAND = dict(bar=(-0.43, FLOOR_HAND), grip=0.20, elbows=(0.6, 1, 0), wrist=85, open_hand=True, handle=OVERHAND)
ARM_AHEAD = dict(bar=(-0.935, 0.60), grip=0.20, elbows=(1, 0.3, -0.3), open_hand=True, handle=(0, 0, -1), wrist=0)
LEG_BEHIND = dict(feet=(0, 1.05, 0.40), tiptoe=92)


def bird_dog(arm: dict, leg: dict, other_arm: dict, other_leg: dict) -> Pose:
    base = dict(hips=(0.14, 0.495), lean=86, look_up=12)
    return Pose(**base, **arm, **leg, left=Pose(**base, **other_arm, **other_leg))


def nordic(lean: float) -> Pose:
    """A straight line from the knees up, tipping forward with the ankles held down."""
    slope = radians(lean)
    return Pose(hips=(0.05 - 0.41 * sin(slope), 0.09 + 0.41 * cos(slope)), lean=lean, look_up=lean * 0.2, bar=(-0.26, 1.18), on_torso=True,
                grip=0.17, elbows=(0.5, 0.6, -1), wrist=60, open_hand=True, feet=(0, 0.55, 0), tiptoe=85)


def side_hold(dip: float) -> Pose:
    """Built standing, then tipped onto the right elbow and the edge of the foot."""
    under = dict(lean=0, look_up=0, feet=(-0.09, 0, 0), tiptoe=0)
    return Pose(hips=(0.012, 0.848), bar=(-0.27, 1.40), grip=0.49, elbows=(1, 0.25, 0), handle=(1, 0, 0), roll=75.5 + dip, lift=0.135, **under,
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
        camera=(55, 2), look_at=(0, 0, 1.25), width=3.0, held=None,
        around=(*PULL_UP_BAR, Rod((0, -0.28, 0.50), (0, -0.32, 0.50), 0.16, pad=True, follows='torso'),
                Rod((0.13, -0.08, 0.96), (0.01, -0.30, 0.64), 0.006, follows='torso', both=True))),
    'assisted-pull-up': Lift(
        poses=tuple(on_knee_pad(p, u) for p, u in zip(PULL_UP, (0.258, 0.52, 0.80))),
        primary=('lats',), secondary=('rearDelts', 'forearms'),  # biceps: in front
        camera=(40, 6), look_at=(0, 0.3, 1.2), width=3.25, held=None, around=(*PULL_UP_BAR, *KNEE_PAD)),
    # One long band looped over the bar and under a foot.
    'band-assisted-pull-up': Lift(
        poses=tuple(replace(p, feet=(-0.03, p.hips[0] - 0.36, u + 0.085), tiptoe=0) for p, u in zip(PULL_UP, (0.258, 0.52, 0.80))),
        primary=('lats',), secondary=('biceps', 'rearDelts', 'forearms'),
        camera=(58, 2), look_at=(0, 0, 1.25), width=3.0, held=None,
        around=(*PULL_UP_BAR, Cable((0.10, -0.02, BAR_Z), 'right foot', 0.011, past=((0.10, -0.17, 1.40), (0.10, -0.23, 0.78))))),
    'hanging-knee-raise': Lift(
        poses=(HANG, KNEES_UP), primary=('abs',), secondary=('obliques', 'forearms'),
        camera=(128, 4), look_at=(0, 0, 1.25), width=3.0, held=None, around=PULL_UP_BAR),
    'hanging-leg-raises': Lift(
        poses=(HANG, replace(HANG, hips=(0.05, 1.150), lean=-8, curl=5, feet=(-0.03, -0.46, 0.62), tiptoe=-15), LEGS_UP),
        primary=('abs',), secondary=('obliques', 'forearms'),
        camera=(128, 4), look_at=(0, 0, 1.25), width=3.0, held=None, around=PULL_UP_BAR),
    'bar-dips': Lift(
        poses=DIP, primary=('chest', 'triceps'), secondary=('frontDelts',),
        camera=(128, 10), look_at=(0, 0, 1.0), width=2.5, held=None, around=DIP_BARS),
    'assisted-dip': Lift(
        poses=tuple(on_knee_pad(p, u) for p, u in zip(DIP, (0.13, 0.385))), primary=('chest', 'triceps'), secondary=('frontDelts',),
        camera=(128, 10), look_at=(0, 0.2, 1.0), width=2.7, held=None, around=(*DIP_BARS, *KNEE_PAD)),
    'bench-dip': Lift(
        poses=tuple(Pose(hips=hips, lean=lean, look_up=lean, bar=(0.46, 0.475), grip=0.24, elbows=(0.15, 1, 0.1), wrist=60, open_hand=True,
                         feet=(-0.02, -0.52, 0.10), tiptoe=-45, shrug=shrug)
                    for hips, lean, shrug in (((0.16, 0.24), 2, 14), ((0.17, 0.50), -4, 0))),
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
        poses=tuple(replace(straight(81.5, (0.62, 0.142)), bar=(-1.02, 0.06), grip=0.17, elbows=(0.1, 0.5, -1), handle=(0, 0, -1), shoulders_back=s)
                    for s in (0, 3)),
        primary=('abs',), secondary=('obliques', 'frontDelts'),
        camera=(123, -13), look_at=(0, -0.1, 0.3), width=2.4, held=None),
    'ab-wheel-from-knees': Lift(
        poses=(kneeling(hips=(0.12, 0.49), lean=62, curl=14, bar=(-0.46, 0.10), grip=0.10, elbows=(1, 0.3, 0), look_up=20),
               kneeling(hips=(-0.06, 0.42), lean=76, curl=8, bar=(-0.88, 0.10), grip=0.10, elbows=(1, 0.3, 0), look_up=20),
               kneeling(hips=(-0.18, 0.33), lean=86, curl=4, bar=(-1.19, 0.10), grip=0.10, elbows=(1, 0.3, 0), look_up=20)),
        primary=('abs',), secondary=('obliques', 'lats'),
        camera=(123, -15), look_at=(0, -0.3, 0.4), width=2.4, held=None, around=WHEEL),
    'ab-wheel': Lift(
        poses=(Pose(hips=(0.40, 0.79), lean=112, curl=12, bar=(-0.33, 0.10), grip=0.10, elbows=(1, 0.3, 0), look_up=10, feet=(0, 0.42, 0), tiptoe=22),
               Pose(hips=(-0.08, 0.68), lean=98, curl=6, bar=(-0.87, 0.10), grip=0.10, elbows=(1, 0.3, 0), look_up=14, feet=(0, 0.42, 0), tiptoe=48),
               replace(straight(79, (0.445, 0.142)), lean=86, look_up=20, bar=(-1.335, 0.10), grip=0.10, elbows=(1, 0.3, 0))),
        primary=('abs',), secondary=('obliques', 'lats'),
        camera=(123, -15), look_at=(0, -0.4, 0.45), width=2.7, held=None, around=WHEEL),
    # A still hold: the two poses are one breath apart.
    'side-plank': Lift(
        poses=(side_hold(0), side_hold(0.7)), primary=('obliques',), secondary=('abs',),
        camera=(166, 8), look_at=(0.75, 0, 0.35), width=2.3, held=None),
    # Opposite arm and leg, one side and then the other.
    'bird-dog': Lift(
        poses=(bird_dog(ARM_AHEAD, ON_KNEE, ON_HAND, LEG_BEHIND), bird_dog(ON_HAND, ON_KNEE, ON_HAND, ON_KNEE),
               bird_dog(ON_HAND, LEG_BEHIND, ARM_AHEAD, ON_KNEE)),
        primary=('abs', 'lowerBack'), secondary=('glutes',),
        camera=(58, 38), look_at=(0, 0.05, 0.4), width=2.5, held=None, stops=True),

    # ── On the back ──────────────────────────────────────────────────────────
    'dead-bug': Lift(
        poses=(dead_bug(REACH_BACK, KNEE_UP, REACH_UP, LEG_OUT), dead_bug(REACH_UP, KNEE_UP, REACH_UP, KNEE_UP),
               dead_bug(REACH_UP, LEG_OUT, REACH_BACK, KNEE_UP)),
        primary=('abs',), secondary=('obliques',),
        camera=(118, 22), look_at=(0, 0.2, 0.3), width=2.5, held=None, stops=True),
    'hollow-body-hold': Lift(
        poses=(on_back(bar=(1.08, 0.12), grip=0.20, elbows=(1, 0, 0.4), handle=OVERHAND, feet=(-0.05, -0.83, 0.20), tiptoe=-55),
               on_back(curl=24, bar=(1.00, 0.44), grip=0.18, elbows=(1, 0, 0.4), handle=OVERHAND, look_up=6,
                       feet=(-0.05, -0.80, 0.36), tiptoe=-48)),
        primary=('abs',), secondary=(),
        camera=(112, 14), look_at=(0, 0.1, 0.25), width=2.7, held=None),
    'leg-lowers': Lift(
        poses=(on_back(feet=(-0.04, -0.78, 0.26), tiptoe=-82), on_back(feet=(-0.04, -0.56, 0.72), tiptoe=-120),
               on_back(feet=(-0.04, -0.03, 0.97), tiptoe=-172)),
        primary=('abs',), secondary=('obliques',),
        camera=(114, 16), look_at=(0, 0.1, 0.4), width=2.5, held=None),
    'reverse-crunch': Lift(
        poses=(on_back(feet=(-0.02, -0.42, 0.62), tiptoe=-60),
               on_back(hips=(0.03, 0.175), lean=-107, curl=14, feet=(-0.02, -0.06, 0.84), tiptoe=-118)),
        primary=('abs',), secondary=('obliques',),
        camera=(62, 24), look_at=(0, 0.2, 0.35), width=2.3, held=None),
    'glute-bridge': Lift(
        poses=(bridge(True), bridge(False)), primary=('glutes',), secondary=('hamstrings',),
        camera=(96, 6), look_at=(0, 0.1, 0.3), width=2.2, held=None),
    # Soles together, knees out.
    'frog-pump': Lift(
        poses=(bridge(True, **SOLES), bridge(False, hips=(0.03, 0.30), lean=-109, **SOLES)),
        primary=('glutes',), secondary=('adductors',),
        camera=(146, 16), look_at=(0, 0.1, 0.3), width=2.2, held=None),
    'single-leg-hip-thrust': Lift(
        poses=tuple(replace(p, bar=(-0.13, 0.98), grip=0.19, elbows=(1, 0.5, -0.2), wrist=30, open_hand=True, left=replace(
            p, bar=(-0.13, 0.98), grip=0.19, elbows=(1, 0.5, -0.2), wrist=30, open_hand=True, feet=foot, tiptoe=-35))
                    for p, foot in zip(HIP_THRUST, ((0, -0.05, 0.36), (0, 0.02, 0.58)))),
        primary=('glutes',), secondary=('hamstrings',),
        camera=(70, -3), look_at=(0, 0.4, 0.45), width=2.0, held=None,
        around=(Box((0.95, 0.30, 0.09), (0, 0.87, 0.345)), Box((0.05, 0.24, 0.30), (0.38, 0.87, 0.15), pad=False, both=True))),
    'stability-ball-curl': Lift(
        poses=(on_back(hips=(0.045, 0.32), lean=-111, look_up=-18, feet=(-0.02, -0.72, 0.70), tiptoe=-62),
               on_back(hips=(0.06, 0.40), lean=-120, look_up=-24, feet=(-0.02, -0.33, 0.67), tiptoe=-68)),
        primary=('hamstrings',), secondary=('glutes',),
        camera=(82, 6), look_at=(0, 0, 0.35), width=2.4, held=None, around=(Ball(0.275, 0.09),)),

    # ── Legs ─────────────────────────────────────────────────────────────────
    'nordic-negative': Lift(
        poses=(nordic(58), nordic(30), nordic(2)), primary=('hamstrings',), secondary=('glutes', 'calves'),
        camera=(66, 10), look_at=(0, 0, 0.6), width=2.2, held=None,
        around=(Box((0.60, 0.55, 0.05), (0, 0.10, 0.0)), Rod((-0.26, 0.40, 0.25), (0.26, 0.40, 0.25), 0.045, pad=True),
                Rod((0.30, 0.40, 0.02), (0.30, 0.40, 0.25), 0.02, both=True), Rod((0.26, 0.40, 0.25), (0.30, 0.40, 0.25), 0.02, both=True),
                Box((0.05, 0.75, 0.04), (0.30, 0.25, 0.0), pad=False, both=True))),
    'pistol-squat': Lift(
        poses=(Pose(hips=(0.225, 0.33), lean=42, bar=(-0.66, 0.72), grip=0.16, elbows=(1, 0.3, -0.4), open_hand=True, look_up=34, feet=(-0.06, 0, 0),
                    left=Pose(hips=(0, 0), lean=0, bar=(-0.66, 0.72), grip=0.16, elbows=(1, 0.3, -0.4), open_hand=True,
                              feet=(-0.05, -0.54, 0.38), tiptoe=-66)),
               standing(bar=(-0.50, 1.30), grip=0.17, elbows=(1, 0.3, -0.4), open_hand=True, feet=(-0.06, 0, 0),
                        left=standing(bar=(-0.50, 1.30), grip=0.17, elbows=(1, 0.3, -0.4), open_hand=True, feet=(-0.03, -0.42, 0.20), tiptoe=-28))),
        primary=('quads', 'glutes'), secondary=('hamstrings', 'abs'),
        camera=(118, 8), look_at=(0, -0.1, 0.82), width=2.1, held=None),
}
