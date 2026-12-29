import { useState } from 'react'
import type { WorkoutDaySession } from '@/db/dexie'
import type { LiftPrescription } from '@/lib/block'
import type { BBBPercent } from '@/lib/strengthTools'
import { BBB_REPS, BBB_SETS, BBB_STEPS, bbbDay, suggestBbb } from '@/lib/bbb'
import type { BbbDay } from '@/lib/bbb'
import { nameAreas, soreFor } from '@/lib/coach'
import type { SoreArea } from '@/lib/coach'
import { platesLabel } from '@/lib/barWeight'
import { Button } from '@/components/ui/Button'
import { SegmentedPill } from '@/components/ui/SegmentedPill'

interface Props {
  lift: LiftPrescription
  days: BbbDay[]
  sessions: WorkoutDaySession[]
  todayISO: string
  sore: SoreArea[]
  onAdd: (day: BbbDay) => void
  onRemove: (day: BbbDay) => void
}

const faint = { fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' } as const

/** Adds Boring But Big on this lift to today, at a weight the lifter picks. */
export function BbbPicker({ lift, days, sessions, todayISO, sore, onAdd, onRemove }: Props) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<BBBPercent | null>(null)

  const added = days.find(d => d.date === todayISO && d.exerciseId === lift.exerciseId)
  if (added) {
    return (
      <div className="flex items-center justify-between" style={{ gap: 8 }}>
        <span style={faint}>Boring But Big is on for today. Its sets are ready in Train.</span>
        <Button
          size="sm" variant="ghost" onClick={() => onRemove(added)}
          aria-label={`Remove Boring But Big ${lift.name} from today`}
        >
          Remove
        </Button>
      </div>
    )
  }

  if (!open) {
    return <Button size="sm" className="self-start" onClick={() => setOpen(true)}>Add Boring But Big today</Button>
  }

  const hurt = soreFor(lift.exerciseId, sore)
  const suggestion = hurt.length > 0
    ? { pct: BBB_STEPS[0], reason: `Your ${nameAreas(hurt)} ${hurt.length > 1 ? 'are' : 'is'} marked as sore, so skip it or keep it light.` }
    : suggestBbb(lift.exerciseId, days, sessions, todayISO)
  const draft = bbbDay(todayISO, lift.exerciseId, lift.trainingMaxLb, picked ?? suggestion.pct, lift.isDeload)
  const plates = platesLabel(draft.exerciseId, draft.weightLb)

  return (
    <div className="flex flex-col" style={{ gap: 10 }}>
      <SegmentedPill
        label="Share of the training max" grow
        value={draft.pct}
        onChange={setPicked}
        options={BBB_STEPS.map(pct => ({ value: pct, label: `${pct}%` }))}
      />
      <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
        {draft.weightLb} lb × {draft.sets ?? BBB_SETS}×{BBB_REPS}
        {plates && <span style={{ color: 'var(--ink-faint)' }}> · {plates}</span>}
      </span>
      <p style={faint}>Suggested {suggestion.pct}%. {suggestion.reason}{lift.isDeload && ' Three sets, because this lift is on its deload.'}</p>
      <div className="flex" style={{ gap: 8 }}>
        <Button size="sm" onClick={() => { onAdd(draft); setOpen(false); setPicked(null) }}>Add</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  )
}
