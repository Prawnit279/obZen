import { useState } from 'react'
import { Fold } from '@/components/ui/Fold'
import { Sheet } from '@/components/ui/Sheet'
import { SegmentedPill } from '@/components/ui/SegmentedPill'
import { guideFor, coreDetailFor, MUSCLE_LABEL } from '@/data/exercise-guides'
import { figureFor, isDrawnAllRound } from '@/data/exercise-figures'
import { libraryFor, toExerciseId } from '@/data/obzen-program'
import { FigurePlayer } from './FigurePlayer'
import { SwapRows } from './SwapRows'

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

type View = 'side' | 'front' | 'back'
const VIEWS: { value: View; label: string }[] = [
  { value: 'side', label: 'Side' }, { value: 'front', label: 'Front' }, { value: 'back', label: 'Back' },
]

function Figure({ figure, name }: { figure: string; name: string }) {
  const [view, setView] = useState<View>('side')
  return (
    <div className="space-y-2 max-w-sm mx-auto">
      <FigurePlayer
        figure={figure}
        src={`${import.meta.env.BASE_URL}figures/${figure}${view === 'side' ? '' : `-${view}`}.avif`}
        alt={`${name}, with the muscles it works coloured in${view === 'side' ? '' : `, from the ${view}`}`}
      />
      {isDrawnAllRound(figure) && <SegmentedPill options={VIEWS} value={view} onChange={setView} label="View" grow />}
    </div>
  )
}

/** Swaps on show; the rest wait behind "More swaps". */
const TOP_SWAPS = 3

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
  const figure = figureFor(exerciseId)

  const swapRow = { loggedSetCount, presentExerciseIds, onSwap }

  return (
    <Sheet title={name} subtitle={target} onClose={onClose} noPadding>
      <div className="p-4 space-y-5">
          {figure && (
            <Figure key={figure} figure={figure} name={name} />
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
              {detail.mistakes.map(m => (
                <div key={m.wrong} style={{ borderTop: '1px solid var(--hairline-soft)' }}>
                  <Fold title={<span className="text-[length:var(--text-base)] leading-snug" style={{ color: 'var(--ink)' }}>{m.wrong}</span>}>
                    <p className="flex gap-2 text-[length:var(--text-base)] leading-snug" style={{ color: 'var(--ink-dim)' }}>
                      <span className="shrink-0" style={{ color: 'var(--complete-text)' }} aria-hidden>✓</span>
                      {m.fix}
                    </p>
                  </Fold>
                </div>
              ))}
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
              <SwapRows names={swaps.slice(0, TOP_SWAPS)} {...swapRow} />
              {swaps.length > TOP_SWAPS && (
                <Fold title={<span className="text-[length:var(--text-base)]" style={{ color: 'var(--ink-dim)' }}>More swaps</span>} summary={swaps.length - TOP_SWAPS}>
                  <SwapRows names={swaps.slice(TOP_SWAPS)} {...swapRow} />
                </Fold>
              )}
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
