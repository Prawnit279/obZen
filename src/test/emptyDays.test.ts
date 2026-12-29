import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/db/dexie'
import type { ExerciseSessionState, WorkoutDaySession } from '@/db/dexie'
import { hasNothingEntered, isRemovableDay, removeEmptyDays, REMOVED_DAYS_KEY } from '@/lib/emptyDays'
import { importAllDataFromJSON } from '@/lib/export'
import { PROFILE_ID } from '@/config/profiles'

// Invented dates.
const lift = (over: Partial<ExerciseSessionState> = {}): ExerciseSessionState =>
  ({ exerciseId: 'barbell-squat', status: 'pending', sets: [], ...over })
const row = (over: Partial<WorkoutDaySession> = {}): WorkoutDaySession =>
  ({ date: '2026-06-10', dayLabel: 'Day 1', profileId: PROFILE_ID, exercises: [lift()], order: ['barbell-squat'], ...over })
const set = { setNumber: 1, weight: 100, reps: 5, unit: 'lbs' as const, timestamp: '2026-06-10T15:00:00.000Z' }
const kept = async () => (await db.workoutDaySessions.toArray()).map(s => s.date).sort()
const backup = (data: unknown) => {
  const text = JSON.stringify({ metadata: { exportDate: '2026-06-20T10:00:00.000Z', appVersion: '1.0.0' }, data })
  return { text: async () => text } as unknown as File
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('hasNothingEntered', () => {
  it.each([
    ['a plan nobody touched', {}],
    ['a day with no exercises at all', { exercises: [], order: [] }],
  ])('is true of %s', (_, over) => expect(hasNothingEntered(row(over))).toBe(true))

  it.each([
    ['a logged set', { exercises: [lift({ sets: [set] })] }],
    ['an exercise marked skipped', { exercises: [lift(), lift({ exerciseId: 'deadlift', status: 'skipped' })] }],
    ['an exercise ticked complete', { exercises: [lift({ status: 'complete' })] }],
    ['a note', { exercises: [lift({ note: 'left knee' })] }],
    ['a finished workout', { completedAt: '2026-06-10T15:00:00.000Z' }],
    ['a circuit', { circuits: [{ id: 'c', name: 'A', rounds: 3 }] }],
    ['an effort rating from an older build', { rpe: 7 } as Partial<WorkoutDaySession>],
  ])('is false with %s', (_, over) => expect(hasNothingEntered(row(over))).toBe(false))
})

describe('isRemovableDay', () => {
  const skipped = (over: Partial<WorkoutDaySession> = {}) =>
    row({ date: '2026-05-20', exercises: [lift(), lift({ exerciseId: 'deadlift', status: 'skipped' })], ...over })

  it('takes a day with only skips on it, as far as those were reviewed', () => {
    expect(isRemovableDay(skipped())).toBe(true)
    expect(isRemovableDay(skipped({ date: '2026-06-10' }))).toBe(false)
  })

  it.each([
    ['a logged set', { exercises: [lift({ status: 'skipped' }), lift({ sets: [set] })] }],
    ['a note', { exercises: [lift({ status: 'skipped', note: 'sore' })] }],
    ['a finished workout', { completedAt: '2026-05-20T15:00:00.000Z' }],
  ])('keeps one that also has %s', (_, over) => expect(isRemovableDay(skipped(over))).toBe(false))
})

describe('removeEmptyDays', () => {
  it('takes only the empty ones, and keeps a copy of each', async () => {
    const empty = { ...row(), id: 1 }
    await db.workoutDaySessions.bulkAdd([empty, row({ date: '2026-06-12', exercises: [lift({ sets: [set] })] })])

    expect(await removeEmptyDays()).toBe(1)
    expect(await kept()).toEqual(['2026-06-12'])
    const copy = await db.meta.where('key').equals(REMOVED_DAYS_KEY).first()
    expect(JSON.parse(copy!.value)).toEqual([empty])
  })

  it('adds to the copy on a later run, and writes nothing when there is nothing to do', async () => {
    await db.workoutDaySessions.add(row())
    await removeEmptyDays()
    await db.workoutDaySessions.add(row({ date: '2026-06-11' }))
    await removeEmptyDays()
    expect(await removeEmptyDays()).toBe(0)

    const copies = await db.meta.where('key').equals(REMOVED_DAYS_KEY).toArray()
    expect(copies).toHaveLength(1)
    expect(JSON.parse(copies[0].value).map((s: WorkoutDaySession) => s.date)).toEqual(['2026-06-10', '2026-06-11'])
  })

  it('leaves days after the ones that were reviewed', async () => {
    await db.workoutDaySessions.add(row({ date: '2027-01-04' }))
    expect(await removeEmptyDays()).toBe(0)
  })
})

describe('restoring an older backup', () => {
  it('does not bring the empty days back', async () => {
    await importAllDataFromJSON(backup({
      workout: { daySessions: [row(), row({ date: '2026-06-12', exercises: [lift({ sets: [set] })] })] },
    }))
    expect(await kept()).toEqual(['2026-06-12'])
  })

  it('keeps this device’s copy when the file carries one under another id', async () => {
    // `key` is unique, so writing the file's row beside this one failed the
    // whole restore, workouts included.
    await db.workoutDaySessions.add(row())
    await removeEmptyDays()
    const mine = await db.meta.where('key').equals(REMOVED_DAYS_KEY).first()

    await importAllDataFromJSON(backup({
      workout: { daySessions: [row({ date: '2026-06-12', exercises: [lift({ sets: [set] })] })] },
      app: { meta: [{ id: 99, key: REMOVED_DAYS_KEY, value: '[]' }, { id: mine!.id, key: 'other', value: '1' }] },
    }))

    expect(await kept()).toEqual(['2026-06-12'])
    expect(await db.meta.where('key').equals(REMOVED_DAYS_KEY).first()).toEqual(mine)
    expect((await db.meta.where('key').equals('other').first())?.value).toBe('1')
  })
})
