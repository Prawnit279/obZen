import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'

/**
 * Days that were opened and never logged, cleared out.
 *
 * Until 2026-12 opening a day in Train saved its whole template, so the log
 * holds dozens of rows with nothing in them. Nothing counts them, but they are
 * read on every screen and travel in every backup. The logger no longer writes
 * one, so this only reaches days up to the ones Pronit agreed to lose.
 */
const LAST_REVIEWED = '2026-12-27'

/** A skip is something entered, so days holding only skips were agreed separately. */
const LAST_SKIPS_REVIEWED = '2026-05-31'

/** `meta` key the removed rows are kept under. It is part of every backup. */
export const REMOVED_DAYS_KEY = 'removed-empty-days'

/**
 * True when the lifter put nothing into the day.
 *
 * Stricter than `!sessionHasActivity`: a skipped exercise or a note is not
 * training, but someone entered it.
 */
export function hasNothingEntered(s: WorkoutDaySession): boolean {
  return !s.completedAt
    && !s.circuits?.length
    // Builds before the leaner logger stored an effort rating.
    && (s as { rpe?: unknown }).rpe == null
    && s.exercises.every(e => e.status === 'pending' && e.sets.length === 0 && !e.note)
}

/** An empty day old enough to be one of those reviewed. */
export function isRemovableDay(s: WorkoutDaySession): boolean {
  if (s.date > LAST_REVIEWED) return false
  if (s.date > LAST_SKIPS_REVIEWED) return hasNothingEntered(s)
  return hasNothingEntered({
    ...s,
    exercises: s.exercises.map(e => (e.status === 'skipped' ? { ...e, status: 'pending' } : e)),
  })
}

/** Removes them from this device, copying each into `meta` first. Returns how many went. */
export async function removeEmptyDays(): Promise<number> {
  return db.transaction('rw', db.workoutDaySessions, db.meta, async () => {
    const empty = (await db.workoutDaySessions.toArray()).filter(isRemovableDay)
    if (empty.length === 0) return 0

    const copy = await db.meta.where('key').equals(REMOVED_DAYS_KEY).first()
    const earlier = copy ? JSON.parse(copy.value) as WorkoutDaySession[] : []
    await db.meta.put({ ...copy, key: REMOVED_DAYS_KEY, value: JSON.stringify([...earlier, ...empty]) })
    await db.workoutDaySessions.bulkDelete(empty.map(s => s.id!))
    return empty.length
  })
}
