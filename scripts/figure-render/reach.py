"""
Where a hand or foot is when its limb turns about a joint that stays put: a shin
hanging from a knee at a machine's pivot, a forearm curling on a still elbow.

Y and height in metres, as in `skeleton.py`; degrees. Measured on the standing figure.
"""

from __future__ import annotations

from math import cos, radians, sin

ANKLE_FROM_BALL = (0.1125, 0.068)   # of the foot, flat on the floor
BALL_Y = -0.0595
THIGH, SHIN, FOREARM = 0.412, 0.380, 0.236
BAR_ALONG, BAR_OFF_PALM = 0.085, 0.035  # from the wrist to what the hand holds
SHOULDER_FROM_HIPS = (0.006, 0.480)

Spot = tuple[float, float]


def turned(at: Spot, degrees: float) -> Spot:
    """Tipped forward about the origin, as `Pose.lean` tips the torso."""
    c, s = cos(radians(degrees)), sin(radians(degrees))
    return at[0] * c - at[1] * s, at[0] * s + at[1] * c


def plus(a: Spot, b: Spot) -> Spot:
    return a[0] + b[0], a[1] + b[1]


def minus(a: Spot, b: Spot) -> Spot:
    return a[0] - b[0], a[1] - b[1]


def foot(ankle: Spot, slope: float = 0.0, out: float = 0.0) -> dict:
    """The foot of a pose, from where its ankle is."""
    y, z = minus(ankle, turned(ANKLE_FROM_BALL, slope))
    return {'feet': (out, y - BALL_Y, z), 'tiptoe': slope}


def shin(knee: Spot, swing: float, point: float = 0.0, out: float = 0.0) -> dict:
    """A shin on a fixed knee: 0 hangs, 90 is straight ahead, -90 straight back; `point` stretches the toes."""
    return foot(plus(knee, (-SHIN * sin(radians(swing)), -SHIN * cos(radians(swing)))), point - swing, out)


def leg(hips: Spot, thigh: float, below: float | None = None, point: float = 0.0, out: float = 0.0) -> dict:
    """A leg from the hips down, each part's swing as in `shin`; straight if only the thigh's is given."""
    knee = plus(hips, (-THIGH * sin(radians(thigh)), -THIGH * cos(radians(thigh))))
    return shin(knee, thigh if below is None else below, point, out)


def shoulder(hips: Spot, lean: float) -> Spot:
    return plus(hips, turned(SHOULDER_FROM_HIPS, lean))


def forearm(shoulder_at: Spot, elbow: Spot, rise: float, palm_up: float = 1.0, wrist: float = 0.0, slant: float = 0.0) -> dict:
    """An arm on a fixed elbow. `rise` is the forearm's angle above straight ahead. `palm_up` is 1 for
    an underhand grip, 0 for palms facing, -1 for overhand; `slant` is how far a bent bar dips."""
    way = (-cos(radians(rise)), sin(radians(rise)))
    at = plus(elbow, (way[0] * FOREARM, way[1] * FOREARM))
    hand = radians(rise - wrist)
    bar = plus(at, (-cos(hand) * BAR_ALONG + sin(hand) * BAR_OFF_PALM * palm_up,
                    sin(hand) * BAR_ALONG + cos(hand) * BAR_OFF_PALM * palm_up))
    out = minus(elbow, ((shoulder_at[0] + at[0]) / 2, (shoulder_at[1] + at[1]) / 2))
    edge = 1 - abs(palm_up) + slant
    return {'bar': bar, 'elbows': (0.02, *out), 'handle': (-palm_up, -way[1] * edge, way[0] * edge), 'wrist': wrist}
