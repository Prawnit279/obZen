import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { WorkoutDaySession } from '@/db/dexie'
import { kgToLb } from '@/lib/progress'
import { volumeWeeks, weekByExercise } from '@/lib/volumeWeeks'
import type { VolumeWeek } from '@/lib/volumeWeeks'
import type { LiftRange } from '@/lib/liftViews'
import { RANGE_CHOICES } from '@/lib/liftViews'
import { Card, CardHeader } from '@/components/ui/Card'
import { InlineSelect } from '@/components/ui/InlineSelect'

interface Props {
  /** This profile's sessions, already filtered. */
  sessions: WorkoutDaySession[]
  bodyweightKg: number
  todayISO: string
}

/**
 * Every week in view at once, newest first.
 *
 * The card above this one answers "what did *that* week hold" — one week at a
 * time, chosen by tapping its bar. This answers the other question: how the
 * last several compare, without having to tap each one and remember the number.
 * A chart shows shape and a table shows figures, and reading a block properly
 * wants both.
 *
 * Tonnage and sets are shown together rather than behind a toggle. They are
 * two readings of one week and the comparison between them is often the point
 * — the same tonnage over fewer sets is heavier work — so a control that hides
 * one of them is a control that hides the comparison.
 *
 * Untrained weeks are rows too, marked as such. The gaps are a large part of
 * what a history is for, and a table that silently skipped them would read as
 * unbroken training.
 */
export function VolumeHistoryCard({ sessions, bodyweightKg, todayISO }: Props) {
  const [range, setRange] = useState<LiftRange>('8w')
  const [open, setOpen] = useState<string | null>(null)

  const weeks = volumeWeeks(sessions, bodyweightKg, range, todayISO)

  if (sessions.length === 0 || weeks.length === 0) return null

  return (
    <Card>
      <CardHeader
        label="Volume history"
        action={
          <InlineSelect
            label="How far back" value={range} options={RANGE_CHOICES}
            onChange={(r: LiftRange) => { setRange(r); setOpen(null) }}
          />
        }
      />
      <WeekRows weeks={weeks} sessions={sessions} bodyweightKg={bodyweightKg} open={open} onOpen={setOpen} />
    </Card>
  )
}

/** A row per week, opening on what the week was made of. */
function WeekRows({ weeks, sessions, bodyweightKg, open, onOpen }: {
  /** Oldest first, the way the chart takes them. */
  weeks: VolumeWeek[]
  sessions: WorkoutDaySession[]
  bodyweightKg: number
  open: string | null
  onOpen: (week: string | null) => void
}) {
  // Newest first: a history is read backwards from now, unlike the chart,
  // which runs left to right because time does.
  const rows = [...weeks].reverse()
  return (
    <div>
      {rows.map((week, i) => {
        const isOpen = open === week.week
        return (
          <WeekRow
            key={week.week}
            week={week}
            // `rows` is reversed, so the week before this one is the next row.
            previous={rows[i + 1] ?? null}
            open={isOpen}
            onToggle={() => onOpen(isOpen ? null : week.week)}
            exercises={isOpen ? weekByExercise(sessions, bodyweightKg, week.week) : []}
          />
        )
      })}
    </div>
  )
}

function WeekRow({ week, previous, open, onToggle, exercises }: {
  week: VolumeWeek
  previous: VolumeWeek | null
  open: boolean
  onToggle: () => void
  exercises: ReturnType<typeof weekByExercise>
}) {
  const trained = week.total.sets > 0
  const lb = kgToLb(week.total.tonnageKg)
  // Against the week before. Absent on the oldest row in view, which has
  // nothing behind it, and on a week with no training, where the comparison
  // would read as a collapse rather than as a rest.
  const change = previous && trained && previous.total.sets > 0
    ? lb - kgToLb(previous.total.tonnageKg)
    : null

  return (
    <div style={{ borderTop: '1px solid var(--hairline-soft)' }}>
      <button
        onClick={trained ? onToggle : undefined}
        aria-expanded={trained ? open : undefined}
        disabled={!trained}
        className="w-full flex items-baseline justify-between transition-opacity"
        style={{
          gap: 10, padding: '9px 0', background: 'transparent', border: 'none',
          cursor: trained ? 'pointer' : 'default', textAlign: 'left',
        }}
      >
        <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)', width: '4.6em', flexShrink: 0 }}>
          {monthDay(week.startISO)}
        </span>

        {trained ? (
          <>
            <span
              style={{
                flex: 1, fontSize: 'var(--text-md)', color: 'var(--ink-2)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {Math.round(lb).toLocaleString()} lb
              <span style={{ color: 'var(--ink-faint)' }}>
                {' '}· {week.total.sets} {week.total.sets === 1 ? 'set' : 'sets'}
              </span>
            </span>
            <Change value={change} />
            <ChevronDown
              size={13}
              aria-hidden
              style={{
                flexShrink: 0, color: 'var(--ink-faint)',
                transform: open ? 'rotate(180deg)' : 'none',
                transition: 'transform var(--t-fast) var(--ease-out)',
              }}
            />
          </>
        ) : (
          // Said rather than left blank: an empty row reads as a rendering
          // fault, and a week off is a real and interesting answer.
          <span style={{ flex: 1, fontSize: 'var(--text-md)', color: 'var(--ink-faint)' }}>
            no training
          </span>
        )}
      </button>

      {open && exercises.length > 0 && (
        <div style={{ paddingBottom: 10 }}>
          {exercises.map(row => (
            <div
              key={row.exerciseId}
              className="flex items-baseline justify-between"
              style={{ gap: 10, marginTop: 4, paddingLeft: '4.6em' }}
            >
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)', minWidth: 0 }}>
                {row.name}
              </span>
              <span
                style={{
                  fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', flexShrink: 0,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {Math.round(kgToLb(row.tonnageKg)).toLocaleString()} lb · {row.sets}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** The change on the week before, or an em dash where there is none to show. */
function Change({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <span style={{ width: '5.2em', flexShrink: 0, textAlign: 'right', color: 'var(--ink-ghost)' }}>
        —
      </span>
    )
  }
  const rounded = Math.round(value)
  return (
    <span
      style={{
        width: '5.2em', flexShrink: 0, textAlign: 'right',
        fontSize: 'var(--text-sm)', fontVariantNumeric: 'tabular-nums',
        color: rounded === 0 ? 'var(--ink-faint)' : rounded > 0 ? 'var(--ok)' : 'var(--ink-dim)',
      }}
    >
      {rounded === 0 ? 'level' : `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toLocaleString()}`}
    </span>
  )
}

/** `2026-10-19` → `19 Oct`. */
function monthDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
