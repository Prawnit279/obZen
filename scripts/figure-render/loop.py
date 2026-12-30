"""
Joins the frames of one rep into a looping picture, with a still beside it for
anyone who has asked for less motion.

    python3 scripts/figure-render/loop.py <frames dir> <lift> <out dir> [still frame]
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

WIDTH, MARGIN = 640, 0.03
UP_MS, TOP_MS, DOWN_MS, BOTTOM_MS = 55, 450, 90, 600


def cropped(frames: list[Image.Image]) -> list[Image.Image]:
    """Every frame cut to the one square that holds the whole movement."""
    boxes = [f.getchannel('A').getbbox() for f in frames]
    left, top = min(b[0] for b in boxes), min(b[1] for b in boxes)
    right, bottom = max(b[2] for b in boxes), max(b[3] for b in boxes)
    if left == 0 or top == 0 or right == frames[0].width or bottom == frames[0].height:
        raise SystemExit('The movement runs off the picture: widen the lift or move its look_at')
    side = round(max(right - left, bottom - top) * (1 + 2 * MARGIN))
    x, y = (left + right - side) // 2, (top + bottom - side) // 2
    return [f.crop((x, y, x + side, y + side)).resize((WIDTH, WIDTH), Image.LANCZOS) for f in frames]


def main(folder: str, lift: str, out: str, still: str = '-1') -> None:
    files = sorted(Path(folder).glob(f'{lift}-*.png'))
    if len(files) < 2:
        raise SystemExit(f'Need at least two frames of {lift} in {folder}')
    up = cropped([Image.open(f).convert('RGBA') for f in files])
    middle = len(up) - 2
    timing = [BOTTOM_MS, *[UP_MS] * middle, TOP_MS, *[DOWN_MS] * middle]
    up[0].save(Path(out) / f'{lift}.webp', save_all=True, append_images=[*up[1:], *up[-2:0:-1]],
               duration=timing, loop=0, quality=80, method=4)
    up[int(still)].save(Path(out) / f'{lift}-still.webp', quality=85)


if __name__ == '__main__':
    main(*sys.argv[1:])
