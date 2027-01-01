import { useState } from 'react'
import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { weekPrescription, blockProgress } from '@/lib/block'
import type { LiftPrescription } from '@/lib/block'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { WorkoutDaySession } from '@/db/dexie'
import { COMPETITION_LIFT_IDS, exerciseNameFor } from '@/data/obzen-program'
import { Card } from '@/components/ui/Card'
import { Fold } from '@/components/ui/Fold'
import { bbbWork } from '@/lib/bbb'
import type { BbbDay } from '@/lib/bbb'
import type { SoreArea } from '@/lib/coach'
import type { SoreSpan } from '@/lib/soreLog'
import { TrainingMaxEdit } from './TrainingMaxEdit'
import { BbbPicker } from './BbbPicker'
import { LiftSets } from './LiftSets'

interface Props {
  block: ActiveBlock
  todayISO: string
  /** The training log: each lift's week is walked from it, not from the date. */
  sessions: WorkoutDaySession[]
  /** The lift to train next, open until another is tapped. */
  nextId?: string
  /** Takes a session that fell short of its week as that week's work anyway. */
  onCountAnyway: (exerciseId: string, date: string) => void
  /** Sets a training max by hand, from the session after `after` on. */
  onSetTrainingMax: (exerciseId: string, lb: number, after: string | null) => void
  /** Areas marked as sore, which Boring But Big is kept light for. */
  sore?: SoreArea[]
  /** When each was sore, which holds a lift's training max. */
  soreLog?: SoreSpan[]
  onAddBbb: (day: BbbDay) => void
  onRemoveBbb: (day: BbbDay) => void
}

/** A lift's own place in the wave, as the row prints it. */
function whereItStands({ week, cycle, session }: LiftPrescription): string {
  const at = session ? `wk ${week}, session ${session.number} of ${session.perWeek}` : `wk ${week}`
  return cycle > 1 ? `${at} · cycle ${cycle}` : at
}

/**
 * Why the training max is the same as last cycle, so nobody has to work out
 * whether the app forgot to move it. A step up says itself, in the number.
 */
const TM_BADGE: Record<string, string> = { hold: 'held while sore' }

/** A logged date as the card prints it — short, and never the raw ISO string. */
function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, (m ?? 1) - 1, d)).toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', timeZone: 'UTC',
  })
}

/**
 * Where you are in the block, and what this week asks for.
 *
 * Shown only while a block is running, so it is never a card explaining that
 * there is nothing to show. A deload week is called out rather than left to be
 * inferred from lighter numbers, because the whole point of one is that it is
 * deliberate.
 */
export function BlockCard({
  block, todayISO, sessions, nextId, onCountAnyway, onSetTrainingMax, sore = [], soreLog, onAddBbb, onRemoveBbb,
}: Props) {
  const [tapped, setTapped] = useState<string | null | undefined>(undefined)
  const openId = tapped === undefined ? nextId : tapped

  const p = weekPrescription(block, todayISO, sessions, soreLog)
  if (!p) return null

  // Counted from the lifts where there are any; the calendar is only what a
  // programme with nothing to count has left.
  const progress = blockProgress(p)
  const done = progress?.done ?? p.week
  const total = progress?.total ?? p.program.cycleWeeks
  // A template runs the lifts picked for it, so one left out is a choice.
  const withoutTm = p.template ? [] : COMPETITION_LIFT_IDS.filter(id => !(block.trainingMaxLb[id] > 0))

  return (
    <Card label="Current block">
      <div>
        <div style={{ fontSize: 'var(--text-3xl)', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--ink)' }}>
          {p.program.name}
          {p.template && (
            <span style={{ fontSize: 'var(--text-lg)', color: 'var(--ink-dim)' }}> · {p.template.name}</span>
          )}
        </div>
        <div style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)', marginTop: 2 }}>
          {progress
            ? <>Cycle {progress.cycle} · {done} of {total} {p.template ? 'sessions' : 'top sets'}</>
            : <>Week {p.week} of {p.program.cycleWeeks} · cycle {p.cycle}</>}
        </div>
      </div>

      {total > 0 && (
        <div
          role="progressbar"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label="Position in the cycle"
          style={{ height: 4, borderRadius: 'var(--r-bar)', background: 'var(--chart-track)' }}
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
          style={{ gap: 8, fontSize: 'var(--text-md)', color: 'var(--ink-faint)' }}
        >
          <Info size={14} style={{ flexShrink: 0, marginTop: 3 }} />
          <span>Needs {p.reason}</span>
        </p>
      ) : (
        <div>
          {p.lifts.map(lift => {
            const open = lift.exerciseId === openId
            return (
              <LiftRow
                key={lift.exerciseId} lift={lift} open={open}
                onToggle={() => setTapped(open ? null : lift.exerciseId)}
                onCountAnyway={onCountAnyway} onSetTrainingMax={onSetTrainingMax}
              >
                <LiftSets
                  lift={lift}
                  bbb={bbbWork(lift.exerciseId, todayISO, block.bbb ?? [], p.supplemental)}
                />
                {/* A block that already is Boring But Big has these sets every session. */}
                {p.program.id === 'five-three-one' && (
                  <BbbPicker
                    lift={lift} days={block.bbb ?? []} sessions={sessions} todayISO={todayISO} sore={sore}
                    onAdd={onAddBbb} onRemove={onRemoveBbb}
                  />
                )}
              </LiftRow>
            )
          })}

          {withoutTm.map(id => (
            <div
              key={id}
              className="flex items-center justify-between"
              style={{ gap: 10, flexWrap: 'wrap', borderTop: '1px solid var(--hairline-soft)' }}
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
        </div>
      )}
    </Card>
  )
}

interface LiftRowProps extends Pick<Props, 'onCountAnyway' | 'onSetTrainingMax'> {
  lift: LiftPrescription
  open: boolean
  onToggle: () => void
  children: ReactNode
}

/** One lift: a row with its training max, opening on what its next session asks for. */
function LiftRow({ lift, open, onToggle, onCountAnyway, onSetTrainingMax, children }: LiftRowProps) {
  return (
    <div data-lift={lift.exerciseId} style={{ borderTop: '1px solid var(--hairline-soft)' }}>
      <Fold
        open={open} onToggle={onToggle} printable
        summary={open ? undefined : `${lift.maxLabel === 'Training max' ? 'TM' : '1RM'} ${lift.trainingMaxLb} lb`}
        title={
          <>
            <span className="block" style={{ fontSize: 'var(--text-lg)', color: 'var(--ink)' }}>{lift.name}</span>
            <span className="block" style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
              {whereItStands(lift)}
              {lift.isDeload && ' · deload'}
              {lift.isTest && ' · training max test'}
              {lift.lastShort && ' · last one fell short'}
            </span>
          </>
        }
      >
        <TrainingMaxEdit
          name={lift.name}
          currentLb={lift.trainingMaxLb}
          label={lift.maxLabel.toLowerCase()}
          note={lift.session ? 'It stays until you change it.' : undefined}
          onSave={lb => onSetTrainingMax(lift.exerciseId, lb, lift.lastTrained)}
        >
          {lift.maxLabel} {lift.trainingMaxLb} lb
          {lift.tmVerdict && TM_BADGE[lift.tmVerdict] && (
            <span title={lift.tmReason ?? undefined} style={{ color: 'var(--violet-100)' }}>
              {' · '}{TM_BADGE[lift.tmVerdict]}
            </span>
          )}
        </TrainingMaxEdit>

        {/* A lift that will not move says which session is holding it and offers
            to take it. Silently declining to advance, with the session plainly
            there in the log, reads as a bug. */}
        {lift.lastShort && (
          <div
            className="flex items-center"
            style={{ gap: 8, flexWrap: 'wrap', fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}
          >
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              {shortDate(lift.lastShort.date)} · {lift.lastShort.askedSets
                ? `${lift.lastShort.madeSets} of ${lift.lastShort.askedSets} sets at ${lift.lastShort.askedLb} lb`
                : `lifted ${lift.lastShort.liftedLb} × ${lift.lastShort.reps}, asked ${lift.lastShort.askedLb} × ${lift.lastShort.askedReps}`}
            </span>
            <button
              onClick={() => onCountAnyway(lift.exerciseId, lift.lastShort!.date)}
              style={{
                padding: '6px 12px', borderRadius: 'var(--r-pill)',
                border: '1px solid rgb(var(--accent-soft-rgb) / 0.45)',
                color: 'var(--ink-2)',
              }}
            >
              Count it anyway
            </button>
          </div>
        )}
        {children}
      </Fold>
    </div>
  )
}
