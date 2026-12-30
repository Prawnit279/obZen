"""
What each exercise looks like: its poses, its equipment and the muscles it
lights. Poses follow each lift's own text in `src/data/exercise-guides.ts`, and
so do the muscles, less any the camera angle hides.
"""

from __future__ import annotations

from dataclasses import dataclass

from skeleton import Pose


@dataclass(frozen=True)
class Lift:
    poses: tuple[Pose, ...]      # low point to high point, evenly spaced in time
    primary: tuple[str, ...]
    secondary: tuple[str, ...]
    camera: tuple[float, float]  # degrees round from directly behind, and up
    look_at: tuple[float, float, float]
    width: float                 # metres across; loop.py crops what is spare
    bench: bool = False


LIFTS = {
    # Torso near 45 degrees and still; the bar goes from hanging under the
    # shoulders to the lower ribs, elbows close.
    'barbell-row': Lift(
        poses=(Pose(hips=(0.17, 0.80), lean=47, bar=(-0.19, 0.52), grip=0.25,
                    elbows=(0.6, 0.8, 0.1), shoulders_back=-7),
               Pose(hips=(0.17, 0.80), lean=47, bar=(-0.125, 0.835), grip=0.25,
                    elbows=(0.15, 1.0, 0.5), shoulders_back=9)),
        primary=('lats', 'traps'), secondary=('rearDelts', 'lowerBack'),  # biceps: a sliver from behind
        camera=(47, 15), look_at=(0.095, -0.12, 0.70), width=1.56),
    # Thighs to parallel, bar on the upper back and over the middle of the foot.
    'barbell-squat': Lift(
        poses=(Pose(hips=(0.25, 0.43), lean=43, bar=None, grip=0.38, elbows=(0.1, 0.35, -1), look_up=32),
               Pose(hips=(-0.02, 0.848), lean=7, bar=None, grip=0.38, elbows=(0.1, 0.35, -1), look_up=7)),
        primary=('quads', 'glutes'), secondary=('hamstrings', 'lowerBack'),  # abs: in front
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
               Pose(hips=(0.42, 0.524), lean=-90, bar=(0.89, 1.045), grip=0.37,
                    elbows=(0.7, -0.35, -1), shoulders_back=9, look_up=0)),
        primary=('chest',), secondary=('frontDelts', 'triceps'),
        camera=(48, 42), look_at=(0.0, 0.62, 0.62), width=2.25, bench=True),
}
