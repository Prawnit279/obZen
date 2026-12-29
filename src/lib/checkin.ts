import { db } from '@/db/dexie'
import type { CheckIn } from '@/db/dexie'
import type { Tip } from '@/lib/guidance'
import { todayISO, localISO } from '@/lib/utils'

export async function saveCheckIn(data: Omit<CheckIn, 'id'>): Promise<number> {
  const existing = await db.checkIns.where('date').equals(data.date).first()
  if (existing?.id != null) {
    await db.checkIns.update(existing.id, data)
    return existing.id
  }
  return (await db.checkIns.add(data)) as number
}

export async function getTodayCheckIn(): Promise<CheckIn | undefined> {
  return db.checkIns.where('date').equals(todayISO()).first()
}

export async function getRecentCheckIns(days = 7): Promise<CheckIn[]> {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  const cutoffISO = localISO(cutoff)
  return db.checkIns.where('date').aboveOrEqual(cutoffISO).toArray()
}

export function calcWorkoutStreak(sessions: { date: string; completedAt?: string }[]): number {
  const completedDates = new Set(
    sessions.filter(s => s.completedAt).map(s => s.date)
  )
  let streak = 0
  const d = new Date()
  while (true) {
    const iso = localISO(d)
    if (completedDates.has(iso)) {
      streak++
      d.setDate(d.getDate() - 1)
    } else {
      break
    }
  }
  return streak
}

/** What today's check-in says to change about the session. */
export function checkInTips(checkIn: CheckIn | undefined): Tip[] {
  if (!checkIn) return []
  const low = [
    checkIn.soreness === 'high' && 'High soreness.',
    checkIn.energy <= 2 && 'Low energy.',
  ].filter(Boolean)
  return [
    ...(low.length > 0 ? [{
      id: 'low-readiness', tone: 'watch' as const,
      headline: 'Low readiness today.',
      action: 'Consider rest only today.',
      basis: low.join(' '),
    }] : []),
    ...(checkIn.forearmFatigue ? [{
      id: 'forearm', tone: 'watch' as const,
      headline: 'Your forearms are tired.',
      action: 'Reduce pull-up volume. Skip Hammer Curls.',
      basis: "From today's check-in.",
    }] : []),
  ]
}
