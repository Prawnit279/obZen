/**
 * Walking one lift through the 5/3/1 wave on what it actually lifted.
 *
 * A count of sessions cannot answer this. Whether a session counted depends on
 * what that week asked for; what that week asked for depends on which week the
 * lift was on; which week it was on depends on how many sessions counted. The
 * circle only opens by going through the log in order, carrying the position
 * and the training max forward — which is what this does.
 *
 * Judging each session against the training max *in force at the time* is the
 * other reason. Reading the log backwards from today's number would re-base
 * every past session every time the training max moved, so a session that was
 * on prescription when it was lifted could later read as short.
 *
 * Nothing here invents a number: the percentages come from `strengthTools` and
 * the between-cycle decision from `lib/amrap.ts`, both of which have their own
 * tests.
 */

import type { Program } from '@/data/programs'
import type { WorkoutDaySession } from '@/db/dexie'
import type { TmVerdict } from '@/lib/amrap'
import { tmAdvice } from '@/lib/amrap'
import { fiveThreeOneWave, roundTo5 } from '@/lib/strengthTools'
import type { WaveWeek } from '@/lib/strengthTools'
import { realSets, loadedWeightLb } from '@/lib/progress'

/**
 * Floating-point slack, not a tolerance.
 *
 * "At or above the prescribed weight" is the rule, with no band beneath it. A
 * set logged in kilos and converted back can land a hair under its own target,
 * and refusing to advance a lift over a millionth of a pound would be a bug
 * wearing a rule's clothes.
 */
const EPSILON_LB = 1e-6

/** A session the lifter accepted despite it falling short. */
export interface AcceptedSession {
  exerciseId: string
  date: string
}

/** One logged working day, and what the wave made of it. */
export interface LiftStep {
  date: string
  /** The week this session was performed at, 1-based. */
  week: number
  cycle: number
  /** What that week asked for, at the training max in force then. */
  askedLb: number
  /** The reps it asked for, as written — '5+', '3+', '1+'. */
  askedReps: string
  /** What the flagged top set actually moved, bar included. */
  liftedLb: number
  counted: boolean
  /** True only when it counted because the lifter accepted it, not on merit. */
  accepted: boolean
}

export interface LiftWalk {
  /** Every flagged day, oldest first, whether or not it counted. */
  steps: LiftStep[]
  /** Sessions that actually moved the lift along. */
  sessionsDone: number
  week: number
  cycle: number
  /** A deload is owed before this week — never something you must log to leave. */
  isDeload: boolean
  trainingMaxLb: number
  /** What the last completed cycle's top set said, where one is on record. */
  tmVerdict: TmVerdict | null
  tmReason: string | null
}

export interface WalkInput {
  program: Program
  startedOn: string
  baseTmLb: number
  exerciseId: string
  sessions: WorkoutDaySession[]
  accepted: AcceptedSession[]
}

/** A day this lift was trained, and the flagged top set if there was one. */
interface TrainedDay {
  date: string
  /** Undefined when nothing was flagged: a deload or accessory work. */
  topLb: number | undefined
}

/**
 * How many weeks of a cycle are actually worked.
 *
 * The deload is not one of them: it prescribes no top set, so it is not a
 * position the walk can transit, and a lifter who skips it — as 5/3/1 allows —
 * must not be left waiting to log something they never meant to do.
 */
export function workingWeeksIn(program: Program): number {
  const scheduled = program.deloadWeek >= 1 && program.deloadWeek <= program.cycleWeeks
  return program.cycleWeeks - (scheduled ? 1 : 0)
}

/** The 5/3/1 wave week for a position in a cycle. */
function waveWeekFor(week: number): WaveWeek {
  return Math.min(3, Math.max(1, week)) as WaveWeek
}

/** Every day this lift was trained under the block, oldest first, one per date. */
function trainedDays(
  sessions: WorkoutDaySession[],
  startedOn: string,
  exerciseId: string
): TrainedDay[] {
  const byDate = new Map<string, number | undefined>()
  for (const s of sessions) {
    // Lexicographic on ISO dates, which is chronological.
    if (s.date < startedOn) continue
    const sets = s.exercises.filter(e => e.exerciseId === exerciseId).flatMap(realSets)
    if (sets.length === 0) continue
    // The heaviest flagged set, as `lib/amrap.ts` reads a day's top set.
    const top = sets
      .filter(x => x.isAmrap === true)
      .reduce<number | undefined>((best, x) => {
        const lb = loadedWeightLb(exerciseId, x)
        return best === undefined || lb > best ? lb : best
      }, undefined)
    const seen = byDate.get(s.date)
    byDate.set(s.date, top === undefined ? seen : Math.max(seen ?? 0, top))
  }
  return [...byDate]
    .map(([date, topLb]) => ({ date, topLb }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Where a lift stands, and how it got there.
 *
 * A flagged day advances the lift when its top set was at or above what the
 * week asked for. Short of that it does not, and the step says so rather than
 * the session vanishing — a tracker that silently ignores a session you know
 * you did is worse than one that explains itself.
 *
 * An accepted session counts regardless, and re-bases the training max onto
 * the weight actually used, so the weeks that follow are prescribed from what
 * is really being lifted rather than from a number that has been overtaken.
 */
export function walkLift(input: WalkInput): LiftWalk {
  const { program, startedOn, baseTmLb, exerciseId, sessions, accepted } = input
  const perCycle = workingWeeksIn(program)
  const days = trainedDays(sessions, startedOn, exerciseId)

  const wasAccepted = (date: string) =>
    accepted.some(a => a.exerciseId === exerciseId && a.date === date)

  const steps: LiftStep[] = []
  let tm = baseTmLb
  let done = 0
  let verdict: TmVerdict | null = null
  let reason: string | null = null
  /** The last day trained without a flagged set, which is what a deload is. */
  let lastUnflagged: string | undefined
  let lastCounted: string | undefined

  for (const day of days) {
    if (day.topLb === undefined) {
      lastUnflagged = day.date
      continue
    }

    const week = perCycle > 0 ? (done % perCycle) + 1 : 1
    const cycle = perCycle > 0 ? Math.floor(done / perCycle) + 1 : 1
    const wave = fiveThreeOneWave(tm, waveWeekFor(week))
    const top = wave[wave.length - 1]

    const matched = day.topLb >= top.weight - EPSILON_LB
    const takenAnyway = !matched && wasAccepted(day.date)
    const counted = matched || takenAnyway

    steps.push({
      date: day.date, week, cycle,
      askedLb: top.weight, askedReps: top.reps, liftedLb: day.topLb,
      counted, accepted: takenAnyway,
    })

    if (!counted) continue

    // Accepting a short session says the weight on the bar is the truth and the
    // training max is what is out of date, so the number moves to match it.
    if (takenAnyway && top.pct > 0) tm = roundTo5((day.topLb * 100) / top.pct)

    done += 1
    lastCounted = day.date

    // A completed cycle is read the way 5/3/1 reads one: off its top sets.
    if (perCycle > 0 && done % perCycle === 0) {
      const [advice] = tmAdvice(sessions.filter(s => s.date <= day.date), [exerciseId])
      if (advice) {
        tm = advice.nextTmLb
        verdict = advice.verdict
        reason = advice.reason
      }
    }
  }

  const deloadTaken =
    lastCounted !== undefined && lastUnflagged !== undefined && lastUnflagged > lastCounted

  return {
    steps,
    sessionsDone: done,
    week: perCycle > 0 ? (done % perCycle) + 1 : 1,
    cycle: perCycle > 0 ? Math.floor(done / perCycle) + 1 : 1,
    isDeload: done > 0 && perCycle > 0 && done % perCycle === 0 && !deloadTaken,
    trainingMaxLb: tm,
    tmVerdict: verdict,
    tmReason: reason,
  }
}
