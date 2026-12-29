import { useState, useMemo } from 'react'
import { estimate1RM, percentageTable, roundTo5 } from '@/lib/strengthTools'
import { localDateFromISO, formatDate } from '@/lib/utils'
import { exerciseNameFor } from '@/data/obzen-program'
import type { TopSet } from '@/lib/workingSet'
import { CollapsibleCard } from '@/components/ui/CollapsibleCard'
import { NumberField, AwaitingInput } from './ToolCard'

/**
 * Covers both the 1RM calculator and the AMRAP estimator — they take the same
 * weight+reps input and the same Epley/Brzycki math; "AMRAP" adds an optional
 * expected-reps comparison on top, so one card serves both. It starts from the
 * last logged top set until a number is typed.
 */
export function OneRmCard({ last = null }: { last?: TopSet | null }) {
  const [typedWeight, setWeight] = useState<string | null>(null)
  const [typedReps, setReps] = useState<string | null>(null)
  const weight = typedWeight ?? (last ? String(Math.round(last.weightLb * 10) / 10) : '')
  const reps = typedReps ?? (last ? String(last.reps) : '')
  const [expectedReps, setExpectedReps] = useState('')

  const w = Number(weight)
  const r = Number(reps)
  const valid = w > 0 && r > 0

  const est = useMemo(() => (valid ? estimate1RM(w, r) : null), [valid, w, r])
  const table = useMemo(() => (est ? percentageTable(roundTo5(est.epley)) : []), [est])

  const target = Number(expectedReps)
  const hasTarget = valid && target > 0
  const repsDelta = hasTarget ? r - target : null

  return (
    <CollapsibleCard label="1-Rep Max & AMRAP" summary={est && `${Math.round(est.epley)} lb est.`}>
      {last && (
        <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
          From your last top set: {exerciseNameFor(last.exerciseId)}, {formatDate(localDateFromISO(last.date))}. Change
          the numbers to test others.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Weight" value={weight} onChange={setWeight} placeholder="225" suffix="lb" />
        <NumberField label="Reps" value={reps} onChange={setReps} placeholder="5" />
      </div>
      <NumberField
        label="Expected reps (optional, for an AMRAP set)"
        value={expectedReps}
        onChange={setExpectedReps}
        placeholder="e.g. 5"
      />

      {!valid && (
        <AwaitingInput need={w > 0 ? 'the reps you did' : r > 0 ? 'the weight lifted' : 'a weight and reps'} />
      )}

      {est && (
        <div className="space-y-3">
          <div className="flex gap-4">
            <div>
              <div className="text-[length:var(--text-5xl)] tabular-nums" style={{ color: 'var(--ink)' }}>{Math.round(est.epley)}</div>
              <div className="text-[length:var(--text-sm)] uppercase tracking-widest" style={{ color: 'var(--ink-dim)' }}>Epley e1RM</div>
            </div>
            <div>
              <div className="text-[length:var(--text-5xl)] tabular-nums" style={{ color: 'var(--ink)' }}>
                {est.brzycki > 0 ? Math.round(est.brzycki) : '—'}
              </div>
              <div className="text-[length:var(--text-sm)] uppercase tracking-widest" style={{ color: 'var(--ink-dim)' }}>Brzycki e1RM</div>
            </div>
          </div>

          {repsDelta !== null && (
            <p className="text-[length:var(--text-base)]" style={{ color: repsDelta >= 0 ? 'var(--complete-text)' : 'var(--skip-text)' }}>
              {repsDelta >= 0 ? `+${repsDelta} rep${repsDelta === 1 ? '' : 's'} over target` : `${repsDelta} reps under target`}
            </p>
          )}

          <div>
            <div className="text-[length:var(--text-sm)] uppercase tracking-widest mb-1.5" style={{ color: 'var(--ink-dim)' }}>
              Working weights (% of Epley e1RM)
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {table.map(row => (
                <div key={row.pct} className="text-center rounded-[var(--r-control)] py-1.5" style={{ background: 'var(--chart-track)' }}>
                  <div className="text-[length:var(--text-base)] tabular-nums" style={{ color: 'var(--ink)' }}>{row.weight}</div>
                  <div className="text-[length:var(--text-xs)]" style={{ color: 'var(--ink-faint)' }}>{row.pct}%</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </CollapsibleCard>
  )
}
