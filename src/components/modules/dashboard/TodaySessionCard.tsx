import { useNavigate } from 'react-router-dom'
import type { Coach } from '@/hooks/useCoach'
import { bbbWork } from '@/lib/bbb'
import { todayISO } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { InlineSelect } from '@/components/ui/InlineSelect'
import { LiftSets } from '@/components/modules/workout/progress/LiftSets'

/** The lift to do today and what it asks for, then the way into Train. */
export function TodaySessionCard({ coach }: { coach: Coach }) {
  const navigate = useNavigate()
  const { block, plan, next, pickNext } = coach

  return (
    <Card elevated>
      <CardHeader label="Today's session" />
      {block && next && plan?.status === 'ready' ? (
        <>
          <div>
            <InlineSelect
              label="Lift for today" large
              value={next.exerciseId} onChange={pickNext}
              options={plan.lifts.map(l => ({ value: l.exerciseId, label: l.name }))}
            />
            <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
              {next.maxLabel} {next.trainingMaxLb} lb · {next.isTest ? 'training max test' : next.isDeload ? 'deload' : `week ${next.week}`}
              {next.session && `, session ${next.session.number} of ${next.session.perWeek}`}
            </p>
          </div>
          <LiftSets
            lift={next}
            bbb={bbbWork(next.exerciseId, todayISO(), block.bbb ?? [], plan.supplemental)}
          />
        </>
      ) : (
        <p style={{ fontSize: 'var(--text-lg)', color: 'var(--ink-dim)' }}>Loads the day's workout, ready to log.</p>
      )}
      <Button variant="primary" size="lg" fullWidth onClick={() => navigate(`/workout?start=${next?.exerciseId ?? ''}`)}>
        Start session
      </Button>
    </Card>
  )
}
