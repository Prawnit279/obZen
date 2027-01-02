/**
 * Which exercises have a drawn figure, and how each one plays. The pictures are in
 * `public/figures`, made by `scripts/figure-render`: every frame of the movement on
 * one sheet, in rows.
 */

import { canonicalExerciseId } from './exercise-renames'

const DRAWN = new Set([
  'barbell-row', 'barbell-squat', 'deadlift', 'bench-press', 'front-squat', 'zercher-squat',
  'romanian-deadlift', 'good-morning', 'sumo-deadlift', 'rack-pull', 'trap-bar-deadlift',
  'barbell-shrug', 'barbell-rear-delt-row', 'shoulder-press-bar', 'barbell-push-press',
  'close-grip-bench-press', 'barbell-front-raises', 'barbell-curls', 'cable-bicep-curls',
  'ez-bar-curl', 'ez-bar-reverse-curl', 'barbell-wrist-curl', 'ez-bar-preacher-curl',
  'cable-triceps', 'ez-bar-skull-crusher', 'ez-bar-overhead-triceps-extension',
  'ez-bar-upright-row', 'incline-bench-press', 'barbell-hip-thrust', 't-bar-row',
  'landmine-press', 'db-lateral-raises', 'db-shoulder-press', 'dumbbell-shoulder-press',
  'arnold-press', 'dumbbell-front-raise', 'dumbbell-bench-press', 'incline-dumbbell-press',
  'dumbbell-fly', 'dumbbell-pullover', 'hammer-curls', 'concentration-curl',
  'dumbbell-overhead-triceps-extension', 'dumbbell-triceps-kickback', 'dumbbell-rdl',
  'dumbbell-shrug', 'dumbbell-rear-delt-row', 'rear-delt-fly', 'trap-raises', 'goblet-squat',
  'bulgarian-split-squat', 'walking-lunge', 'reverse-lunge', 'curtsy-lunge',
  'front-foot-elevated-split-squat', 'step-up', 'russian-twists', 'zottman-curl',
  'single-leg-rdl', 'one-arm-db-row', 'suitcase-carry', 'leg-press', 'standing-calf-raises',
  'inner-thigh-machine', 'chest-press-machine', 'incline-chest-press-machine',
  'machine-shoulder-press', 'pec-deck', 'rear-delt-fly-machine', 'machine-row', 'lat-pulldown',
  'leg-extension', 'seated-leg-curl', 'lying-leg-curl', 'seated-calf-raise', 'hack-squat',
  'pendulum-squat', 'smith-machine-squat', 'hip-thrust-machine', 'chest-supported-row',
  'machine-kickback', 'band-pull-apart', 'banded-kickback', 'cable-glute-kickback',
  'cable-pull-through', 'seated-cable-row', 'face-pull', 'cable-fly', 'cable-lateral-raises',
  'cable-pallof-press', 'half-kneeling-chop', 'cable-crunch', 'pull-ups', 'chin-ups',
  'neutral-grip-pull-ups', 'weighted-pull-ups', 'assisted-pull-up', 'band-assisted-pull-up',
  'hanging-knee-raise', 'hanging-leg-raises', 'bar-dips', 'assisted-dip', 'bench-dip',
  'inverted-row', 'push-up', 'weighted-push-ups', 'plank', 'ab-wheel-from-knees', 'ab-wheel',
  'side-plank', 'bird-dog', 'dead-bug', 'hollow-body-hold', 'leg-lowers', 'reverse-crunch',
  'glute-bridge', 'frog-pump', 'single-leg-hip-thrust', 'stability-ball-curl', 'nordic-negative',
  'pistol-squat', 'kettlebell-swing', 'kettlebell-one-arm-swing', 'kettlebell-deadlift',
  'kettlebell-good-morning', 'kettlebell-clean', 'kettlebell-snatch', 'kettlebell-press',
  'kettlebell-side-press', 'kettlebell-bent-press', 'kettlebell-jerk',
  'kettlebell-clean-and-jerk', 'kettlebell-jump-shrug', 'kettlebell-floor-pullover-and-press',
  'kettlebell-windmill', 'kettlebell-leg-pass', 'kettlebell-get-up',
])

/** Drawn from the front and back too, as `<name>-front` and `<name>-back`. */
const ALL_ROUND = new Set([
  'barbell-squat', 'front-squat', 'zercher-squat', 'deadlift', 'sumo-deadlift', 'barbell-row',
  'shoulder-press-bar', 'lat-pulldown', 'pull-ups', 'db-lateral-raises', 'face-pull',
])

/** The same movement listed under a second name. */
const SAME_AS: Record<string, string> = {
  'barbell-back-squat': 'barbell-squat',
  'dumbbell-lateral-raises': 'db-lateral-raises',
  'rear-delt-raises': 'rear-delt-fly',
  'bar-knee-raises': 'hanging-knee-raise',
}

/** The name of this exercise's drawing, if it has one. */
export function figureFor(exerciseId: string): string | undefined {
  const id = canonicalExerciseId(exerciseId)
  const figure = SAME_AS[id] ?? id
  return DRAWN.has(figure) ? figure : undefined
}

/** Whether a figure from `figureFor` can be seen from the front and back. */
export const isDrawnAllRound = (figure: string): boolean => ALL_ROUND.has(figure)

/** The side of one frame on a sheet, in pixels. Matches `WIDTH` in `loop.py`. */
export const FRAME_PX = 560
const FRAMES = 16

/** Drawn in more frames than most: how many, and how long each one shows. Matches `MANY` in `loop.py`. */
const MANY: Record<string, { frames: number, ms: number }> = {
  'kettlebell-get-up': { frames: 49, ms: 60 },
  'kettlebell-clean-and-jerk': { frames: 41, ms: 30 },
  'kettlebell-leg-pass': { frames: 25, ms: 50 },
  ...Object.fromEntries([
    'bird-dog', 'dead-bug', 'kettlebell-swing', 'kettlebell-one-arm-swing', 'kettlebell-clean', 'kettlebell-snatch',
    'kettlebell-press', 'kettlebell-side-press', 'kettlebell-bent-press', 'kettlebell-jerk',
  ].map(id => [id, { frames: 31, ms: 30 }])),
}

/** These go round, the last frame leading into the first, instead of up and back. In `MANY` in `loop.py` too. */
const ROUND: Record<string, { frames: number, ms: number, still: number }> = {
  'walking-lunge': { frames: 40, ms: 70, still: 0 },
  'suitcase-carry': { frames: 24, ms: 50, still: 0 },
  'zottman-curl': { frames: 36, ms: 70, still: 12 },
}

/** Shows the work best at the low point; the others do at the top. */
const BEST_LOW = new Set([
  'barbell-squat', 'deadlift', 'front-squat', 'zercher-squat', 'romanian-deadlift', 'good-morning',
  'sumo-deadlift', 'rack-pull', 'trap-bar-deadlift', 'leg-press', 'dumbbell-rdl', 'goblet-squat',
  'bulgarian-split-squat', 'reverse-lunge', 'curtsy-lunge',
  'front-foot-elevated-split-squat', 'step-up', 'single-leg-rdl', 'hack-squat', 'pendulum-squat',
  'smith-machine-squat', 'cable-pull-through', 'pistol-squat', 'bar-dips', 'assisted-dip', 'bench-dip',
  'kettlebell-deadlift', 'kettlebell-good-morning', 'kettlebell-windmill', 'bird-dog', 'dead-bug',
  'push-up', 'weighted-push-ups',
])

const UP_MS = 50, TOP_MS = 450, DOWN_MS = 70, BOTTOM_MS = 600

export interface FigurePlay {
  /** Frames across the sheet; the rest follow in rows. */
  columns: number
  /** One rep, down to down: which frame to show, and for how long. */
  rep: { frame: number, ms: number }[]
  /** The one frame to show when nothing should move. */
  still: number
}

/** How a figure from `figureFor` plays, from any side. */
export function playOf(figure: string): FigurePlay {
  const round = ROUND[figure]
  if (round) {
    return {
      columns: Math.ceil(Math.sqrt(round.frames)),
      rep: Array.from({ length: round.frames }, (_, frame) => ({ frame, ms: round.ms })),
      still: round.still,
    }
  }
  const many = MANY[figure]
  const up = many?.frames ?? FRAMES
  const rising = Array.from({ length: up }, (_, frame) => ({
    frame, ms: frame === 0 ? BOTTOM_MS : frame === up - 1 ? TOP_MS : many?.ms ?? UP_MS,
  }))
  const falling = Array.from({ length: up - 2 }, (_, i) => up - 2 - i)
  return {
    columns: Math.ceil(Math.sqrt(up)),
    rep: [...rising, ...falling.map(frame => ({ frame, ms: many?.ms ?? DOWN_MS }))],
    still: BEST_LOW.has(figure) ? 0 : up - 1,
  }
}
