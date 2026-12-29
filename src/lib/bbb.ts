/**
 * Boring But Big, added to one training day at a time.
 *
 * Five sets of ten on a lift the lifter picks, on top of whatever the 5/3/1
 * plan asks for that day. The weight comes off the training max the lift has
 * reached, and is fixed when it is added, so finishing a cycle mid-session
 * cannot change what the remaining sets ask for.
 */

import type { WorkoutDaySession } from '@/db/dexie'
import type { SupplementalPrescription } from '@/lib/block'
import { realSets } from '@/lib/progress'
import { bbbSet } from '@/lib/strengthTools'
import type { BBBPercent } from '@/lib/strengthTools'

export interface BbbDay {
  date: string
  exerciseId: string
  pct: BBBPercent
  /** Bar included, like every prescribed weight. */
  weightLb: number
  /** Fewer sets, on a day the lift is on its deload. Five when absent. */
  sets?: number
}

export const BBB_SETS = 5
/** Wendler, "Boring But Big": cut it to three on a deload. */
export const BBB_DELOAD_SETS = 3
export const BBB_REPS = 10

/** The steps the suggestion climbs, lightest first. */
export const BBB_STEPS: BBBPercent[] = [50, 60, 70]

export function isBbbDay(raw: unknown): raw is BbbDay {
  const d = raw as BbbDay | null
  return d != null
    && typeof d.exerciseId === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(String(d.date))
    && BBB_STEPS.includes(d.pct)
    && Number.isFinite(d.weightLb) && d.weightLb > 0
    && (d.sets === undefined || d.sets === BBB_DELOAD_SETS)
}

export function bbbDay(
  date: string, exerciseId: string, trainingMaxLb: number, pct: BBBPercent, isDeload = false
): BbbDay {
  return {
    date, exerciseId, pct, weightLb: bbbSet(trainingMaxLb, pct).weight,
    ...(isDeload ? { sets: BBB_DELOAD_SETS } : {}),
  }
}

/** Whether every set asked for was logged for all ten reps. */
export function finishedBbb(day: BbbDay, sessions: WorkoutDaySession[]): boolean {
  const full = sessions
    .filter(s => s.date === day.date)
    .flatMap(s => s.exercises.filter(e => e.exerciseId === day.exerciseId))
    .flatMap(realSets)
    .filter(s => s.isSupplemental === true && s.reps >= BBB_REPS)
  return full.length >= (day.sets ?? BBB_SETS)
}

/**
 * How heavy to go next on a lift, and why: the lightest step first, then one
 * step up each time the last one was finished. Deload days are easier, so they
 * say nothing about being ready for more.
 */
export function suggestBbb(
  exerciseId: string,
  days: BbbDay[],
  sessions: WorkoutDaySession[],
  todayISO: string
): { pct: BBBPercent; reason: string } {
  const last = days
    .filter(d => d.exerciseId === exerciseId && d.date < todayISO && d.sets === undefined)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  if (!last) return { pct: BBB_STEPS[0], reason: 'First time on this lift, so start light.' }
  if (!finishedBbb(last, sessions)) {
    return { pct: last.pct, reason: `Last time at ${last.pct}% was not finished, so repeat it.` }
  }
  const next = BBB_STEPS[Math.min(BBB_STEPS.indexOf(last.pct) + 1, BBB_STEPS.length - 1)]
  return { pct: next, reason: `You finished all ${BBB_SETS} sets at ${last.pct}% last time.` }
}

export interface BbbWork {
  pct: number
  sets: number
  reps: number
  weightLb: number
}

/** The Boring But Big work a lift carries today: added by hand, or part of the programme. */
export function bbbWork(
  exerciseId: string, todayISO: string, days: BbbDay[], supplemental: SupplementalPrescription[] | null
): BbbWork | null {
  const day = days.find(d => d.date === todayISO && d.exerciseId === exerciseId)
  if (day) return { pct: day.pct, sets: day.sets ?? BBB_SETS, reps: BBB_REPS, weightLb: day.weightLb }
  const s = supplemental?.find(x => x.exerciseId === exerciseId)
  return s ? { pct: s.percentOfTm, sets: s.sets, reps: s.reps, weightLb: s.weightLb } : null
}
