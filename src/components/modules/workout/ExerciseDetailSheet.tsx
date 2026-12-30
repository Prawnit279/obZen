import { useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Repeat } from 'lucide-react'
import { guideFor, coreDetailFor, MUSCLE_LABEL } from '@/data/exercise-guides'
import { libraryFor, toExerciseId } from '@/data/obzen-program'
import { useReducedMotion } from '@/hooks/useReducedMotion'

/** Exercise id to its drawing in `public/figures`, made by `scripts/figure-render`. */
const FIGURES: Record<string, string> = {
  'barbell-row': 'barbell-row',
  'barbell-squat': 'barbell-squat',
  'barbell-back-squat': 'barbell-squat',
  'deadlift': 'deadlift',
  'bench-press': 'bench-press',
}

interface Props {
  exerciseId: string
  name: string
  muscle?: string
  target?: string
  cue?: string
  /** Sets already logged against this exercise — swapping would discard them. */
  loggedSetCount?: number
  /** Exercise ids already on this day; swapping to one of these would be a no-op. */
  presentExerciseIds?: string[]
  /** Swap the exercise for one of its listed alternatives. */
  onSwap?: (toName: string) => void
  onClose: () => void
}

function Legend({ colour, label, muscles }: { colour?: string; label: string; muscles: string[] }) {
  if (muscles.length === 0) return null
  return (
    <div className="flex items-start gap-2">
      {colour && <span className="w-3 h-3 rounded-[var(--r-control)] mt-0.5 shrink-0" style={{ background: colour }} />}
      <div>
        <div className="text-[length:var(--text-xs)] uppercase tracking-widest" style={{ color: 'var(--ink-faint)' }}>{label}</div>
        <div className="text-[length:var(--text-base)]" style={{ color: 'var(--ink)' }}>{muscles.join(' · ')}</div>
      </div>
    </div>
  )
}

/**
 * What an exercise works and how to do it — opened by tapping an exercise.
 * Swap options come from the movement's own plan entry, so alternatives are
 * the ones actually prescribed rather than a generic substitution list.
 */
export function ExerciseDetailSheet({
  exerciseId, name, muscle, target, cue,
  loggedSetCount = 0, presentExerciseIds = [], onSwap, onClose,
}: Props) {
  const guide = guideFor(exerciseId, muscle)
  const swaps = libraryFor(exerciseId)?.swaps ?? []
  const detail = coreDetailFor(exerciseId)
  const reducedMotion = useReducedMotion()
  const figure = FIGURES[exerciseId]

  // Swapping replaces the slot outright, so anything already logged is lost.
  // Mirrors the confirm the remove button has used all along.
  const [pendingSwap, setPendingSwap] = useState<string | null>(null)

  const requestSwap = (swapName: string) => {
    if (loggedSetCount > 0) {
      setPendingSwap(swapName)
      return
    }
    onSwap?.(swapName)
  }

  return (
    <Sheet title={name} subtitle={target} onClose={onClose} noPadding>
      <div className="p-4 space-y-5">
          {figure && (
            <img
              src={`${import.meta.env.BASE_URL}figures/${figure}${reducedMotion ? '-still' : ''}.webp`}
              alt={`${name}, with the muscles it works coloured in`}
              width={640} height={640} className="w-full max-w-sm mx-auto h-auto"
            />
          )}

          {/* What it works */}
          {guide && (
            <section className="space-y-2">
              <Legend
                colour={figure ? 'var(--muscle-primary)' : undefined} label="Primary"
                muscles={guide.primary.map(m => MUSCLE_LABEL[m])}
              />
              <Legend
                colour={figure ? 'var(--muscle-secondary)' : undefined} label="Also works"
                muscles={(guide.secondary ?? []).map(m => MUSCLE_LABEL[m])}
              />
            </section>
          )}

          {/* Setting up, before the first rep */}
          {detail?.setup && (
            <section>
              <h3 className="text-[length:var(--text-sm)] uppercase tracking-widest mb-2" style={{ color: 'var(--ink-dim)' }}>
                Setting up
              </h3>
              <ul className="space-y-1.5">
                {detail.setup.map((line, i) => (
                  <li key={i} className="text-[length:var(--text-lg)] leading-snug pl-3" style={{ color: 'var(--ink)', borderLeft: '2px solid var(--border)' }}>
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* How to do it */}
          {guide && guide.steps.length > 0 && (
            <section>
              <h3 className="text-[length:var(--text-sm)] uppercase tracking-widest mb-2" style={{ color: 'var(--ink-dim)' }}>
                How to perform it
              </h3>
              <ol className="space-y-2">
                {guide.steps.map((step, i) => (
                  <li key={i} className="flex gap-3 text-[length:var(--text-lg)] leading-snug" style={{ color: 'var(--ink)' }}>
                    <span className="tabular-nums shrink-0" style={{ color: 'var(--ink-faint)' }}>{i + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {cue && (
            <p
              className="text-[length:var(--text-base)] leading-snug pl-3"
              style={{ color: 'var(--ink-dim)', borderLeft: '2px solid var(--border-strong)' }}
            >
              {cue}
            </p>
          )}

          {/* Common faults and their fixes */}
          {detail?.mistakes && (
            <section>
              <h3 className="text-[length:var(--text-sm)] uppercase tracking-widest mb-2" style={{ color: 'var(--ink-dim)' }}>
                Common mistakes
              </h3>
              <div className="space-y-2.5">
                {detail.mistakes.map((m, i) => (
                  <div key={i} className="rounded-[var(--r-control)] p-3" style={{ background: 'var(--elevated)' }}>
                    <div className="flex gap-2 text-[length:var(--text-base)] leading-snug">
                      <span className="shrink-0" style={{ color: 'var(--skip-text)' }}>✕</span>
                      <span style={{ color: 'var(--ink-dim)' }}>{m.wrong}</span>
                    </div>
                    <div className="flex gap-2 text-[length:var(--text-base)] leading-snug mt-1">
                      <span className="shrink-0" style={{ color: 'var(--complete-text)' }}>✓</span>
                      <span style={{ color: 'var(--ink)' }}>{m.fix}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* What a good set looks like */}
          {detail?.cues && (
            <section>
              <h3 className="text-[length:var(--text-sm)] uppercase tracking-widest mb-2" style={{ color: 'var(--ink-dim)' }}>
                You did it right if
              </h3>
              <ul className="space-y-1">
                {detail.cues.map((c, i) => (
                  <li key={i} className="flex gap-2 text-[length:var(--text-lg)] leading-snug" style={{ color: 'var(--ink)' }}>
                    <span className="shrink-0" style={{ color: 'var(--complete-text)' }}>·</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Swap options straight from the plan */}
          {swaps.length > 0 && (
            <section>
              <h3 className="text-[length:var(--text-sm)] uppercase tracking-widest mb-2" style={{ color: 'var(--ink-dim)' }}>
                Swap for
              </h3>
              <div className="space-y-1.5">
                {swaps.map(swapName => {
                  const alreadyOnDay = presentExerciseIds.includes(toExerciseId(swapName))
                  const confirming = pendingSwap === swapName

                  if (confirming) {
                    return (
                      <div
                        key={swapName}
                        className="rounded-[var(--r-control)] p-3 space-y-2"
                        style={{ border: '1px solid var(--skip-border)', background: 'rgba(127,29,29,0.08)' }}
                      >
                        <p className="text-[length:var(--text-base)]" style={{ color: 'var(--ink)' }}>
                          Swap to {swapName}?
                          <span style={{ color: 'var(--skip-text)' }}>
                            {' '}Your {loggedSetCount} logged{' '}
                            {loggedSetCount === 1 ? 'set' : 'sets'} will be lost.
                          </span>
                        </p>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setPendingSwap(null)}
                            className="flex-1 py-2 rounded-[var(--r-control)] text-[length:var(--text-md)] uppercase tracking-widest"
                            style={{ border: '1px solid var(--hairline)', color: 'var(--ink-dim)' }}
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => { setPendingSwap(null); onSwap?.(swapName) }}
                            className="flex-1 py-2 rounded-[var(--r-control)] text-[length:var(--text-md)] uppercase tracking-widest"
                            style={{ border: '1px solid var(--skip-border)', color: 'var(--skip-text)' }}
                          >
                            Swap
                          </button>
                        </div>
                      </div>
                    )
                  }

                  return (
                    <button
                      key={swapName}
                      onClick={() => requestSwap(swapName)}
                      disabled={!onSwap || alreadyOnDay}
                      title={alreadyOnDay ? `${swapName} is already on this day` : undefined}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-[var(--r-control)] text-left transition-opacity hover:opacity-75 disabled:opacity-60"
                      style={{ background: 'var(--elevated)', border: '1px solid var(--hairline)' }}
                    >
                      <span className="text-[length:var(--text-lg)]" style={{ color: 'var(--ink)' }}>{swapName}</span>
                      {alreadyOnDay ? (
                        <span className="text-[length:var(--text-xs)] uppercase tracking-widest" style={{ color: 'var(--ink-faint)' }}>
                          already added
                        </span>
                      ) : onSwap ? (
                        <Repeat size={14} style={{ color: 'var(--ink-faint)' }} />
                      ) : null}
                    </button>
                  )
                })}
              </div>
              <p className="text-[length:var(--text-sm)] mt-2" style={{ color: 'var(--ink-faint)' }}>
                Cap it at two swaps per session, so there is still enough repetition to track progress.
              </p>
            </section>
          )}

          {!guide && swaps.length === 0 && (
            <p className="text-[length:var(--text-base)]" style={{ color: 'var(--ink-faint)' }}>
              No guide for this movement yet.
            </p>
          )}
      </div>
    </Sheet>
  )
}

export { toExerciseId }
