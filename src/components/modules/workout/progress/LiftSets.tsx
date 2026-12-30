import type { LiftPrescription } from '@/lib/block'
import type { BbbWork } from '@/lib/bbb'
import type { PlannedSession } from '@/lib/liftWave'
import { barWeightLbFor, platesLabel } from '@/lib/barWeight'
import { warmupSets } from '@/lib/strengthTools'

interface Row { pct: number; reps: number | string; weight: number; isAmrap?: boolean }

/** One set to a line: percent, reps, weight, with the plates to load beside it. */
export function SetTable({ label, exerciseId, rows }: { label: string; exerciseId: string; rows: Row[] }) {
  return (
    <div role="group" aria-label={label}>
      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', marginBottom: 2 }}>{label}</div>
      {rows.map((r, i) => {
        const plates = platesLabel(exerciseId, r.weight)
        return (
          <div
            key={i}
            className="grid items-baseline"
            style={{
              gridTemplateColumns: '1fr auto 1fr', gap: 8, padding: '6px 0',
              borderBottom: i < rows.length - 1 ? '1px solid var(--hairline-soft)' : undefined,
              fontSize: 'var(--text-lg)', fontVariantNumeric: 'tabular-nums',
              color: r.isAmrap ? 'var(--ink)' : 'var(--ink-2)', fontWeight: r.isAmrap ? 600 : undefined,
            }}
          >
            <span style={{ color: 'var(--ink-dim)', fontWeight: 400 }}>{r.pct}%</span>
            <span>{r.reps}</span>
            <span className="text-right whitespace-nowrap">
              {plates && (
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 400, color: 'var(--ink-faint)', marginRight: 8 }}>
                  {plates}
                </span>
              )}
              <span>{r.weight} lb</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** What a template says around its sets. Its book gives a warm-up in words, not percentages. */
export function TemplateNote({ session }: { session: PlannedSession }) {
  return (
    <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
      Warm up first: two light sets of 5 to 10, then a heavier set of 4 or 5.{' '}
      {session.restAsNeeded ? 'Rest until you can finish the next set.' : 'Rest two minutes or more between sets.'}
      {session.maxSets && ` Do ${session.sets} ${session.maxSets - session.sets > 1 ? 'to' : 'or'} ${session.maxSets} work sets.`}
    </p>
  )
}

/** Everything a lift asks for this session. A deload is already as light as its warm-up. */
export function LiftSets({ lift, bbb }: {
  lift: Pick<LiftPrescription, 'exerciseId' | 'isDeload' | 'trainingMaxLb' | 'sets'>
    & Partial<Pick<LiftPrescription, 'session'>>
  bbb: BbbWork | null
}) {
  const { exerciseId, isDeload, trainingMaxLb } = lift
  return (
    <div className="flex flex-col" style={{ gap: 14 }}>
      {lift.session && <TemplateNote session={lift.session} />}
      {!isDeload && !lift.session && (
        <SetTable
          label="Warm-up" exerciseId={exerciseId}
          rows={warmupSets(trainingMaxLb, barWeightLbFor(exerciseId))}
        />
      )}
      <SetTable label="Work sets" exerciseId={exerciseId} rows={lift.sets} />
      {bbb && (
        <SetTable
          label="BBB" exerciseId={exerciseId}
          rows={[{ pct: bbb.pct, reps: `${bbb.sets} × ${bbb.reps}`, weight: bbb.weightLb }]}
        />
      )}
    </div>
  )
}
