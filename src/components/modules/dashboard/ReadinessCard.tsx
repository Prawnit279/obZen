import { Edit2, Plus } from 'lucide-react'
import type { CheckIn } from '@/db/dexie'
import type { CoachTip } from '@/lib/coach'
import type { TmEdit } from '@/lib/liftWave'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { TopTips } from '@/components/modules/workout/progress/TopTips'

interface Props {
  checkIn: CheckIn | undefined
  tips: CoachTip[]
  onCheckIn: () => void
  onSetTrainingMax: (edit: TmEdit) => void
}

/** How you are today, and the one thing most worth knowing about it. */
export function ReadinessCard({ checkIn, tips, onCheckIn, onSetTrainingMax }: Props) {
  return (
    <Card>
      <CardHeader
        label="Readiness"
        action={checkIn && (
          <button onClick={onCheckIn} aria-label="Edit check-in" style={{ padding: 10, margin: -10, color: 'var(--ink-dim)' }}>
            <Edit2 size={14} />
          </button>
        )}
      />

      {checkIn ? (
        <dl className="grid grid-cols-4 gap-2">
          {[
            ['Mood', checkIn.mood],
            ['Energy', checkIn.energy],
            ['Soreness', checkIn.soreness],
            ['Forearm', checkIn.forearmFatigue ? 'Tired' : 'Fine'],
          ].map(([name, value]) => (
            <div key={name} className="flex flex-col-reverse items-center">
              <dt style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>{name}</dt>
              <dd className="capitalize" style={{ fontSize: 'var(--text-lg)', fontWeight: 600, color: 'var(--ink)' }}>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <Button fullWidth onClick={onCheckIn} className="flex items-center justify-center gap-2">
          <Plus size={14} aria-hidden /> Log today's check-in
        </Button>
      )}

      {tips.length > 0 && (
        <div style={{ paddingTop: 13, borderTop: '1px solid var(--hairline-soft)' }}>
          <TopTips tips={tips} onSetTrainingMax={onSetTrainingMax} />
        </div>
      )}
    </Card>
  )
}
