import type { CoachTip } from '@/lib/coach'
import type { TmEdit } from '@/lib/liftWave'
import { Button } from '@/components/ui/Button'
import { Fold } from '@/components/ui/Fold'
import { TipList } from './GuidanceCard'

/** The most important tip, with the rest one tap away. */
export function TopTips({ tips, onSetTrainingMax }: {
  tips: CoachTip[]
  onSetTrainingMax: (edit: TmEdit) => void
}) {
  const accept = ({ setTm }: CoachTip) => setTm && (
    <Button size="sm" style={{ marginTop: 8 }} onClick={() => onSetTrainingMax(setTm)}>
      Set it to {setTm.lb} lb
    </Button>
  )
  const more = tips.length - 1
  return (
    <div>
      <TipList tips={tips.slice(0, 1)} action={accept} />
      {more > 0 && (
        <Fold title={<span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>{more} more {more === 1 ? 'tip' : 'tips'}</span>}>
          <TipList tips={tips.slice(1)} action={accept} />
        </Fold>
      )}
    </div>
  )
}
