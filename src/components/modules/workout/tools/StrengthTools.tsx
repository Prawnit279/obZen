import { COMPETITION_LIFT_IDS } from '@/data/obzen-program'
import { useCoach } from '@/hooks/useCoach'
import { latestTopSet } from '@/lib/workingSet'
import { OneRmCard } from './OneRmCard'
import { WilksDotsCard } from './WilksDotsCard'
import { FiveThreeOneCard } from './FiveThreeOneCard'

/** Calculators that start from your own log. They read it and never change it. */
export function StrengthTools() {
  const { sessions, plan } = useCoach()
  return (
    <div className="space-y-3">
      <OneRmCard last={latestTopSet(sessions ?? [], COMPETITION_LIFT_IDS)} />
      <WilksDotsCard />
      <FiveThreeOneCard lifts={plan?.status === 'ready' && !plan.template ? plan.lifts : []} />
    </div>
  )
}
