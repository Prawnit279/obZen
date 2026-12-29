import { useState } from 'react'
import type { WorkoutDaySession } from '@/db/dexie'
import type { LiftPrescription } from '@/lib/block'
import type { BBBPercent } from '@/lib/strengthTools'
import { BBB_REPS, BBB_SETS, BBB_STEPS, bbbDay, suggestBbb } from '@/lib/bbb'
import type { BbbDay } from '@/lib/bbb'
import { nameAreas, soreFor } from '@/lib/coach'
import type { SoreArea } from '@/lib/coach'
import { platesLabel } from '@/lib/barWeight'
import { exerciseNameFor } from '@/data/obzen-program'
import { Button } from '@/components/ui/Button'
import { SegmentedPill } from '@/components/ui/SegmentedPill'

interface Props {
  lifts: LiftPrescription[]
  days: BbbDay[]
  sessions: WorkoutDaySession[]
  todayISO: string
  sore: SoreArea[]
  onAdd: (day: BbbDay) => void
  onRemove: (day: BbbDay) => void
}

const faint = { fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' } as const

/** What a day of it asks for, in one line. */
function Work({ day }: { day: BbbDay }) {
  const plates = platesLabel(day.exerciseId, day.weightLb)
  return (
    <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
      {day.weightLb} lb × {day.sets ?? BBB_SETS}×{BBB_REPS}
      {plates && <span style={{ color: 'var(--ink-faint)' }}> · {plates}</span>}
    </span>
  )
}

/** Adds Boring But Big to today, for a lift and a weight the lifter picks. */
export function BbbPicker({ lifts, days, sessions, todayISO, sore, onAdd, onRemove }: Props) {
  const [open, setOpen] = useState(false)
  const [liftId, setLiftId] = useState(lifts[0]?.exerciseId ?? '')
  const [picked, setPicked] = useState<BBBPercent | null>(null)

  const lift = lifts.find(l => l.exerciseId === liftId) ?? lifts[0]
  if (!lift) return null

  const today = days.filter(d => d.date === todayISO)
  const hurt = soreFor(lift.exerciseId, sore)
  const suggestion = hurt.length > 0
    ? { pct: BBB_STEPS[0], reason: `Your ${nameAreas(hurt)} ${hurt.length > 1 ? 'are' : 'is'} marked as sore, so skip it or keep it light.` }
    : suggestBbb(lift.exerciseId, days, sessions, todayISO)
  const draft = bbbDay(todayISO, lift.exerciseId, lift.trainingMaxLb, picked ?? suggestion.pct, lift.isDeload)

  return (
    <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--hairline-soft)' }}>
      <div
        className="uppercase"
        style={{ ...faint, letterSpacing: '0.12em', marginBottom: 8 }}
      >
        Boring But Big
      </div>

      {today.map(d => (
        <div key={d.exerciseId} style={{ marginBottom: 10 }}>
          <div className="flex items-baseline justify-between" style={{ gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
              Today · {exerciseNameFor(d.exerciseId)}
            </span>
            <Work day={d} />
          </div>
          <div className="flex items-center justify-between" style={{ gap: 8 }}>
            <span style={faint}>The sets are ready in Train.</span>
            <Button
              size="sm" variant="ghost" onClick={() => onRemove(d)}
              aria-label={`Remove Boring But Big ${exerciseNameFor(d.exerciseId)} from today`}
            >
              Remove
            </Button>
          </div>
        </div>
      ))}

      {!open ? (
        <Button size="sm" onClick={() => setOpen(true)}>
          {today.length > 0 ? 'Add another lift' : 'Add to today'}
        </Button>
      ) : (
        <div className="flex flex-col" style={{ gap: 10 }}>
          <SegmentedPill
            label="Boring But Big lift" grow
            value={lift.exerciseId}
            onChange={id => { setLiftId(id); setPicked(null) }}
            options={lifts.map(l => ({ value: l.exerciseId, label: l.name }))}
          />
          <SegmentedPill
            label="Share of the training max" grow
            value={draft.pct}
            onChange={setPicked}
            options={BBB_STEPS.map(pct => ({ value: pct, label: `${pct}%` }))}
          />
          <Work day={draft} />
          <p style={faint}>Suggested {suggestion.pct}%. {suggestion.reason}{lift.isDeload && ' Three sets, because this lift is on its deload.'}</p>
          <div className="flex" style={{ gap: 8 }}>
            <Button size="sm" onClick={() => { onAdd(draft); setOpen(false); setPicked(null) }}>Add</Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  )
}
