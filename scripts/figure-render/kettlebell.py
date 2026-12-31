"""
The kettlebell drills, drawn the same way as the weights in `lifts.py`. Poses
follow the steps in `src/data/exercise-guides-kettlebell.ts`.
"""

from __future__ import annotations

from dataclasses import replace

from lifts import Lift, standing
from skeleton import Pose

WIDE = (0.10, 0, 0)
ON_FOREARM = 115
FREE_ARM = standing(bar=(-0.02, 0.86), grip=0.36, elbows=(0.6, 1, 0), handle=(0, 1, 0), wrist=20, open_hand=True, feet=WIDE)


def one_arm(pose: Pose, left: Pose = FREE_ARM) -> Pose:
    """The bell in the right hand; the left arm is given and the left foot follows the right."""
    return replace(pose, left=replace(left, feet=pose.feet, tiptoe=pose.tiptoe))


# Arms long, forearms against the inner thighs, the bell behind the knees.
HIKE = Pose(hips=(0.27, 0.745), lean=62, bar=(0.255, 0.575), locked=1, grip=0.035, elbows=(1, 0.2, -0.3), look_up=34, feet=(0.13, 0, 0))
SNAP = standing(hips=(0.09, 0.824), lean=16, look_up=12, bar=(-0.36, 0.75), locked=1, grip=0.045, elbows=(1, 0.4, -0.4), feet=(0.13, 0, 0))
FLOAT = standing(hips=(-0.005, 0.834), lean=-3, bar=(-0.585, 1.25), locked=1, grip=0.045, elbows=(1, 0.3, -0.5), feet=(0.13, 0, 0))

# The free hand flat on the floor behind, that leg straight out in front.
PROP = Pose(hips=(0, 0), lean=0, bar=(0.36, 0.04), across=0.35, grip=0, elbows=(0.4, 1, 0), open_hand=True, wrist=80,
            feet=(0.10, -0.80, 0.16), tiptoe=-70)
FREE_BACK = replace(FREE_ARM, bar=(-0.07, 0.63), grip=0.37, elbows=(1.4, 2.8, 0.5), handle=(0, 2, 0))
FREE_FRONT = replace(FREE_ARM, bar=(-0.22, 0.95), grip=0.36)
HIKE_1 = one_arm(replace(HIKE, across=0.02, grip=0), FREE_BACK)
SNAP_1 = one_arm(replace(SNAP, across=0.08, grip=0))
SNAP_LOW = one_arm(replace(SNAP, across=0.08, grip=0, hips=(0.13, 0.80), lean=28, look_up=20, bar=(-0.24, 0.68)))
FLOAT_1 = one_arm(replace(FLOAT, across=0.12, grip=0), FREE_FRONT)

RACK = one_arm(standing(bar=(-0.155, 1.31), across=0.13, grip=0, elbows=(0.25, 0.1, -1), handle=(0.25, -1, 0), bell=ON_FOREARM, feet=WIDE,
                        hips=(0.0, 0.845)))
OVERHEAD = one_arm(standing(bar=(0.02, 1.99), across=0.20, grip=0, elbows=(1, -0.2, 0), handle=(1, -0.25, 0), bell=ON_FOREARM, feet=WIDE,
                            hips=(0.0, 0.845), shrug=24))

# The bell on its way up to the shoulder, close to the body.
CLEANED = one_arm(standing(hips=(0.05, 0.82), lean=8, look_up=6, bar=(-0.26, 1.00), across=0.13, grip=0, elbows=(0.8, 1, 0),
                           handle=(0.8, -0.5, 0), bell=35, feet=(0.12, 0, 0)))
CAUGHT = replace(OVERHEAD, hips=(0.06, 0.755), bar=(0.02, 1.899), lean=5, look_up=5)

PASSING = Pose(hips=(0.24, 0.60), lean=52, look_up=36, feet=(0.20, 0, 0), toes_out=12, bar=(0, 0), grip=0, elbows=(1, 0.6, 0),
               handle=(0.4, 0.9, 0))
# To the right, back and up.
OUTSIDE, IN_FRONT, BETWEEN = (0.46, 0.02, 0.50), (0.34, -0.30, 0.50), (0.0, -0.10, 0.42)


KETTLEBELL = {
    'kettlebell-swing': Lift(
        poses=(HIKE, SNAP, FLOAT), primary=('glutes', 'hamstrings'), secondary=('lowerBack', 'forearms'),
        camera=(66, 10), look_at=(0, -0.1, 0.85), width=2.3, held='shared kettlebell'),
    'kettlebell-one-arm-swing': Lift(
        poses=(HIKE_1, SNAP_1, FLOAT_1), primary=('glutes', 'hamstrings'), secondary=('lowerBack', 'forearms', 'obliques'),
        camera=(66, 10), look_at=(0, -0.1, 0.85), width=2.3, held='kettlebell'),
    'kettlebell-deadlift': Lift(
        poses=(Pose(hips=(0.27, 0.59), lean=50, bar=(-0.05, 0.41), shoulders_back=-14, locked=1, grip=0.045, elbows=(1, 0.2, 0), look_up=30, feet=(0.13, 0, 0)),
               standing(hips=(0.0, 0.838), bar=(-0.21, 0.835), shoulders_back=-14, locked=1, grip=0.045, elbows=(1, 0.2, 0), feet=(0.13, 0, 0))),
        primary=('glutes', 'hamstrings'), secondary=('lowerBack', 'quads', 'forearms'),
        camera=(74, 12), look_at=(0, 0, 0.85), width=2.1, held='shared kettlebell'),
    'kettlebell-good-morning': Lift(
        poses=(Pose(hips=(0.28, 0.79), lean=72, bar=(-0.18, 0.47), shoulders_back=-14, locked=1, grip=0.045, elbows=(1, 0.2, 0), look_up=26, feet=(0.05, 0, 0)),
               standing(bar=(-0.21, 0.845), shoulders_back=-14, locked=1, grip=0.045, elbows=(1, 0.2, 0), hips=(0.0, 0.852), feet=(0.05, 0, 0))),
        primary=('hamstrings', 'glutes'), secondary=('lowerBack',),
        camera=(56, 14), look_at=(0, 0, 0.85), width=2.1, held='shared kettlebell'),
    'kettlebell-clean': Lift(
        poses=(HIKE_1, SNAP_LOW, CLEANED, RACK),
        primary=('glutes', 'hamstrings'), secondary=('traps', 'forearms'),  # biceps: in front
        camera=(62, 10), look_at=(0, -0.05, 0.88), width=2.2, held='kettlebell'),
    'kettlebell-snatch': Lift(
        poses=(HIKE_1, replace(SNAP_1, elbows=(2, 0, -0.6), handle=(1.1, -0.2, 0)),
               one_arm(standing(hips=(0.03, 0.824), lean=2, bar=(-0.36, 1.32), across=0.18, grip=0, elbows=(1.8, 0.1, 0), handle=(0.6, -0.1, 0),
                                        bell=25, feet=(0.12, 0, 0))), OVERHEAD),
        primary=('glutes', 'hamstrings'), secondary=('traps', 'sideDelts', 'lowerBack', 'forearms'),
        camera=(60, 8), look_at=(0, -0.05, 1.08), width=2.6, held='kettlebell'),
    'kettlebell-press': Lift(
        poses=(RACK, OVERHEAD), primary=('frontDelts', 'sideDelts', 'triceps'), secondary=('abs',),  # glutes: behind
        camera=(140, 8), look_at=(0, 0, 1.08), width=2.5, held='kettlebell'),
    'kettlebell-side-press': Lift(
        poses=(RACK, replace(RACK, hips=(0.0, 0.828), side=-20, lean=12, look_up=4, across=0.10, bar=(-0.14, 1.60), elbows=(1, -0.1, -0.5), handle=(0.7, -0.7, 0)),
               OVERHEAD),
        primary=('sideDelts', 'triceps'), secondary=('obliques',),  # lats: behind
        camera=(146, 8), look_at=(0, 0, 1.08), width=2.5, held='kettlebell'),
    'kettlebell-bent-press': Lift(
        poses=(RACK, replace(RACK, hips=(0.10, 0.80), side=-52, lean=34, look_up=0, across=-0.09, bar=(-0.32, 1.72), elbows=(4.9, -3.4, -1.5),
                             handle=(0.75, -2.4, 3.35),
                             left=replace(FREE_ARM, across=0.42, grip=0, bar=(-0.30, 0.50))), OVERHEAD),
        stops=True, primary=('sideDelts', 'lats', 'triceps'), secondary=('obliques', 'glutes'),
        camera=(40, 8), look_at=(0, 0, 1.08), width=2.5, held='kettlebell'),
    'kettlebell-jerk': Lift(
        poses=(replace(RACK, hips=(0.05, 0.775), bar=(-0.13, 1.235)), replace(CAUGHT, elbows=(13, -5.5, -0.4), handle=(-1.1, -2.6, 0)),
               OVERHEAD),
        stops=True, primary=('quads', 'glutes', 'frontDelts'), secondary=('triceps', 'abs'),
        camera=(104, 8), look_at=(0, 0, 1.08), width=2.5, held='kettlebell'),
    'kettlebell-clean-and-jerk': Lift(
        poses=(HIKE_1, SNAP_LOW, CLEANED, replace(RACK, hips=(0.05, 0.775), bar=(-0.13, 1.235)),
               replace(RACK, hips=(0.05, 0.79), across=0.17, bar=(-0.20, 1.65), elbows=(1, -0.6, -0.5), handle=(0.8, -0.5, 0)),
               replace(CAUGHT, elbows=(1, -0.6, -0.4), locked=1), replace(OVERHEAD, locked=1)),
        primary=('glutes', 'quads', 'frontDelts'), secondary=('hamstrings', 'triceps'),  # traps: behind
        camera=(116, 8), look_at=(0, -0.05, 1.08), width=2.6, held='kettlebell'),
    'kettlebell-jump-shrug': Lift(
        poses=(Pose(hips=(0.16, 0.68), lean=26, bar=(-0.02, 0.60), hanging=True, grip=0.30, elbows=(0.6, 1, 0), handle=(0, 1, 0), look_up=18),
               standing(hips=(-0.03, 0.97), bar=(-0.03, 0.87), hanging=True, grip=0.28, handle=(0, 1, 0), shrug=26, feet=(0, -0.03, 0.05), tiptoe=42)),
        primary=('traps',), secondary=('glutes', 'calves'),  # quads: in front
        camera=(36, 10), look_at=(0, 0, 0.95), width=2.3, held='kettlebells'),
    'kettlebell-floor-pullover-and-press': Lift(
        poses=tuple(Pose(hips=(0, 0.115), lean=-90, look_up=0, bar=bar, grip=0.045, elbows=elbows, bell=bell, handle=(1, 0, 0),
                         feet=(0.02, -0.38, 0))
                    for bar, elbows, bell in (((1.04, 0.16), (1, -0.4, 0.6), 0), ((0.92, 0.49), (1, -0.4, 0.3), 30), ((0.58, 0.67), (1, -0.4, 0), 60))),
        primary=('chest', 'triceps'), secondary=('lats', 'frontDelts'),
        camera=(66, 20), look_at=(0, 0.35, 0.35), width=2.4, held='shared kettlebell'),
    'kettlebell-windmill': Lift(
        poses=(replace(OVERHEAD, hips=(0.08, 0.795), side=-62, lean=22, look_up=0, across=-0.34, bar=(-0.10, 1.876), elbows=(1, 0.2, 0), feet=(0.0, 0, 0),
                       left=replace(FREE_ARM, across=0.60, grip=0, bar=(-0.20, 0.42), feet=(0.28, 0, 0), toes_out=20)),
               replace(OVERHEAD, hips=(0.04, 0.80), side=-31, lean=9, across=-0.06, bar=(-0.03, 1.978), feet=(0.0, 0, 0),
                       left=replace(FREE_ARM, across=0.50, grip=0, bar=(-0.10, 0.64), feet=(0.28, 0, 0), toes_out=20)),
               replace(OVERHEAD, hips=(0.0, 0.798), feet=(0.0, 0, 0), bar=(0.02, 1.943),
                       left=replace(FREE_ARM, feet=(0.28, 0, 0), toes_out=20))),
        primary=('obliques',), secondary=('sideDelts',),  # glutes, hamstrings: behind
        camera=(166, 8), look_at=(-0.05, 0, 1.05), width=2.5, held='kettlebell'),
    # From one hand to the other, round the outside of each leg, past the shin and through the middle.
    'kettlebell-leg-pass': Lift(
        poses=tuple(replace(PASSING, bar=mine[1:], across=mine[0], left=replace(PASSING, bar=other[1:], across=other[0]))
                    for mine, other in ((OUTSIDE, BETWEEN), (IN_FRONT, BETWEEN), (BETWEEN, BETWEEN), (BETWEEN, IN_FRONT), (BETWEEN, OUTSIDE))),
        primary=('abs', 'obliques'), secondary=('forearms',),  # glutes: behind
        camera=(136, 10), look_at=(0, 0, 0.65), width=1.9, held='passed kettlebell'),
    # Lying, propped on the free hand, one knee, standing. The bell stays overhead.
    'kettlebell-get-up': Lift(
        # Lying, half-way up, sitting, hips off the floor over the free hand, free leg tucked under, kneeling, half-way up, standing. The bell stays right above its shoulder.
        poses=(Pose(hips=(0.0, 0.115), lean=-90, look_up=0, bar=(0.459, 0.708), across=0.143, grip=0, elbows=(1, 0, 0), handle=(0.6, -0.8, 0), bell=ON_FOREARM, locked=1,
                    feet=(0.04, -0.34, 0),
                    left=replace(PROP, bar=(0.42, 0.05), across=0.66, elbows=(0.2, 1, 0.4), wrist=20)),
               Pose(hips=(0.0, 0.118), lean=-62, look_up=-6, bar=(0.403, 0.938), across=0.157, grip=0, elbows=(1, 0, 0), handle=(0.7, -0.65, 0), bell=ON_FOREARM, locked=1,
                    feet=(0.04, -0.34, 0), left=replace(PROP, bar=(0.42, 0.045), across=0.56, elbows=(0.3, 1, 0.2), wrist=50)),
               Pose(hips=(0.0, 0.13), lean=-34, look_up=-8, bar=(0.246, 1.123), across=0.155, grip=0, elbows=(1, 0, 0), handle=(0.8, -0.5, 0), bell=ON_FOREARM, locked=1,
                    feet=(0.04, -0.34, 0), left=PROP),
               Pose(hips=(0.0, 0.22), lean=-38, side=-18, look_up=-10, bar=(0.268, 1.245), across=0.051, grip=0, elbows=(1, 0, 0), handle=(0.8, -0.5, 0), bell=ON_FOREARM, locked=1,
                    feet=(0.04, -0.34, 0), shrug=4, left=PROP),
               Pose(hips=(0.02, 0.34), lean=-14, side=-14, look_up=-3, bar=(0.116, 1.457), across=0.068, grip=0, elbows=(1, -0.1, 0), handle=(0.9, -0.4, 0),
                    bell=ON_FOREARM, locked=1, feet=(0.01, -0.34, 0), shrug=7,
                    left=replace(PROP, bar=(0.30, 0.23), elbows=(0.5, 1, 0), handle=(0.6, 0.8, 0), wrist=40, feet=(0.04, -0.12, 0.10), tiptoe=20)),
               Pose(hips=(0.04, 0.475), lean=0, look_up=0, bar=(0.02, 1.595), across=0.166, grip=0, elbows=(1, -0.2, 0), handle=(1, -0.25, 0), bell=ON_FOREARM, locked=1,
                    feet=(-0.02, -0.34, 0), shrug=14,
                    left=replace(PROP, bar=(0.0, 0.40), across=0.38, elbows=(0.6, 1, 0), handle=(0, 1, 0), wrist=20, feet=(-0.02, 0.50, 0), tiptoe=62)),
               Pose(hips=(-0.17, 0.67), lean=3, look_up=2, bar=(-0.18, 1.80), across=0.164, grip=0, elbows=(1, -0.2, 0), handle=(1, -0.25, 0),
                    bell=ON_FOREARM, locked=1, feet=(-0.01, -0.34, 0), shrug=19,
                    left=replace(PROP, bar=(-0.19, 0.585), across=0.37, elbows=(0.6, 1, 0), handle=(0, 1, 0), wrist=20, feet=(-0.01, 0.12, 0.05), tiptoe=38)),
               replace(OVERHEAD, locked=1, hips=(-0.34, 0.855), bar=(-0.36, 2.0), across=0.161, feet=(0.0, -0.34, 0),
                       left=replace(FREE_ARM, bar=(-0.36, 0.765), feet=(0.0, -0.34, 0)))),
        primary=('abs', 'obliques'), secondary=('sideDelts', 'quads'),  # glutes: behind
        camera=(126, 12), look_at=(0, 0, 0.95), width=2.6, held='kettlebell'),
}
