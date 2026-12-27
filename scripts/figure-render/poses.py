"""
Three-dimensional joint positions for the exercise figures.

Metres, Blender axes: +X is the figure's left, +Y is the direction it faces,
+Z is up. Ground is z = 0. A pose names only the joints that move away from
standing; `pose()` fills the rest, the same way the app's 2D motion data states
each pose as its difference from standing.
"""

from __future__ import annotations

Point = tuple[float, float, float]
Joints = dict[str, Point]

STAND: Joints = {
    'head': (0.0, 0.0, 1.73),
    'neck': (0.0, 0.0, 1.52),
    'chest': (0.0, 0.0, 1.30),
    'pelvis': (0.0, 0.0, 0.98),
    'shoulder_L': (-0.19, 0.0, 1.45), 'shoulder_R': (0.19, 0.0, 1.45),
    'elbow_L': (-0.22, 0.0, 1.14), 'elbow_R': (0.22, 0.0, 1.14),
    'wrist_L': (-0.24, 0.0, 0.88), 'wrist_R': (0.24, 0.0, 0.88),
    'hip_L': (-0.11, 0.0, 0.94), 'hip_R': (0.11, 0.0, 0.94),
    'knee_L': (-0.12, 0.0, 0.50), 'knee_R': (0.12, 0.0, 0.50),
    'ankle_L': (-0.12, 0.0, 0.09), 'ankle_R': (0.12, 0.0, 0.09),
    'toe_L': (-0.12, 0.17, 0.04), 'toe_R': (0.12, 0.17, 0.04),
}


def pose(**over: Point) -> Joints:
    """A pose stated as its difference from standing."""
    return {**STAND, **over}


# Hands on the bar, bar resting across the rear delts: the arms stay here for
# the whole movement, so both squat poses share them.
_BAR_GRIP: Joints = {
    'elbow_L': (-0.34, -0.17, 1.26), 'elbow_R': (0.34, -0.17, 1.26),
    'wrist_L': (-0.46, -0.09, 1.42), 'wrist_R': (0.46, -0.09, 1.42),
}

SQUAT_TOP: Joints = pose(**_BAR_GRIP)

# The bottom states its own arm joints, so it does not spread _BAR_GRIP.
SQUAT_BOTTOM: Joints = pose(
    head=(0.0, 0.10, 1.32),
    neck=(0.0, 0.08, 1.12),
    chest=(0.0, 0.04, 0.92),
    pelvis=(0.0, -0.14, 0.60),
    shoulder_L=(-0.19, 0.06, 1.06), shoulder_R=(0.19, 0.06, 1.06),
    elbow_L=(-0.34, -0.11, 0.88), elbow_R=(0.34, -0.11, 0.88),
    wrist_L=(-0.46, -0.03, 1.04), wrist_R=(0.46, -0.03, 1.04),
    hip_L=(-0.14, -0.14, 0.57), hip_R=(0.14, -0.14, 0.57),
    knee_L=(-0.19, 0.19, 0.47), knee_R=(0.19, 0.19, 0.47),
)


def lerp(a: Joints, b: Joints, t: float) -> Joints:
    """Straight-line blend between two poses, for in-between frames."""
    return {
        name: tuple(a[name][i] + (b[name][i] - a[name][i]) * t for i in range(3))
        for name in a
    }


# ── Three-dimensional poses for the rigged base mesh ─────────────────────────
#
# Scaled to GEO-body_male_realistic (1.69 m), right side only — rig.py mirrors.
#
# The figure FACES -Y. Measured, not assumed: its toes reach y -0.134 and its
# nose y -0.164, while heel and skull sit at +0.10 and +0.06. So in a squat the
# knees travel -Y and the hips travel +Y.
#
# Only directions are read from these, so a joint need only be roughly right:
# bone lengths come from the mesh and never stretch.

FIGURE_STAND: Joints = {
    'pelvis': (0.0, 0.0, 0.90), 'chest': (0.0, 0.0, 1.25),
    'neck': (0.0, 0.0, 1.45), 'head': (0.0, -0.02, 1.60),
    'shoulder': (0.18, 0.0, 1.32), 'elbow': (0.30, 0.0, 1.05),
    'wrist': (0.39, 0.0, 0.84), 'hand': (0.43, 0.0, 0.73),
    'hip': (0.10, 0.0, 0.80), 'knee': (0.14, -0.01, 0.45),
    'ankle': (0.155, 0.04, 0.10), 'toe': (0.165, -0.11, 0.03),
}

# Hands up on the bar behind the neck, elbows down and back: the grip a back
# squat holds from first rep to last.
_GRIP_TOP: Joints = {
    'elbow': (0.36, 0.15, 1.17),
    'wrist': (0.46, 0.15, 1.40),
    'hand': (0.52, 0.15, 1.44),
}

FIGURE_SQUAT_TOP: Joints = {**FIGURE_STAND, **_GRIP_TOP}

# Bottom: thighs near parallel, hips back, shins inclined, torso leaning in to
# keep the bar over mid-foot.
FIGURE_SQUAT_BOTTOM: Joints = {
    **FIGURE_STAND,
    'pelvis': (0.0, 0.17, 0.62), 'chest': (0.0, 0.01, 0.99),
    'neck': (0.0, -0.05, 1.18), 'head': (0.0, -0.09, 1.32),
    'shoulder': (0.18, -0.03, 1.06),
    'elbow': (0.36, 0.13, 0.91), 'wrist': (0.46, 0.13, 1.14),
    'hand': (0.52, 0.13, 1.18),
    'hip': (0.13, 0.17, 0.58), 'knee': (0.17, -0.12, 0.48),
    'ankle': (0.155, 0.04, 0.10), 'toe': (0.165, -0.11, 0.03),
}
