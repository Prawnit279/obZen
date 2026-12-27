/**
 * Movement animations, one per exercise.
 *
 * Each entry gives the figure's joint positions at a few key moments of the
 * rep; the renderer interpolates between them and plays the loop forwards and
 * back. Side-on view unless noted, facing right, ground at y=140 in a
 * 200×150 canvas.
 *
 * Data rather than 40 hand-drawn animations: every movement gets its own
 * distinct path while the figure itself stays consistent.
 */

export type Point = [number, number]

export interface Pose {
  head: Point
  neck: Point
  hip: Point
  knee: Point
  ankle: Point
  elbow: Point
  hand: Point
  /**
   * Mid-back, for movements where the shape of the spine is the coaching point.
   * Optional: left out, the renderer sits it on the hip-to-neck line, drawing
   * exactly the straight trunk it drew before. Off that line it bows, which is
   * the difference between a braced back and a rounded one.
   */
  back?: Point
}

export interface ExerciseMotion {
  /** Key moments of one rep, start first. */
  poses: Pose[]
  durationSec: number
  caption: string
  equipment: 'bar' | 'dumbbell' | 'fixedBar' | 'none'
  /** Draw the floor line (default true). */
  ground?: boolean
  /** Bench, box or seat the lifter is on. */
  bench?: { x: number; y: number; width: number }
  /**
   * Force the profile view. Hinges and rows travel front-to-back, which is
   * exactly the axis a front-on figure cannot show — the hip angle that makes
   * a deadlift a deadlift disappears head-on. Lying movements pick the profile
   * view from their own geometry and do not need this.
   */
  view?: 'side'
}

import { EXERCISE_MOTIONS as PROGRAMME_MOTIONS } from './exercise-motions-data'
import { EXTRA_MOTIONS } from './exercise-motions-extra'
import { canonicalExerciseId } from './exercise-renames'

/** Both tables as one lookup: the programme movements plus the free-weight set. */
export const EXERCISE_MOTIONS: Record<string, ExerciseMotion> = {
  ...PROGRAMME_MOTIONS,
  ...EXTRA_MOTIONS,
}

/** Motion for an exercise id, if one exists. Follows renames, so a session
 *  logged under an old id keeps its animation. */
export function motionFor(exerciseId: string): ExerciseMotion | undefined {
  return EXERCISE_MOTIONS[exerciseId] ?? EXERCISE_MOTIONS[canonicalExerciseId(exerciseId)]
}
