import { EXERCISE_MOTIONS } from '@/data/exercise-motions'
import { toExerciseId } from '@/data/obzen-program'
import type { LibraryExercise } from '@/data/obzen-program'
import { barWeightLbFor, DEFAULT_BAR_LB, EZ_BAR_LOADED } from './barWeight'

export type ExerciseStyle = 'power' | 'calisthenics' | 'kettlebell'
export type Equipment = 'barbell' | 'dumbbell' | 'ez-bar' | 'machine'

/** Bodyweight movements nothing else in the catalog marks as one. */
const BODYWEIGHT = new Set(['bar-dips', 'single-leg-hip-thrust', 'stability-ball-curl'])
/** A barbell with one end on the floor: no 45 lb to add, but still a barbell. */
const ANCHORED_BARBELL = new Set(['t-bar-row', 'landmine-press'])

/** What a weighted movement is loaded with. Machines take in cables and bands. */
export function equipmentFor(ex: LibraryExercise): Equipment {
  const id = toExerciseId(ex.name)
  if (EZ_BAR_LOADED.has(id)) return 'ez-bar'
  if (barWeightLbFor(id) === DEFAULT_BAR_LB || ANCHORED_BARBELL.has(id)) return 'barbell'
  return EXERCISE_MOTIONS[id]?.equipment === 'dumbbell' ? 'dumbbell' : 'machine'
}

export function styleFor(ex: LibraryExercise): ExerciseStyle {
  const id = toExerciseId(ex.name)
  if (id.startsWith('kettlebell-')) return 'kettlebell'
  const equipment = EXERCISE_MOTIONS[id]?.equipment
  // A timed carry is still a dumbbell lift.
  if (equipment === 'dumbbell') return 'power'
  return equipment === 'fixedBar' || ex.trackingMode !== 'load' || ex.bodyweightFactor || BODYWEIGHT.has(id)
    ? 'calisthenics'
    : 'power'
}
