import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'
import { sessionProfile } from '@/lib/workoutSession'
import { localISO } from '@/lib/utils'

/**
 * Sessions filed a day late, put back.
 *
 * Until 2026-12-28 `todayISO` returned the UTC date, so a session finished in
 * the evening was stored under tomorrow. The row still says so: its `date` is
 * the UTC day it was logged at, and the local day is the one before.
 *
 * Found by that mark rather than by a list, since a list would publish someone's
 * training dates. The mark alone reaches further than what was agreed, so it
 * stops at the last session Pronit reviewed.
 */
const LAST_REVIEWED = '2026-12-17'

/**
 * When the session was logged: finished, or its earliest set if it never was.
 * The earliest because a set corrected days later carries the later time.
 */
export function loggedAt(s: WorkoutDaySession): string | undefined {
  return s.completedAt
    ?? s.exercises.flatMap(e => e.sets.map(x => x.timestamp)).filter(Boolean).sort()[0]
}

/** The session under the day it was trained on; the same object if it already is. */
export function onTrainedDate(s: WorkoutDaySession): WorkoutDaySession {
  const at = loggedAt(s)
  if (s.date > LAST_REVIEWED || !at?.startsWith(s.date)) return s
  const trained = localISO(new Date(at))
  return trained < s.date ? { ...s, date: trained } : s
}

/**
 * Correct the rows already on this device. Returns how many moved.
 *
 * Safe on every launch: a moved row no longer carries the mark. One whose day
 * is already taken is left alone, because two rows under one date and label
 * would leave the logger able to open only the first.
 */
export async function moveLateSessions(): Promise<number> {
  return db.transaction('rw', db.workoutDaySessions, async () => {
    const rows = await db.workoutDaySessions.toArray()
    const keyOf = (s: WorkoutDaySession) => `${sessionProfile(s)}::${s.date}::${s.dayLabel}`
    const taken = new Set(rows.map(keyOf))

    const moves = rows.map(onTrainedDate).filter((s, i) => s !== rows[i] && !taken.has(keyOf(s)))
    for (const s of moves) await db.workoutDaySessions.update(s.id!, { date: s.date })
    return moves.length
  })
}
