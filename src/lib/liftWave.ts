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
 * Nothing here invents a number: the percentages come from `strengthTools`, and
 * the step up after a cycle is 5/3/1's own, added to the number in force and
 * never read off how many reps were made. Source: thefitness.wiki/5-3-1-primer
 *
 * A template (Tactical Barbell) walks the same way through its own sessions. Its
 * number only moves when the lifter tests again, so no cycle changes it.
 */

import type { Program, ProgramTemplate, TemplateSession } from '@/data/programs'
import type { WorkoutDaySession } from '@/db/dexie'
import type { TmVerdict } from '@/lib/amrap'
import { LOWER_INCREMENT_LB, UPPER_INCREMENT_LB } from '@/lib/amrap'
import { libraryFor } from '@/data/obzen-program'
import { fiveThreeOneWave, roundTo5 } from '@/lib/strengthTools'
import type { WaveWeek } from '@/lib/strengthTools'
import { isUpperBodyMuscle, loadedWeightLb, mainSets } from '@/lib/progress'
import { workingSetFor } from '@/lib/workingSet'

/**
 * Floating-point slack, not a tolerance.
 *
 * "At or above the prescribed weight" is the rule, with no band beneath it. A
 * set logged in kilos and converted back can land a hair under its own target,
 * and refusing to advance a lift over a millionth of a pound would be a bug
 * wearing a rule's clothes.
 */
const EPSILON_LB = 1e-6

/** After every session there is. */
const FAR_FUTURE = '9999-12-31'

/** A session the lifter accepted despite it falling short. */
export interface AcceptedSession {
  exerciseId: string
  date: string
}

/**
 * A training max the lifter set by hand, part-way through a block.
 *
 * Pinned to the last session before it rather than to the day it was typed, so
 * it is clear which side of the change a session logged that day falls on.
 */
export interface TmEdit {
  exerciseId: string
  lb: number
  /** Date of the lift's last session at the time; null when there was none. */
  after: string | null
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
  reps: number
  /** The training max in force that day. */
  tmLb: number
  /** How many sets a template asked for at that weight, and how many were made. */
  askedSets?: number
  madeSets?: number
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
  /** The template session to do next. Null on the wave. */
  session: PlannedSession | null
  /** A deload is owed before this week — never something you must log to leave. */
  isDeload: boolean
  trainingMaxLb: number
  /** Whether the last completed cycle moved the number, or a sore area held it. */
  tmVerdict: TmVerdict | null
  tmReason: string | null
}

/** A template session with its place in the block. */
export interface PlannedSession extends TemplateSession {
  week: number
  /** 1-based, among this lift's sessions that week. */
  number: number
  perWeek: number
}

export interface WalkInput {
  program: Program
  template?: ProgramTemplate | null
  startedOn: string
  baseTmLb: number
  exerciseId: string
  sessions: WorkoutDaySession[]
  accepted: AcceptedSession[]
  edits?: TmEdit[]
  /** Whether something the lift loads was sore on a date. */
  isSore?: (dateISO: string) => boolean
  /** The day being asked about. */
  todayISO?: string
}

/** A day this lift was trained, and what the day's working set moved. */
interface TrainedDay {
  date: string
  topLb: number
  reps: number
  /** Every main set that day, bar included. */
  sets: { lb: number; reps: number }[]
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

/** One lift's sessions through a whole block, in order. */
function plannedSessions(template: ProgramTemplate): PlannedSession[] {
  return (template.weeks ?? []).flatMap((week, w) =>
    week.map((s, i) => ({ ...s, week: w + 1, number: i + 1, perWeek: week.length })))
}

/** How many sessions of a lift finish a cycle. */
export function sessionsPerCycle(program: Program, template?: ProgramTemplate | null): number {
  return template ? plannedSessions(template).length : workingWeeksIn(program)
}

/** The 5/3/1 wave week for a position in a cycle. */
function waveWeekFor(week: number): WaveWeek {
  return Math.min(3, Math.max(1, week)) as WaveWeek
}

/** Test the training max after every three cycles. thefitness.wiki/5-3-1-primer */
export const CYCLES_PER_TEST = 3

export const isTestTurn = (week: number, cycle: number) =>
  week === 1 && cycle > 1 && (cycle - 1) % CYCLES_PER_TEST === 0

/** What a template session puts on the bar. */
export function templateWeight(maxLb: number, session: TemplateSession): number {
  return roundTo5((maxLb * session.percentOfMax) / 100)
}

/** Every day this lift was trained under the block, oldest first, one per date. */
function trainedDays(
  sessions: WorkoutDaySession[],
  startedOn: string,
  exerciseId: string
): TrainedDay[] {
  const byDate = new Map<string, TrainedDay>()
  for (const s of sessions) {
    // Lexicographic on ISO dates, which is chronological.
    if (s.date < startedOn) continue
    for (const ex of s.exercises) {
      if (ex.exerciseId !== exerciseId) continue
      const top = workingSetFor(ex)
      if (top === undefined) continue
      const lb = loadedWeightLb(exerciseId, top)
      if (lb > (byDate.get(s.date)?.topLb ?? -1)) byDate.set(s.date, {
        date: s.date, topLb: lb, reps: top.reps,
        sets: mainSets(ex).map(x => ({ lb: loadedWeightLb(exerciseId, x), reps: x.reps })),
      })
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Where a lift stands, and how it got there.
 *
 * A day advances the lift when a set made both the weight and the reps the week
 * asked for. Short of that it does not, and the step says so rather than
 * the session vanishing — a tracker that silently ignores a session you know
 * you did is worse than one that explains itself.
 *
 * An accepted session counts regardless, and one that was too light re-bases
 * the training max onto the weight actually used, so the weeks that follow are
 * prescribed from what is really being lifted rather than from a number that
 * has been overtaken.
 */
export function walkLift(input: WalkInput): LiftWalk {
  const { program, template, startedOn, baseTmLb, exerciseId, sessions, accepted, isSore, todayISO = FAR_FUTURE } = input
  const planned = template ? plannedSessions(template) : null
  const perCycle = sessionsPerCycle(program, template)
  const days = trainedDays(sessions, startedOn, exerciseId)

  const wasAccepted = (date: string) =>
    accepted.some(a => a.exerciseId === exerciseId && a.date === date)

  const steps: LiftStep[] = []
  let tm = baseTmLb
  let done = 0
  let verdict: TmVerdict | null = null
  let reason: string | null = null

  // Settled on the next session rather than when the cycle ends, so an area
  // marked sore in between still holds it. One held is not owed later.
  let isRaiseDue = false
  const settleRaise = (date: string) => {
    if (!isRaiseDue) return
    isRaiseDue = false
    const step = isUpperBodyMuscle(libraryFor(exerciseId)?.muscle) ? UPPER_INCREMENT_LB : LOWER_INCREMENT_LB
    const isHeld = isSore?.(date) ?? false
    verdict = isHeld ? 'hold' : 'advance'
    reason = isHeld ? 'Kept where it is while something it loads is sore.' : `A finished cycle adds ${step} lb.`
    if (!isHeld) tm += step
  }

  let edits = (input.edits ?? [])
    .filter(e => e.exerciseId === exerciseId)
    .sort((a, b) => (a.after ?? '').localeCompare(b.after ?? ''))
  /** Takes on every edit made before `date`. A number set by hand has no verdict. */
  const applyEditsBefore = (date: string) => {
    const due = edits.filter(e => (e.after ?? '') < date)
    if (due.length === 0) return
    edits = edits.slice(due.length)
    tm = due[due.length - 1].lb
    verdict = null
    reason = null
  }

  for (const day of days) {
    settleRaise(day.date)
    applyEditsBefore(day.date)
    const session = planned?.[done % perCycle]
    const week = session?.week ?? (perCycle > 0 ? (done % perCycle) + 1 : 1)
    const cycle = perCycle > 0 ? Math.floor(done / perCycle) + 1 : 1
    const top = session
      ? { pct: session.percentOfMax, weight: templateWeight(tm, session), reps: String(session.reps) }
      : fiveThreeOneWave(tm, waveWeekFor(week)).slice(-1)[0]

    // The wave is read off its last set. A template's sets are all alike, so one
    // of them is not the session.
    const askedReps = parseInt(top.reps, 10)
    const madeSets = day.sets.filter(s => s.lb >= top.weight - EPSILON_LB && s.reps >= askedReps).length
    // A test of the training max is the week's work, whatever it finds.
    const isTested = !session && isTestTurn(week, cycle) && day.topLb >= tm - EPSILON_LB
    const matched = madeSets >= (session?.sets ?? 1) || isTested
    const takenAnyway = !matched && wasAccepted(day.date)
    const counted = matched || takenAnyway

    steps.push({
      date: day.date, week, cycle,
      askedLb: top.weight, askedReps: top.reps, liftedLb: day.topLb,
      reps: day.reps, tmLb: tm,
      ...(session ? { askedSets: session.sets, madeSets } : {}),
      counted, accepted: takenAnyway,
    })

    if (!counted) continue

    // Accepting a light session says the weight on the bar is the truth and the
    // training max is what is out of date, so the number moves to match it. One
    // that was only short on reps says nothing of the kind.
    if (takenAnyway && top.pct > 0 && day.topLb < top.weight) tm = roundTo5((day.topLb * 100) / top.pct)

    done += 1

    if (!planned && perCycle > 0 && done % perCycle === 0) isRaiseDue = true
  }

  settleRaise(todayISO)
  applyEditsBefore(FAR_FUTURE)

  // A lighter day logged after the last one that counted is what a deload
  // looks like from the log, now that every trained day carries a working set.
  // A failed attempt at the next week looks the same, and clearing the prompt
  // on one is the better error: the deload is a suggestion, not a toll.
  const lastCounted = steps.map(x => x.counted).lastIndexOf(true)
  const deloadTaken = lastCounted >= 0 && lastCounted < steps.length - 1

  const session = planned?.[done % perCycle] ?? null

  return {
    steps,
    sessionsDone: done,
    session,
    week: session?.week ?? (perCycle > 0 ? (done % perCycle) + 1 : 1),
    cycle: perCycle > 0 ? Math.floor(done / perCycle) + 1 : 1,
    isDeload: !planned && done > 0 && perCycle > 0 && done % perCycle === 0 && !deloadTaken,
    trainingMaxLb: tm,
    tmVerdict: verdict,
    tmReason: reason,
  }
}
