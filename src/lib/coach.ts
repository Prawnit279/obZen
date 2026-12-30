/**
 * The coach on Home, Train and Plan: part powerlifting, part calisthenics.
 *
 * Every number here comes from a published source that Pronit approved, named
 * beside the rule that uses it. What is sore is checked first: nothing that
 * asks for more goes to a sore area. This is not medical advice and does not
 * pretend to be, so it never suggests rehab, only less.
 */

import type { WorkoutDaySession, LoggedSet } from '@/db/dexie'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { IntakeAnswers } from '@/lib/intake'
import type { WeekPrescription, LiftPrescription } from '@/lib/block'
import type { Tip } from '@/lib/guidance'
import { TONE_ORDER } from '@/lib/guidance'
import type { TmEdit } from '@/lib/liftWave'
import type { MuscleGroup } from '@/data/obzen-program'
import { LIBRARY_BY_ID, exerciseNameFor } from '@/data/obzen-program'
import { finishedBbb } from '@/lib/bbb'
import { mainSets, setWeightLb } from '@/lib/progress'
import { epley1RM, tmTestSets, trainingMax } from '@/lib/strengthTools'

export type SoreArea = 'lowback' | 'knee' | 'shoulder' | 'elbow' | 'hip'

export const SORE_AREAS: { id: SoreArea; label: string }[] = [
  { id: 'shoulder', label: 'Shoulder' },
  { id: 'elbow', label: 'Elbow or wrist' },
  { id: 'lowback', label: 'Lower back' },
  { id: 'hip', label: 'Hip' },
  { id: 'knee', label: 'Knee' },
]

/** The muscle groups whose lifts load each area. Wide on purpose. */
const LOADED_BY: Record<SoreArea, MuscleGroup[]> = {
  shoulder: ['chest', 'shoulders', 'back', 'arms'],
  elbow: ['chest', 'shoulders', 'back', 'arms'],
  lowback: ['legs', 'back', 'core'],
  hip: ['legs'],
  knee: ['legs'],
}

/** What the questionnaire's injury answer marks as sore. */
export function soreAreas(answers: IntakeAnswers): SoreArea[] {
  const a = answers.injuries
  return a?.kind === 'multi' ? SORE_AREAS.map(x => x.id).filter(id => a.values.includes(id)) : []
}

/** Which of those a lift loads. A movement the library does not know gets all of them. */
export function soreFor(exerciseId: string, sore: SoreArea[]): SoreArea[] {
  const muscle = LIBRARY_BY_ID[exerciseId]?.muscle
  return muscle ? sore.filter(area => LOADED_BY[area].includes(muscle)) : sore
}

/** 'shoulder, lower back and knee' */
export function nameAreas(areas: SoreArea[]): string {
  const names = SORE_AREAS.filter(x => areas.includes(x.id)).map(x => x.label.toLowerCase())
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export interface CoachTip extends Tip {
  /** A change the lifter can accept with a tap. */
  setTm?: TmEdit
}

/** Test the training max after every three cycles. thefitness.wiki/5-3-1-primer */
const CYCLES_PER_TEST = 3
/** Fewer than this at the full training max means it is too high. Same source. */
const MIN_TEST_REPS = 3

const isTestTurn = (week: number, cycle: number) =>
  week === 1 && cycle > 1 && (cycle - 1) % CYCLES_PER_TEST === 0

/** A finished Tactical Barbell block. Repeating it is as much by the book as testing again. */
function blockDoneTip(lift: LiftPrescription, sore: SoreArea[]): CoachTip | null {
  if (lift.cycle < 2 || lift.week !== 1 || lift.session?.number !== 1) return null
  const isSore = soreFor(lift.exerciseId, sore).length > 0
  return {
    id: `block-done-${lift.exerciseId}`, tone: 'suggest',
    headline: `You finished a block of ${lift.name}.`,
    action: isSore
      ? 'Run it again on the same number, or lower it.'
      : 'Run it again on the same number, or rest two or three days and test a new max.',
    basis: 'Tactical Barbell tests every 6 or 12 weeks, never sooner than 6.',
  }
}

function testTip(lift: LiftPrescription, sore: SoreArea[]): CoachTip | null {
  if (lift.session) return blockDoneTip(lift, sore)
  const last = lift.lastStep
  // Lowering a number is safe whatever is sore, so this one is never held back.
  if (last && isTestTurn(last.week, last.cycle)
    && last.liftedLb >= last.tmLb && last.reps < MIN_TEST_REPS && lift.trainingMaxLb === last.tmLb) {
    const lb = trainingMax(epley1RM(last.liftedLb, last.reps))
    return {
      id: `tm-low-${lift.exerciseId}`, tone: 'watch',
      headline: `Your ${lift.name} training max looks too high.`,
      action: `Lower it to ${lb} lb and build back up.`,
      basis: `${last.reps} ${last.reps === 1 ? 'rep' : 'reps'} at ${last.liftedLb} lb. The test wants at least ${MIN_TEST_REPS}.`,
      setTm: { exerciseId: lift.exerciseId, lb, after: last.date },
    }
  }
  if (!isTestTurn(lift.week, lift.cycle) || soreFor(lift.exerciseId, sore).length > 0) return null
  const sets = tmTestSets(lift.trainingMaxLb).map(s => `${s.weight}×${s.reps}`).join(', ')
  return {
    id: `tm-test-${lift.exerciseId}`, tone: 'suggest',
    headline: `Time to test your ${lift.name} training max.`,
    action: `Do this as your next session: ${sets}. It counts as that week's work.`,
    basis: `${lift.cycle - 1} cycles finished. 5/3/1 checks the number every ${CYCLES_PER_TEST}.`,
  }
}

/** Newest day a lift's main sets were logged. */
function latestSets(sessions: WorkoutDaySession[], exerciseId: string): LoggedSet[] {
  return [...sessions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(s => s.exercises.filter(e => e.exerciseId === exerciseId).map(mainSets))
    .find(sets => sets.length > 0) ?? []
}

const WEIGHTED = ['weighted-pull-ups', 'bar-dips', 'weighted-push-ups']
/** Three sets of eight earns the next step, which starts again from five. Bodyweight Fitness wiki. */
const STEP_SETS = 3
const STEP_REPS = 8
const RESTART_REPS = 5

function weightedTip(exerciseId: string, sessions: WorkoutDaySession[]): CoachTip | null {
  const sets = latestSets(sessions, exerciseId)
  const top = Math.max(0, ...sets.map(setWeightLb))
  const made = sets.filter(s => setWeightLb(s) === top && s.reps >= STEP_REPS)
  if (made.length < STEP_SETS) return null
  const name = exerciseNameFor(exerciseId)
  return {
    id: `weighted-${exerciseId}`, tone: 'suggest',
    headline: `${name} are ready for more weight.`,
    action: `Add the smallest plate you have and go back to sets of ${RESTART_REPS}.`,
    basis: `Last time: ${made.length} sets of ${STEP_REPS} or more ${top > 0 ? `with ${Math.round(top)} lb` : 'at bodyweight'}.`,
  }
}

/** A guideline, not a gate. crossfit.com/pro-coach/developing-a-muscle-up */
const MUSCLE_UP_REPS = 15

function muscleUpTip(sessions: WorkoutDaySession[]): CoachTip | null {
  const best = (ids: string[]) => Math.max(0, ...sessions.flatMap(s =>
    s.exercises.filter(e => ids.includes(e.exerciseId)).flatMap(mainSets).map(x => x.reps)))
  const pulls = best(['pull-ups', 'weighted-pull-ups'])
  const dips = best(['bar-dips'])
  if (pulls < MUSCLE_UP_REPS || dips < MUSCLE_UP_REPS) return null
  return {
    id: 'muscle-up', tone: 'suggest',
    headline: 'You are strong enough to start practising muscle-ups.',
    action: 'Work on pulling your chest to the bar first, then the turn over it.',
    basis: `Best sets: ${pulls} pull-ups and ${dips} dips. The guideline is ${MUSCLE_UP_REPS} of each.`,
  }
}

/** Five by ten deadlifts are too much for many people. Wendler, "Boring But Big". */
function deadliftTip(block: ActiveBlock, sessions: WorkoutDaySession[], todayISO: string): CoachTip | null {
  const last = (block.bbb ?? [])
    .filter(d => d.exerciseId === 'deadlift' && d.date < todayISO)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  const started = last && sessions.some(s => s.date === last.date && s.exercises.some(e =>
    e.exerciseId === 'deadlift' && e.sets.some(x => x.isSupplemental && x.reps > 0)))
  if (!last || !started || finishedBbb(last, sessions)) return null
  return {
    id: 'bbb-deadlift', tone: 'suggest',
    headline: 'Try something lighter than deadlifts for Boring But Big.',
    action: 'Light straight-leg deadlifts work the same muscles without wearing you out.',
    basis: 'You started the deadlift sets last time and did not finish them.',
  }
}

export function coachTips(input: {
  block: ActiveBlock | null
  prescription: WeekPrescription | null
  sessions: WorkoutDaySession[]
  sore: SoreArea[]
  todayISO: string
}): CoachTip[] {
  const { block, prescription, sessions, sore, todayISO } = input
  const isClear = (exerciseId: string) => soreFor(exerciseId, sore).length === 0

  const held: CoachTip[] = sore.length === 0 ? [] : [{
    id: 'sore', tone: 'watch',
    headline: `Holding back for your ${nameAreas(sore)}.`,
    action: 'No nudges to add weight or test a max on lifts that load it. If a lift hurts, stop, '
      + 'and have a doctor or physio look at it before you push it again.',
    basis: 'From what you marked as sore. Clear it once it has settled.',
  }]

  const lifts = prescription?.status === 'ready' ? prescription.lifts : []
  return [
    ...held,
    ...lifts.map(l => testTip(l, sore)),
    block && isClear('deadlift') ? deadliftTip(block, sessions, todayISO) : null,
    ...WEIGHTED.filter(isClear).map(id => weightedTip(id, sessions)),
    isClear('pull-ups') && isClear('bar-dips') ? muscleUpTip(sessions) : null,
  ].filter((t): t is CoachTip => t !== null)
}

/** Most important first. The sore note is always there, so it never leads. */
export function rankTips(tips: CoachTip[]): CoachTip[] {
  const rank = (t: CoachTip) => t.id === 'sore' ? Infinity : TONE_ORDER[t.tone]
  return [...tips].sort((a, b) => rank(a) === rank(b) ? 0 : rank(a) - rank(b))
}
