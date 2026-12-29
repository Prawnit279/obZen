/**
 * Which set of a day counted as the work on a lift.
 *
 * The logger has an AMRAP flag, and four separate things used to read it as
 * "this was the top set". Eight months of real logging carried two flagged
 * sets, so everything downstream of it stood still: the 5/3/1 tracker held
 * every lift at week one, no training max was ever re-derived, and the app's
 * own guidance had taken to pointing out that nothing had been flagged.
 *
 * A flag the lifter has to remember is a poor gate on whether their training
 * counted. The weight on the bar is already in the log, so it is read instead.
 * The flag is still honoured wherever it appears — it is the lifter saying
 * which set was the test, and that beats inference — but its absence no longer
 * means the session did not happen.
 *
 * One home, because four copies of this rule is four chances for two cards to
 * describe the same session differently.
 */

import type { ExerciseSessionState, LoggedSet, WorkoutDaySession } from '@/db/dexie'
import { isRealSet, loadedWeightLb, setWeightLb } from '@/lib/progress'

/** The heavier of two sets, by loaded weight. */
function heavier(best: LoggedSet | undefined, s: LoggedSet): LoggedSet {
  return best === undefined || setWeightLb(s) > setWeightLb(best) ? s : best
}

/**
 * The set that counts as this entry's work, if any was performed.
 *
 * Flagged sets win where they exist, heaviest first. Otherwise the heaviest
 * set actually performed. Sets with no reps are prescriptions sitting in the
 * logger rather than work, and never count either way. Nor do assistance sets:
 * a day of nothing but light fives of ten is not an attempt at the week.
 */
export function workingSetFor(ex: ExerciseSessionState): LoggedSet | undefined {
  const performed = (ex.sets ?? []).filter(s => isRealSet(s) && s.isSupplemental !== true)
  if (performed.length === 0) return undefined

  const flagged = performed.filter(s => s.isAmrap === true)
  return (flagged.length > 0 ? flagged : performed).reduce<LoggedSet | undefined>(
    heavier,
    undefined
  )
}

export interface TopSet {
  exerciseId: string
  date: string
  /** What was on the bar, the bar included. */
  weightLb: number
  reps: number
}

/** The newest top set on any of these lifts; the heaviest, when a day holds several. */
export function latestTopSet(sessions: WorkoutDaySession[], exerciseIds: string[]): TopSet | null {
  return sessions
    .flatMap(s => s.exercises.flatMap(e => {
      const set = exerciseIds.includes(e.exerciseId) ? workingSetFor(e) : undefined
      return set
        ? [{ exerciseId: e.exerciseId, date: s.date, weightLb: loadedWeightLb(e.exerciseId, set), reps: set.reps }]
        : []
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.weightLb - a.weightLb)[0] ?? null
}
