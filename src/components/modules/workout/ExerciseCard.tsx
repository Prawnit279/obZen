import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, History, Zap, Trash2, BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Fold } from '@/components/ui/Fold'
import type { Circuit, ExerciseSessionState, LoggedSet } from '@/db/dexie'
import type { ProgramExercise } from '@/data/obzen-program'
import { PULL_HEAVY_EXERCISES, FOREARM_LOAD_EXERCISES } from '@/data/obzen-program'
import { ExerciseHistory } from './ExerciseHistory'
import { SetLogger } from './SetLogger'
import { ExerciseDetailSheet } from './ExerciseDetailSheet'
import type { BbbSets } from './SetLogger'
import type { LiftPrescription } from '@/lib/block'
import { platesLabel } from '@/lib/barWeight'
import { displayLb, kgToLb, realSets } from '@/lib/progress'
import type { ProgressionSuggestion } from '@/lib/progress'

// ---------------------------------------------------------------------------
// Status-based style maps
// ---------------------------------------------------------------------------

const STATUS_CARD_STYLE: Record<ExerciseSessionState['status'], React.CSSProperties> = {
  pending: { borderColor: 'var(--hairline)', background: 'var(--card)' },
  complete: { borderColor: 'var(--complete-border)', background: 'var(--complete-bg)', borderLeftWidth: 2, borderLeftColor: 'var(--complete-border)' },
  skipped: { borderColor: 'var(--skip-border)', background: 'var(--skip-bg)', borderLeftWidth: 2, borderLeftColor: 'var(--skip-border)', opacity: 0.7 },
}

// ---------------------------------------------------------------------------

interface Props {
  /** Only one exercise is open at a time; the list decides which. */
  open: boolean
  onToggle: () => void
  exerciseState: ExerciseSessionState
  programExercise?: ProgramExercise
  forearmFatigue: boolean
  onStatusChange: (status: ExerciseSessionState['status']) => void
  onAddSet: (set: LoggedSet) => void
  onUpdateSet: (index: number, set: LoggedSet) => void
  onRemoveSet: (index: number) => void
  /** Drop this exercise from the day entirely. */
  onRemoveExercise: () => void
  /** Replace this exercise with one of its listed alternatives. */
  onSwapExercise?: (toName: string) => void
  /** Exercise ids already on this day, so the sheet can rule out no-op swaps. */
  presentExerciseIds?: string[]
  /** Add-load suggestion when the plan's progression rule is met. */
  progression?: ProgressionSuggestion
  /** The circuit this exercise sits in, when it sits in one. */
  circuit?: Circuit | null
  /** Boring But Big on this lift, when it was added to the day. */
  bbb?: BbbSets | null
  /** What was done last time, which says more than the template's old target. */
  lastTime?: string
  /** What the running plan asks of this lift today. */
  plan?: LiftPrescription
}

export function ExerciseCard({
  open,
  onToggle,
  exerciseState,
  circuit,
  programExercise,
  forearmFatigue,
  onStatusChange,
  onAddSet,
  onUpdateSet,
  onRemoveSet,
  onRemoveExercise,
  onSwapExercise,
  presentExerciseIds,
  progression,
  bbb,
  lastTime,
  plan,
}: Props) {
  const [showHistory, setShowHistory] = useState(false)
  const [showDetail, setShowDetail] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: exerciseState.exerciseId,
  })

  const displayName = exerciseState.name
    ?? programExercise?.name
    ?? exerciseState.exerciseId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  const muscle = exerciseState.muscle ?? programExercise?.muscle ?? ''
  // The plan's own sets replace the template's older target.
  const target = plan ? '' : lastTime ?? exerciseState.target ?? ''
  const cue = exerciseState.cue ?? programExercise?.cue
  const coached = exerciseState.coached ?? programExercise?.coached

  const isPullHeavy = PULL_HEAVY_EXERCISES.includes(displayName)
  const isForearmLoad = FOREARM_LOAD_EXERCISES.includes(displayName)
  const hasWarning = forearmFatigue && (isPullHeavy || isForearmLoad)

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    ...(isDragging ? { borderColor: 'var(--border-strong)', scale: '1.02', zIndex: 50, position: 'relative' } : {}),
  }

  const { status } = exerciseState
  // The box below takes plates, so a total on its own would be typed in wrong.
  const nextPlates = progression && platesLabel(exerciseState.exerciseId, Math.round(kgToLb(progression.nextKg)))
  const setCount = realSets(exerciseState).length

  return (
    <div
      ref={setNodeRef}
      style={{ borderRadius: 'var(--r-card)', ...style, ...STATUS_CARD_STYLE[status] }}
      className="border overflow-hidden transition-colors"
    >
      <div className="flex">
        <button
          className="shrink-0 flex justify-center cursor-grab active:cursor-grabbing touch-none"
          style={{ width: 28, height: 52, alignItems: 'center', color: 'var(--ink-ghost)' }}
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder ${displayName}`}
        >
          <GripVertical size={14} aria-hidden />
        </button>

        <div className="flex-1 min-w-0" style={{ paddingRight: 14 }}>
          {/* Closed exercises stay on the page, so numbers typed and not yet
              saved survive a look at another one. */}
          <Fold
            open={open}
            onToggle={onToggle}
            printable
            padY={14}
            title={
              <span
                className={cn('block', !open && 'truncate', status === 'complete' && 'line-through')}
                style={{
                  fontSize: open ? 'var(--text-2xl)' : 'var(--text-xl)', fontWeight: open ? 700 : 500, lineHeight: 1.25,
                  color: status === 'pending' ? 'var(--ink)' : 'var(--ink-dim)',
                }}
              >
                {displayName}
              </span>
            }
            summary={status === 'skipped' ? 'skipped' : `${setCount} ${setCount === 1 ? 'set' : 'sets'}`}
          >
            <div>
              {(exerciseState.addedFrom || coached || hasWarning) && (
                <div className="flex items-center gap-2 flex-wrap">
                  {exerciseState.addedFrom && (
                    <span className="uppercase" style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.08em', color: 'var(--ink-faint)' }}>
                      +{exerciseState.addedFrom}
                    </span>
                  )}
                  {coached && (
                    <span
                      className="uppercase"
                      style={{
                        fontSize: 'var(--text-sm)', letterSpacing: '0.08em', padding: '2px 8px',
                        borderRadius: 'var(--r-pill)', border: '1px solid var(--hairline)',
                        color: 'var(--ink-dim)',
                      }}
                    >
                      Pronit coaches
                    </span>
                  )}
                  {hasWarning && (
                    <span
                      className="flex items-center gap-1 uppercase"
                      style={{
                        fontSize: 'var(--text-sm)', letterSpacing: '0.08em', padding: '2px 8px',
                        borderRadius: 'var(--r-pill)',
                        color: 'var(--violet-100)', border: '1px solid rgb(var(--accent-soft-rgb) / 0.35)',
                      }}
                    >
                      <Zap size={12} />
                      Drummer
                    </span>
                  )}
                </div>
              )}

              {/* Prescription / muscle label */}
              {(target || muscle) && (
                <div className="uppercase" style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.08em', color: 'var(--ink-dim)', marginTop: 4 }}>
                  {target}
                  {muscle && <span className="ml-2 normal-case capitalize">{muscle}</span>}
                </div>
              )}

              {/* Add-load suggestion, once the plan's rule is met */}
              {progression && status !== 'skipped' && (
                <div
                  className="inline-block"
                  style={{
                    marginTop: 8, padding: '3px 10px', borderRadius: 'var(--r-pill)',
                    fontSize: 'var(--text-sm)', color: 'var(--complete-text)',
                    border: '1px solid var(--complete-border)',
                  }}
                >
                  Try {displayLb(progression.nextKg)} lb today{nextPlates && ` (${nextPlates})`} — you hit the top of the range twice at{' '}
                  {displayLb(progression.currentKg)} lb
                </div>
              )}

              {/* Coaching cue from the plan */}
              {cue && status !== 'skipped' && (
                <p
                  style={{
                    fontSize: 'var(--text-base)', lineHeight: 1.5, marginTop: 8, paddingLeft: 10,
                    color: 'var(--ink-dim)', borderLeft: '2px solid rgb(var(--accent-soft-rgb) / 0.35)',
                  }}
                >
                  {cue}
                </p>
              )}
            </div>

            {/* Set logger (hidden when skipped) */}
            {status !== 'skipped' && (
              // Reaches back under the drag handle: the row needs the width.
              <div style={{ marginLeft: -14 }}>
                <SetLogger
                  circuit={circuit}
                  bbb={bbb}
                  plan={plan}
                  exerciseId={exerciseState.exerciseId}
                  sets={exerciseState.sets}
                  onAddSet={onAddSet}
                  onUpdateSet={onUpdateSet}
                  onRemoveSet={onRemoveSet}
                />
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              {status === 'pending' && (
                <>
                  <button
                    onClick={() => onStatusChange('complete')}
                    className="uppercase transition-opacity hover:opacity-70"
                    style={{
                      padding: '6px 12px', borderRadius: 'var(--r-control)',
                      fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.08em',
                      border: '1px solid var(--complete-border)', color: 'var(--complete-text)',
                    }}
                    aria-label={`Complete ${displayName}`}
                  >
                    Complete
                  </button>
                  <button
                    onClick={() => onStatusChange('skipped')}
                    className="uppercase transition-opacity hover:opacity-70"
                    style={{
                      padding: '7px 14px', borderRadius: 'var(--r-control)',
                      fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.08em',
                      border: '1px solid var(--skip-border)', color: 'var(--skip-text)',
                    }}
                    aria-label={`Skip ${displayName}`}
                  >
                    Skip
                  </button>
                </>
              )}
              {(status === 'complete' || status === 'skipped') && (
                <button
                  onClick={() => onStatusChange('pending')}
                  className="uppercase transition-opacity hover:opacity-70"
                  style={{
                    padding: '6px 12px', borderRadius: 'var(--r-control)',
                    fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.08em',
                    border: '1px solid var(--hairline)', color: 'var(--ink-dim)',
                  }}
                  aria-label={`Undo ${displayName}`}
                >
                  Undo
                </button>
              )}
              <span className="ml-auto flex items-center" style={{ color: 'var(--ink-faint)' }}>
                <button
                  onClick={() => setShowDetail(true)}
                  className="p-2.5 transition-opacity hover:opacity-70"
                  aria-label={`How to perform ${displayName}`}
                  title="How to perform it · muscles worked · swaps"
                >
                  <BookOpen size={16} />
                </button>
                <button
                  onClick={() => setShowHistory(h => !h)}
                  aria-expanded={showHistory}
                  className="p-2.5 transition-opacity hover:opacity-70"
                  aria-label={showHistory ? 'Hide history' : 'Show history'}
                >
                  <History size={16} />
                </button>
                <button
                  onClick={() => setConfirmRemove(true)}
                  className="p-2.5 transition-opacity hover:opacity-70"
                  aria-label={`Remove ${displayName} from this day`}
                >
                  <Trash2 size={16} />
                </button>
              </span>
            </div>

            {/* Remove confirmation */}
            {confirmRemove && (
              <div
                className="space-y-2"
                style={{
                  marginTop: 10, padding: 12, borderRadius: 'var(--r-inset)',
                  border: '1px solid var(--skip-border)', background: 'var(--skip-bg)',
                }}
              >
                <p style={{ fontSize: 'var(--text-base)', color: 'var(--ink-2)' }}>
                  Remove {displayName} from this day?
                  {exerciseState.sets.length > 0 && (
                    <span style={{ color: 'var(--skip-text)' }}>
                      {' '}{exerciseState.sets.length} logged{' '}
                      {exerciseState.sets.length === 1 ? 'set' : 'sets'} will be lost.
                    </span>
                  )}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmRemove(false)}
                    className="uppercase transition-opacity hover:opacity-70"
                    style={{
                      padding: '7px 14px', borderRadius: 'var(--r-control)',
                      fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.08em',
                      border: '1px solid var(--hairline)', color: 'var(--ink-dim)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={onRemoveExercise}
                    className="uppercase transition-opacity hover:opacity-70"
                    style={{
                      padding: '7px 14px', borderRadius: 'var(--r-control)',
                      fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.08em',
                      border: '1px solid var(--skip-border)', color: 'var(--skip-text)',
                    }}
                    aria-label={`Confirm remove ${displayName}`}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            {/* History drawer */}
            {showHistory && (
              <ExerciseHistory
                exerciseId={exerciseState.exerciseId}
                exerciseName={displayName}
              />
            )}
          </Fold>
        </div>
      </div>

      {/* Form, muscles worked and swap options */}
      {showDetail && (
        <ExerciseDetailSheet
          exerciseId={exerciseState.exerciseId}
          name={displayName}
          muscle={muscle}
          target={target}
          cue={cue}
          loggedSetCount={exerciseState.sets.length}
          presentExerciseIds={presentExerciseIds}
          onSwap={onSwapExercise && (toName => {
            onSwapExercise(toName)
            setShowDetail(false)
          })}
          onClose={() => setShowDetail(false)}
        />
      )}
    </div>
  )
}
