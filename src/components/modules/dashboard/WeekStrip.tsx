import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'
import { todayISO } from '@/lib/utils'
import { sessionHasActivity, loggedExercises, totalSets, belongsToProfile } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'
import { Card, CardHeader } from '@/components/ui/Card'

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Monday 00:00 of the week containing `base`. */
function startOfWeekMonday(base = new Date()): Date {
  const date = new Date(base)
  const offset = (date.getDay() + 6) % 7 // 0 = Monday
  date.setDate(date.getDate() - offset)
  date.setHours(0, 0, 0, 0)
  return date
}

export function WeekStrip({ summary }: { summary?: string }) {
  const navigate = useNavigate()
  const activeId = useProfileStore(s => s.activeId)

  const monday = startOfWeekMonday()
  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
  const isoList = weekDates.map(isoDate)
  const today = todayISO()

  const sessions = useLiveQuery(
    () => db.workoutDaySessions.where('date').anyOf(isoList).toArray(),
    [isoList.join(',')]
  )

  // One entry per date — the session actually trained that day. Ignore empty
  // placeholders; prefer a completed session, then the one with the most sets.
  const rank = (s: WorkoutDaySession) => (s.completedAt ? 1_000_000 : 0) + totalSets(s)
  const byDate = new Map<string, WorkoutDaySession>()
  for (const s of sessions ?? []) {
    if (!belongsToProfile(s, activeId) || !sessionHasActivity(s)) continue
    const cur = byDate.get(s.date)
    if (!cur || rank(s) > rank(cur)) byDate.set(s.date, s)
  }

  return (
    <Card>
      <CardHeader
        label="This week"
        action={<span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-faint)' }}>{summary}</span>}
      />
      <div className="space-y-1">
        {weekDates.map((d, i) => {
          const iso = isoList[i]
          const session = byDate.get(iso)
          const isToday = iso === today
          const weekday = d.toLocaleDateString('en-US', { weekday: 'short' })
          const doneCount = session ? loggedExercises(session).length : 0

          const dayCol = (
            <div className="flex items-center gap-3 shrink-0 w-20">
              <span
                className="text-[length:var(--text-sm)] uppercase tracking-widest"
                style={{ color: isToday ? 'var(--accent)' : 'var(--muted)' }}
              >
                {weekday}
              </span>
              <span
                className="text-[length:var(--text-base)]"
                style={{
                  color: isToday ? 'var(--ink)' : 'var(--ink-dim)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {d.getDate()}
              </span>
            </div>
          )

          if (!session) {
            // This is a record of training done, not a plan — days with nothing
            // logged stay blank rather than advertising a prescribed workout.
            return (
              <div
                key={iso}
                className="flex items-center justify-between gap-2 py-2 px-2"
                style={{
                  borderRadius: 'var(--r-inset)',
                  background: isToday ? 'var(--hairline-soft)' : 'transparent',
                }}
              >
                {dayCol}
                {/* Absence is information — kept visible, at the ghost weight. */}
                <span className="text-[length:var(--text-md)]" style={{ color: 'var(--ink-ghost)' }}>—</span>
              </div>
            )
          }

          return (
            <button
              key={iso}
              onClick={() => navigate(`/workout/session/${session.id}`)}
              className="w-full flex items-center justify-between py-2 px-2 text-left transition-opacity hover:opacity-80"
              style={{
                borderRadius: 'var(--r-inset)',
                background: isToday ? 'var(--hairline-soft)' : 'transparent',
                border: '1px solid var(--hairline-soft)',
              }}
            >
              {dayCol}
              <div className="flex-1 min-w-0 px-2">
                <div className="text-[length:var(--text-base)] truncate" style={{ color: 'var(--ink-2)' }}>
                  {session.dayLabel}{session.focus ? ` · ${session.focus}` : ''}
                </div>
                <div className="text-[length:var(--text-sm)] uppercase tracking-widest" style={{ color: 'var(--dim)' }}>
                  {doneCount} exercise{doneCount === 1 ? '' : 's'}
                  {session.completedAt && <span style={{ color: 'var(--complete-text)' }}> · complete</span>}
                </div>
              </div>
              <ChevronRight size={14} style={{ color: 'var(--dim)' }} className="shrink-0" />
            </button>
          )
        })}
      </div>
    </Card>
  )
}
