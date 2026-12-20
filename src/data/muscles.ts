import type { MuscleGroup } from './obzen-program'

/**
 * The muscles a figure can highlight.
 *
 * Finer than MuscleGroup, which splits the body six ways and cannot say that a
 * squat lights the quads rather than the whole leg. Both taxonomies stay: the
 * coarse one drives programming and progression, this one drives what the
 * exercise figure paints.
 *
 * Deliberately stops at the muscles a lifter would name. Splitting the delts
 * three ways earns its keep because front, side and rear are trained by
 * different movements; splitting the quads four ways would not.
 */
export type Muscle =
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'adductors' | 'hip-flexors'
  | 'lats' | 'traps' | 'rhomboids' | 'erectors'
  | 'front-delts' | 'side-delts' | 'rear-delts'
  | 'pecs'
  | 'biceps' | 'triceps' | 'forearms'
  | 'abs' | 'obliques'

/**
 * The coarse group each muscle belongs to.
 *
 * The boundaries are not clean, and the map picks one side rather than
 * pretending otherwise: the traps sit under back here, though the library
 * files shrugs under shoulders.
 */
export const MUSCLE_GROUP: Record<Muscle, MuscleGroup> = {
  quads: 'legs',
  hamstrings: 'legs',
  glutes: 'legs',
  calves: 'legs',
  adductors: 'legs',
  'hip-flexors': 'legs',

  lats: 'back',
  traps: 'back',
  rhomboids: 'back',
  erectors: 'back',

  'front-delts': 'shoulders',
  'side-delts': 'shoulders',
  'rear-delts': 'shoulders',

  pecs: 'chest',

  biceps: 'arms',
  triceps: 'arms',
  forearms: 'arms',

  abs: 'core',
  obliques: 'core',
}

/** Every muscle, derived from the map so the two cannot drift apart. */
export const ALL_MUSCLES = Object.keys(MUSCLE_GROUP) as Muscle[]

/** The muscles belonging to one coarse group. */
export function musclesIn(group: MuscleGroup): Muscle[] {
  return ALL_MUSCLES.filter(m => MUSCLE_GROUP[m] === group)
}
