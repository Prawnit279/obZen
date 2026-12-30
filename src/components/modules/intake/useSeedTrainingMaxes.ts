import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'
import { belongsToProfile } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'
import { bestCurrentE1RM, kgToLb } from '@/lib/progress'
import { trainingMax } from '@/lib/strengthTools'
import { DEFAULT_BAR_LB, barWeightLbFor } from '@/lib/barWeight'
import { COMPETITION_LIFT_IDS, exerciseNameFor } from '@/data/obzen-program'

/** This profile's sessions. */
function useMine(): WorkoutDaySession[] {
  const { activeId } = useProfileStore()
  const sessions = useLiveQuery<WorkoutDaySession[]>(() => db.workoutDaySessions.toArray(), [])
  return (sessions ?? []).filter(s => belongsToProfile(s, activeId))
}

/** Every barbell lift with a max to work from, the competition three first. */
export function useBarbellMaxes(): { id: string; name: string; e1rmLb: number }[] {
  const mine = useMine()
  const rank = (id: string) => (COMPETITION_LIFT_IDS.indexOf(id) + 1) || COMPETITION_LIFT_IDS.length + 1
  return [...new Set(mine.flatMap(s => s.exercises.map(e => e.exerciseId)))]
    .filter(id => barWeightLbFor(id) === DEFAULT_BAR_LB)
    .map(id => ({ id, name: exerciseNameFor(id), e1rmLb: kgToLb(bestCurrentE1RM(mine, id)) }))
    .filter(l => l.e1rmLb > 0)
    .sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name))
}

/**
 * Training maxes to start a block with, from what has actually been lifted.
 *
 * A lift with nothing logged gets no entry at all rather than a guessed one,
 * instead of prescribing percentages of a number nobody ever lifted.
 *
 * Nothing on the block card says so — it renders only the lifts that have a
 * training max, so a missing one is simply absent there. What names it is the
 * `block-lift-missing-tm` tip in `lib/guidance.ts`, on Home, and then only for
 * a lift that has actually been trained.
 */
export function useSeedTrainingMaxes(): () => Record<string, number> {
  const mine = useMine()

  return () => {
    const out: Record<string, number> = {}
    for (const id of COMPETITION_LIFT_IDS) {
      const e1rmKg = bestCurrentE1RM(mine, id)
      if (e1rmKg > 0) out[id] = trainingMax(kgToLb(e1rmKg))
    }
    return out
  }
}
