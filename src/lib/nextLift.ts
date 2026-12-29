import type { WorkoutDaySession } from '@/db/dexie'
import type { LiftPrescription } from '@/lib/block'
import { mainSets } from '@/lib/progress'

/** Newest day a lift's own sets were logged, or '' when never. */
function lastTrained(sessions: WorkoutDaySession[], exerciseId: string): string {
  return sessions
    .filter(s => s.exercises.some(e => e.exerciseId === exerciseId && mainSets(e).length > 0))
    .reduce((newest, s) => (s.date > newest ? s.date : newest), '')
}

/**
 * The lift to train next: the one picked today, else the one already started
 * today, else the one trained longest ago. A lift whose top set is made is done
 * for the day, picked or not.
 */
export function nextLift(
  lifts: LiftPrescription[],
  sessions: WorkoutDaySession[],
  todayISO: string,
  pickedId: string | null
): LiftPrescription | null {
  const last = new Map(lifts.map(l => [l.exerciseId, lastTrained(sessions, l.exerciseId)]))
  const open = lifts.filter(l => !(l.lastStep?.counted && l.lastStep.date === todayISO))

  return open.find(l => l.exerciseId === pickedId)
    ?? open.find(l => last.get(l.exerciseId) === todayISO)
    ?? [...lifts].sort((a, b) => last.get(a.exerciseId)!.localeCompare(last.get(b.exerciseId)!))[0]
    ?? null
}
