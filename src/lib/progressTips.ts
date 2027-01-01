/** Advice read from the training log: lifts that stopped, next training max, a lighter week. */
import type { CheckIn, WorkoutDaySession } from '@/db/dexie'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { CoachTip, SoreArea } from '@/lib/coach'
import { soreFor } from '@/lib/coach'
import type { LiftPrescription, WeekPrescription } from '@/lib/block'
import type { LiftSignal } from '@/lib/progressTrends'
import { deloadAdvice, liftSignals } from '@/lib/progressTrends'
import type { TmAdvice, TmVerdict } from '@/lib/amrap'
import { tmAdvice } from '@/lib/amrap'
import { bestCurrentE1RM, displayLb, kgToLb, topSet } from '@/lib/progress'
import { roundTo5, trainingMax } from '@/lib/strengthTools'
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

/**
 * A number set by hand that is more than the lift has ever shown. One the plan
 * stepped up to itself is not questioned: the test every three cycles does that.
 */
function tooHighTip(lift: LiftPrescription, sessions: WorkoutDaySession[]): CoachTip | null {
  const bestLb = kgToLb(bestCurrentE1RM(sessions, lift.exerciseId))
  if (lift.tmVerdict !== null || bestLb <= 0 || lift.trainingMaxLb <= roundTo5(bestLb)) return null
  const max = lift.maxLabel.toLowerCase()
  const lb = lift.maxLabel === 'Training max' ? trainingMax(bestLb) : roundTo5(bestLb)
  return {
    id: `tm-high-${lift.exerciseId}`, tone: 'watch',
    headline: `Your ${lift.name} ${max} is more than you have lifted.`,
    action: `Lower it to ${lb} lb before your next session.`,
    basis: `It is set to ${lift.trainingMaxLb} lb. Your best sets point to a one-rep max of about ${Math.round(bestLb)} lb.`,
    setTm: { exerciseId: lift.exerciseId, lb, after: lift.lastTrained },
  }
}

/** With no plan, `next` is the one number given: the lift's own tip is then left out. */
function stallTip(
  { exerciseId, name, stall }: LiftSignal, planned: boolean, reasons: string[], next: TmAdvice | undefined
): CoachTip | null {
  if (!stall?.stalled) return null
  return {
    id: `stall-${exerciseId}`, tone: 'watch',
    headline: `${name} has not moved in ${Math.round(stall.weeksSincePeak)} weeks.`,
    action: planned
      ? 'Your plan sets its next weights, so keep following it.'
      : next ? `Next training max: ${next.nextTmLb} lb.` : 'Keep the weight where it is for now.',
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
  prescription?: WeekPrescription | null
}): CoachTip[] {
  const { sessions, liftIds, bodyweightKg, block, sore, checkIns = [], prescription } = input
  const signals = liftSignals(sessions, liftIds, bodyweightKg)
  const deload = deloadAdvice(signals)
  // The block sets the training max of the lifts it runs. A second number would argue with it.
  const planned = (id: string) => (block?.trainingMaxLb[id] ?? 0) > 0
  const tooHigh = (prescription?.status === 'ready' ? prescription.lifts : [])
    .map(l => tooHighTip(l, sessions))
    .filter(t => t !== null)
  const nextTm = tmAdvice(sessions, liftIds)
    .filter(a => !planned(a.exerciseId))
    // Never a nudge to add weight to something sore.
    .filter(a => a.verdict !== 'advance' || soreFor(a.exerciseId, sore).length === 0)
  const isStalled = (id: string) => signals.some(s => s.exerciseId === id && s.stall?.stalled)

  return [
    ...tooHigh,
    deload.recommend ? {
      id: 'deload', tone: 'watch' as const,
      headline: 'Worth a lighter week.',
      action: 'Take the weights down for a week, then carry on.',
      basis: `${deload.reasons.join('. ')}.`,
    } : null,
    ...signals
      // "Keep following the plan" would argue with being told its number is wrong.
      .filter(s => !tooHigh.some(t => t.setTm?.exerciseId === s.exerciseId))
      .map(s => stallTip(
        s, planned(s.exerciseId), stallReasons(s.exerciseId, sessions, checkIns),
        nextTm.find(a => a.exerciseId === s.exerciseId)
      )),
    ...nextTm.filter(a => !isStalled(a.exerciseId)).map(nextTmTip),
  ].filter((t): t is CoachTip => t !== null)
}
