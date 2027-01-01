"""
What each exercise looks like: its poses, its equipment and the muscles it
lights. Poses follow each lift's own text in `src/data/exercise-guides.ts`, and
so do the muscles, less any the camera angle hides.
"""

from __future__ import annotations

from dataclasses import dataclass, replace

from gear import FLAT_BENCH, Band, Box, Cable, Part, Rod, cable_tower, levers
from skeleton import BAR_ON_BACK, BAR_ON_FRONT, Pose


@dataclass(frozen=True)
class Lift:
    poses: tuple[Pose, ...]      # low point to high point, evenly spaced in time
    primary: tuple[str, ...]
    secondary: tuple[str, ...]
    camera: tuple[float, float]  # degrees round from directly behind, and up
    look_at: tuple[float, float, float]
    width: float                 # metres across; loop.py crops what is spare
    held: str | None = 'barbell'  # see gear.build
    around: tuple[Part, ...] = ()
    rests_at: tuple[float, float] | None = None  # carried here on the torso, not in the hands
    way_down: tuple[Pose, ...] = ()  # high point to low, where it is not the way up reversed
    stops: bool = False                # settles at each pose instead of sweeping through them


OVERHAND, UNDERHAND = (1, 0, 0), (-1, 0, 0)
STANDING = (0.012, 0.862)


def standing(**given) -> Pose:
    """Upright, looking ahead."""
    return Pose(**{'hips': STANDING, 'lean': 0, 'look_up': 0, 'elbows': (0.4, 1, 0), 'grip': 0.24, **given})


CURL = (standing(bar=(-0.145, 0.785), elbows=(0.15, 1, -0.3), handle=UNDERHAND),
        standing(bar=(-0.335, 1.06), elbows=(0.15, 1, -0.8), handle=UNDERHAND),
        standing(bar=(-0.235, 1.315), elbows=(0.15, 0.5, -1), handle=UNDERHAND))

DB_PRESS = (standing(bar=(-0.07, 1.47), grip=0.31, elbows=(0.7, -0.4, -1)),
            standing(bar=(0.01, 2.023), grip=0.19, elbows=(0.8, -0.3, 0), shrug=30, look_up=2))

HANGING_ARM = standing(bar=(0.0, 0.775), hanging=True, grip=0.27, handle=(0, 1, 0))


def lunge(hips, lean: float, front: float, back, heel: float, hands: float, back_out: float = 0, up: float = 0) -> Pose:
    """Right foot ahead, left one behind on its toes, a dumbbell hanging each side."""
    arm = dict(bar=(hands, 0.6 + up), hanging=True, grip=0.27, elbows=(0.3, 1, 0), handle=(0, 1, 0))
    return Pose(hips=hips, lean=lean, look_up=lean, feet=(-0.06, front, up), **arm,
                left=Pose(hips=hips, lean=lean, feet=(-0.06 + back_out, *back), tiptoe=heel, **arm))


LUNGE_LOW = lunge(hips=(0.02, 0.475), lean=6, front=-0.36, back=(0.50, 0), heel=62, hands=0.02)
LUNGE_MID = lunge(hips=(0.02, 0.70), lean=5, front=-0.27, back=(0.36, 0), heel=45, hands=0.01)


def stride(way: int) -> Pose:
    """Mid-step with one weight held at the side; way is which foot leads."""
    def side(leads: bool, bar, grip) -> Pose:
        return standing(hips=(0.012, 0.835), bar=bar, hanging=True, grip=grip, handle=(0, 1, 0),
                        feet=(-0.03, -0.20, 0.0) if leads else (-0.03, 0.24, 0.0), tiptoe=-8 if leads else 38)
    return replace(side(way > 0, (0.0, 0.775), 0.27), left=side(way < 0, (0.07 * way, 0.775), 0.27))


STOOL: tuple[Part, ...] = (
    Box((0.34, 0.34, 0.07), (0, 0.44, 0.40)), Box((0.05, 0.05, 0.36), (0, 0.44, 0.18), pad=False),
    Box((0.40, 0.40, 0.03), (0, 0.44, 0.015), pad=False),
)

ZOTTMAN_LOW = replace(CURL[0], bar=(-0.05, 0.78), grip=0.265, handle=(0, 1, 0))
ZOTTMAN_TOP = replace(CURL[2], grip=0.245, handle=(0, -1, -0.4))

INCLINE_BENCH: tuple[Part, ...] = (
    Box((0.27, 0.84, 0.075), (0, 0.875, 0.65), tilt=30), Box((0.27, 0.32, 0.075), (0, 0.41, 0.40), tilt=-6),
    Box((0.06, 1.00, 0.05), (0, 0.80, 0.045), pad=False), Box((0.05, 0.05, 0.34), (0, 0.43, 0.19), pad=False),
    Box((0.05, 0.05, 0.64), (0, 1.02, 0.36), pad=False), Box((0.42, 0.06, 0.04), (0, 0.32, 0.020), pad=False),
    Box((0.42, 0.06, 0.04), (0, 1.28, 0.020), pad=False),
)


SEAT: tuple[Part, ...] = (
    Box((0.40, 0.42, 0.08), (0, 0.42, 0.385)), Box((0.10, 0.10, 0.36), (0, 0.45, 0.18), pad=False),
    Box((0.50, 0.60, 0.03), (0, 0.44, 0.015), pad=False),
)
UPRIGHT_SEAT: tuple[Part, ...] = (*SEAT, Box((0.36, 0.08, 0.80), (0, 0.59, 0.86), tilt=-6))
RECLINED_SEAT: tuple[Part, ...] = (*SEAT, Box((0.40, 0.08, 0.80), (0, 0.61, 0.84), tilt=-14))
CHEST_PAD: tuple[Part, ...] = (
    *SEAT, Box((0.26, 0.08, 0.42), (0, 0.10, 1.00), tilt=6), Box((0.06, 0.06, 0.90), (0, 0.03, 0.45), pad=False),
)


HIP_THRUST = (Pose(hips=(0.50, 0.265), lean=-50, bar=(-0.150, 0.90), on_torso=True, grip=0.32, elbows=(1, 0.4, -0.3), look_up=-24),
              Pose(hips=(0.42, 0.490), lean=-88, bar=(-0.150, 0.90), on_torso=True, grip=0.32, elbows=(1, 0.4, -0.3), look_up=-40))


def seated(**given) -> Pose:
    """On a machine's seat, back against its pad."""
    return Pose(**{'hips': (0.35, 0.53), 'lean': -6, 'look_up': -6, 'elbows': (1, 0.3, -0.6), 'grip': 0.3,
                   'feet': (0.04, -0.06, 0), **given})


HOLDING_SEAT = dict(lean=-14, look_up=-10, bar=(0.30, 0.52), grip=0.33, elbows=(0.6, 1, 0), handle=(0, 1, 0))
SEAT_GRIPS: tuple[Part, ...] = (
    Rod((0.33, 0.22, 0.52), (0.33, 0.38, 0.52), 0.014, both=True), Rod((0.20, 0.40, 0.36), (0.33, 0.38, 0.52), 0.014, both=True),
)


def shin_roller(y: float) -> tuple[Part, ...]:
    """A roller across the ankles on an arm from the knee; y is before (-) or behind (+) the shin."""
    return (Rod((0.03, y, 0.17), (0.21, y, 0.17), 0.05, pad=True, follows='shins', both=True),
            Rod((0.22, 0.02, 0.50), (0.22, y, 0.17), 0.016, follows='shins', both=True))



def kick(back: float, up: float, heel: float, lean: float, hands: tuple[float, float], grip: float) -> Pose:
    """Standing on the left leg, holding on in front, the right one sent back."""
    arm = dict(bar=hands, grip=grip, elbows=(0.7, 0.6, -0.8))
    return Pose(hips=(0.03, 0.855), lean=lean, look_up=lean, feet=(0.02, back, up), tiptoe=heel, **arm,
                left=Pose(hips=(0, 0), lean=0, **arm))


SUPPORT: tuple[Part, ...] = (
    Rod((-0.30, -0.42, 1.02), (0.30, -0.42, 1.02), 0.018), Rod((0.30, -0.42, 0.03), (0.30, -0.42, 1.02), 0.02, both=True),
    Box((0.06, 0.40, 0.04), (0.30, -0.42, 0.02), pad=False, both=True),
)


def kneeling(**given) -> Pose:
    return Pose(**{'hips': (0.17, 0.50), 'lean': 8, 'feet': (0, 0.55, 0), 'tiptoe': 85, 'grip': 0.08, **given})


def chop(high: float, across: float, hands: tuple[float, float], twist: float) -> Pose:
    """Left knee down, both hands on one handle, from high on the right to low on the left."""
    arm = dict(bar=hands, grip=0.05, elbows=(0.7, -0.2, -1.2), handle=(0, 0, -1), look_up=4)
    return Pose(hips=(0.02, 0.475), lean=6, across=across, twist=twist, shrug=high, feet=(-0.02, -0.36, 0), **arm,
                left=Pose(hips=(0, 0), lean=0, across=-across, shrug=high, feet=(-0.02, 0.50, 0), tiptoe=62, **arm))


def side_tower(x: float, y: float, height: float, to: str = 'middle', both: bool = False) -> tuple[Part, ...]:
    """A cable post beside the figure instead of in front."""
    top, out = max(height + 0.10, 1.30), x + (0.12 if x > 0 else -0.12)
    return (Box((0.10, 0.12, top), (out, y, top / 2), pad=False, both=both), Box((0.34, 0.55, 0.05), (out, y, 0.025), pad=False, both=both),
            Rod((x, y - 0.022, height), (x, y + 0.022, height), 0.045, pad=True, both=both), Cable((x, y, height), to))


LIFTS = {
    # Torso near 45 degrees and still; the bar goes from hanging under the
    # shoulders to the lower ribs, elbows close.
    'barbell-row': Lift(
        poses=(Pose(hips=(0.17, 0.80), lean=47, bar=(-0.19, 0.52), grip=0.25,
                    elbows=(0.6, 0.8, 0.1), shoulders_back=-7),
               Pose(hips=(0.17, 0.80), lean=47, bar=(-0.125, 0.835), grip=0.25,
                    elbows=(0.15, 1.0, 0.5), shoulders_back=9)),
        primary=('lats', 'traps'), secondary=('biceps', 'rearDelts', 'lowerBack'),
        camera=(47, 15), look_at=(0.095, -0.12, 0.70), width=1.56),
    # Thighs to parallel, bar on the upper back and over the middle of the foot.
    'barbell-squat': Lift(
        poses=(Pose(hips=(0.25, 0.43), lean=43, bar=BAR_ON_BACK, on_torso=True, grip=0.38, elbows=(0.1, 0.35, -1), look_up=32),
               Pose(hips=(-0.02, 0.848), lean=7, bar=BAR_ON_BACK, on_torso=True, grip=0.38, elbows=(0.1, 0.35, -1), look_up=7)),
        primary=('quads', 'glutes'), secondary=('hamstrings', 'lowerBack', 'abs'),
        camera=(58, 10), look_at=(0.0, 0.0, 0.80), width=2.0),
    # Bar over mid-foot and against the legs; the back angle holds to the knee.
    'deadlift': Lift(
        poses=(Pose(hips=(0.35, 0.581), lean=61, bar=(-0.055, 0.225), hanging=True, grip=0.27, elbows=(0.4, 1, 0)),
               Pose(hips=(0.315, 0.755), lean=54, bar=(-0.075, 0.47), hanging=True, grip=0.27, elbows=(0.4, 1, 0)),
               Pose(hips=(0.012, 0.862), lean=0, bar=(-0.12, 0.78), hanging=True, grip=0.27, elbows=(0.4, 1, 0), look_up=0)),
        primary=('hamstrings', 'glutes', 'lowerBack'), secondary=('traps', 'lats', 'forearms', 'quads'),
        camera=(47, 15), look_at=(0.05, 0.0, 0.82), width=2.0),
    # Lower chest to over the shoulders, elbows about 45 degrees from the sides.
    'bench-press': Lift(
        poses=(Pose(hips=(0.42, 0.524), lean=-90, bar=(0.755, 0.695), grip=0.37,
                    elbows=(0.7, -0.35, -1), shoulders_back=9, look_up=0),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(0.89, 1.06), grip=0.37,
                    elbows=(0.7, -0.35, -1), shoulders_back=9, look_up=0)),
        primary=('chest',), secondary=('frontDelts', 'triceps'),
        camera=(48, 42), look_at=(0.0, 0.62, 0.62), width=2.25, around=FLAT_BENCH),

    # ── Barbell: legs and back ───────────────────────────────────────────────
    'front-squat': Lift(
        poses=(Pose(hips=(0.20, 0.42), lean=24, bar=BAR_ON_FRONT, on_torso=True, grip=0.235,
                    elbows=(0.3, -0.6, -1), wrist=95, look_up=22, shrug=6, shoulders_back=-14),
               Pose(hips=(-0.005, 0.858), lean=3, bar=BAR_ON_FRONT, on_torso=True, grip=0.235,
                    elbows=(0.3, -0.9, -1), wrist=95, look_up=3, shrug=6, shoulders_back=-14)),
        primary=('quads',), secondary=('glutes', 'abs', 'traps'),
        camera=(128, 10), look_at=(0, 0, 0.82), width=2.1),
    'zercher-squat': Lift(
        poses=(Pose(hips=(0.22, 0.42), lean=30, bar=(-0.27, 0.86), grip=0.15, elbows=(0.5, 0.3, -1),
                    handle=(0, 0.9, -0.4), look_up=26),
               Pose(hips=(0.0, 0.858), lean=3, bar=(-0.30, 1.24), grip=0.15, elbows=(0.5, 0.3, -1),
                    handle=(0, 0.9, -0.4), look_up=3)),
        primary=('quads', 'glutes'), secondary=('hamstrings', 'abs'),
        camera=(118, 10), look_at=(0, 0, 0.82), width=2.1, rests_at=(-0.175, 1.075)),
    'romanian-deadlift': Lift(
        poses=(Pose(hips=(0.275, 0.80), lean=74, bar=(-0.045, 0.40), hanging=True, grip=0.25, elbows=(0.4, 1, 0), look_up=22),
               standing(bar=(-0.13, 0.78), hanging=True, grip=0.25)),
        primary=('hamstrings', 'glutes'), secondary=('lowerBack', 'forearms'),
        camera=(52, 14), look_at=(0.05, 0.0, 0.82), width=2.0),
    'good-morning': Lift(
        poses=(Pose(hips=(0.27, 0.805), lean=68, bar=BAR_ON_BACK, on_torso=True, grip=0.38, elbows=(0.1, 0.35, -1), look_up=25),
               standing(bar=BAR_ON_BACK, on_torso=True, grip=0.38, elbows=(0.1, 0.35, -1))),
        primary=('hamstrings', 'glutes'), secondary=('lowerBack',),
        camera=(58, 14), look_at=(0.0, -0.1, 0.85), width=2.0),
    'sumo-deadlift': Lift(
        poses=(Pose(hips=(0.19, 0.52), lean=44, bar=(-0.02, 0.225), hanging=True, grip=0.17, elbows=(0.4, 1, 0),
                    feet=(0.23, 0, 0), toes_out=28),
               Pose(hips=(0.17, 0.70), lean=36, bar=(-0.055, 0.45), hanging=True, grip=0.17, elbows=(0.4, 1, 0),
                    feet=(0.23, 0, 0), toes_out=28),
               Pose(hips=(0.012, 0.800), lean=0, bar=(-0.135, 0.72), hanging=True, grip=0.17, elbows=(0.4, 1, 0),
                    feet=(0.23, 0, 0), toes_out=28, look_up=0)),
        primary=('glutes', 'quads', 'adductors'), secondary=('hamstrings', 'lowerBack', 'traps', 'forearms'),
        camera=(130, 12), look_at=(0, 0, 0.78), width=2.0),
    'rack-pull': Lift(
        poses=(Pose(hips=(0.27, 0.775), lean=52, bar=(-0.085, 0.50), hanging=True, grip=0.27, elbows=(0.4, 1, 0)),
               standing(bar=(-0.13, 0.78), hanging=True, grip=0.27)),
        primary=('glutes', 'hamstrings', 'lowerBack'), secondary=('traps', 'lats', 'forearms'),
        camera=(47, 15), look_at=(0.05, 0.0, 0.82), width=2.0,
        around=(Box((0.10, 0.34, 0.05), (0.50, -0.07, 0.470), pad=False, both=True),
                Box((0.06, 0.06, 0.47), (0.50, 0.07, 0.235), pad=False, both=True),
                Box((0.06, 0.06, 0.47), (0.50, -0.21, 0.235), pad=False, both=True))),
    'trap-bar-deadlift': Lift(
        poses=(Pose(hips=(0.25, 0.55), lean=46, bar=(0.0, 0.225), hanging=True, grip=0.31, elbows=(0.3, 1, 0), handle=(0, 1, 0)),
               standing(bar=(0.0, 0.76), hanging=True, grip=0.31, elbows=(0.3, 1, 0), handle=(0, 1, 0))),
        primary=('quads', 'glutes'), secondary=('hamstrings', 'lowerBack', 'traps', 'forearms'),
        camera=(52, 16), look_at=(0.05, 0.0, 0.82), width=2.0, held='trap bar'),
    'barbell-shrug': Lift(
        poses=(standing(bar=(-0.135, 0.78), hanging=True, grip=0.27),
               standing(bar=(-0.135, 0.82), hanging=True, grip=0.27, shrug=26)),
        primary=('traps',), secondary=('forearms',),
        camera=(40, 14), look_at=(0, 0, 0.85), width=2.0),
    'barbell-rear-delt-row': Lift(
        poses=(Pose(hips=(0.20, 0.79), lean=58, bar=(-0.30, 0.50), grip=0.36, elbows=(1, 0.3, 0.35), shoulders_back=-7),
               Pose(hips=(0.20, 0.79), lean=58, bar=(-0.265, 0.845), grip=0.36, elbows=(1, 0.3, 0.35), shoulders_back=10)),
        primary=('rearDelts',), secondary=('traps', 'lats'),  # biceps: hidden
        camera=(35, 26), look_at=(0.05, -0.12, 0.70), width=1.9),

    # ── Barbell: pressing ────────────────────────────────────────────────────
    'shoulder-press-bar': Lift(
        poses=(standing(bar=(-0.155, 1.40), grip=0.25, elbows=(0.35, -0.45, -1)),
               standing(bar=(-0.150, 1.68), grip=0.25, elbows=(0.8, -0.45, -0.6), shrug=8, lean=-4, look_up=-8),
               standing(bar=(0.015, 2.017), grip=0.25, elbows=(0.8, -0.3, 0), shrug=30, look_up=2)),
        primary=('frontDelts', 'sideDelts'), secondary=('triceps',),
        camera=(140, 8), look_at=(0, 0, 1.08), width=2.5),
    'barbell-push-press': Lift(
        poses=(standing(hips=(0.03, 0.775), bar=(-0.145, 1.315), grip=0.25, elbows=(0.35, -0.6, -1)),
               standing(hips=(0.012, 0.850), bar=(-0.150, 1.653), grip=0.25, elbows=(0.8, -0.45, -0.6), shrug=8, lean=-4, look_up=-8),
               standing(bar=(0.015, 2.017), grip=0.25, elbows=(0.8, -0.3, 0), shrug=30, look_up=2)),
        primary=('frontDelts',), secondary=('triceps', 'quads', 'abs'),
        camera=(140, 8), look_at=(0, 0, 1.08), width=2.5),
    'close-grip-bench-press': Lift(
        poses=(Pose(hips=(0.42, 0.524), lean=-90, bar=(0.735, 0.695), grip=0.19,
                    elbows=(0.35, -0.6, -1), shoulders_back=6, look_up=0),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(0.88, 1.109), grip=0.19,
                    elbows=(0.35, -0.6, -1), shoulders_back=6, look_up=0)),
        primary=('triceps',), secondary=('chest', 'frontDelts'),
        camera=(48, 42), look_at=(0.0, 0.62, 0.62), width=2.25, around=FLAT_BENCH),
    'barbell-front-raises': Lift(
        poses=(standing(bar=(-0.15, 0.775), grip=0.20, elbows=(1, 0.4, 0)),
               standing(bar=(-0.505, 1.07), grip=0.20, elbows=(1, 0.2, 0.2)),
               standing(bar=(-0.555, 1.49), grip=0.20, elbows=(1, 0, 0.2), shrug=6)),
        primary=('frontDelts',), secondary=('sideDelts',),
        camera=(150, 32), look_at=(0, -0.1, 0.85), width=2.3, held='light barbell'),

    # ── Curls ────────────────────────────────────────────────────────────────
    'barbell-curls': Lift(
        poses=CURL,
        primary=('biceps',), secondary=('forearms',),
        camera=(140, 10), look_at=(0, -0.05, 0.85), width=2.0, held='light barbell'),
    'cable-bicep-curls': Lift(
        poses=CURL, primary=('biceps',), secondary=('forearms',),
        camera=(118, 10), look_at=(0, -0.3, 0.9), width=2.3, held='cable bar', around=cable_tower(0.16, -0.62)),
    'ez-bar-curl': Lift(
        poses=(replace(CURL[0], grip=0.145, handle=(-1, 0.57, 0)), replace(CURL[1], grip=0.145, handle=(-1, 0, -0.57)),
               replace(CURL[2], grip=0.145, handle=(-1, -0.50, -0.28))),
        primary=('biceps',), secondary=('forearms',),
        camera=(140, 10), look_at=(0, -0.05, 0.85), width=2.0, held='ez bar'),
    'ez-bar-reverse-curl': Lift(
        poses=(replace(CURL[0], grip=0.222, handle=(1, 0.47, 0)), replace(CURL[1], grip=0.222, handle=(1, 0, -0.47)),
               replace(CURL[2], grip=0.222, handle=(1, -0.40, -0.25))),
        primary=('forearms',), secondary=('biceps',),
        camera=(140, 10), look_at=(0, -0.05, 0.85), width=2.0, held='ez bar'),
    'barbell-wrist-curl': Lift(
        poses=(Pose(hips=(0.40, 0.53), lean=32, bar=(-0.18, 0.545), grip=0.17, elbows=(0.2, 1, -0.5), handle=UNDERHAND, wrist=45),
               Pose(hips=(0.40, 0.53), lean=32, bar=(-0.17, 0.665), grip=0.17, elbows=(0.2, 1, -0.5), handle=UNDERHAND, wrist=-35)),
        primary=('forearms',), secondary=(),
        camera=(128, 24), look_at=(0, 0.1, 0.6), width=1.9, held='light barbell',
        around=(Box((0.32, 0.36, 0.07), (0, 0.46, 0.40)), Box((0.05, 0.05, 0.36), (0, 0.46, 0.18), pad=False),
                Box((0.40, 0.34, 0.03), (0, 0.46, 0.015), pad=False))),

    'ez-bar-preacher-curl': Lift(
        poses=(Pose(hips=(0.33, 0.55), lean=16, bar=(-0.22, 0.60), grip=0.145, elbows=(0.1, 0.3, -1), look_up=6, handle=(-1, 0.44, -0.36)),
               Pose(hips=(0.33, 0.55), lean=16, bar=(-0.28, 0.90), grip=0.145, elbows=(0.1, 0.3, -1), look_up=6, handle=(-1, -0.19, -0.54)),
               Pose(hips=(0.33, 0.55), lean=16, bar=(-0.06, 1.10), grip=0.145, elbows=(0.1, -0.5, -1), look_up=6, handle=(-1, -0.56, -0.09))),
        primary=('biceps',), secondary=('forearms',),
        camera=(135, 14), look_at=(0, 0.05, 0.75), width=1.9, held='ez bar',
        around=(Box((0.52, 0.32, 0.06), (0, 0.115, 0.805), tilt=50), Box((0.06, 0.06, 0.74), (0, 0.10, 0.37), pad=False),
                Box((0.34, 0.32, 0.07), (0, 0.42, 0.42)), Box((0.06, 0.06, 0.38), (0, 0.46, 0.19), pad=False),
                Box((0.08, 0.80, 0.03), (0, 0.28, 0.015), pad=False), Box((0.44, 0.08, 0.03), (0, 0.62, 0.015), pad=False),
                Box((0.44, 0.08, 0.03), (0, -0.08, 0.015), pad=False))),

    # ── Triceps ──────────────────────────────────────────────────────────────
    'cable-triceps': Lift(
        poses=(standing(bar=(-0.265, 1.175), grip=0.13, elbows=(0.15, 1, -0.6), lean=6),
               standing(bar=(-0.31, 0.985), grip=0.13, elbows=(0.15, 1, -0.4), lean=6),
               standing(bar=(-0.19, 0.785), grip=0.13, elbows=(0.15, 1, 0), lean=6)),
        primary=('triceps',), secondary=(),
        camera=(66, 12), look_at=(0, -0.2, 1.0), width=2.5, held='cable bar', around=cable_tower(1.98, -0.36)),
    'ez-bar-skull-crusher': Lift(
        poses=(Pose(hips=(0.42, 0.524), lean=-90, bar=(1.19, 0.735), grip=0.222, elbows=(0.2, -0.2, 1),
                    look_up=0, handle=(1, 0.05, 0.47)),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(1.175, 0.945), grip=0.222, elbows=(0.2, -0.3, 1),
                    look_up=0, handle=(1, -0.33, 0.33)),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(0.96, 1.115), grip=0.222, elbows=(0.2, -1, 0.2),
                    look_up=0, handle=(1, -0.47, 0.05))),
        primary=('triceps',), secondary=(),
        camera=(62, 26), look_at=(0.0, 0.70, 0.62), width=1.9, held='ez bar', around=FLAT_BENCH),
    'ez-bar-overhead-triceps-extension': Lift(
        poses=(standing(bar=(0.215, 1.46), grip=0.222, elbows=(0.25, -0.3, 1), shrug=20, handle=(1, 0.2, 0.43)),
               standing(bar=(0.275, 1.71), grip=0.222, elbows=(0.25, -0.5, 1), shrug=20, handle=(1, -0.2, 0.43)),
               standing(bar=(0.05, 2.016), grip=0.222, elbows=(0.6, -1, 0.1), shrug=28, handle=(1, -0.47, 0))),
        primary=('triceps',), secondary=(),
        camera=(52, 10), look_at=(0, 0.05, 1.12), width=2.5, held='ez bar'),
    'ez-bar-upright-row': Lift(
        poses=(standing(bar=(-0.150, 0.775), grip=0.085, elbows=(1, 0.3, 0), handle=(1, 0.57, 0)),
               standing(bar=(-0.175, 1.24), grip=0.085, elbows=(1, 0.1, 0.55), handle=(1, 0.57, 0), shrug=12)),
        primary=('sideDelts',), secondary=('traps', 'biceps'),
        camera=(140, 12), look_at=(0, 0, 0.9), width=2.0, held='ez bar'),

    # ── Benches ──────────────────────────────────────────────────────────────
    'incline-bench-press': Lift(
        poses=(Pose(hips=(0.40, 0.53), lean=-60, bar=(0.685, 0.875), grip=0.35, elbows=(0.8, 0.3, -1), shoulders_back=9, look_up=-12),
               Pose(hips=(0.40, 0.53), lean=-60, bar=(0.79, 1.315), grip=0.35, elbows=(0.8, 0.3, -1), shoulders_back=9, look_up=-12)),
        primary=('chest', 'frontDelts'), secondary=('triceps',),
        camera=(130, 30), look_at=(0.0, 0.5, 0.75), width=2.25, around=INCLINE_BENCH),
    'barbell-hip-thrust': Lift(
        poses=HIP_THRUST,
        primary=('glutes',), secondary=('hamstrings', 'quads'),
        camera=(70, -3), look_at=(0, 0.4, 0.45), width=2.0, held='light barbell',
        around=(Box((0.95, 0.30, 0.09), (0, 0.87, 0.345)), Box((0.05, 0.24, 0.30), (0.38, 0.87, 0.15), pad=False, both=True))),
    't-bar-row': Lift(
        poses=(Pose(hips=(0.20, 0.74), lean=50, bar=(-0.17, 0.52), grip=0.055, elbows=(0.5, 1, 0.2), handle=(0, 1, 0.1),
                    feet=(0.06, 0, 0), shoulders_back=-7),
               Pose(hips=(0.20, 0.74), lean=50, bar=(-0.105, 0.815), grip=0.055, elbows=(0.35, 1, 0.4), handle=(0, 1, 0.1),
                    feet=(0.06, 0, 0), shoulders_back=9)),
        primary=('lats',), secondary=('traps', 'forearms'),  # biceps: a sliver from behind
        camera=(52, 20), look_at=(0.05, 0.2, 0.65), width=2.4, held='t-bar',
        around=(Rod((0.055, -0.07, 0), (0.055, 0.07, 0), 0.014, follows='hands', both=True),
                Rod((-0.07, 0, -0.045), (0.07, 0, -0.045), 0.014, follows='hands'))),
    'landmine-press': Lift(
        poses=(standing(lean=8, bar=(-0.21, 1.24), grip=0.034, elbows=(0.8, 0.2, -1), handle=(0, -1, -0.75), look_up=8),
               standing(lean=8, bar=(-0.521, 1.723), grip=0.034, elbows=(0.8, 0.2, -1), handle=(0, -0.75, -1), look_up=8, shrug=12)),
        primary=('frontDelts',), secondary=('chest', 'triceps'),
        camera=(125, 12), look_at=(0, -0.4, 0.9), width=2.6, held='landmine'),

    # ── Dumbbells ────────────────────────────────────────────────────────────
    'db-lateral-raises': Lift(
        poses=(standing(lean=4, bar=(-0.03, 0.775), grip=0.29, elbows=(0.6, 1, 0), handle=(0, 1, 0)),
               standing(lean=4, bar=(-0.06, 0.955), grip=0.60, elbows=(0.2, 1, 0.2), handle=(0, 1, 0)),
               standing(lean=4, bar=(-0.07, 1.36), grip=0.775, elbows=(0, 1, 0.3), handle=(0, 1, 0), shrug=8)),
        primary=('sideDelts',), secondary=(),
        camera=(155, 8), look_at=(0, 0, 0.88), width=2.0, held='dumbbells'),

    'db-shoulder-press': Lift(
        poses=DB_PRESS, primary=('frontDelts',), secondary=('sideDelts', 'triceps'),
        camera=(150, 8), look_at=(0, 0, 1.05), width=2.3, held='dumbbells'),
    'dumbbell-shoulder-press': Lift(
        poses=DB_PRESS, primary=('frontDelts',), secondary=('sideDelts', 'triceps', 'abs'),
        camera=(150, 8), look_at=(0, 0, 1.05), width=2.3, held='dumbbells'),
    # Palms turn from facing the shoulders to facing ahead on the way up.
    'arnold-press': Lift(
        poses=(standing(bar=(-0.17, 1.40), grip=0.16, elbows=(0.3, -0.4, -1), handle=UNDERHAND),
               standing(bar=(-0.12, 1.62), grip=0.33, elbows=(1, -0.4, -0.7), handle=(0, -1, 0), shrug=8),
               standing(bar=(0.01, 2.023), grip=0.20, elbows=(0.8, -0.3, 0), handle=OVERHAND, shrug=30)),
        primary=('frontDelts',), secondary=('sideDelts', 'triceps'),
        camera=(150, 8), look_at=(0, 0, 1.05), width=2.3, held='dumbbells'),
    'dumbbell-front-raise': Lift(
        poses=(standing(bar=(-0.135, 0.775), grip=0.19, elbows=(1, 0.6, 0), handle=(0, 1, -0.2)),
               standing(bar=(-0.505, 1.07), grip=0.19, elbows=(1, 0.2, -0.3), handle=(0, 0.6, -1)),
               standing(bar=(-0.555, 1.49), grip=0.19, elbows=(1, 0, -0.4), handle=(0, 0.1, -1), shrug=6)),
        primary=('frontDelts',), secondary=('sideDelts',),
        camera=(150, 32), look_at=(0, -0.1, 0.85), width=2.0, held='dumbbells'),
    'dumbbell-bench-press': Lift(
        poses=(Pose(hips=(0.42, 0.524), lean=-90, bar=(0.79, 0.68), grip=0.36,
                    elbows=(0.8, -0.35, -1), shoulders_back=9, look_up=0),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(0.89, 1.095), grip=0.17,
                    elbows=(0.8, -0.35, -1), shoulders_back=9, look_up=0)),
        primary=('chest',), secondary=('frontDelts', 'triceps'),
        camera=(48, 42), look_at=(0.0, 0.62, 0.62), width=1.9, held='dumbbells', around=FLAT_BENCH),
    'incline-dumbbell-press': Lift(
        poses=(Pose(hips=(0.40, 0.53), lean=-60, bar=(0.70, 0.85), grip=0.36, elbows=(0.8, 0.3, -1), shoulders_back=9, look_up=-12),
               Pose(hips=(0.40, 0.53), lean=-60, bar=(0.79, 1.34), grip=0.17, elbows=(0.8, 0.3, -1), shoulders_back=9, look_up=-12)),
        primary=('chest', 'frontDelts'), secondary=('triceps',),
        camera=(130, 30), look_at=(0.0, 0.5, 0.70), width=2.15, held='dumbbells', around=INCLINE_BENCH),
    'dumbbell-fly': Lift(
        poses=(Pose(hips=(0.42, 0.524), lean=-90, bar=(0.86, 0.60), grip=0.72, elbows=(0.2, -0.3, -1),
                    shoulders_back=12, look_up=0, handle=(0, -1, 0)),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(0.87, 0.95), grip=0.55, elbows=(1, -0.3, -0.7),
                    shoulders_back=9, look_up=0, handle=(0, -1, 0)),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(0.88, 1.09), grip=0.08, elbows=(1, -0.3, -0.2),
                    shoulders_back=4, look_up=0, handle=(0, -1, 0))),
        primary=('chest',), secondary=('frontDelts',),
        camera=(40, 42), look_at=(0.0, 0.62, 0.62), width=2.1, held='dumbbells', around=FLAT_BENCH),
    'dumbbell-pullover': Lift(
        poses=(Pose(hips=(0.42, 0.524), lean=-90, bar=(1.42, 0.72), grip=0.045, elbows=(1, -0.2, 0.3),
                    look_up=0, handle=(0, 0, 1), wrist=20, shrug=18),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(1.27, 0.97), grip=0.045, elbows=(1, -0.2, 0.3),
                    look_up=0, handle=(0, -0.6, 0.6), wrist=20, shrug=10),
               Pose(hips=(0.42, 0.524), lean=-90, bar=(0.90, 1.08), grip=0.045, elbows=(1, -0.3, 0),
                    look_up=0, handle=(0, -1, 0), wrist=20)),
        primary=('chest', 'lats'), secondary=('triceps',),
        camera=(70, 26), look_at=(0.0, 0.75, 0.62), width=2.0, held='shared dumbbell', around=FLAT_BENCH),
    'hammer-curls': Lift(
        poses=(replace(CURL[0], bar=(-0.05, 0.78), grip=0.265, handle=(0, 1, 0)),
               replace(CURL[1], grip=0.255, handle=(0, 0.1, -1)), replace(CURL[2], grip=0.245, handle=(0, -1, -0.4))),
        primary=('biceps', 'forearms'), secondary=(),
        camera=(140, 10), look_at=(0, -0.05, 0.85), width=2.0, held='dumbbells'),
    'concentration-curl': Lift(
        poses=tuple(Pose(hips=(0.38, 0.53), lean=46, bar=bar, across=0, grip=x, elbows=(0.1, 0.4, -1), handle=handle,
                         feet=(0.13, 0, 0), toes_out=18, look_up=18, shrug=-6,
                         left=Pose(hips=(0, 0), lean=0, bar=(0.03, 0.55), grip=0.22, elbows=(1, 0.5, 0), handle=(1, 0.2, 0),
                                   feet=(0.13, 0, 0), toes_out=18))
                    for bar, x, handle in (((-0.02, 0.27), 0.17, (-0.6, 0.8, 0)), ((-0.21, 0.52), 0.13, (-1, 0.2, -0.3)),
                                           ((-0.09, 0.76), 0.12, (-1, -0.5, -0.3)))),
        primary=('biceps',), secondary=('forearms',),
        camera=(150, 14), look_at=(0, 0.1, 0.62), width=1.7, held='one dumbbell', around=STOOL),
    'dumbbell-overhead-triceps-extension': Lift(
        poses=(standing(bar=(0.17, 1.50), grip=0.045, elbows=(0.35, -0.4, 1), shrug=20, handle=(0, -0.55, 1), wrist=25),
               standing(bar=(0.26, 1.72), grip=0.045, elbows=(0.35, -0.5, 1), shrug=20, handle=(0, -0.8, 0.5), wrist=25),
               standing(bar=(0.06, 2.008), grip=0.045, elbows=(0.8, -1, 0.1), shrug=28, handle=(0, -1, 0), wrist=20)),
        primary=('triceps',), secondary=(),
        camera=(52, 10), look_at=(0, 0.05, 1.05), width=2.3, held='shared dumbbell'),
    'dumbbell-triceps-kickback': Lift(
        # The upper arm stays by the ribs, and only the elbow opens.
        poses=(Pose(hips=(0.22, 0.79), lean=65, bar=(-0.07, 0.585), grip=0.25, elbows=(0.1, 1, 0.3), handle=(0, 0.95, -0.3)),
               Pose(hips=(0.22, 0.79), lean=65, bar=(0.19, 0.615), grip=0.25, elbows=(0.1, 0.4, 1), handle=(0, 0.9, 0.45)),
               Pose(hips=(0.22, 0.79), lean=65, bar=(0.35, 0.815), grip=0.25, elbows=(0.1, 0, 1), handle=(0, 0.3, 0.95))),
        primary=('triceps',), secondary=(),
        camera=(72, 12), look_at=(0.05, -0.08, 0.72), width=1.7, held='dumbbells'),
    'dumbbell-rdl': Lift(
        poses=(Pose(hips=(0.275, 0.80), lean=74, bar=(-0.045, 0.40), hanging=True, grip=0.20, elbows=(0.4, 1, 0), look_up=22),
               standing(bar=(-0.13, 0.78), hanging=True, grip=0.20)),
        primary=('hamstrings', 'glutes'), secondary=('lowerBack', 'forearms'),
        camera=(52, 14), look_at=(0.05, 0.0, 0.82), width=2.0, held='dumbbells'),
    'dumbbell-shrug': Lift(
        poses=(standing(bar=(-0.01, 0.78), hanging=True, grip=0.27, handle=(0, 1, 0)),
               standing(bar=(-0.01, 0.82), hanging=True, grip=0.27, handle=(0, 1, 0), shrug=26)),
        primary=('traps',), secondary=('forearms',),
        camera=(30, 14), look_at=(0, 0, 0.85), width=2.0, held='dumbbells'),
    'dumbbell-rear-delt-row': Lift(
        poses=(Pose(hips=(0.20, 0.79), lean=62, bar=(-0.30, 0.49), grip=0.20, elbows=(1, 0.3, 0.35), shoulders_back=-7),
               Pose(hips=(0.20, 0.79), lean=62, bar=(-0.26, 0.80), grip=0.42, elbows=(1, 0.3, 0.35), shoulders_back=10)),
        primary=('rearDelts',), secondary=('traps', 'lats'),
        camera=(35, 26), look_at=(0.05, -0.12, 0.70), width=1.8, held='dumbbells'),
    'rear-delt-fly': Lift(
        poses=(Pose(hips=(0.20, 0.79), lean=66, bar=(-0.29, 0.41), grip=0.09, elbows=(1, 0.3, 0.1), shoulders_back=-7, handle=(0, 1, 0)),
               Pose(hips=(0.20, 0.79), lean=66, bar=(-0.29, 0.55), grip=0.50, elbows=(0.6, 0.3, 1), shoulders_back=2, handle=(0, 1, 0)),
               Pose(hips=(0.20, 0.79), lean=66, bar=(-0.29, 0.97), grip=0.73, elbows=(0.2, 0.3, 1), shoulders_back=12, handle=(0, 1, 0))),
        primary=('rearDelts',), secondary=('traps',),
        camera=(30, 26), look_at=(0.0, -0.08, 0.72), width=2.0, held='dumbbells'),
    # Bent over, arms up in line with the back in a Y, thumbs up.
    'trap-raises': Lift(
        poses=(Pose(hips=(0.20, 0.79), lean=66, bar=(-0.33, 0.42), grip=0.14, elbows=(1, 0.3, 0.1), shoulders_back=-6, handle=(0, 1, 0)),
               Pose(hips=(0.20, 0.79), lean=66, bar=(-0.70, 0.70), grip=0.30, elbows=(1, 0.3, 0.3), shoulders_back=3, handle=(0, 0.6, -0.8)),
               Pose(hips=(0.20, 0.79), lean=66, bar=(-0.78, 1.17), grip=0.39, elbows=(1, 0.3, 0.3), shoulders_back=9, shrug=10,
                    handle=(0, 0, -1))),
        primary=('traps',), secondary=('rearDelts',),
        camera=(42, 22), look_at=(0.0, -0.15, 0.72), width=2.1, held='dumbbells'),
    'goblet-squat': Lift(
        poses=(Pose(hips=(0.22, 0.31), lean=22, bar=(-0.235, 0.86), grip=0.045, elbows=(0.25, 0, -1), handle=(0, -1, 0), look_up=20,
                    feet=(0.10, 0, 0), toes_out=24),
               Pose(hips=(0.0, 0.843), lean=3, bar=(-0.235, 1.265), grip=0.045, elbows=(0.25, 0, -1), handle=(0, -1, 0), look_up=3,
                    feet=(0.10, 0, 0), toes_out=24)),
        primary=('quads', 'glutes'), secondary=('hamstrings', 'abs'),
        camera=(100, 10), look_at=(0, 0, 0.82), width=2.0, held='shared dumbbell'),

    # ── One side at a time ───────────────────────────────────────────────────
    'bulgarian-split-squat': Lift(
        poses=(lunge(hips=(0.10, 0.47), lean=20, front=-0.28, back=(0.66, 0.50), heel=100, hands=0.02),
               lunge(hips=(0.03, 0.79), lean=10, front=-0.28, back=(0.66, 0.50), heel=100, hands=-0.02)),
        primary=('glutes', 'quads'), secondary=('hamstrings', 'adductors'),
        camera=(66, 12), look_at=(0, 0.12, 0.75), width=2.0, held='dumbbells',
        around=(Box((0.95, 0.30, 0.08), (0, 0.68, 0.40)), Box((0.05, 0.24, 0.36), (0.38, 0.68, 0.18), pad=False, both=True))),
    'walking-lunge': Lift(
        poses=(LUNGE_LOW, LUNGE_MID, standing(bar=(0.0, 0.775), hanging=True, grip=0.27, handle=(0, 1, 0), left=HANGING_ARM)),
        primary=('glutes', 'quads'), secondary=('hamstrings', 'adductors'),
        camera=(66, 12), look_at=(0, 0.05, 0.82), width=2.0, held='dumbbells'),
    'reverse-lunge': Lift(
        poses=(lunge(hips=(0.06, 0.475), lean=6, front=-0.30, back=(0.56, 0), heel=62, hands=0.06),
               lunge(hips=(-0.08, 0.72), lean=5, front=-0.30, back=(0.26, 0), heel=45, hands=-0.08),
               standing(hips=(-0.288, 0.862), bar=(-0.30, 0.775), hanging=True, grip=0.27, handle=(0, 1, 0), feet=(0, -0.30, 0),
                        left=replace(HANGING_ARM, bar=(-0.30, 0.775), feet=(0, -0.30, 0)))),
        primary=('glutes', 'quads'), secondary=('hamstrings', 'adductors'),
        camera=(66, 12), look_at=(0, 0.05, 0.82), width=2.0, held='dumbbells'),
    # The back foot steps behind and across the front one.
    'curtsy-lunge': Lift(
        poses=(lunge(hips=(0.03, 0.52), lean=12, front=-0.20, back=(0.42, 0), heel=60, hands=0.0, back_out=-0.36),
               lunge(hips=(-0.03, 0.73), lean=8, front=-0.20, back=(0.18, 0), heel=45, hands=-0.05, back_out=-0.14),
               standing(hips=(-0.188, 0.862), bar=(-0.20, 0.775), hanging=True, grip=0.27, handle=(0, 1, 0), feet=(0, -0.20, 0),
                        left=replace(HANGING_ARM, bar=(-0.20, 0.775), feet=(0, -0.20, 0)))),
        primary=('glutes',), secondary=('quads', 'adductors'),
        camera=(38, 12), look_at=(0, 0.0, 0.82), width=2.0, held='dumbbells'),
    'front-foot-elevated-split-squat': Lift(
        poses=(replace(LUNGE_LOW, hips=(0.03, 0.49), feet=(-0.06, -0.36, 0.12)),
               replace(LUNGE_LOW, hips=(0.0, 0.775), lean=4, feet=(-0.06, -0.36, 0.12), left=replace(LUNGE_LOW.left, tiptoe=48))),
        primary=('quads', 'glutes'), secondary=('hamstrings', 'adductors'),
        camera=(66, 12), look_at=(0, 0.05, 0.82), width=2.0, held='dumbbells',
        around=(Box((0.42, 0.42, 0.12), (0.10, -0.38, 0.06)),)),
    'step-up': Lift(
        poses=(lunge(hips=(-0.08, 0.83), lean=16, front=-0.40, back=(0, 0), heel=20, hands=-0.12, up=0.38),
               lunge(hips=(-0.26, 1.02), lean=12, front=-0.40, back=(-0.10, 0.22), heel=30, hands=-0.28, up=0.38),
               lunge(hips=(-0.388, 1.240), lean=0, front=-0.40, back=(-0.40, 0.38), heel=0, hands=-0.40, up=0.38)),
        primary=('quads', 'glutes'), secondary=('hamstrings',),
        camera=(66, 10), look_at=(0, -0.15, 1.0), width=2.4, held='dumbbells',
        around=(Box((0.62, 0.42, 0.38), (0, -0.44, 0.19)),)),
    'russian-twists': Lift(
        poses=tuple(Pose(hips=(0.30, 0.115), lean=-38, bar=(0.20, 0.44), across=side * 0.25, twist=side * 40, grip=0.05,
                         elbows=(1, -0.4, -0.6), handle=(0, -0.4, 1), look_up=-26, feet=(-0.05, -0.27, 0.16), tiptoe=-20)
                    for side in (1, -1)),
        primary=('obliques',), secondary=('abs',),
        camera=(140, 20), look_at=(0, 0.1, 0.42), width=1.6, held='shared dumbbell'),
    # Palms up on the way up, over at the top, down on the way back.
    'zottman-curl': Lift(
        poses=(ZOTTMAN_LOW, replace(CURL[1], grip=0.25), ZOTTMAN_TOP),
        way_down=(ZOTTMAN_TOP, replace(CURL[1], grip=0.25, handle=OVERHAND), ZOTTMAN_LOW),
        primary=('biceps', 'forearms'), secondary=(),
        camera=(140, 10), look_at=(0, -0.05, 0.85), width=2.0, held='dumbbells'),
    'single-leg-rdl': Lift(
        poses=(Pose(hips=(0.10, 0.835), lean=78, bar=(-0.32, 0.36), hanging=True, grip=0.19, elbows=(0.4, 1, 0), look_up=20, handle=(1, 0.2, 0),
                    left=Pose(hips=(0, 0), lean=0, bar=(-0.32, 0.36), hanging=True, grip=0.19, elbows=(0.4, 1, 0), handle=(1, 0.2, 0),
                              feet=(-0.05, 0.93, 0.86), tiptoe=95)),
               standing(bar=(-0.12, 0.775), hanging=True, grip=0.20, handle=(1, 0.2, 0),
                        left=Pose(hips=(0, 0), lean=0, bar=(-0.12, 0.775), hanging=True, grip=0.20, elbows=(0.4, 1, 0),
                                  handle=(1, 0.2, 0), feet=(0, 0.16, 0.03), tiptoe=25))),
        primary=('hamstrings', 'glutes'), secondary=('lowerBack', 'forearms'),
        camera=(66, 12), look_at=(0, 0.15, 0.82), width=2.2, held='dumbbells'),
    'one-arm-db-row': Lift(
        poses=tuple(Pose(hips=(0.24, 0.76), lean=74, bar=bar, grip=0.20, elbows=(0.25, 1, 0.5), handle=(0, 1, 0.1), look_up=20,
                         shoulders_back=back, feet=(0.02, 0.22, 0.02), tiptoe=14,
                         left=Pose(hips=(0, 0), lean=0, bar=(-0.41, 0.448), grip=0.09, elbows=(1, 0.6, 0.2), handle=(1, 0, 0),
                                   wrist=80, open_hand=True, feet=(0.02, -0.08, 0)))
                    for bar, back in (((-0.24, 0.36), -8), ((-0.10, 0.73), 10))),
        primary=('lats',), secondary=('traps', 'biceps', 'rearDelts'),
        camera=(58, 18), look_at=(0, -0.18, 0.62), width=2.2, held='one dumbbell',
        around=tuple(replace(p, at=(p.at[0] - 0.06, p.at[1] - 1.60, p.at[2])) for p in FLAT_BENCH)),
    'suitcase-carry': Lift(
        poses=(stride(1), stride(-1)),
        primary=('abs', 'obliques'), secondary=('forearms', 'traps'),
        camera=(140, 8), look_at=(0, 0, 0.85), width=2.0, held='one dumbbell'),

    # ── Machines ─────────────────────────────────────────────────────────────
    'leg-press': Lift(
        poses=(Pose(hips=(0.50, 0.40), lean=-45, bar=(0.52, 0.37), grip=0.30, elbows=(0.5, 1, 0.3), handle=(0, 1, 0),
                    look_up=-18, feet=(0, 0.20, 0.92), tiptoe=-135),
               Pose(hips=(0.50, 0.40), lean=-45, bar=(0.52, 0.37), grip=0.30, elbows=(0.5, 1, 0.3), handle=(0, 1, 0),
                    look_up=-18, feet=(0, 0.045, 1.06), tiptoe=-135)),
        primary=('quads', 'glutes'), secondary=('hamstrings',),
        camera=(112, 8), look_at=(0, 0.2, 0.7), width=2.2, held=None,
        around=(Box((0.44, 0.90, 0.07), (0, 0.85, 0.565), tilt=45), Box((0.44, 0.30, 0.07), (0, 0.43, 0.275), tilt=-12),
                Box((0.56, 0.42, 0.04), (0, -0.03, 0.03), tilt=45, pad=False, follows='feet'),
                Rod((0.28, 0.0, -0.02), (0.36, 0.0, -0.02), 0.13, pad=True, follows='feet', both=True),
                Box((0.10, 1.75, 0.06), (0, 0.0, 0.70), tilt=-45, pad=False), Box((0.50, 1.50, 0.04), (0, 0.10, 0.02), pad=False),
                Box((0.08, 0.06, 1.24), (0, -0.60, 0.64), pad=False), Box((0.08, 0.06, 0.50), (0, 0.80, 0.27), pad=False),
                Rod((0.30, 0.43, 0.37), (0.30, 0.61, 0.37), 0.014, both=True))),
    'standing-calf-raises': Lift(
        poses=(standing(hips=(0.045, 0.924), bar=(-0.17, 1.36), on_torso=True, grip=0.20, elbows=(0.5, 0.2, -1), handle=(0.2, 0, 1),
                        feet=(0, 0, 0.10), tiptoe=-18),
               standing(hips=(-0.035, 1.012), bar=(-0.17, 1.36), on_torso=True, grip=0.20, elbows=(0.5, 0.2, -1), handle=(0.2, 0, 1),
                        feet=(0, 0, 0.10), tiptoe=36)),
        primary=('calves',), secondary=(),
        camera=(38, 10), look_at=(0, 0, 0.92), width=2.1, held=None,
        around=(Box((0.56, 0.20, 0.10), (0, -0.11, 0.05)), Box((0.12, 0.09, 1.72), (0, -0.62, 0.86), pad=False),
                Box((0.56, 0.72, 0.03), (0, -0.33, 0.015), pad=False),
                Box((0.12, 0.24, 0.07), (0.125, 0.02, 1.455), follows='torso', both=True),
                Rod((0.125, -0.10, 1.47), (0.125, -0.62, 1.47), 0.020, follows='torso', both=True),
                Rod((-0.125, -0.62, 1.47), (0.125, -0.62, 1.47), 0.020, follows='torso'),
                Rod((0.20, -0.17, 1.26), (0.20, -0.17, 1.47), 0.014, follows='torso', both=True))),
    'inner-thigh-machine': Lift(
        poses=(Pose(hips=(0.35, 0.53), lean=-14, bar=(0.30, 0.52), grip=0.33, elbows=(0.6, 1, 0), handle=(0, 1, 0), look_up=-10,
                    feet=(0.24, -0.20, 0.10), toes_out=48),
               Pose(hips=(0.35, 0.53), lean=-14, bar=(0.30, 0.52), grip=0.33, elbows=(0.6, 1, 0), handle=(0, 1, 0), look_up=-10,
                    feet=(-0.10, -0.30, 0.10), toes_out=-6)),
        primary=('adductors',), secondary=(),
        camera=(150, 26), look_at=(0, 0.1, 0.65), width=1.9, held=None,
        around=(Box((0.40, 0.42, 0.08), (0, 0.42, 0.385)), Box((0.40, 0.08, 0.80), (0, 0.66, 0.83), tilt=-14),
                Box((0.10, 0.10, 0.36), (0, 0.45, 0.18), pad=False), Box((0.60, 0.70, 0.03), (0, 0.40, 0.015), pad=False),
                Box((0.05, 0.17, 0.13), (-0.085, 0.05, 0.02), follows='knees', both=True),
                Rod((0.33, 0.22, 0.52), (0.33, 0.38, 0.52), 0.014, both=True),
                Rod((0.20, 0.40, 0.36), (0.33, 0.38, 0.52), 0.014, both=True))),
    'chest-press-machine': Lift(
        poses=(seated(bar=(0.12, 0.98), grip=0.34, shoulders_back=9), seated(bar=(-0.19, 1.00), grip=0.24)),
        primary=('chest',), secondary=('frontDelts', 'triceps'),
        camera=(138, 14), look_at=(0, 0.25, 0.85), width=2.2, held='handles',
        around=(*UPRIGHT_SEAT, *levers(-0.06, 1.66, 0.80))),
    'incline-chest-press-machine': Lift(
        poses=(seated(lean=-30, look_up=-14, bar=(0.42, 1.12), grip=0.34, shoulders_back=9),
               seated(lean=-30, look_up=-14, bar=(0.29, 1.45), grip=0.22)),
        primary=('chest', 'frontDelts'), secondary=('triceps',),
        camera=(138, 14), look_at=(0, 0.35, 0.85), width=2.2, held='handles',
        around=(*SEAT, Box((0.36, 0.08, 0.80), (0, 0.76, 0.76), tilt=-30), *levers(1.05, 1.52, 1.05))),
    'machine-shoulder-press': Lift(
        poses=(seated(bar=(0.20, 1.15), grip=0.33, elbows=(0.8, -0.3, -1)),
               seated(bar=(0.26, 1.66), grip=0.23, elbows=(0.9, -0.3, 0), shrug=28)),
        primary=('frontDelts',), secondary=('sideDelts', 'triceps'),
        camera=(138, 12), look_at=(0, 0.3, 0.9), width=2.3, held='handles',
        around=(*UPRIGHT_SEAT, *levers(0.92, 1.38, 0.92))),
    'pec-deck': Lift(
        poses=(seated(bar=(0.24, 1.06), grip=0.66, elbows=(0.3, 0.6, -0.8), handle=(0, 0, -1), shoulders_back=12),
               seated(bar=(-0.08, 1.06), grip=0.50, elbows=(1, 0.3, -0.5), handle=(0, 0, -1), shoulders_back=6),
               seated(bar=(-0.195, 1.06), grip=0.09, elbows=(1, 0.2, -0.4), handle=(0, 0, -1), shoulders_back=-4)),
        primary=('chest',), secondary=('frontDelts',),
        camera=(145, 16), look_at=(0, 0.25, 0.85), width=2.2, held='handles',
        around=(*UPRIGHT_SEAT, *levers(0.28, 1.64, 0.80, half=0.24))),
    'rear-delt-fly-machine': Lift(
        poses=(seated(lean=6, look_up=6, feet=(0.12, 0, 0), bar=(-0.22, 1.08), grip=0.14, handle=(0, 0, -1), shoulders_back=-7),
               seated(lean=6, look_up=6, feet=(0.12, 0, 0), bar=(0.02, 1.08), grip=0.62, handle=(0, 0, -1), shoulders_back=2),
               seated(lean=6, look_up=6, feet=(0.12, 0, 0), bar=(0.42, 1.08), grip=0.72, elbows=(0.6, -0.2, -0.8),
                      handle=(0, 0, -1), shoulders_back=14)),
        primary=('rearDelts',), secondary=('traps',),
        camera=(32, 16), look_at=(0, 0.1, 0.78), width=2.45, held='handles',
        around=(*CHEST_PAD, *levers(0.26, 1.64, -0.55, half=0.24))),
    'machine-row': Lift(
        poses=(seated(lean=4, look_up=4, feet=(0.10, 0, 0), bar=(-0.23, 1.00), grip=0.24, elbows=(0.4, 1, -0.3),
                      handle=(0, 0, -1), shoulders_back=-8),
               seated(lean=4, look_up=4, feet=(0.10, 0, 0), bar=(0.17, 0.93), grip=0.25, elbows=(0.3, 1, -0.2),
                      handle=(0, 0, -1), shoulders_back=11)),
        primary=('lats', 'traps'), secondary=('rearDelts',),  # biceps: in front
        camera=(42, 16), look_at=(0, 0.1, 0.85), width=2.2, held='handles',
        around=(*CHEST_PAD, *levers(-0.05, 1.64, -0.55))),
    'lat-pulldown': Lift(
        poses=(seated(lean=-8, look_up=6, bar=(0.26, 1.616), grip=0.36, elbows=(1, -0.2, -0.3), shrug=28),
               seated(lean=-16, look_up=0, bar=(0.18, 1.14), grip=0.36, elbows=(0.7, 0.3, -1), shoulders_back=9)),
        primary=('lats',), secondary=('biceps', 'traps', 'rearDelts'),
        camera=(38, 12), look_at=(0, 0, 1.02), width=2.75, held='lat bar',
        around=(*SEAT, *cable_tower(2.12, 0.12),
                Rod((-0.10, 0.10, 0.12), (0.10, 0.10, 0.12), 0.05, pad=True, follows='knees', both=True))),
    'leg-extension': Lift(
        poses=(seated(**HOLDING_SEAT, feet=(0, 0.02, 0.13)), seated(**HOLDING_SEAT, feet=(0, -0.28, 0.27), tiptoe=-35),
               seated(**HOLDING_SEAT, feet=(0, -0.42, 0.60), tiptoe=-72)),
        primary=('quads',), secondary=(),
        camera=(118, 14), look_at=(0, 0.1, 0.65), width=2.0, held=None,
        around=(*RECLINED_SEAT, *SEAT_GRIPS, *shin_roller(-0.055))),
    'seated-leg-curl': Lift(
        poses=(seated(**HOLDING_SEAT, feet=(0, -0.40, 0.52), tiptoe=-62), seated(**HOLDING_SEAT, feet=(0, -0.18, 0.18), tiptoe=-20),
               seated(**HOLDING_SEAT, feet=(0, 0.20, 0.17), tiptoe=22)),
        primary=('hamstrings',), secondary=('calves',),
        camera=(80, -4), look_at=(0, 0.1, 0.65), width=2.0, held=None,
        around=(*RECLINED_SEAT, *SEAT_GRIPS, *shin_roller(0.13),
                Rod((-0.09, 0.10, 0.11), (0.09, 0.10, 0.11), 0.045, pad=True, follows='knees', both=True))),
    'lying-leg-curl': Lift(
        poses=tuple(Pose(hips=(0.30, 0.60), lean=90, bar=(-0.42, 0.40), grip=0.24, elbows=(1, 0.3, 0), look_up=28,
                         feet=(-0.02, *feet), tiptoe=slope)
                    for feet, slope in (((1.24, 0.50), 98), ((1.12, 0.92), 140), ((0.86, 1.04), 178))),
        primary=('hamstrings',), secondary=('calves',),
        camera=(62, 22), look_at=(0, 0.2, 0.6), width=2.4, held=None,
        around=(Box((0.36, 1.22, 0.08), (0, -0.06, 0.43)), Box((0.06, 1.0, 0.05), (0, 0.0, 0.365), pad=False),
                Box((0.05, 0.05, 0.34), (0, 0.42, 0.17), pad=False), Box((0.05, 0.05, 0.34), (0, -0.46, 0.17), pad=False),
                Box((0.46, 0.06, 0.04), (0, 0.42, 0.02), pad=False), Box((0.46, 0.06, 0.04), (0, -0.46, 0.02), pad=False),
                Rod((-0.32, -0.42, 0.40), (0.32, -0.42, 0.40), 0.014), *shin_roller(0.13))),
    'seated-calf-raise': Lift(
        poses=(seated(lean=4, look_up=4, bar=(-0.01, 0.69), grip=0.12, elbows=(1, 0.6, -0.3), feet=(0, 0, 0.10), tiptoe=-16),
               seated(lean=4, look_up=4, bar=(-0.01, 0.77), grip=0.12, elbows=(1, 0.6, -0.3), feet=(0, 0, 0.10), tiptoe=32)),
        primary=('calves',), secondary=(),
        camera=(72, 8), look_at=(0, 0.1, 0.65), width=1.9, held=None,
        around=(*SEAT, Box((0.50, 0.20, 0.10), (0, -0.11, 0.05)),
                Box((0.20, 0.15, 0.08), (0, 0.05, 0.11), follows='knees', both=True), Cable((0.10, -0.50, 0.62), 'each knee', 0.02),
                Box((0.30, 0.06, 0.62), (0, -0.50, 0.31), pad=False))),
    'hack-squat': Lift(
        poses=(Pose(hips=(0.22, 0.50), lean=-30, bar=(-0.12, 1.34), on_torso=True, grip=0.25, elbows=(0.6, 0, -1), handle=(1, 0, 0),
                    look_up=-18, feet=(0.02, -0.04, 0.10), tiptoe=-20),
               Pose(hips=(0.405, 0.82), lean=-30, bar=(-0.12, 1.34), on_torso=True, grip=0.25, elbows=(0.6, 0, -1), handle=(1, 0, 0),
                    look_up=-18, feet=(0.02, -0.04, 0.10), tiptoe=-20)),
        primary=('quads',), secondary=('glutes', 'hamstrings'),
        camera=(112, 10), look_at=(0, 0.3, 0.8), width=2.3, held=None,
        around=(Box((0.38, 0.07, 0.80), (0, 0.19, 1.10), follows='torso'),
                Box((0.10, 0.20, 0.07), (0.14, 0.05, 1.475), follows='torso', both=True),
                Rod((0.16, -0.12, 1.34), (0.33, -0.12, 1.34), 0.014, follows='torso', both=True),
                Rod((0.33, -0.12, 1.34), (0.33, 0.22, 1.34), 0.014, follows='torso', both=True),
                Box((0.06, 0.06, 1.75), (0.33, 0.62, 0.77), tilt=-30, pad=False, both=True),
                Box((0.06, 0.06, 1.46), (0.33, 1.04, 0.73), pad=False, both=True),
                Box((0.72, 0.06, 0.05), (0, 1.04, 0.025), pad=False),
                Box((0.72, 0.46, 0.04), (0, -0.04, 0.075), tilt=-20, pad=False))),
    # The pad swings on arms from pivots in front, so it tips back on the way down.
    'pendulum-squat': Lift(
        poses=(Pose(hips=(-0.02, 0.50), lean=-27, bar=(-0.12, 1.34), on_torso=True, grip=0.25, elbows=(0.6, 0, -1),
                    look_up=-18, feet=(0.02, -0.16, 0.06), tiptoe=-12),
               Pose(hips=(0.08, 0.86), lean=-4, bar=(-0.12, 1.34), on_torso=True, grip=0.25, elbows=(0.6, 0, -1),
                    look_up=-4, feet=(0.02, -0.16, 0.06), tiptoe=-12)),
        primary=('quads',), secondary=('glutes', 'hamstrings'),
        camera=(112, 10), look_at=(0, 0.0, 0.85), width=2.5, held=None,
        around=(Box((0.38, 0.07, 0.80), (0, 0.19, 1.10), follows='torso'),
                Box((0.10, 0.20, 0.07), (0.14, 0.05, 1.475), follows='torso', both=True),
                Rod((0.16, -0.12, 1.34), (0.36, -0.12, 1.34), 0.014, follows='torso', both=True),
                Rod((0.36, 0.20, 1.10), (0.36, -0.944, 0.915), 0.022, follows='torso', both=True),
                Rod((0.36, -0.12, 1.34), (0.36, -0.30, 1.02), 0.014, follows='torso', both=True),
                Rod((0.19, 0.20, 1.10), (0.36, 0.20, 1.10), 0.022, follows='torso', both=True),
                Box((0.07, 0.09, 1.02), (0.36, -0.86, 0.51), pad=False, both=True),
                Box((0.80, 0.12, 0.05), (0, -0.86, 0.025), pad=False),
                Box((0.62, 0.50, 0.04), (0, -0.18, 0.035), tilt=-12, pad=False))),
    # The bar only goes straight up and down.
    'smith-machine-squat': Lift(
        poses=(Pose(hips=(0.215, 0.43), lean=28, bar=BAR_ON_BACK, on_torso=True, grip=0.36, elbows=(0.1, 0.35, -1), look_up=22,
                    feet=(0.02, -0.06, 0)),
               Pose(hips=(0.0, 0.852), lean=4, bar=BAR_ON_BACK, on_torso=True, grip=0.36, elbows=(0.1, 0.35, -1), look_up=4,
                    feet=(0.02, -0.06, 0))),
        primary=('quads', 'glutes'), secondary=('hamstrings',),
        camera=(58, 10), look_at=(0, 0.0, 0.95), width=2.6,
        around=(Rod((0.56, 0.065, 0.04), (0.56, 0.065, 2.0), 0.016, both=True), Box((0.07, 0.07, 2.04), (0.56, -0.12, 1.02), pad=False, both=True),
                Rod((0.56, -0.12, 2.0), (0.56, 0.065, 2.0), 0.02, both=True), Rod((-0.56, -0.12, 2.0), (0.56, -0.12, 2.0), 0.02),
                Box((0.08, 0.90, 0.05), (0.56, 0.05, 0.025), pad=False, both=True))),
    'hip-thrust-machine': Lift(
        poses=HIP_THRUST, primary=('glutes',), secondary=('hamstrings', 'quads'),
        camera=(70, -3), look_at=(0, 0.4, 0.45), width=2.0, held=None,
        around=(Box((0.95, 0.30, 0.09), (0, 0.87, 0.345)), Box((0.05, 0.24, 0.30), (0.38, 0.87, 0.15), pad=False, both=True),
                Rod((-0.26, -0.165, 0.90), (0.26, -0.165, 0.90), 0.065, pad=True, follows='torso'),
                Rod((0.26, -0.165, 0.90), (0.42, -0.165, 0.90), 0.018, follows='torso', both=True))),
    'chest-supported-row': Lift(
        poses=(Pose(hips=(0.25, 0.72), lean=50, bar=(-0.20, 0.49), grip=0.24, elbows=(0.5, 1, 0.2), handle=(0.5, 0.8, 0),
                    feet=(0.05, 0.42, 0), tiptoe=25, shoulders_back=-8),
               Pose(hips=(0.25, 0.72), lean=50, bar=(-0.05, 0.80), grip=0.28, elbows=(0.35, 1, 0.5), handle=(0.3, 0.9, 0),
                    feet=(0.05, 0.42, 0), tiptoe=25, shoulders_back=11)),
        primary=('lats', 'traps'), secondary=('rearDelts',),  # biceps: in front
        camera=(48, 20), look_at=(0, 0.1, 0.65), width=2.0, held='dumbbells',
        around=(Box((0.27, 0.78, 0.075), (0, -0.09, 0.835), tilt=-40), Box((0.05, 0.05, 0.86), (0, -0.28, 0.45), pad=False),
                Box((0.05, 0.05, 0.60), (0, 0.10, 0.30), pad=False), Box((0.06, 0.90, 0.05), (0, -0.09, 0.045), pad=False),
                Box((0.42, 0.06, 0.04), (0, -0.52, 0.02), pad=False), Box((0.42, 0.06, 0.04), (0, 0.32, 0.02), pad=False))),
    'machine-kickback': Lift(
        poses=(kick(-0.02, 0.12, 6, 32, (-0.42, 0.98), 0.20), kick(0.44, 0.20, 42, 36, (-0.42, 0.98), 0.20)),
        primary=('glutes',), secondary=('hamstrings',),
        camera=(66, 12), look_at=(0, 0, 0.8), width=2.0, held=None,
        around=(*SUPPORT, Box((0.30, 0.10, 0.34), (0, -0.26, 0.93), tilt=32), Rod((0, -0.42, 0.90), (0, -0.28, 0.92), 0.02),
                Cable((0.27, 0.02, 0.88), 'right ankle', 0.02), Rod((0.27, -0.42, 0.88), (0.27, 0.02, 0.88), 0.022))),

    # ── Cables and bands ─────────────────────────────────────────────────────
    'band-pull-apart': Lift(
        poses=(standing(bar=(-0.53, 1.38), grip=0.15, elbows=(1, 0, -0.5), shoulders_back=-6),
               standing(bar=(-0.36, 1.38), grip=0.52, elbows=(0.6, 0.6, -0.5), handle=(0.7, 0.7, 0), shoulders_back=3),
               standing(bar=(-0.18, 1.37), grip=0.70, elbows=(0.1, 1, -0.6), handle=(0, 1, 0), shoulders_back=14)),
        primary=('rearDelts',), secondary=('traps',),
        camera=(32, 14), look_at=(0, 0, 1.0), width=2.3, held=None, around=(Band('hand'),)),
    'banded-kickback': Lift(
        poses=(kick(0, 0, 0, 10, (-0.42, 1.04), 0.20), kick(0.40, 0.16, 40, 18, (-0.42, 1.04), 0.20)),
        primary=('glutes',), secondary=('hamstrings',),
        camera=(66, 12), look_at=(0, 0, 0.85), width=2.0, held=None, around=(*SUPPORT, Band('ankle'))),
    'cable-glute-kickback': Lift(
        poses=(kick(-0.02, 0.03, 6, 14, (-0.50, 1.10), 0.14), kick(0.42, 0.20, 44, 24, (-0.50, 1.10), 0.14)),
        primary=('glutes',), secondary=('hamstrings',),
        camera=(66, 12), look_at=(0, -0.1, 0.85), width=2.2, held=None,
        around=(*cable_tower(0.12, -0.42, 'right ankle'), Rod((-0.22, -0.50, 1.08), (0.22, -0.50, 1.08), 0.016),
                Rod((0.05, -0.62, 1.08), (0.05, -0.50, 1.08), 0.014, both=True))),
    'cable-pull-through': Lift(
        poses=(Pose(hips=(0.26, 0.79), lean=64, bar=(0.06, 0.52), grip=0.05, elbows=(0.6, 0.4, 0), handle=(0, 1, 0), look_up=22, feet=(0.08, 0, 0)),
               Pose(hips=(0.14, 0.835), lean=30, bar=(-0.10, 0.70), grip=0.05, elbows=(0.6, 0.4, 0), handle=(0, 1, 0), look_up=14, feet=(0.08, 0, 0)),
               standing(hips=(-0.005, 0.849), lean=-2, bar=(-0.17, 0.80), grip=0.05, elbows=(0.8, 0.5, 0), handle=(0, 1, 0), feet=(0.08, 0, 0))),
        primary=('glutes', 'hamstrings'), secondary=('lowerBack',),
        camera=(58, 12), look_at=(0, 0.3, 0.85), width=2.5, held='handles', around=cable_tower(0.30, 0.95)),
    'seated-cable-row': Lift(
        poses=(Pose(hips=(0.38, 0.42), lean=14, bar=(-0.31, 0.74), grip=0.05, elbows=(0.4, 1, -0.3), handle=(0, 0, -1), look_up=12,
                    feet=(0.02, -0.33, 0.20), tiptoe=-58, shoulders_back=-8),
               Pose(hips=(0.38, 0.42), lean=-4, bar=(0.13, 0.72), grip=0.05, elbows=(0.4, 1, -0.2), handle=(0, 0, -1), look_up=-4,
                    feet=(0.02, -0.33, 0.20), tiptoe=-58, shoulders_back=11)),
        primary=('lats', 'traps'), secondary=('rearDelts',),  # biceps: in front
        camera=(48, 18), look_at=(0, 0, 0.65), width=2.4, held='handles',
        around=(Box((0.30, 0.80, 0.08), (0, 0.46, 0.275)), Box((0.05, 0.05, 0.24), (0, 0.72, 0.12), pad=False),
                Box((0.42, 0.06, 0.04), (0, 0.72, 0.02), pad=False), Box((0.10, 1.40, 0.05), (0, 0.02, 0.045), pad=False),
                Box((0.50, 0.30, 0.04), (0, -0.46, 0.20), tilt=-58, pad=False), *cable_tower(0.72, -0.74))),
    'face-pull': Lift(
        poses=(standing(hips=(0.03, 0.858), lean=-3, bar=(-0.52, 1.44), grip=0.06, elbows=(1, 0, -0.5), handle=(0, 0, -1), shoulders_back=-7),
               standing(hips=(0.03, 0.858), lean=-3, bar=(-0.14, 1.58), grip=0.27, elbows=(1, 0.4, -0.2), handle=(0.3, 0, -1),
                        shoulders_back=13)),
        primary=('rearDelts',), secondary=('traps',),
        camera=(46, 14), look_at=(0, -0.35, 1.0), width=2.5, held='handles', around=cable_tower(1.62, -0.90, 'each hand')),
    'cable-fly': Lift(
        poses=(standing(hips=(0.05, 0.85), lean=12, look_up=10, bar=(-0.09, 1.20), grip=0.68, elbows=(0.3, 0.8, -0.3), handle=(0, 0, -1), shoulders_back=11),
               standing(hips=(0.05, 0.85), lean=12, look_up=10, bar=(-0.46, 1.08), grip=0.46, elbows=(1, 0.5, -0.1), handle=(0, 0, -1)),
               standing(hips=(0.05, 0.85), lean=12, look_up=10, bar=(-0.535, 0.99), grip=0.07, elbows=(1, 0.4, 0), handle=(0, 0, -1), shoulders_back=-5)),
        primary=('chest',), secondary=('frontDelts',),
        camera=(152, 10), look_at=(0, 0, 0.95), width=3.0, held='handles', around=side_tower(1.05, 0.12, 1.85, 'each hand', both=True)),
    'cable-lateral-raises': Lift(
        poses=(standing(bar=(-0.17, 0.80), across=0.06, grip=0, elbows=(0.5, 1, 0), handle=(0.3, 1, 0), left=HANGING_ARM),
               standing(bar=(-0.17, 1.03), across=0.56, grip=0, elbows=(0.2, 1, 0), handle=(0, 1, 0), left=HANGING_ARM),
               standing(bar=(-0.13, 1.38), across=0.76, grip=0, elbows=(0.1, 1, -0.2), handle=(0, 1, 0), shrug=8, left=HANGING_ARM)),
        primary=('sideDelts',), secondary=(),
        camera=(150, 30), look_at=(-0.1, 0, 0.85), width=2.7, held='one handle', around=side_tower(-0.85, -0.42, 0.14, 'right hand')),
    'cable-pallof-press': Lift(
        poses=(standing(hips=(0.02, 0.84), feet=(0.08, 0, 0), bar=(-0.22, 1.15), grip=0.04, elbows=(1, 0.6, -0.5), handle=(0, 0, -1)),
               standing(hips=(0.02, 0.84), feet=(0.08, 0, 0), bar=(-0.535, 1.18), grip=0.04, elbows=(1, 0.4, -0.6), handle=(0, 0, -1))),
        primary=('obliques', 'abs'), secondary=(),
        camera=(142, 12), look_at=(-0.25, -0.1, 0.9), width=2.5, held='handles', around=side_tower(-0.95, -0.30, 1.16)),
    'half-kneeling-chop': Lift(
        poses=(chop(8, 0.34, (-0.30, 1.14), 34), chop(4, 0.05, (-0.44, 0.98), 0), chop(0, -0.21, (-0.34, 0.74), -26)),
        primary=('obliques',), secondary=('abs',),
        camera=(142, 12), look_at=(0.2, 0, 0.85), width=2.6, held='handles', around=side_tower(0.95, -0.36, 1.90)),
    'cable-crunch': Lift(
        poses=(kneeling(bar=(-0.21, 1.58), on_torso=True, elbows=(0.6, -1, -0.8), handle=(0, 0, -1), look_up=2),
               kneeling(lean=26, curl=52, bar=(-0.21, 1.58), on_torso=True, elbows=(0.6, 0.2, -1), handle=(0, -0.95, -0.3), look_up=-8)),
        primary=('abs',), secondary=('obliques',),
        camera=(112, 8), look_at=(0, -0.2, 0.9), width=2.5, held='handles', around=cable_tower(1.90, -0.72, 'each hand')),
}
