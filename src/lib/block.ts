/**
 * What the current block prescribes this week.
 *
 * Turns an active block — a programme, a start date, a set of training maxes —
 * into the sets to actually do, by asking `strengthTools` rather than restating
 * a single percentage. Nothing here invents a number: a programme whose
 * template is not encoded returns `unavailable` saying so, and a lift with no
 * training max is simply absent rather than given a guessed one.
 */

import { programById, isTemplateReady } from '@/data/programs'
import type { Program, ProgramTemplate } from '@/data/programs'
import { cyclePosition } from '@/lib/programs'
import { fiveThreeOneWave, bbbSet, tmTestSets } from '@/lib/strengthTools'
import { isTestTurn, sessionsPerCycle, templateWeight, walkLift } from '@/lib/liftWave'
import type { LiftStep, PlannedSession } from '@/lib/liftWave'
import type { WaveSet, WaveWeek, BBBPercent } from '@/lib/strengthTools'
import { exerciseNameFor } from '@/data/obzen-program'
import { loadedWeightKg, kgToLb } from '@/lib/progress'
import { wasSore } from '@/lib/soreLog'
import type { SoreSpan } from '@/lib/soreLog'
import { workingSetFor } from '@/lib/workingSet'
import type { TmVerdict } from '@/lib/amrap'
import type { WorkoutDaySession } from '@/db/dexie'
import type { ActiveBlock } from '@/store/useBlockStore'

export interface LiftPrescription {
  exerciseId: string
  name: string
  /** The max this lift is working from now, and what kind it is. */
  trainingMaxLb: number
  maxLabel: 'Training max' | 'One-rep max'
  /** Why it is that number: whether the last completed cycle moved it. */
  tmVerdict: TmVerdict | null
  tmReason: string | null
  /**
   * The newest session that fell short of its week, and so did not advance the
   * lift. Null when the last thing logged counted.
   *
   * Carried so the card can say which session is holding the lift up and offer
   * to take it anyway. A tracker that silently declines to move is worse than
   * one that explains itself.
   */
  lastShort: LiftStep | null
  /** The lift's newest session in the block, which a hand-set training max follows. */
  lastTrained: string | null
  lastStep: LiftStep | null
  /** Where this lift stands on its own count — see `liftProgress`. */
  week: number
  cycle: number
  /** Sessions that counted since the block began. */
  sessionsDone: number
  /** Where a template is in its week. Null on the 5/3/1 wave. */
  session: PlannedSession | null
  isDeload: boolean
  /** The next session checks the training max instead of working off it. */
  isTest: boolean
  sets: WaveSet[]
}

export interface SupplementalPrescription {
  exerciseId: string
  label: string
  percentOfTm: number
  sets: number
  reps: number
  weightLb: number
}

/** Where in the block you are, which is knowable even when the sets are not. */
interface WeekPosition {
  program: Program
  template: ProgramTemplate | null
  /** 1-based week within the cycle, and which cycle. */
  week: number
  cycle: number
  isDeload: boolean
}

/**
 * What this week asks for, or why it cannot say.
 *
 * A union rather than one flat shape with an `unavailable` field hanging off
 * it. Flat, nothing stopped a future edit producing a reason *and* a list of
 * lifts at the same time — the two were only ever kept apart by every early
 * return in `weekPrescription` happening to fire before the lifts were built,
 * and `BlockCard` read them as two independent truthy checks that could both
 * pass. The combination is now unrepresentable, and the card branches once.
 *
 * A block on a programme whose numbers were never supplied is a real state,
 * and reporting it beats filling the gap in — which is why `unavailable`
 * carries a reason rather than just being a flag.
 */
export type WeekPrescription =
  | (WeekPosition & {
      status: 'ready'
      lifts: LiftPrescription[]
      /** Null when the programme carries no supplemental work. */
      supplemental: SupplementalPrescription[] | null
    })
  | (WeekPosition & {
      status: 'unavailable'
      /** What it is waiting for, in the programme's own words. */
      reason: string
    })

/** The 5/3/1 wave week for a position in a four-week cycle. */
function waveWeekFor(week: number, deloadWeek: number): WaveWeek {
  if (week === deloadWeek) return 'deload'
  return Math.min(3, Math.max(1, week)) as WaveWeek
}

/** A template's sets, all alike. The fewest it asks for: more is the lifter's call. */
function templateSets(maxLb: number, session: PlannedSession): WaveSet[] {
  return Array.from({ length: session.sets }, () => ({
    pct: session.percentOfMax,
    weight: templateWeight(maxLb, session),
    reps: String(session.reps),
    isAmrap: false,
  }))
}

/** Programmes built on the 5/3/1 wave, which is the one encoded here. */
const WAVE_PROGRAMS = new Set(['five-three-one', 'bbb'])

/** Boring But Big's supplemental percentage, of the training max. */
const BBB_DEFAULT_PERCENT: BBBPercent = 50

export function weekPrescription(
  block: ActiveBlock,
  todayISO: string,
  sessions: WorkoutDaySession[],
  /** What was sore and when: a lift that loads it is held, and not tested. */
  soreLog: SoreSpan[] = []
): WeekPrescription | null {
  const program = programById(block.programId)
  if (!program) return null

  const position = cyclePosition(program, block.startedOn, todayISO)
  if (!position) return null

  const template = program.templates?.find(t => t.id === block.templateId) ?? null

  const where: WeekPosition = {
    program,
    template,
    week: position.week,
    cycle: position.cycle,
    isDeload: position.isDeload,
  }

  // A programme whose template numbers were never supplied cannot prescribe.
  if (program.status === 'needs-source' || (template !== null && !isTemplateReady(template))) {
    return {
      ...where,
      status: 'unavailable',
      reason: program.needs ?? 'This template is still waiting for its numbers.',
    }
  }

  if (!template && !WAVE_PROGRAMS.has(program.id)) {
    return {
      ...where,
      status: 'unavailable',
      reason: 'a template. Choose one under Change program.',
    }
  }

  const lifts: LiftPrescription[] = Object.entries(block.trainingMaxLb)
    // A lift with no training max is left out rather than given a guessed one.
    .filter(([, tm]) => tm > 0)
    .map(([exerciseId, baseTm]) => {
      const isSore = (dateISO: string) => wasSore(exerciseId, soreLog, dateISO)
      const at = walkLift({
        program,
        template,
        startedOn: block.startedOn,
        baseTmLb: baseTm,
        exerciseId,
        sessions,
        accepted: block.countedAnyway ?? [],
        edits: block.tmEdits,
        isSore,
        todayISO,
      })
      const isTest = !at.session && isTestTurn(at.week, at.cycle) && !isSore(todayISO)
      const isDeload = at.isDeload && !isTest
      // Only a short session newer than the last one that counted is actually
      // holding the lift up; older ones have been walked past.
      const blocking = at.steps.filter(x => !x.counted)
      const last = blocking[blocking.length - 1]
      const lastCounted = [...at.steps].reverse().find(x => x.counted)
      return {
        exerciseId,
        name: exerciseNameFor(exerciseId),
        trainingMaxLb: at.trainingMaxLb,
        maxLabel: template?.worksFrom === 'one-rep max' ? 'One-rep max' as const : 'Training max' as const,
        sessionsDone: at.sessionsDone,
        session: at.session,
        tmVerdict: at.tmVerdict,
        tmReason: at.tmReason,
        week: at.week,
        cycle: at.cycle,
        isDeload,
        isTest,
        lastTrained: at.steps[at.steps.length - 1]?.date ?? null,
        lastStep: at.steps[at.steps.length - 1] ?? null,
        lastShort: last && (!lastCounted || last.date > lastCounted.date) ? last : null,
        // A deload is owed before this week, so that is what it asks for. Skip
        // it and the next session that makes the weight becomes this week.
        sets: at.session
          ? templateSets(at.trainingMaxLb, at.session)
          : isTest
            ? tmTestSets(at.trainingMaxLb)
            : fiveThreeOneWave(
                at.trainingMaxLb,
                isDeload ? 'deload' : waveWeekFor(at.week, program.deloadWeek)
              ),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))

  // Boring But Big adds five sets of ten. A lift on its own deload does not
  // carry it, so this follows each lift rather than the block's calendar week.
  const wantsSupplemental = program.id === 'bbb' ? lifts.filter(l => !l.isDeload) : []
  const supplemental = wantsSupplemental.length === 0 ? null : wantsSupplemental.map(l => {
    const bbb = bbbSet(l.trainingMaxLb, BBB_DEFAULT_PERCENT)
    return {
      exerciseId: l.exerciseId,
      label: l.name,
      percentOfTm: bbb.pct,
      sets: bbb.sets,
      reps: bbb.reps,
      weightLb: bbb.weight,
    }
  })

  return { ...where, status: 'ready', lifts, supplemental }
}

/**
 * What the plan asked for going into a date: that day's own sets, and any
 * training max set after them, are left out. Otherwise finishing the top set
 * would swap the day's numbers for next week's while it is still being logged.
 */
export function prescriptionOn(
  block: ActiveBlock, date: string, sessions: WorkoutDaySession[], soreLog: SoreSpan[] = []
): WeekPrescription | null {
  return weekPrescription(
    { ...block, tmEdits: block.tmEdits?.filter(e => (e.after ?? '') < date) },
    date,
    sessions.filter(s => s.date < date),
    soreLog
  )
}

/**
 * How much of the cycle is done, in sessions made across the lifts.
 *
 * Counted from the lifts' own positions, so it cannot disagree with them. A
 * calendar week kept the bar moving through weeks nobody trained. The cycle is
 * the one the slowest lift is on: a lift already past it has done its share.
 *
 * Null when there are no lifts to count.
 */
export function blockProgress(
  p: WeekPrescription
): { cycle: number; done: number; total: number } | null {
  const perCycle = sessionsPerCycle(p.program, p.template)
  if (p.status !== 'ready' || p.lifts.length === 0 || perCycle <= 0) return null

  const made = p.lifts.map(l => l.sessionsDone)
  const finished = Math.floor(Math.min(...made) / perCycle)
  return {
    cycle: finished + 1,
    done: made.reduce((n, m) => n + Math.min(m - finished * perCycle, perCycle), 0),
    total: perCycle * p.lifts.length,
  }
}

// ── What actually happened on the top set ────────────────────────────────────

export interface AmrapAttempt {
  date: string
  exerciseId: string
  name: string
  /** 1-based week within the cycle, and which cycle. */
  week: number
  cycle: number
  /** Reps the wave asked for — 5, 3 or 1 — read from the wave, not restated. */
  targetReps: number
  reps: number
  /** Positive when more reps were done than prescribed, negative when fewer. */
  repsVsTarget: number
  /** What was lifted, bar included. */
  weightLb: number
  /**
   * What the week called for at the block's current training max.
   *
   * Carried so a row lifted at some other weight *can* be shown as one, but
   * nothing renders it yet: `AmrapHistoryCard` prints the weight actually
   * lifted and counts every attempt in its tally regardless of what it was
   * done at. Until it is displayed, a set taken well above or below the
   * prescription still reads as a plain hit or miss.
   *
   * Note "current": raising the training max mid-block re-bases this for
   * earlier rows, while `reps`, `targetReps` and the comparison between them
   * stand on their own.
   */
  prescribedWeightLb: number
}

/**
 * Every top set logged under this block for one lift, against what was asked.
 *
 * Reads only sets flagged AMRAP in the logger — the heaviest of them, when a
 * day has more than one. Taking the heaviest set of the day instead would pick
 * up jokers and, worse, would report any prescribed set as though its rep count
 * had been a limit. `lib/amrap.ts` draws the same line for the same reason, so
 * the two cannot disagree about the same session.
 *
 * The cost is that unflagged history is invisible here, which is the right way
 * round: a missing row prompts the flag to be set, while a wrong row quietly
 * becomes evidence.
 *
 * Deload weeks are absent because the deload prescribes no AMRAP, and so is a
 * lift the block carries no training max for — without one there is no wave and
 * so no target to have hit or missed.
 *
 * The week each attempt is filed under, and the weight it is measured against,
 * come from `walkLift` rather than from the calendar and the block's starting
 * number. They have to: once a lift advances on its own log, the week it was
 * on when a set was lifted is a fact about that lift's history, and the
 * training max in force then is not today's. Reading them any other way let
 * this card and the Plan card describe the same session differently.
 */
export function amrapHistory(
  block: ActiveBlock,
  sessions: WorkoutDaySession[],
  exerciseId: string
): AmrapAttempt[] {
  const program = programById(block.programId)
  if (!program || !WAVE_PROGRAMS.has(program.id)) return []

  const baseTm = block.trainingMaxLb[exerciseId]
  if (!(baseTm > 0)) return []

  // The walk already decided which week each flagged day belonged to and what
  // it was asked for. Only flagged days appear in it, which is also what keeps
  // the deload out — read off the walk rather than asserted a second time.
  const walked = walkLift({
    program,
    startedOn: block.startedOn,
    baseTmLb: baseTm,
    exerciseId,
    sessions,
    accepted: block.countedAnyway ?? [],
    edits: block.tmEdits,
  })
  const stepFor = new Map(walked.steps.map(st => [st.date, st]))

  const attempts: AmrapAttempt[] = []

  for (const s of sessions) {
    const step = stepFor.get(s.date)
    if (!step) continue

    const ex = s.exercises.find(e => e.exerciseId === exerciseId)
    if (!ex) continue
    // The same set the walk counted, by the same rule — otherwise this card
    // and the Plan card could disagree about which set a day's work was.
    const top = workingSetFor(ex)
    if (top === undefined) continue

    const targetReps = Number(step.askedReps.replace('+', ''))

    attempts.push({
      date: s.date,
      exerciseId,
      name: exerciseNameFor(exerciseId),
      week: step.week,
      cycle: step.cycle,
      targetReps,
      reps: top.reps,
      repsVsTarget: top.reps - targetReps,
      weightLb: kgToLb(loadedWeightKg(exerciseId, top)),
      prescribedWeightLb: step.askedLb,
    })
  }

  return attempts.sort((a, b) => a.date.localeCompare(b.date))
}
