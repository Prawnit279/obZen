"""
Puts the frames of one rep on a single sheet, in rows, for the app to play
(FigurePlayer.tsx). A looping picture would hold every frame twice, up and down, and
Safari paints a black box behind a looping AVIF.

    python3 scripts/figure-render/loop.py <frames dir> <lift> <out dir>
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

from PIL import Image

WIDTH, MARGIN = 560, 0.03  # WIDTH as FRAME_PX in src/data/exercise-figures.ts, which also says how each one plays
QUALITY = 50
# Lifts that need more pictures than most (figure.py --frames); the rest have 16.
MANY = {
    'walking-lunge': 40, 'suitcase-carry': 24, 'zottman-curl': 36,
    'kettlebell-get-up': 49, 'kettlebell-clean-and-jerk': 41, 'kettlebell-leg-pass': 25,
    **dict.fromkeys((
        'bird-dog', 'dead-bug', 'kettlebell-swing', 'kettlebell-one-arm-swing', 'kettlebell-clean', 'kettlebell-snatch', 'kettlebell-press',
        'kettlebell-side-press', 'kettlebell-bent-press', 'kettlebell-jerk'), 31),
}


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


def main(folder: str, lift: str, out: str) -> None:
    files = sorted(Path(folder).glob(f'{lift}-[0-9][0-9].png'))
    if len(files) < 2:
        raise SystemExit(f'Need at least two frames of {lift} in {folder}')
    columns = math.ceil(math.sqrt(len(files)))
    sheet = Image.new('RGBA', (columns * WIDTH, math.ceil(len(files) / columns) * WIDTH))
    for i, frame in enumerate(cropped([Image.open(f).convert('RGBA') for f in files])):
        sheet.paste(frame, (i % columns * WIDTH, i // columns * WIDTH))
    sheet.save(Path(out) / f'{lift}.avif', quality=QUALITY, speed=4)


if __name__ == '__main__':
    main(*sys.argv[1:])
