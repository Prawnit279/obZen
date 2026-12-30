/**
 * Readings worth acting on, drawn from what the app already knows.
 *
 * Two rules hold this module together.
 *
 * The first is that it never prescribes training. It may say a number is
 * missing, stale, or that a feature cannot work without one, and it may point
 * at a lighter option the programme itself offers — but percentages, weights
 * and set-by-rep schemes come from `data/programs.ts` and `strengthTools`,
 * which have sources behind them. A tip inventing one would be indistinguisha-
 * ble from a real prescription. `guidance.test.ts` asserts the absence
 * directly, so the rule survives an edit that forgets it.
 *
 * The second is silence. A reading with nothing behind it produces no tip at
 * all rather than a cautious one, and a threshold is crossed before anything is
 * named — one missed week is not a pattern, and a card that speaks constantly
 * teaches the reader to stop looking at it. This is the same convention the
 * rest of Progress follows: `liftBalance` stays quiet until all three lifts
 * are logged, and `deloadAdvice` wants two signals before it recommends
 * anything.
 */

import type { WorkoutDaySession } from '@/db/dexie'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { IntakeAnswers } from '@/lib/intake'
import type { WeightGoal } from '@/lib/bodyweight'
import type { Adherence } from '@/lib/progressTrends'
import { WEEK_COMPLETE_DAYS } from '@/lib/progressTrends'
import { INTAKE_QUESTIONS } from '@/data/intake-questions'
import { answeredCount } from '@/lib/intake'
import { realSets } from '@/lib/progress'
import { exerciseNameFor, COMPETITION_LIFT_IDS } from '@/data/obzen-program'

/**
 * How loudly a tip asks to be read. `watch` is something going wrong, `suggest`
 * is a choice worth making, `note` is a feature sitting idle for want of a
 * flag. Nothing here is an error — every one of them is a reasonable state to
 * be in.
 */
export type TipTone = 'watch' | 'suggest' | 'note'

export interface Tip {
  id: string
  /** The finding itself, in one line. */
  headline: string
  /** What can be done about it. */
  action: string
  /** What it was read from. Never empty — a tip without one is an assertion. */
  basis: string
  tone: TipTone
}

/**
 * Everything the readings are drawn from, already derived.
 *
 * Passed in rather than computed here so this module stays a pure combiner:
 * `WorkoutProgress` has these values anyway, and recomputing them would risk
 * this card disagreeing with the cards beside it about the same week.
 */
export interface GuidanceReading {
  settings: { trainingDays: number; weightGoal: WeightGoal | null }
  answers: IntakeAnswers
  block: ActiveBlock | null
  /** This profile's sessions, already filtered. */
  sessions: WorkoutDaySession[]
  /** Date of the most recent weigh-in, or null when none has been logged. */
  lastWeighInISO: string | null
  adherence: Adherence
  todayISO: string
}

/**
 * Planned sessions needed before adherence is worth mentioning.
 *
 * A reporting threshold, not a training rule: two weeks of a four-day plan is
 * eight sessions, and below that a single illness reads as a collapse.
 *
 * On its own this never engaged. `adherence` derives `planned` from the
 * calendar window rather than from how long anyone has been training, so on a
 * four-day plan it is roughly 32 whatever the log holds — including for
 * someone who installed the app yesterday. The intent above is about history,
 * not arithmetic, so `MIN_WEEKS_LOGGED` below is what actually holds it; this
 * stays as the floor it was always meant to be.
 */
export const MIN_FINISHED_WEEKS = 3

/**
 * Weeks of training behind the log before an adherence gap is named.
 *
 * Two, matching the sentence above. A lifter one session in has not missed
 * anything — there is no stretch to have fallen short over — and telling them
 * otherwise in a warning tone is exactly the confident wrong reading this
 * module exists to avoid.
 */
export const MIN_WEEKS_LOGGED = 2

/**
 * The share of planned sessions below which the gap is named. Chosen so that
 * missing roughly one session in four passes without comment and missing
 * closer to one in three does not.
 */
export const UNDER_PLAN_RATIO = 0.7

/**
 * How old a weigh-in gets before the numbers resting on it are worth
 * questioning. Four weeks is long enough that a deliberate gain or cut has
 * moved the figure, and short enough that the goal is still the current one.
 */
export const STALE_WEIGH_IN_WEEKS = 4

/** Loudest first. `watch` is something going wrong; `note` is a flag unset. */
export const TONE_ORDER: Record<TipTone, number> = { watch: 0, suggest: 1, note: 2 }

const WEEK_MS = 7 * 86_400_000

/** Whole weeks between two ISO dates, or null when either will not parse. */
function weeksBetween(fromISO: string, toISO: string): number | null {
  const from = Date.parse(`${fromISO}T00:00:00Z`)
  const to = Date.parse(`${toISO}T00:00:00Z`)
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null
  return Math.floor((to - from) / WEEK_MS)
}

export function guidance(r: GuidanceReading): Tip[] {
  const tips: Tip[] = []

  // ── Weeks that came up short ───────────────────────────────────────────────
  // There is no plan to be off any more, so there is nothing to be under. What
  // the log can say is how many finished weeks reached the target, and it says
  // so only once there is enough of a log to mean anything.
  const firstLogged = r.sessions.reduce<string | null>(
    (acc, s) => (acc === null || s.date < acc ? s.date : acc),
    null
  )
  const weeksLogged = firstLogged === null ? null : weeksBetween(firstLogged, r.todayISO)
  const { completeWeeks, finishedWeeks } = r.adherence
  if (
    weeksLogged !== null
    && weeksLogged >= MIN_WEEKS_LOGGED
    && finishedWeeks >= MIN_FINISHED_WEEKS
    && completeWeeks < finishedWeeks * UNDER_PLAN_RATIO
  ) {
    tips.push({
      id: 'short-weeks',
      tone: 'watch',
      headline: `Most weeks are finishing short of ${WEEK_COMPLETE_DAYS} days.`,
      action: 'Adding one session to a short week does more than adding a '
        + 'fourth to a week that already counts — the weeks that hold three '
        + 'are the ones doing the work.',
      basis: `${completeWeeks} of ${finishedWeeks} finished weeks reached `
        + `${WEEK_COMPLETE_DAYS} training days.`,
    })
  }

  // A tip weighing recovery headroom against weekly load used to sit here. Its
  // load half came from a per-session RPE filled in on three days out of a
  // hundred and eleven, so it could not fire. `deloadAdvice` keeps the part of
  // the question the log can answer on its own.

  // ── A lift the block has nothing to say about ──────────────────────────────
  // A template runs only the lifts picked for it, so one it lacks is not missing.
  if (r.block && !r.block.templateId) {
    const trained = new Set(
      r.sessions.flatMap(s => s.exercises.filter(e => realSets(e).length > 0).map(e => e.exerciseId))
    )
    // Only lifts actually trained: proposing a training max for a lift nobody
    // does would be noise, and the block is entitled to leave one out.
    const missing = COMPETITION_LIFT_IDS
      .filter(id => trained.has(id) && !(r.block!.trainingMaxLb[id] > 0))
      .map(exerciseNameFor)

    if (missing.length > 0) {
      tips.push({
        id: 'block-lift-missing-tm',
        tone: 'suggest',
        headline: missing.length === 1
          ? `${missing[0]} has no training max, so the block prescribes nothing for it.`
          : `${missing.join(' and ')} have no training max, so the block prescribes nothing for them.`,
        action: 'Log a top set for it and start the block again, or set the '
          + 'training max by hand.',
        // Not "in this window": `sessions` is the profile's whole history, and
        // only `adherence` and `load` above carry one. A lift trained once
        // long ago and never since still counts as trained here.
        basis: `Trained at some point, but absent from the block's training maxes.`,
      })
    }

    // A tip that asked the lifter to go back and mark their top sets used to
    // sit here. Nothing waits for the flag now — the heaviest set of the day
    // is read instead — so it had nothing left to warn about.
  }

  // ── The questionnaire ──────────────────────────────────────────────────────
  // Started but unfinished. Untouched is not unfinished — the app worked
  // without it before and still does.
  const answered = answeredCount(r.answers)
  if (answered > 0 && answered < INTAKE_QUESTIONS.length) {
    tips.push({
      id: 'intake-incomplete',
      tone: 'note',
      headline: 'The programme match is provisional.',
      action: 'Finishing the questionnaire lets the match weigh what it is '
        + 'currently silent about.',
      basis: `${answered} of ${INTAKE_QUESTIONS.length} questions answered.`,
    })
  }

  // ── Bodyweight behind a goal ───────────────────────────────────────────────
  // Only when a goal is set: without one there is nothing an old weight makes
  // wrong.
  if (r.settings.weightGoal) {
    if (r.lastWeighInISO === null) {
      tips.push({
        id: 'no-weigh-in',
        tone: 'suggest',
        headline: 'There is a weight goal but no weight behind it.',
        action: 'Log a weigh-in so the goal and the per-pound readings have '
          + 'something to work from.',
        basis: 'A goal is set and the weigh-in log is empty.',
      })
    } else {
      const weeks = weeksBetween(r.lastWeighInISO, r.todayISO)
      if (weeks !== null && weeks >= STALE_WEIGH_IN_WEEKS) {
        tips.push({
          id: 'stale-weigh-in',
          tone: 'note',
          headline: 'The weight behind your goal is getting old.',
          action: 'Log a weigh-in — strength per pound and the goal both rest on it.',
          basis: `Last weigh-in was ${weeks} weeks ago.`,
        })
      }
    }
  }

  // Loudest first, and stably within a tone so the order does not shuffle
  // between renders. Sorted rather than left to the order the checks happen to
  // run in: that order is correct today by coincidence, and a tip added at the
  // bottom of this function would otherwise outrank a warning.
  return [...tips].sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])
}
