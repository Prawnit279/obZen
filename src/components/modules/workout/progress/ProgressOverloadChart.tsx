import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/dexie'
import { exerciseNameFor } from '@/data/obzen-program'
import { belongsToProfile } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'
import { PROFILES } from '@/config/profiles'
import { realSets, loadedWeightLb } from '@/lib/progress'
import { LineChart } from './Charts'

export function ProgressOverloadChart() {
  const { activeId } = useProfileStore()
  const keyLiftIds = PROFILES[activeId].progress.keyLiftIds
  const sessions = useLiveQuery(() => db.workoutDaySessions.toArray(), [])

  if (!sessions) return <Empty text="Loading…" />

  // Heaviest working weight per key lift per date, for the active profile.
  const seriesMap: Record<string, Record<string, number>> = {}
  for (const id of keyLiftIds) seriesMap[id] = {}

  for (const session of sessions) {
    if (!belongsToProfile(session, activeId)) continue
    for (const ex of session.exercises) {
      if (!keyLiftIds.includes(ex.exerciseId)) continue
      const maxW = realSets(ex).reduce(
        (acc, s) => Math.max(acc, loadedWeightLb(ex.exerciseId, s)), 0)
      if (maxW === 0) continue
      const prev = seriesMap[ex.exerciseId][session.date] ?? 0
      seriesMap[ex.exerciseId][session.date] = Math.max(prev, maxW)
    }
  }

  const series = keyLiftIds
    .map(id => ({
      label: exerciseNameFor(id),
      points: Object.entries(seriesMap[id])
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, value]) => ({ date, value })),
    }))
    .filter(s => s.points.length > 0)

  if (series.length === 0) return <Empty text="Log workouts to see overload progress" />

  return (
    <div>
      <div className="text-[length:var(--text-2xs)] uppercase tracking-widest text-noir-dim mb-2">
        Progressive Overload · working weight · lbs
      </div>
      {/* Several lifts are named on the chart; one on its own has no key. */}
      {series.length === 1 && (
        <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>{series[0].label}</p>
      )}
      {/* The shared chart rather than its own copy. Drawing it here is how it
          came to colour lifts by list position, which swapped bench and
          deadlift against every other chart in the app. */}
      <LineChart series={series} yLabel="Heaviest working set per lift, lb" byTime />
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return (
    <div className="h-36 flex items-center justify-center text-[length:var(--text-xs)] uppercase tracking-widest text-noir-dim">
      {text}
    </div>
  )
}
