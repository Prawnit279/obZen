import type { WorkoutDaySession } from '@/db/dexie'
import { sessionHasActivity } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'
import { useProgressStore } from '@/store/useProgressStore'
import { useProfileSettingsStore } from '@/store/useProfileSettingsStore'
import { useBlockStore } from '@/store/useBlockStore'
import { useIntakeStore } from '@/store/useIntakeStore'
import { adherence } from '@/lib/progressTrends'
import { guidance } from '@/lib/guidance'
import type { Tip } from '@/lib/guidance'
import { todayISO } from '@/lib/utils'

/** Shared so the store selector returns a stable reference when empty. */
const NO_WEIGH_INS: never[] = []

/**
 * The guidance readings, gathered from the stores and the log.
 *
 * Home is the only caller, and passes in this profile's sessions, which it has
 * already read for the coach.
 *
 * Returns an empty list while the log is still loading, so the card is absent
 * rather than briefly wrong: with no sessions yet read, adherence would show a
 * plan kept none of the time.
 */
export function useGuidance(sessions: WorkoutDaySession[] | undefined): Tip[] {
  const { activeId } = useProfileStore()
  const trainingDays = useProfileSettingsStore(st => st.trainingDays)
  const weightGoal = useProfileSettingsStore(st => st.weightGoal)
  const block = useBlockStore(st => st.block)
  const answers = useIntakeStore(st => st.answers)
  const weighIns = useProgressStore(s => s.bodyweight[activeId] ?? NO_WEIGH_INS)

  if (!sessions) return []

  const mine = sessions.filter(sessionHasActivity)
  const today = todayISO()

  return guidance({
    settings: { trainingDays, weightGoal },
    answers,
    block,
    sessions: mine,
    // Kept sorted oldest first by the store, so the last entry is the latest.
    lastWeighInISO: weighIns.length > 0 ? weighIns[weighIns.length - 1].date : null,
    adherence: adherence(mine, today),
    todayISO: today,
  })
}
