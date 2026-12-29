import { Repeat, Info } from 'lucide-react'
import { weekPrescription, blockProgress } from '@/lib/block'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { WorkoutDaySession } from '@/db/dexie'
import { COMPETITION_LIFT_IDS, exerciseNameFor } from '@/data/obzen-program'
import { barWeightLbFor, platesLabel } from '@/lib/barWeight'
import { warmupSets } from '@/lib/strengthTools'
import { Card } from '@/components/ui/Card'
import type { BbbDay } from '@/lib/bbb'
import type { SoreArea } from '@/lib/coach'
import { TrainingMaxEdit } from './TrainingMaxEdit'
import { BbbPicker } from './BbbPicker'

interface Props {
  block: ActiveBlock
  todayISO: string
  /** The training log: each lift's week is walked from it, not from the date. */
  sessions: WorkoutDaySession[]
  /** Takes a session that fell short of its week as that week's work anyway. */
  onCountAnyway: (exerciseId: string, date: string) => void
  /** Sets a training max by hand, from the session after `after` on. */
  onSetTrainingMax: (exerciseId: string, lb: number, after: string | null) => void
  /** Areas marked as sore, which Boring But Big is kept light for. */
  sore?: SoreArea[]
  onAddBbb: (day: BbbDay) => void
  onRemoveBbb: (day: BbbDay) => void
  onEnd: () => void
}

/** A lift's own place in the wave, as the row prints it. */
function whereItStands(lift: { week: number; cycle: number }): string {
  return lift.cycle > 1 ? `wk ${lift.week} · cycle ${lift.cycle}` : `wk ${lift.week}`
}

/**
 * What the top sets did to the training max, in a word.
 *
 * Only the two that are not a step up are worth a badge: a lifter who sees the
 * same number as last cycle should not have to work out whether the app forgot
 * to move it. `advance` says itself, in the number.
 */
const TM_BADGE: Record<string, string> = { hold: 'held', reset: 'reset' }

/** A logged date as the card prints it — short, and never the raw ISO string. */
function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, (m ?? 1) - 1, d)).toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', timeZone: 'UTC',
  })
}

/** The same weight without the bar, under the one it belongs to. */
function Plates({ exerciseId, loadedLb }: { exerciseId: string; loadedLb: number }) {
  const label = platesLabel(exerciseId, loadedLb)
  if (!label) return null
  return (
    <span style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
      {label}
    </span>
  )
}

/** One row of sets, named so a warm-up is never taken for work. */
function SetRow({ label, exerciseId, sets }: {
  label: string
  exerciseId: string
  sets: { weight: number; reps: number | string; isAmrap?: boolean }[]
}) {
  return (
    <div role="group" aria-label={label} style={{ marginTop: 8 }}>
      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', marginBottom: 4 }}>{label}</div>
      <div className="flex" style={{ gap: 6, flexWrap: 'wrap' }}>
        {sets.map((s, i) => (
          <span
            key={i}
            style={{
              padding: '4px 9px', borderRadius: 'var(--r-pill)',
              fontSize: 'var(--text-md)', fontVariantNumeric: 'tabular-nums',
              border: `1px solid ${s.isAmrap ? 'rgb(var(--accent-soft-rgb) / 0.45)' : 'var(--hairline)'}`,
              color: s.isAmrap ? 'var(--ink)' : 'var(--ink-dim)',
            }}
          >
            {s.weight} × {s.reps}
            <Plates exerciseId={exerciseId} loadedLb={s.weight} />
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * Where you are in the block, and what this week asks for.
 *
 * Shown only while a block is running, so it is never a card explaining that
 * there is nothing to show. A deload week is called out rather than left to be
 * inferred from lighter numbers, because the whole point of one is that it is
 * deliberate.
 */
export function BlockCard({ block, todayISO, sessions, onCountAnyway, onSetTrainingMax, sore = [], onAddBbb, onRemoveBbb, onEnd }: Props) {
  const p = weekPrescription(block, todayISO, sessions)
  if (!p) return null

  // Counted from the lifts where there are any; the calendar is only what a
  // programme with nothing to count has left.
  const progress = blockProgress(p)
  const done = progress?.done ?? p.week
  const total = progress?.total ?? p.program.cycleWeeks
  const withoutTm = COMPETITION_LIFT_IDS.filter(id => !(block.trainingMaxLb[id] > 0))

  return (
    <Card label="Current block">
      <div className="flex items-baseline justify-between" style={{ gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 'var(--text-3xl)', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--ink)' }}>
            {p.program.name}
            {p.template && (
              <span style={{ fontSize: 'var(--text-lg)', color: 'var(--ink-dim)' }}> · {p.template.name}</span>
            )}
          </div>
          <div style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)', marginTop: 2 }}>
            {progress
              ? <>Cycle {progress.cycle} · {done} of {total} top sets</>
              : <>Week {p.week} of {p.program.cycleWeeks} · cycle {p.cycle}</>}
          </div>
        </div>
        <button onClick={onEnd} style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)' }}>
          End block
        </button>
      </div>

      {total > 0 && (
        <div
          role="progressbar"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label="Position in the cycle"
          style={{ height: 4, borderRadius: 'var(--r-bar)', background: 'rgb(255 255 255 / 0.07)', marginTop: 12 }}
        >
          <div
            style={{
              width: `${Math.min(100, (done / total) * 100)}%`, height: '100%',
              borderRadius: 'var(--r-bar)',
              background: 'var(--violet-400)',
              transition: 'width var(--t-base) var(--ease-out)',
            }}
          />
        </div>
      )}

      {/* One branch, not two independent truthy checks. A block on a programme
          whose numbers were never supplied is a real state, and saying what is
          missing beats filling the gap in — but it is also the *whole* state:
          there is nothing to prescribe alongside the explanation, and the type
          no longer lets there be. */}
      {p.status === 'unavailable' ? (
        <p
          className="flex items-start"
          style={{ gap: 8, fontSize: 'var(--text-md)', color: 'var(--ink-faint)', marginTop: 14 }}
        >
          <Info size={14} style={{ flexShrink: 0, marginTop: 3 }} />
          <span>Needs {p.reason}</span>
        </p>
      ) : (
        <>
      {p.lifts.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div
            className="uppercase"
            style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.12em', color: 'var(--ink-faint)', marginBottom: 10 }}
          >
            Next session
          </div>

          {p.lifts.map(lift => (
            <div key={lift.exerciseId} data-lift={lift.exerciseId} style={{ marginBottom: 12 }}>
              <div className="flex items-baseline justify-between" style={{ gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 'var(--text-lg)', color: 'var(--ink-2)' }}>
                  {lift.name}
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
                    {' · '}{whereItStands(lift)}
                  </span>
                  {lift.isDeload && (
                    <span style={{ fontSize: 'var(--text-sm)', color: 'var(--accent)' }}> · deload</span>
                  )}
                </span>
                <TrainingMaxEdit
                  name={lift.name}
                  currentLb={lift.trainingMaxLb}
                  onSave={lb => onSetTrainingMax(lift.exerciseId, lb, lift.lastTrained)}
                >
                  TM {lift.trainingMaxLb} lb
                  {lift.tmVerdict && TM_BADGE[lift.tmVerdict] && (
                    <span title={lift.tmReason ?? undefined} style={{ color: 'var(--accent)' }}>
                      {' · '}{TM_BADGE[lift.tmVerdict]}
                    </span>
                  )}
                </TrainingMaxEdit>
              </div>
              {/* A lift that will not move says which session is holding it
                  and offers to take it. Silently declining to advance, with
                  the session plainly there in the log, reads as a bug. */}
              {lift.lastShort && (
                <div
                  className="flex items-center"
                  style={{
                    gap: 8, flexWrap: 'wrap', marginTop: 6,
                    fontSize: 'var(--text-sm)', color: 'var(--ink-faint)',
                  }}
                >
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {shortDate(lift.lastShort.date)} · lifted {lift.lastShort.liftedLb},
                    {' '}asked {lift.lastShort.askedLb}
                  </span>
                  <button
                    onClick={() => onCountAnyway(lift.exerciseId, lift.lastShort!.date)}
                    style={{
                      padding: '2px 8px', borderRadius: 'var(--r-pill)',
                      border: '1px solid rgb(var(--accent-soft-rgb) / 0.45)',
                      color: 'var(--ink-2)',
                    }}
                  >
                    Count it anyway
                  </button>
                </div>
              )}

              {/* A deload is already as light as its warm-up would be. */}
              {!lift.isDeload && (
                <SetRow
                  label="Warm-up" exerciseId={lift.exerciseId}
                  sets={warmupSets(lift.trainingMaxLb, barWeightLbFor(lift.exerciseId))}
                />
              )}
              <SetRow label="Work sets" exerciseId={lift.exerciseId} sets={lift.sets} />
            </div>
          ))}
        </div>
      )}

      {withoutTm.map(id => (
        <div
          key={id}
          className="flex items-baseline justify-between"
          style={{ gap: 10, flexWrap: 'wrap', marginTop: 12 }}
        >
          <span style={{ fontSize: 'var(--text-lg)', color: 'var(--ink-dim)' }}>{exerciseNameFor(id)}</span>
          <TrainingMaxEdit
            name={exerciseNameFor(id)}
            currentLb={null}
            onSave={lb => onSetTrainingMax(id, lb, null)}
          >
            Set training max
          </TrainingMaxEdit>
        </div>
      ))}

      {/* A block that already is Boring But Big has these sets every session. */}
      {p.program.id === 'five-three-one' && p.lifts.length > 0 && (
        <BbbPicker
          lifts={p.lifts} days={block.bbb ?? []} sessions={sessions} todayISO={todayISO} sore={sore}
          onAdd={onAddBbb} onRemove={onRemoveBbb}
        />
      )}

      {p.supplemental && p.supplemental.length > 0 && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--hairline-soft)' }}>
          <div
            className="uppercase flex items-center"
            style={{ gap: 6, fontSize: 'var(--text-sm)', letterSpacing: '0.12em', color: 'var(--ink-faint)', marginBottom: 8 }}
          >
            <Repeat size={12} /> Supplemental
          </div>
          {p.supplemental.map(s => (
            <div
              key={s.label}
              className="flex items-baseline justify-between"
              style={{ gap: 10, marginBottom: 4 }}
            >
              <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>{s.label}</span>
              <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
                {s.weightLb} lb × {s.sets}×{s.reps}
                <span style={{ color: 'var(--ink-faint)' }}> · {s.percentOfTm}%</span>
                <Plates exerciseId={s.exerciseId} loadedLb={s.weightLb} />
              </span>
            </div>
          ))}
        </div>
      )}
        </>
      )}
    </Card>
  )
}
