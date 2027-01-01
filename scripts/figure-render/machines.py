"""
The machines whose arms and pads have to stay put or swing about a fixed pivot.
As `lifts.py`; each one's moving parts turn about the joint they are built around.
"""

from __future__ import annotations


from gear import Box, Cable, Part, Rod
from lifts import Lift, seated, standing
from reach import ANKLE_FROM_BALL, foot, minus, plus, shin, turned
from skeleton import Pose

# ── Sitting with the knees at the pivot ──────────────────────────────────────
KNEE = (-0.066, 0.505)
SITTING = dict(hips=(0.35, 0.53), lean=-12, look_up=-8, bar=(0.27, 0.53), grip=0.31, elbows=(0.6, 1, 0), handle=(0, 1, 0))
SHIN_PAD = -0.285  # below the knee, along the shin


def long_seat(front: float) -> tuple[Part, ...]:
    """A seat that holds the thighs as far as `front`, a back pad the back really rests on, and handles."""
    return (Box((0.40, 0.56 - front, 0.08), (0, (0.56 + front) / 2, 0.385)), Box((0.40, 0.08, 0.78), (0, 0.155, 1.19), follows='torso'),
            Box((0.10, 0.10, 0.34), (0, 0.42, 0.18), pad=False), Box((0.50, 0.66, 0.03), (0, 0.34, 0.015), pad=False),
            Box((0.06, 0.05, 0.50), (0, 0.60, 0.60), tilt=-12, pad=False), Box((0.06, 0.20, 0.05), (0, 0.55, 0.37), pad=False),
            Rod((0.31, 0.19, 0.53), (0.31, 0.36, 0.53), 0.014, both=True), Rod((0.19, 0.36, 0.39), (0.31, 0.36, 0.53), 0.014, both=True))


def knee_lever(pivot: tuple[float, float], behind: float, base: float) -> tuple[Part, ...]:
    """A roller across both shins on one arm, from a pivot on a post beyond the far knee.
    `behind` is how far back of the shin's middle the roller is; `base` is where the post's foot reaches back to."""
    y, z = pivot
    return (Rod((-0.27, behind, SHIN_PAD), (0.27, behind, SHIN_PAD), 0.05, pad=True, follows='shin lever'),
            Rod((-0.30, 0, 0), (-0.30, behind, SHIN_PAD), 0.02, follows='shin lever'),
            Rod((-0.30, behind, SHIN_PAD), (-0.26, behind, SHIN_PAD), 0.02, follows='shin lever'),
            Rod((-0.40, y, z), (-0.28, y, z), 0.055), Box((0.06, 0.10, z), (-0.36, y, z / 2), pad=False),
            Box((0.06, abs(base - y), 0.03), (-0.36, (y + base) / 2, 0.015), pad=False),
            Box((0.36, 0.06, 0.03), (-0.18, base, 0.015), pad=False))


# ── Lying face down ──────────────────────────────────────────────────────────
PRONE = (0.20, 0.615)
PRONE_KNEE = (0.618, 0.595)

# ── Hip thrust: the shoulder blades turn on the edge of the pad ──────────────
BLADES = (0.088, 0.415)  # from the hips, standing
PAD_EDGE = (0.888, 0.385)


def thrust(lean: float, look_up: float) -> Pose:
    return Pose(hips=minus(PAD_EDGE, turned(BLADES, lean)), lean=lean, bar=(-0.235, 0.905), on_torso=True, grip=0.30,
                elbows=(1, 0.4, -0.3), look_up=look_up)


# ── Pendulum squat: the whole carriage turns about a pivot in front ──────────
PENDULUM = (-1.00, 0.95)
CARRIED_HIPS, CARRIED_LEAN = (0.05, 0.845), -4


def swung(down: float) -> Pose:
    hips = plus(PENDULUM, turned(minus(CARRIED_HIPS, PENDULUM), -down))
    return Pose(hips=hips, lean=CARRIED_LEAN - down, bar=(-0.12, 1.32), on_torso=True, grip=0.25, elbows=(0.6, 0, -1),
                look_up=-down * 0.8, feet=(0.02, -0.265, 0.06), tiptoe=-12)


# ── Machine kickback: the foot plate hangs from a pivot beside the hips ──────
PLATE_PIVOT, PLATE_ARM = (0.38, 0.95), 0.79


def press_back(swing: float) -> Pose:
    """Leaning on the pad, the left foot on the floor and the right one on the plate."""
    arm = dict(bar=(-0.50, 0.99), grip=0.19, elbows=(0.7, 0.6, -0.8))
    slope = 64 + swing
    ankle = plus(plus(PLATE_PIVOT, turned((0, -PLATE_ARM), swing)), turned(ANKLE_FROM_BALL, slope))
    return Pose(hips=(0.03, 0.835), lean=40, look_up=32, **foot(ankle, slope), **arm, left=Pose(hips=(0, 0), lean=0, feet=(0, -0.02, 0), **arm))


CALF_BLOCK = (0, 0, 0.10)


def heels(hips, slope: float, up: float = 0.0) -> Pose:
    return standing(hips=hips, bar=(-0.17, 1.33), on_torso=True, grip=0.20, elbows=(0.5, 0.2, -1), handle=(0.2, 0, 1),
                    feet=(0, 0, CALF_BLOCK[2] + up), tiptoe=slope)


def adducted(out: float, back: float, toes: float) -> Pose:
    return Pose(**SITTING, feet=(out, back, 0.10), toes_out=toes)


MACHINES = {
    'leg-extension': Lift(
        poses=tuple(Pose(**SITTING, **shin(KNEE, swing)) for swing in (-12, 12, 36, 60, 81)),
        primary=('quads',), secondary=(),
        camera=(118, 14), look_at=(0, 0.1, 0.65), width=2.0, held=None,
        around=(*long_seat(0.0), *knee_lever(KNEE, -0.085, 0.34))),
    'seated-leg-curl': Lift(
        poses=tuple(Pose(**SITTING, **shin(KNEE, swing)) for swing in (76, 52, 28, 4, -20)),
        primary=('hamstrings',), secondary=('calves',),
        camera=(68, 8), look_at=(0, 0.1, 0.65), width=2.0, held=None,
        around=(*long_seat(0.10), *knee_lever(KNEE, 0.110, 0.34),
                Rod((-0.25, 0.07, 0.108), (0.25, 0.07, 0.108), 0.045, pad=True, follows='knee line'),
                Rod((-0.36, 0.07, 0.108), (-0.25, 0.07, 0.108), 0.018, follows='knee line'),
                Rod((-0.36, 0, 0), (-0.36, 0.07, 0.108), 0.018, follows='knee line'))),
    'lying-leg-curl': Lift(
        poses=tuple(Pose(hips=PRONE, lean=90, bar=(-0.56, 0.40), grip=0.24, elbows=(1, 0.3, 0), look_up=24, **shin(PRONE_KNEE, swing, 8))
                    for swing in (-86, -114, -142, -170, -196)),
        primary=('hamstrings',), secondary=('calves',),
        camera=(62, 20), look_at=(0, 0.1, 0.6), width=2.4, held=None,
        around=(Box((0.38, 1.20, 0.08), (0, -0.05, 0.425)), Box((0.06, 1.05, 0.05), (0, -0.05, 0.36), pad=False),
                Box((0.05, 0.05, 0.34), (0, 0.38, 0.17), pad=False), Box((0.05, 0.05, 0.34), (0, -0.50, 0.17), pad=False),
                Box((0.46, 0.06, 0.04), (0, -0.50, 0.02), pad=False), Rod((-0.32, -0.56, 0.40), (0.32, -0.56, 0.40), 0.014),
                *knee_lever(PRONE_KNEE, 0.110, 0.38))),
    # Three ways a pad meets a thigh: between the knees, on a swinging arm with a rest for the foot.
    'inner-thigh-machine': Lift(
        poses=(adducted(0.24, -0.10, 44), adducted(-0.10, -0.20, -4)),
        primary=('adductors',), secondary=(),
        camera=(150, 26), look_at=(0, 0.1, 0.65), width=1.9, held=None,
        around=(*long_seat(0.16), Box((0.05, 0.20, 0.15), (-0.088, 0.07, 0.0), follows='thighs', both=True),
                Rod((-0.10, 0.07, -0.05), (-0.10, 0.07, -0.20), 0.016, follows='thighs', both=True),
                Cable((0.05, 0.26, 0.30), 'each knee', 0.018, offset=(-0.10, 0.07, -0.20)),
                Box((0.14, 0.26, 0.025), (-0.01, 0.05, -0.014), pad=False, follows='each foot', both=True),
                Cable((0.05, 0.26, 0.30), 'each foot', 0.018, offset=(-0.03, 0.10, -0.02)))),
    'seated-calf-raise': Lift(
        poses=(seated(lean=6, look_up=6, bar=(-0.13, 0.62), grip=0.13, elbows=(1, 0.6, -0.3), feet=CALF_BLOCK, tiptoe=-18, knees=(0, -0.2, 0.4)),
               seated(lean=6, look_up=6, bar=(-0.13, 0.71), grip=0.13, elbows=(1, 0.6, -0.3), feet=(0, 0, 0.115), tiptoe=34, knees=(0, -0.2, 0.4))),
        primary=('calves',), secondary=(),
        camera=(72, 8), look_at=(0, 0.1, 0.65), width=1.9, held='cable bar',
        around=(Box((0.40, 0.36, 0.08), (0, 0.38, 0.385)), Box((0.10, 0.10, 0.34), (0, 0.42, 0.18), pad=False),
                Box((0.50, 0.20, 0.10), (0, -0.11, 0.05)), Box((0.12, 1.10, 0.03), (0, 0.0, 0.015), pad=False),
                Box((0.46, 0.16, 0.08), (0, 0.06, 0.105), follows='knee line'),
                Cable((0.20, -0.52, 0.50), 'middle', 0.02, offset=(0.02, 0.06, -0.01), both=True),
                Rod((-0.20, -0.52, 0.50), (0.20, -0.52, 0.50), 0.03), Box((0.10, 0.08, 0.50), (0, -0.52, 0.25), pad=False))),
    'standing-calf-raises': Lift(
        poses=(heels((0.045, 0.924), -18), heels((-0.035, 1.030), 40, 0.015)),
        primary=('calves',), secondary=(),
        camera=(34, 8), look_at=(0, 0, 0.92), width=2.1, held=None,
        around=(Box((0.56, 0.20, 0.10), (0, -0.11, 0.05)), Box((0.12, 0.09, 1.70), (0, -0.55, 0.85), pad=False),
                Box((0.56, 0.66, 0.03), (0, -0.30, 0.015), pad=False),
                Box((0.13, 0.24, 0.07), (0.150, 0.02, 1.420), follows='torso', both=True),
                Rod((0.145, -0.09, 1.45), (0.145, -0.55, 1.45), 0.022, follows='torso', both=True),
                Rod((-0.145, -0.55, 1.45), (0.145, -0.55, 1.45), 0.022, follows='torso'),
                Box((0.18, 0.13, 0.16), (0, -0.55, 1.45), pad=False, follows='torso'),
                Rod((0.20, -0.17, 1.25), (0.20, -0.17, 1.45), 0.014, follows='torso', both=True),
                Rod((0.145, -0.17, 1.45), (0.20, -0.17, 1.45), 0.014, follows='torso', both=True))),
    'hip-thrust-machine': Lift(
        poses=(thrust(-50, -24), thrust(-89, -42)), primary=('glutes',), secondary=('hamstrings', 'quads'),
        camera=(66, 12), look_at=(0, 0.4, 0.45), width=2.0, held=None, rests_at=(-0.190, 0.905),
        around=(Box((0.60, 0.24, 0.10), (0, 0.985, 0.335)), Box((0.50, 0.10, 0.29), (0, 1.02, 0.145), pad=False),
                Box((0.60, 1.42, 0.03), (0, 0.42, -0.018), pad=False),
                Rod((-0.24, -0.190, 0.905), (0.24, -0.190, 0.905), 0.065, pad=True, follows='torso'),
                Rod((0.24, -0.190, 0.905), (0.38, -0.190, 0.905), 0.018, follows='torso', both=True),
                Rod((0.30, -0.190, 0.905), (0.30, -0.240, 0.905), 0.014, follows='torso', both=True),
                Cable((0.38, 1.14, 0.30), 'middle', 0.02, offset=(0.38, 0, 0), both=True),
                Rod((0.25, 1.14, 0.30), (0.40, 1.14, 0.30), 0.035, both=True), Box((0.08, 0.10, 0.30), (0.25, 1.10, 0.15), pad=False, both=True))),
    'pendulum-squat': Lift(
        poses=(swung(25), swung(0)),
        primary=('quads',), secondary=('glutes', 'hamstrings'),
        camera=(112, 10), look_at=(0, -0.1, 0.85), width=2.5, held=None,
        around=(Box((0.40, 0.07, 0.78), (0, 0.146, 1.10), follows='torso'),
                Box((0.13, 0.22, 0.07), (0.150, 0.03, 1.420), follows='torso', both=True),
                Box((0.42, 0.05, 0.06), (0, 0.205, 1.44), pad=False, follows='torso'),
                Box((0.42, 0.05, 0.06), (0, 0.205, 0.955), pad=False, follows='torso'),
                Rod((0.38, 0.205, 1.44), (0.38, 0.205, 0.955), 0.024, follows='torso', both=True),
                Rod((0.20, 0.205, 1.44), (0.38, 0.205, 1.44), 0.022, follows='torso', both=True),
                Rod((0.20, -0.12, 1.32), (0.32, -0.12, 1.32), 0.014, follows='torso', both=True),
                Rod((0.32, -0.12, 1.32), (0.38, 0.205, 1.44), 0.014, follows='torso', both=True),
                Cable((0.38, *PENDULUM), 'middle', 0.026, offset=(0.38, 0, 0), both=True),
                Rod((-0.44, *PENDULUM), (0.44, *PENDULUM), 0.032),
                Box((0.07, 0.10, 0.95), (0.44, PENDULUM[0], 0.475), pad=False, both=True),
                Box((0.07, 1.30, 0.04), (0.44, -0.42, 0.02), pad=False, both=True),
                Box((0.81, 0.50, 0.04), (0, -0.28, 0.037), tilt=-12, pad=False)), rests_at=(0.205, 0.955)),
    'machine-kickback': Lift(
        poses=tuple(press_back(swing) for swing in (-22, -12, -2, 8, 18)),
        primary=('glutes',), secondary=('hamstrings',),
        camera=(44, 12), look_at=(0, 0.05, 0.8), width=2.1, held=None,
        around=(Box((0.30, 0.09, 0.40), (0, -0.19, 1.17), follows='torso'), Box((0.07, 0.07, 0.86), (0, -0.50, 0.43), pad=False),
                Rod((-0.30, -0.50, 0.99), (0.37, -0.50, 0.99), 0.016), Box((0.06, 0.30, 0.05), (0, -0.42, 0.84), pad=False),
                Box((0.10, 1.10, 0.04), (0, 0.0, 0.02), pad=False), Box((0.80, 0.08, 0.04), (0, -0.50, 0.02), pad=False),
                Box((0.05, 0.05, 0.97), (0.37, -0.50, 0.485), pad=False), Box((0.05, 0.90, 0.05), (0.37, -0.05, 0.95), pad=False),
                Rod((0.33, *PLATE_PIVOT), (0.41, *PLATE_PIVOT), 0.045), Cable((0.37, *PLATE_PIVOT), 'right foot', 0.018, offset=(0.16, 0, 0)),
                Rod((-0.06, 0, 0), (0.16, 0, 0), 0.016, follows='each foot'))),
    'machine-row': Lift(
        poses=tuple(seated(lean=4, look_up=4, feet=(0.08, 0, 0), bar=bar, grip=0.25, elbows=(0.35, 1, -0.25), handle=(0, 0, -1),
                           shoulders_back=back)
                    for bar, back in (((-0.22, 0.870), -8), ((-0.06, 0.855), 2), ((0.09, 0.820), 11))),
        primary=('lats', 'traps'), secondary=('rearDelts',),  # biceps: in front
        camera=(42, 16), look_at=(0, 0.1, 0.75), width=2.1, held='handles',
        around=(Box((0.40, 0.36, 0.08), (0, 0.38, 0.385)), Box((0.10, 0.10, 0.34), (0, 0.42, 0.18), pad=False),
                Box((0.28, 0.08, 0.36), (0, -0.185, 1.20), follows='torso'), Box((0.07, 0.07, 0.98), (0, 0.0, 0.49), pad=False),
                Box((0.12, 1.00, 0.04), (0, 0.10, 0.02), pad=False), Box((0.60, 0.08, 0.04), (0, 0.56, 0.02), pad=False),
                Rod((-0.32, -0.10, 0.20), (0.32, -0.10, 0.20), 0.030), Cable((0.30, -0.10, 0.20), 'each hand', 0.02, offset=(0.05, 0, -0.06)),
                Rod((0.0, 0, -0.06), (0.05, 0, -0.06), 0.014, follows='each hand', both=True))),
}
