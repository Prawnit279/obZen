/** Advice read from the training log: lifts that stopped, next training max, a lighter week. */
import type { CheckIn, WorkoutDaySession } from '@/db/dexie'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { CoachTip, SoreArea } from '@/lib/coach'
import { soreFor } from '@/lib/coach'
import type { LiftSignal } from '@/lib/progressTrends'
import { deloadAdvice, liftSignals } from '@/lib/progressTrends'
import type { TmAdvice, TmVerdict } from '@/lib/amrap'
import { tmAdvice } from '@/lib/amrap'
import { displayLb, topSet } from '@/lib/progress'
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

/** Chosen by the lifter, not taken from a programme: when their own ratings explain a stall. */
const HARD_EFFORT = 9
const HARD_SESSIONS = 3
const LOW_RATING = 2
const LOW_CHECK_INS = 3

/** What the lifter's own ratings say about a stall. Nothing, where they rated too little to tell. */
function stallReasons(exerciseId: string, sessions: WorkoutDaySession[], checkIns: CheckIn[]): string[] {
  const tops = [...sessions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(s => s.exercises.filter(e => e.exerciseId === exerciseId).map(topSet))
    .filter(s => s !== undefined)
    .slice(0, HARD_SESSIONS)
  const isHard = tops.length === HARD_SESSIONS && tops.every(s => (s.effort ?? 0) >= HARD_EFFORT)
  const low = checkIns.filter(c => c.energy <= LOW_RATING || (c.sleep ?? 5) <= LOW_RATING).length
  return [
    isHard && `Your last three top sets were all effort ${HARD_EFFORT} or 10.`,
    low >= LOW_CHECK_INS && `You rated sleep or energy low on ${low} check-ins in the last week.`,
  ].filter(r => r !== false)
}

function stallTip({ exerciseId, name, stall }: LiftSignal, planned: boolean, reasons: string[]): CoachTip | null {
  if (!stall?.stalled) return null
  return {
    id: `stall-${exerciseId}`, tone: 'watch',
    headline: `${name} has not moved in ${Math.round(stall.weeksSincePeak)} weeks.`,
    action: planned
      ? 'Your plan sets its next weights, so keep following it.'
      : `Consider resetting the training max to ${displayLb(stall.resetToKg)} lb.`,
    basis: [`Best ${displayLb(stall.peakKg)} lb on ${stall.peakDate}.`, ...reasons].join(' '),
  }
}

export function progressTips(input: {
  sessions: WorkoutDaySession[]
  liftIds: string[]
  bodyweightKg: number
  block: ActiveBlock | null
  sore: SoreArea[]
  /** The last week's. */
  checkIns?: CheckIn[]
}): CoachTip[] {
  const { sessions, liftIds, bodyweightKg, block, sore, checkIns = [] } = input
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
    ...signals.map(s => stallTip(s, planned(s.exerciseId), stallReasons(s.exerciseId, sessions, checkIns))),
    ...tmAdvice(sessions, liftIds)
      .filter(a => !planned(a.exerciseId))
      // Never a nudge to add weight to something sore.
      .filter(a => a.verdict !== 'advance' || soreFor(a.exerciseId, sore).length === 0)
      .map(nextTmTip),
  ].filter((t): t is CoachTip => t !== null)
}
