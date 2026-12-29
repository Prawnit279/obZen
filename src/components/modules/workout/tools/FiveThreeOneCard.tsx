import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HelpCircle } from 'lucide-react'
import { COMPETITION_LIFT_IDS, exerciseNameFor } from '@/data/obzen-program'
import type { LiftPrescription } from '@/lib/block'
import { fiveThreeOneWave } from '@/lib/strengthTools'
import type { WaveWeek } from '@/lib/strengthTools'
import { CollapsibleCard } from '@/components/ui/CollapsibleCard'
import { InlineSelect } from '@/components/ui/InlineSelect'
import { LiftSets } from '../progress/LiftSets'
import { NumberField, AwaitingInput } from './ToolCard'

const WEEK_OPTIONS: { value: WaveWeek; label: string }[] = [
  { value: 1, label: 'Week 1' },
  { value: 2, label: 'Week 2' },
  { value: 3, label: 'Week 3' },
  { value: 'deload', label: 'Deload' },
]

/** Try another training max on a lift and see its sets. Nothing here is saved. */
export function FiveThreeOneCard({ lifts = [] }: { lifts?: LiftPrescription[] }) {
  const navigate = useNavigate()
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [typed, setTyped] = useState<string | null>(null)
  const [week, setWeek] = useState<WaveWeek>(1)

  const ids = lifts.length > 0 ? lifts.map(l => l.exerciseId) : COMPETITION_LIFT_IDS
  const exerciseId = pickedId ?? ids[0]
  const planned = lifts.find(l => l.exerciseId === exerciseId)
  const value = typed ?? (planned ? String(planned.trainingMaxLb) : '')
  const tm = Number(value)

  return (
    <CollapsibleCard label="5/3/1 what-if" summary="try a training max">
      <div className="flex items-center justify-between" style={{ gap: 12 }}>
        <InlineSelect
          label="Lift" large value={exerciseId}
          options={ids.map(id => ({ value: id, label: exerciseNameFor(id) }))}
          onChange={id => { setPickedId(id); setTyped(null) }}
        />
        <InlineSelect label="Wave week" value={week} onChange={setWeek} options={WEEK_OPTIONS} />
      </div>

      <NumberField label="Training max" value={value} onChange={setTyped} placeholder="315" suffix="lb" />
      {planned && tm !== planned.trainingMaxLb && (
        <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
          Your plan uses {planned.trainingMaxLb} lb. This does not change it.
        </p>
      )}

      {tm > 0
        ? (
          <LiftSets
            bbb={null}
            lift={{ exerciseId, trainingMaxLb: tm, isDeload: week === 'deload', sets: fiveThreeOneWave(tm, week) }}
          />
        )
        : <AwaitingInput need="a training max" />}

      <button
        onClick={() => navigate('/workout/tools/guide')}
        className="flex items-center gap-1.5 transition-opacity hover:opacity-70"
        style={{ minHeight: 44, fontSize: 'var(--text-md)', color: 'var(--ink-dim)', borderTop: '1px solid var(--hairline)' }}
      >
        <HelpCircle size={14} aria-hidden /> How 5/3/1 works
      </button>
    </CollapsibleCard>
  )
}
