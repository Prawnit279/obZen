import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'
import { moveLateSessions, onTrainedDate } from '@/lib/lateDates'
import { importAllDataFromJSON } from '@/lib/export'
import { PROFILE_ID } from '@/config/profiles'

// Invented dates. The suite runs in Toronto (vitest.config), where 01:30 UTC is
// 9:30pm the evening before.
const row = (over: Partial<WorkoutDaySession> = {}): WorkoutDaySession => ({
  date: '2026-06-10', dayLabel: 'Day 1', profileId: PROFILE_ID,
  completedAt: '2026-06-10T01:30:00.000Z',
  exercises: [{
    exerciseId: 'barbell-squat', status: 'complete',
    sets: [{ setNumber: 1, weight: 100, reps: 5, unit: 'lbs', timestamp: '2026-06-10T01:00:00.000Z' }],
  }],
  order: ['barbell-squat'],
  ...over,
})
const dates = async () => (await db.workoutDaySessions.toArray()).map(s => s.date).sort()
const backupOf = (rows: WorkoutDaySession[]) => {
  const text = JSON.stringify({
    metadata: { exportDate: '2026-06-20T10:00:00.000Z', appVersion: '1.0.0' },
    data: { workout: { daySessions: rows } },
  })
  return { text: async () => text } as unknown as File
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('onTrainedDate', () => {
  it('puts an evening session under the day it was trained', () => {
    expect(onTrainedDate(row()).date).toBe('2026-06-09')
  })

  it('goes by the first set when it was never marked finished', () => {
    const s = row({ completedAt: undefined })
    expect(onTrainedDate(s).date).toBe('2026-06-09')
    // A set corrected days later does not say when the session was.
    const later = { ...s.exercises[0].sets[0], setNumber: 2, timestamp: '2026-06-11T14:00:00.000Z' }
    expect(onTrainedDate({ ...s, exercises: [{ ...s.exercises[0], sets: [later, ...s.exercises[0].sets] }] }).date)
      .toBe('2026-06-09')
  })

  it.each([
    ['one with no times on it', { completedAt: undefined, exercises: [] }],
    ['one finished in the afternoon', { completedAt: '2026-06-10T19:00:00.000Z' }],
    ['one logged for a day in the past', { date: '2026-06-02' }],
    ['one after the last reviewed', { date: '2026-12-22', completedAt: '2026-12-22T02:00:00.000Z' }],
  ])('leaves %s alone', (_, over) => {
    const s = row(over)
    expect(onTrainedDate(s)).toBe(s)
  })
})

describe('moveLateSessions', () => {
  it('changes the date and nothing else, once', async () => {
    const id = await db.workoutDaySessions.add(row())
    const before = await db.workoutDaySessions.get(id)

    expect(await moveLateSessions()).toBe(1)
    expect(await db.workoutDaySessions.get(id)).toEqual({ ...before, date: '2026-06-09' })
    expect(await moveLateSessions()).toBe(0)
    expect(await dates()).toEqual(['2026-06-09'])
  })

  it('does not put two sessions under one day and label', async () => {
    await db.workoutDaySessions.bulkAdd([row(), row({ date: '2026-06-09', completedAt: '2026-06-09T16:00:00.000Z' })])
    expect(await moveLateSessions()).toBe(0)
    expect(await dates()).toEqual(['2026-06-09', '2026-06-10'])
  })
})

describe('restoring a backup made before the move', () => {
  it('does not bring the late copy back beside the moved one', async () => {
    await db.workoutDaySessions.add(row())
    await moveLateSessions()
    await importAllDataFromJSON(backupOf([row()]))
    expect(await dates()).toEqual(['2026-06-09'])
  })

  it('files it correctly on a new phone', async () => {
    await importAllDataFromJSON(backupOf([row()]))
    expect(await dates()).toEqual(['2026-06-09'])
  })

  it('keeps it when neither was marked finished and they are different sessions', async () => {
    const at = (timestamp: string) => [{ ...row().exercises[0], sets: [{ ...row().exercises[0].sets[0], timestamp }] }]
    await db.workoutDaySessions.add(row({ date: '2026-06-09', completedAt: undefined, exercises: at('2026-06-09T16:00:00.000Z') }))
    await importAllDataFromJSON(backupOf([row({ completedAt: undefined })]))
    expect(await dates()).toEqual(['2026-06-09', '2026-06-10'])
  })

  it('keeps it when a different session already holds that day', async () => {
    await db.workoutDaySessions.add(row({ date: '2026-06-09', completedAt: '2026-06-09T16:00:00.000Z' }))
    await importAllDataFromJSON(backupOf([row()]))
    expect(await dates()).toEqual(['2026-06-09', '2026-06-10'])
  })
})
