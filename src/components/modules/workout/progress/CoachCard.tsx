import type { CoachTip, SoreArea } from '@/lib/coach'
import { SORE_AREAS } from '@/lib/coach'
import type { TmEdit } from '@/lib/liftWave'
import { CollapsibleCard } from '@/components/ui/CollapsibleCard'
import { TopTips } from './TopTips'

interface Props {
  tips: CoachTip[]
  sore: SoreArea[]
  onSoreChange: (sore: SoreArea[]) => void
  onSetTrainingMax: (edit: TmEdit) => void
  /** Start as one row, where the coach is not what the screen is for. */
  folded?: boolean
}

/** The coach's advice, and the sore areas it works around. */
export function CoachCard({ tips, sore, onSoreChange, onSetTrainingMax, folded }: Props) {
  return (
    <CollapsibleCard
      label="Coach" defaultOpen={!folded}
      summary={tips.length > 0 ? `${tips.length} ${tips.length === 1 ? 'tip' : 'tips'}` : 'nothing to change'}
    >
      {tips.length > 0 ? (
        <TopTips tips={tips} onSetTrainingMax={onSetTrainingMax} />
      ) : (
        <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
          Nothing to change. Keep following the plan.
        </p>
      )}

      <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--hairline-soft)' }}>
        <div id="sore-label" style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', marginBottom: 8 }}>
          Anything sore? The coach works around it.
        </div>
        <div role="group" aria-labelledby="sore-label" className="flex flex-wrap" style={{ gap: 6 }}>
          {SORE_AREAS.map(({ id, label }) => {
            const on = sore.includes(id)
            return (
              <button
                key={id}
                aria-pressed={on}
                onClick={() => onSoreChange(on ? sore.filter(x => x !== id) : [...sore, id])}
                className="transition-colors"
                style={{
                  padding: '6px 12px', borderRadius: 'var(--r-pill)', fontSize: 'var(--text-md)',
                  border: `1px solid ${on ? 'rgb(var(--accent-soft-rgb) / 0.45)' : 'var(--hairline)'}`,
                  background: on ? 'rgb(var(--accent-rgb) / 0.14)' : 'transparent',
                  color: on ? 'var(--ink)' : 'var(--ink-dim)',
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>
    </CollapsibleCard>
  )
}
