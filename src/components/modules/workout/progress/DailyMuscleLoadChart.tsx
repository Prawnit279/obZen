import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/dexie'
import { EXERCISE_LIBRARY, libraryFor } from '@/data/obzen-program'
import type { MuscleGroup } from '@/data/obzen-program'
import { belongsToProfile } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'
import { useProgressStore } from '@/store/useProgressStore'
import { PROFILES } from '@/config/profiles'
import type { ProfileId } from '@/config/profiles'
import { exerciseTonnage, kgToLb } from '@/lib/progress'
import { useChartStyle } from './Charts'
import { localISO } from '@/lib/utils'

const EXERCISE_MUSCLE: Record<string, MuscleGroup> = {}
for (const ex of EXERCISE_LIBRARY) {
  EXERCISE_MUSCLE[ex.name] = ex.muscle
}

const MUSCLES: MuscleGroup[] = ['legs', 'back', 'shoulders', 'arms', 'chest', 'core']
const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  legs: 'var(--series-1)',
  back: 'var(--series-2)',
  shoulders: 'var(--series-3)',
  arms: 'var(--series-4)',
  chest: 'var(--series-5)',
  core: 'var(--series-6)',
}

function getLast7Days(): string[] {
  const days: string[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    days.push(localISO(d))
  }
  return days
}

function fmtVol(v: number): string {
  return v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v))
}

export function DailyMuscleLoadChart() {
  const days = getLast7Days()
  const barStyle = useChartStyle().bar
  const { activeId } = useProfileStore()
  const latestBodyweight = useProgressStore(s => s.latestBodyweight)
  const bodyweightKg =
    latestBodyweight(activeId as ProfileId) ?? PROFILES[activeId].body.bodyweightKg ?? 0
  const sessions = useLiveQuery(
    () => db.workoutDaySessions.where('date').between(days[0], days[6], true, true).toArray(),
    [days[0], days[6]]
  )

  if (!sessions) return <Empty text="Loading…" />

  const byDay: Record<string, Record<MuscleGroup, number>> = {}
  for (const d of days) {
    byDay[d] = { legs: 0, back: 0, shoulders: 0, arms: 0, chest: 0, core: 0 }
  }
  for (const session of sessions) {
    if (!byDay[session.date] || !belongsToProfile(session, activeId)) continue
    for (const ex of session.exercises) {
      const muscle: MuscleGroup =
        libraryFor(ex.exerciseId)?.muscle ??
        (ex.name ? EXERCISE_MUSCLE[ex.name] : undefined) ??
        'core'
      // Shared with the Progress view so the two charts cannot drift: assistance
      // is subtracted rather than added, and holds contribute no tonnage.
      const vol = kgToLb(exerciseTonnage(ex, bodyweightKg))
      byDay[session.date][muscle] += vol
    }
  }

  const dayTotals = days.map(d => MUSCLES.reduce((a, m) => a + byDay[d][m], 0))
  const maxVol = Math.max(...dayTotals, 1)

  if (dayTotals.every(t => t === 0)) return <Empty text="No workout data this week" />

  const W = 300; const H = 146
  const ml = 28; const mr = 6; const mt = 16; const mb = 22
  const cw = W - ml - mr; const ch = H - mt - mb
  const colW = Math.floor(cw / 7)
  // Never thinner than 10: six stacked colours have to be told apart.
  const barW = Math.max((colW - 6) * barStyle.width, 10)

  return (
    <div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`}>
        {[0, 0.5, 1].map(t => {
          const y = mt + ch * (1 - t)
          return (
            <g key={t}>
              <line x1={ml} y1={y} x2={W - mr} y2={y} stroke="var(--hairline)" strokeWidth="1" />
              {t > 0 && (
                <text x={ml - 3} y={y + 3} style={{ fontSize: 'var(--text-xs)' }} fill="var(--ink-faint)" textAnchor="end">
                  {fmtVol(maxVol * t)}
                </text>
              )}
            </g>
          )
        })}
        <line x1={ml} y1={mt} x2={ml} y2={mt + ch} stroke="var(--hairline)" strokeWidth="1" />

        {days.map((d, i) => {
          const x = ml + i * colW + (colW - barW) / 2
          const total = dayTotals[i]
          const totalH = (total / maxVol) * ch
          let yOff = 0
          const segs = MUSCLES.map(muscle => {
            const vol = byDay[d][muscle]
            if (vol === 0) return null
            const bh = (vol / maxVol) * ch
            const seg = { muscle, y: mt + ch - yOff - bh, bh }
            yOff += bh
            return seg
          })
          const dayLabel = new Date(d + 'T12:00:00').toLocaleDateString('en', { weekday: 'narrow' })
          return (
            <g key={d}>
              {segs.map(s => s && (
                <rect key={s.muscle} x={x} y={s.y} width={barW} height={Math.max(s.bh - 1.5, 0.5)}
                  fill={MUSCLE_COLORS[s.muscle]} />
              ))}
              {total > 0 && (
                <text x={x + barW / 2} y={mt + ch - totalH - 3}
                  style={{ fontSize: 'var(--text-2xs)' }} fill="var(--ink-dim)" textAnchor="middle">
                  {fmtVol(total)}
                </text>
              )}
              <text x={x + barW / 2} y={H - mb + 13} style={{ fontSize: 'var(--text-xs)' }} fill="var(--ink-faint)" textAnchor="middle">
                {dayLabel}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="flex gap-3 flex-wrap mt-1">
        {MUSCLES.map(m => (
          <div key={m} className="flex items-center gap-1">
            <div className="w-2 h-2" style={{ background: MUSCLE_COLORS[m] }} />
            <span className="text-[length:var(--text-3xs)] uppercase tracking-widest text-noir-dim">{m}</span>
          </div>
        ))}
      </div>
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
