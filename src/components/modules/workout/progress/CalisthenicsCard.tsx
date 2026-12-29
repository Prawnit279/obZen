import type { WorkoutDaySession } from '@/db/dexie'
import type { ProfileId } from '@/config/profiles'
import { EXERCISE_LIBRARY, libraryFor, toExerciseId } from '@/data/obzen-program'
import type { LibraryExercise } from '@/data/obzen-program'
import { trackingSeries, weeklyRepVolume, fillWeeks, delta, kgToLb } from '@/lib/progress'
import { CollapsibleCard } from '@/components/ui/CollapsibleCard'
import { LineChart, BarChart } from './Charts'
import { ProgressionLadder } from './ProgressionLadder'

interface Props {
  profileId: ProfileId
  sessions: WorkoutDaySession[]
  keyLiftIds: string[]
  todayISO: string
}

/** Movements where your own body is the load: the ladders, then each one's chart. */
export function CalisthenicsCard({ profileId, sessions, keyLiftIds, todayISO }: Props) {
  const loggedIds = [...new Set(sessions.flatMap(s => s.exercises.map(e => e.exerciseId)))]
  const movements = loggedIds.flatMap(id => {
    const entry = libraryFor(id)
    return entry && entry.trackingMode !== 'load' ? [{ id, entry }] : []
  })
  const ladders = EXERCISE_LIBRARY
    .filter(ex => ex.progressionPath)
    .map(ex => ({ ...ex, id: toExerciseId(ex.name) }))
    .filter(ex => loggedIds.includes(ex.id) || keyLiftIds.includes(ex.id))

  if (movements.length === 0 && ladders.length === 0) return null

  const names = new Set([...ladders.map(l => l.name), ...movements.map(m => m.entry.name)])
  return (
    <CollapsibleCard label="Calisthenics" printable summary={`${names.size} ${names.size === 1 ? 'movement' : 'movements'}`}>
      {ladders.map(ex => (
        <ProgressionLadder
          key={ex.id}
          profileId={profileId}
          exerciseId={ex.id}
          name={ex.name}
          path={ex.progressionPath!}
          assistanceKg={ex.trackingMode === 'assisted' ? trackingSeries(sessions, ex.id, 'assisted').slice(-1)[0]?.value : undefined}
        />
      ))}
      {movements.map(({ id, entry }) => (
        <MovementTrend key={id} id={id} entry={entry} sessions={sessions} todayISO={todayISO} />
      ))}
    </CollapsibleCard>
  )
}

/** One movement over time: reps, seconds, or how much help it still needs. */
function MovementTrend({ id, entry, sessions, todayISO }: {
  id: string
  entry: LibraryExercise
  sessions: WorkoutDaySession[]
  todayISO: string
}) {
  // Assistance is a weight, so convert it for display; seconds and reps
  // are unit-free and pass through unchanged.
  const rawSeries = trackingSeries(sessions, id, entry.trackingMode)
  const series = entry.trackingMode === 'assisted'
    ? rawSeries.map(p => ({ ...p, value: kgToLb(p.value) }))
    : rawSeries
  const change = delta(series)
  const latest = series.length > 0 ? series[series.length - 1].value : 0
  const unit = entry.trackingMode === 'timed' ? 's' : entry.trackingMode === 'assisted' ? 'lb' : 'reps'
  // For assistance, down is progress — so a negative delta is good.
  const improving = entry.trackingMode === 'assisted' ? change < 0 : change > 0

  return (
    <div style={{ paddingTop: 14, borderTop: '1px solid var(--hairline-soft)' }}>
      <h4 style={{ fontSize: 'var(--text-lg)', color: 'var(--ink)' }}>{entry.name}</h4>
      <div className="flex items-baseline gap-3 mb-3">
        <span
          style={{
            fontSize: 'var(--text-5xl)', fontWeight: 700, letterSpacing: '-0.02em',
            color: 'var(--ink)', fontVariantNumeric: 'tabular-nums',
          }}
        >
          {Math.round(latest * 10) / 10}
        </span>
        <span style={{ fontSize: 'var(--text-base)', color: 'var(--ink-faint)' }}>{unit}</span>
        {series.length > 1 && (
          <span
            style={{
              fontSize: 'var(--text-base)', fontWeight: 500,
              color: improving ? 'var(--ok)' : 'var(--ink-faint)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {change > 0 ? '+' : ''}{Math.round(change * 10) / 10} {unit}
            {entry.trackingMode === 'assisted' && ' assist'}
          </span>
        )}
      </div>
      <LineChart
        series={[{ label: entry.name, points: series }]}
        goal={entry.trackingMode === 'assisted' ? { value: 0, label: 'unassisted' } : undefined}
      />
      {entry.trackingMode === 'bodyweight-reps' && (
        <div className="mt-3">
          <div
            className="uppercase"
            style={{ fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.12em', color: 'var(--ink-dim)', marginBottom: 6 }}
          >
            Weekly rep volume
          </div>
          <BarChart
            data={fillWeeks(weeklyRepVolume(sessions, id), todayISO, 8)
              .map(v => ({ label: v.week.slice(-3), value: v.tonnageKg }))}
            unit="reps"
          />
        </div>
      )}
    </div>
  )
}
