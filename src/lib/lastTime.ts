import type { LoggedSet, WorkoutDaySession } from '@/db/dexie'
import { canonicalExerciseId } from '@/data/exercise-renames'
import { isBarLoaded } from '@/lib/barWeight'
import { mainSets } from '@/lib/progress'
import { setUnitsFor } from '@/lib/setUnits'
import { formatDate, localDateFromISO } from '@/lib/utils'

/** What an exercise's newest day held, written the way it is typed: plates, where there is a bar. */
export function lastTime(sessions: WorkoutDaySession[], exerciseId: string): string | undefined {
  const id = canonicalExerciseId(exerciseId)
  const last = [...sessions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(s => s.exercises
      .filter(e => canonicalExerciseId(e.exerciseId) === id && mainSets(e).length > 0)
      .map(e => ({ date: s.date, sets: mainSets(e) })))[0]
  if (!last) return undefined

  const hasBar = isBarLoaded(id)
  const { isDuration } = setUnitsFor(id)
  const weight = (s: LoggedSet) => `${s.weight}${s.unit === 'kg' ? '\u00a0kg' : ''}`
  // Spaces that do not break, so a set never splits over two lines.
  const one = (s: LoggedSet) => {
    if (isDuration) return s.weight > 0 ? `${weight(s)}\u00a0×\u00a0${s.reps}\u00a0sec` : `${s.reps}\u00a0sec`
    return `${s.weight > 0 ? weight(s) : hasBar ? 'bar' : 'BW'}\u00a0×\u00a0${s.reps}`
  }
  const plates = hasBar && last.sets.some(s => s.weight > 0) ? ' plates' : ''
  return `Last time ${formatDate(localDateFromISO(last.date))}: ${last.sets.map(one).join(', ')}${plates}`
}
