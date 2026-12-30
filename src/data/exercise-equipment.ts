/**
 * What each movement is done with, by current exercise id.
 *
 * The bar weight added to a logged set comes from here, so a barbell lift left
 * out of `BAR` silently loses 45 lb. Machines, cables and bodyweight work are
 * not listed: nothing needs to know about them.
 */
export type EquipmentTag = 'bar' | 'dumbbell' | 'fixedBar'

const BAR = [
  'barbell-squat', 'barbell-back-squat', 'zercher-squat', 'smith-machine-squat', 'deadlift',
  'romanian-deadlift', 'good-morning', 'trap-bar-deadlift', 'sumo-deadlift', 'rack-pull',
  'barbell-hip-thrust', 'bench-press', 'close-grip-bench-press', 'shoulder-press-bar',
  'landmine-press', 'lat-pulldown', 'seated-cable-row', 'barbell-row',
  'barbell-rear-delt-row', 'chest-supported-row', 'barbell-front-raises', 'barbell-curls',
  'ez-bar-curl', 'ez-bar-reverse-curl', 'ez-bar-preacher-curl', 'ez-bar-skull-crusher',
  'ez-bar-overhead-triceps-extension', 'ez-bar-upright-row', 'front-squat',
  'incline-bench-press', 'barbell-push-press', 'barbell-shrug', 't-bar-row',
  'barbell-wrist-curl',
]

const DUMBBELL = [
  'goblet-squat', 'front-foot-elevated-split-squat', 'bulgarian-split-squat',
  'walking-lunge', 'reverse-lunge', 'curtsy-lunge', 'step-up', 'dumbbell-rdl',
  'single-leg-rdl', 'kettlebell-deadlift', 'dumbbell-bench-press',
  'dumbbell-shoulder-press', 'db-shoulder-press', 'arnold-press', 'dumbbell-rear-delt-row',
  'one-arm-db-row', 'rear-delt-fly', 'rear-delt-raises', 'db-lateral-raises',
  'dumbbell-lateral-raises', 'trap-raises', 'hammer-curls', 'zottman-curl',
  'suitcase-carry', 'russian-twists', 'incline-dumbbell-press', 'dumbbell-fly',
  'dumbbell-pullover', 'dumbbell-shrug', 'dumbbell-front-raise', 'concentration-curl',
  'dumbbell-overhead-triceps-extension', 'dumbbell-triceps-kickback', 'kettlebell-swing',
]

/** A bar that holds you up, rather than one you load. */
const FIXED_BAR = [
  'pull-ups', 'chin-ups', 'neutral-grip-pull-ups', 'weighted-pull-ups', 'assisted-pull-up',
  'band-assisted-pull-up', 'inverted-row', 'hanging-leg-raises', 'hanging-knee-raise',
  'bar-knee-raises',
]

const tagged = (ids: string[], tag: EquipmentTag) => ids.map(id => [id, tag] as const)

export const EXERCISE_EQUIPMENT: Readonly<Record<string, EquipmentTag | undefined>> = Object.fromEntries([
  ...tagged(BAR, 'bar'), ...tagged(DUMBBELL, 'dumbbell'), ...tagged(FIXED_BAR, 'fixedBar'),
])
