/**
 * What the app is actually used for, read from what it already stores.
 *
 * Nothing here is tracking. There is no event log, no screen counter and no
 * new table: every reading below is derived from rows the logger wrote anyway,
 * on the device that wrote them. That is deliberate, and it is not a
 * limitation — every dead feature this app has shipped was visible in its own
 * data before anyone thought to look. A per-session RPE field filled on three
 * days out of a hundred and eleven, a flag the whole 5/3/1 tracker waited on
 * set twice in eight months, four modules with no row ever written. All of it
 * was sitting in the backup.
 *
 * The question a reading here answers is "is this earning the space it takes",
 * and the honest answer is sometimes no.
 */

import type { WorkoutDaySession, ExerciseSessionState } from '@/db/dexie'
import { isRealSet } from '@/lib/progress'
import { sessionHasActivity } from '@/lib/workoutSession'
import { exerciseNameFor } from '@/data/obzen-program'
import { canonicalExerciseId } from '@/data/exercise-renames'

/** How often an optional field is actually filled in. */
export interface FieldUse {
  /** What the field is called where the user meets it, not in the schema. */
  label: string
  filled: number
  outOf: number
  /** What the field is counted over. */
  unit: 'days' | 'sets' | 'entries'
}

/** An exercise the logger put on screen, against what was logged on it. */
export interface MovementUse {
  exerciseId: string
  name: string
  offered: number
  trained: number
  sets: number
}

export interface UsageReading {
  fields: FieldUse[]
  /** Offered but rarely or never trained, worst first. */
  ignored: MovementUse[]
  /** Days the logger put a list on screen and nothing was logged. */
  untouchedDays: number
  daysWithAList: number
  /** Of everything the logger offered on days that were trained. */
  offeredOnTrainedDays: number
  touchedOnTrainedDays: number
}

/** Below this share of the days it was offered, a movement is being ignored. */
export const IGNORED_BELOW = 0.35

/** A movement needs this many outings before its rate means anything. */
export const MIN_OFFERS_TO_JUDGE = 4

function wasTrained(ex: ExerciseSessionState): boolean {
  return (ex.sets ?? []).some(isRealSet) || ex.status === 'complete'
}

function realSetCount(ex: ExerciseSessionState): number {
  return (ex.sets ?? []).filter(isRealSet).length
}

/**
 * Optional fields, counted over the rows that could have carried them.
 *
 * Only fields the user fills by hand are here. A field the app writes itself
 * says nothing about whether anyone wants it.
 */
function fieldUse(sessions: WorkoutDaySession[]): FieldUse[] {
  const days = sessions.length
  const exercises = sessions.flatMap(s => s.exercises ?? [])
  const sets = exercises.flatMap(e => (e.sets ?? []).filter(isRealSet))

  return [
    {
      label: 'Session marked finished',
      filled: sessions.filter(s => !!s.completedAt).length,
      outOf: days, unit: 'days',
    },
    {
      label: 'Day focus',
      filled: sessions.filter(s => !!s.focus).length,
      outOf: days, unit: 'days',
    },
    {
      // Not "did you fill the weight in": a bodyweight set stores 0, which is
      // a real answer and not a blank, and the two are indistinguishable once
      // written. Counting a stored 0 as filled made this read 100% and say
      // nothing. What it can honestly report is how much of the work carries
      // external load — on this log, a third of it does not.
      label: 'Set carries added weight',
      filled: sets.filter(x => typeof x.weight === 'number' && x.weight > 0).length,
      outOf: sets.length, unit: 'sets',
    },
    {
      label: 'AMRAP flag',
      filled: sets.filter(x => x.isAmrap === true).length,
      outOf: sets.length, unit: 'sets',
    },
    {
      label: 'Assistance flag',
      filled: sets.filter(x => x.isSupplemental === true).length,
      outOf: sets.length, unit: 'sets',
    },
    {
      label: 'Exercise note',
      filled: exercises.filter(e => !!e.cue).length,
      outOf: exercises.length, unit: 'entries',
    },
  ]
}

/**
 * Movements the logger keeps offering and the lifter keeps skipping.
 *
 * Judged only over days that were actually trained: a movement on a day
 * nobody showed up for was not refused, it was never reached.
 */
function ignoredMovements(trainedDays: WorkoutDaySession[]): MovementUse[] {
  const by = new Map<string, MovementUse>()

  for (const day of trainedDays) {
    for (const ex of day.exercises ?? []) {
      // Group by the canonical id, not the one stored on the row. A movement
      // logged under an older slug is the same movement, and counting the two
      // apart splits its record — Shoulder Press (Bar) read as 1 of 9 days
      // under one slug while 21 more sessions sat under the other, which is
      // exactly backwards from the 4 of 24 it has actually been trained.
      const id = canonicalExerciseId(ex.exerciseId)
      const seen = by.get(id) ?? {
        exerciseId: id,
        name: exerciseNameFor(id) || ex.name || id,
        offered: 0, trained: 0, sets: 0,
      }
      seen.offered += 1
      if (wasTrained(ex)) {
        seen.trained += 1
        seen.sets += realSetCount(ex)
      }
      by.set(id, seen)
    }
  }

  return [...by.values()]
    .filter(m => m.offered >= MIN_OFFERS_TO_JUDGE && m.trained / m.offered < IGNORED_BELOW)
    .sort((a, b) => a.trained / a.offered - b.trained / b.offered)
}

export function appUsage(sessions: WorkoutDaySession[]): UsageReading {
  const withAList = sessions.filter(s => (s.exercises ?? []).length > 0)
  const trained = withAList.filter(sessionHasActivity)

  const offeredOnTrainedDays = trained.reduce((n, s) => n + s.exercises.length, 0)
  const touchedOnTrainedDays = trained.reduce(
    (n, s) => n + s.exercises.filter(wasTrained).length, 0
  )

  return {
    fields: fieldUse(sessions),
    ignored: ignoredMovements(trained),
    untouchedDays: withAList.length - trained.length,
    daysWithAList: withAList.length,
    offeredOnTrainedDays,
    touchedOnTrainedDays,
  }
}

/** Modules with nothing in them, by the name the user knows them under. */
export interface EmptyModule { label: string; rows: number }

/**
 * Counted from the tables themselves rather than a list kept by hand, so a
 * module cannot quietly drop off this reading by being forgotten.
 */
export const MODULE_TABLES: { label: string; tables: string[] }[] = [
  { label: 'Training',  tables: ['workoutDaySessions'] },
  { label: 'Drums',     tables: ['drumSessions', 'rudimentLogs', 'jamSessions'] },
  { label: 'Calendar',  tables: ['calendarEvents'] },
  { label: 'Nutrition', tables: ['nutritionLogs', 'savedMeals'] },
  { label: 'Projects',  tables: ['boards', 'tasks'] },
  { label: 'Meetings',  tables: ['meetings', 'actionItems'] },
  { label: 'Yoga',      tables: ['yogaSessions'] },
  { label: 'Check-ins', tables: ['checkIns', 'progressPhotos'] },
  { label: 'Ayurveda',  tables: ['ayurvedaLogs'] },
  { label: 'Vedic',     tables: ['vedicLogs'] },
]
