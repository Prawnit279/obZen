/** Advice read from the training log: lifts that stopped, next training max, a lighter week. */
import type { WorkoutDaySession } from '@/db/dexie'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { CoachTip, SoreArea } from '@/lib/coach'
import { soreFor } from '@/lib/coach'
import type { LiftSignal } from '@/lib/progressTrends'
import { deloadAdvice, liftSignals } from '@/lib/progressTrends'
import type { TmAdvice, TmVerdict } from '@/lib/amrap'
import { tmAdvice } from '@/lib/amrap'
import { displayLb } from '@/lib/progress'
import { exerciseNameFor } from '@/data/obzen-program'

const NEXT_TM: Record<TmVerdict, { tone: CoachTip['tone']; headline: (name: string) => string }> = {
  advance: { tone: 'suggest', headline: name => `${name} is ready to go up.` },
  hold: { tone: 'suggest', headline: name => `Repeat the weight on ${name}.` },
  reset: { tone: 'watch', headline: name => `Drop ${name} back and build again.` },
}

function nextTmTip({ exerciseId, set, nextTmLb, verdict, reason }: TmAdvice): CoachTip {
  return {
    id: `next-tm-${exerciseId}`, tone: NEXT_TM[verdict].tone,
    headline: NEXT_TM[verdict].headline(exerciseNameFor(exerciseId)),
    action: `Next training max: ${nextTmLb} lb.`,
    basis: `Last all-out set: ${set.weightLb} lb × ${set.reps}. ${reason}`,
  }
}

function stallTip({ exerciseId, name, stall }: LiftSignal, planned: boolean): CoachTip | null {
  if (!stall?.stalled) return null
  return {
    id: `stall-${exerciseId}`, tone: 'watch',
    headline: `${name} has not moved in ${Math.round(stall.weeksSincePeak)} weeks.`,
    action: planned
      ? 'Your plan sets its next weights from your top sets, so keep following it.'
      : `Consider resetting the training max to ${displayLb(stall.resetToKg)} lb.`,
    basis: `Best ${displayLb(stall.peakKg)} lb on ${stall.peakDate}.`,
  }
}

export function progressTips(input: {
  sessions: WorkoutDaySession[]
  liftIds: string[]
  bodyweightKg: number
  block: ActiveBlock | null
  sore: SoreArea[]
}): CoachTip[] {
  const { sessions, liftIds, bodyweightKg, block, sore } = input
  const signals = liftSignals(sessions, liftIds, bodyweightKg)
  const deload = deloadAdvice(signals)
  // The block sets the training max of the lifts it runs. A second number would argue with it.
  const planned = (id: string) => (block?.trainingMaxLb[id] ?? 0) > 0

  return [
    deload.recommend ? {
      id: 'deload', tone: 'watch' as const,
      headline: 'Worth a lighter week.',
      action: 'Take the weights down for a week, then carry on.',
      basis: `${deload.reasons.join('. ')}.`,
    } : null,
    ...signals.map(s => stallTip(s, planned(s.exerciseId))),
    ...tmAdvice(sessions, liftIds)
      .filter(a => !planned(a.exerciseId))
      // Never a nudge to add weight to something sore.
      .filter(a => a.verdict !== 'advance' || soreFor(a.exerciseId, sore).length === 0)
      .map(nextTmTip),
  ].filter((t): t is CoachTip => t !== null)
}
