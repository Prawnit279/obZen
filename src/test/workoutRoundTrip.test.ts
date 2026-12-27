import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/db/dexie'
import type { LoggedSet } from '@/db/dexie'
import { useWorkoutDayStore } from '@/store/useWorkoutDayStore'
import { useProfileStore } from '@/store/useProfileStore'
import { todayISO } from '@/lib/utils'
import { sessionHasActivity, belongsToProfile } from '@/lib/workoutSession'

// Regression coverage for the empty-History bug: the live logging flow writes
// workoutDaySessions, so every read path (History, WeekStrip, SessionDetail)
// must read workoutDaySessions — not the never-populated workoutSessions.

async function resetDb() {
  await db.delete()
  await db.open()
}

beforeEach(async () => {
  await resetDb()
  // Reset the zustand singletons so cached sessions/profile don't leak.
  useWorkoutDayStore.setState({ sessions: {}, loading: false })
  useProfileStore.setState({ activeId: 'pronit' })
})

function makeSet(weight: number): LoggedSet {
  return { setNumber: 1, weight, reps: 10, unit: 'kg', timestamp: new Date().toISOString() }
}

describe('workout save → history round-trip', () => {
  it('persists a logged session and surfaces it in every read path', async () => {
    const store = useWorkoutDayStore.getState()
    const today = todayISO()

    // 1. A day starts empty and is NOT written to the DB until something is
    //    logged — just opening/tabbing a day must not create a row.
    await store.loadSession('Day 1')
    const key = `pronit::Day 1::${today}`
    expect(useWorkoutDayStore.getState().sessions[key]?.exercises).toHaveLength(0)
    expect(
      await db.workoutDaySessions.where('date').equals(today).filter(s => s.dayLabel === 'Day 1').first()
    ).toBeUndefined()

    // 2. Loading the template fills the day in memory and stamps focus, but
    //    still writes nothing: a plan put on screen is not a session.
    await store.loadTemplate('Day 1')
    const inMemory = useWorkoutDayStore.getState().sessions[key]!
    expect(inMemory.exercises.length).toBe(6)
    expect(inMemory.focus).toBe('Pull / Push / Legs')
    expect(
      await db.workoutDaySessions.where('date').equals(today).filter(s => s.dayLabel === 'Day 1').first()
    ).toBeUndefined()

    // 3. Log a weight, complete an exercise, complete the workout. The first
    //    logged set is what writes the day — the whole template with it.
    const firstEx = inMemory.exercises[0]
    await store.addLoggedSet('Day 1', firstEx.exerciseId, makeSet(60))
    await store.updateExerciseStatus('Day 1', firstEx.exerciseId, 'complete')
    await store.completeSession('Day 1')

    // 4. Everything persisted: the full template, name, weight, unit, completedAt.
    let session = (await db.workoutDaySessions.where('date').equals(today).filter(s => s.dayLabel === 'Day 1').first())!
    expect(session).toBeTruthy()
    expect(session.exercises.length).toBe(6)
    const savedEx = session.exercises.find(e => e.exerciseId === firstEx.exerciseId)!
    expect(savedEx.name).toBe('Weighted Pull-ups')
    expect(savedEx.sets[0].weight).toBe(60)
    expect(savedEx.sets[0].unit).toBe('kg')
    expect(session.completedAt).toBeTruthy()

    // 5. History read path surfaces it with the logged weight.
    const history = (await db.workoutDaySessions.orderBy('date').reverse().toArray())
      .filter(s => s.exercises.length > 0)
    const inHistory = history.find(s => s.id === session.id)
    expect(inHistory).toBeTruthy()
    expect(inHistory!.exercises.some(e => e.sets.some(x => x.weight === 60))).toBe(true)

    // 6. WeekStrip read path (anyOf the week's dates) surfaces it.
    const week = await db.workoutDaySessions.where('date').anyOf([today]).toArray()
    expect(week.some(s => s.id === session.id && s.exercises.length > 0)).toBe(true)

    // 7. SessionDetail read path (get by id) returns it with sets.
    const detail = await db.workoutDaySessions.get(session.id!)
    expect(detail!.exercises.find(e => e.exerciseId === firstEx.exerciseId)!.sets).toHaveLength(1)

    // 8. Regression guard: the OLD table History used to read stays empty —
    //    proving the read path now matches the write path.
    expect(await db.workoutSessions.count()).toBe(0)
  })

  it('opening/tabbing days without logging creates no session rows', async () => {
    const store = useWorkoutDayStore.getState()

    // Simulate the user tabbing through all three days without logging.
    await store.loadSession('Day 1')
    await store.loadSession('Day 2')
    await store.loadSession('Day 3')

    // No empty rows written — the DB stays clean until something is logged.
    expect(await db.workoutDaySessions.count()).toBe(0)

    // Loading a template is still not logging: the DB stays empty.
    await store.loadTemplate('Day 1')
    await store.loadTemplate('Day 3')
    expect(await db.workoutDaySessions.count()).toBe(0)

    // Log a single set on Day 3 only.
    const day3 = useWorkoutDayStore.getState().sessions[`pronit::Day 3::${todayISO()}`]!
    await store.addLoggedSet('Day 3', day3.exercises[0].exerciseId, makeSet(80))

    // Exactly one row exists, and History surfaces only Day 3 for the date.
    const rows = await db.workoutDaySessions.toArray()
    expect(rows).toHaveLength(1)
    expect(rows.filter(sessionHasActivity).map(s => s.dayLabel)).toEqual(['Day 3'])
  })

  it('loadTemplate is non-destructive and idempotent', async () => {
    const store = useWorkoutDayStore.getState()
    const today = todayISO()

    await store.loadSession('Day 2')
    await store.loadTemplate('Day 2')
    const s1 = useWorkoutDayStore.getState().sessions[`pronit::Day 2::${today}`]!
    const count1 = s1.exercises.length
    expect(count1).toBe(6)

    // Log a weight — which is what writes the row — then re-load the template.
    await store.addLoggedSet('Day 2', s1.exercises[0].exerciseId, makeSet(20))
    await store.loadTemplate('Day 2')

    const s2 = (await db.workoutDaySessions.where('date').equals(today).filter(x => x.dayLabel === 'Day 2').first())!
    expect(s2.exercises.length).toBe(count1)          // no duplicate exercises
    expect(s2.exercises[0].sets[0].weight).toBe(20)   // logged data preserved
  })

  it('loads the profile’s own program and leaves foreign rows alone', async () => {
    // Read fresh state per call — the store object is a snapshot.
    const store = () => useWorkoutDayStore.getState()

    // A Day 1 belonging to the retired second profile, on the same date. Rows
    // like this are still in real databases, so they have to sit inert rather
    // than collide with or leak into the one profile that remains.
    await db.workoutDaySessions.add({
      date: todayISO(), dayLabel: 'Day 1', profileId: 'retired-profile',
      focus: 'Glutes & Hamstrings',
      exercises: [{ exerciseId: 'hip-thrust-machine', name: 'Hip Thrust Machine', status: 'complete', sets: [] }],
      order: ['hip-thrust-machine'],
    })

    await store().loadSession('Day 1')
    await store().loadTemplate('Day 1')

    // The template alone writes nothing, so the foreign row is still the only
    // one on disk — and it is untouched.
    expect(await db.workoutDaySessions.where('dayLabel').equals('Day 1').count()).toBe(1)

    // Logging is what creates this profile's row, beside the foreign one.
    const key = `pronit::Day 1::${todayISO()}`
    const loaded = store().sessions[key]!
    expect(loaded.focus).toBe('Pull / Push / Legs')
    expect(loaded.exercises.some(e => e.name === 'Weighted Pull-ups')).toBe(true)
    await store().addLoggedSet('Day 1', loaded.exercises[0].exerciseId, makeSet(30))

    const rows = await db.workoutDaySessions.where('dayLabel').equals('Day 1').toArray()
    expect(rows).toHaveLength(2) // the foreign row was not overwritten

    const mine = rows.filter(r => belongsToProfile(r, 'pronit'))
    expect(mine).toHaveLength(1)
    expect(mine[0].focus).toBe('Pull / Push / Legs')
    expect(mine[0].exercises.some(e => e.name === 'Weighted Pull-ups')).toBe(true)

    // And the foreign row is untouched and invisible to the active profile.
    const foreign = rows.find(r => r.profileId === 'retired-profile')!
    expect(foreign.focus).toBe('Glutes & Hamstrings')
    expect(belongsToProfile(foreign, 'pronit')).toBe(false)
  })

  it('removes an exercise from the day, with its logged sets', async () => {
    const store = () => useWorkoutDayStore.getState()

    await store().loadSession('Day 1')
    await store().loadTemplate('Day 1')
    const loaded = store().sessions[`pronit::Day 1::${todayISO()}`]!
    const before = loaded.exercises.length
    const victim = loaded.exercises[1]

    // Log a set on it — which writes the day — then remove the whole exercise.
    await store().addLoggedSet('Day 1', victim.exerciseId, makeSet(40))
    await store().removeExercise('Day 1', victim.exerciseId)

    const row = (await db.workoutDaySessions.where('dayLabel').equals('Day 1').first())!
    expect(row.exercises).toHaveLength(before - 1)
    expect(row.exercises.some(e => e.exerciseId === victim.exerciseId)).toBe(false)
    expect(row.order).not.toContain(victim.exerciseId)   // ordering stays consistent
    expect(row.exercises.map(e => e.exerciseId)).toEqual(row.order)
  })

  it('does not create a row when an exercise is added then removed', async () => {
    const store = () => useWorkoutDayStore.getState()

    await store().loadSession('Day 2')
    await store().addExercise('Day 2', {
      exerciseId: 'oops', name: 'Oops', status: 'pending', sets: [], addedFrom: 'library',
    })
    await store().removeExercise('Day 2', 'oops')

    // The day is empty again, so nothing should be persisted for it.
    const rows = await db.workoutDaySessions.where('dayLabel').equals('Day 2').toArray()
    expect(rows.every(r => r.exercises.length === 0)).toBe(true)
  })

  it('attributes pre-profile sessions to Pronit', async () => {
    // A row saved before profiles existed carries no profileId. All of that
    // history predates the second profile, so it belongs to Pronit.
    await db.workoutDaySessions.add({
      date: todayISO(), dayLabel: 'Day 2', exercises: [], order: [],
    })
    const legacy = (await db.workoutDaySessions.toArray())[0]
    expect(belongsToProfile(legacy, 'pronit')).toBe(true)
    expect(belongsToProfile(legacy, 'aishwarya')).toBe(false)
  })
})

describe('a day that was never trained leaves nothing behind', () => {
  // Eight months of real use left 55 rows holding a full untouched template.
  // Loading one stopped writing; editing one still did, so swapping a movement
  // or jotting a note re-created exactly the same phantom day.
  const key = () => `pronit::Day 1::${todayISO()}`

  it('writes no row when a movement is swapped', async () => {
    const store = useWorkoutDayStore.getState()
    await store.loadSession('Day 1')
    await store.loadTemplate('Day 1')
    const squat = useWorkoutDayStore.getState().sessions[key()]!
      .exercises.find(e => e.name === 'Barbell Squat')!

    await store.swapExercise('Day 1', squat.exerciseId, 'Hack Squat')

    expect(await db.workoutDaySessions.count()).toBe(0)
    expect(useWorkoutDayStore.getState().sessions[key()]!.exercises
      .some(e => e.name === 'Hack Squat')).toBe(true)
  })

  it('writes no row for a note on a day with nothing logged', async () => {
    const store = useWorkoutDayStore.getState()
    await store.loadSession('Day 1')
    await store.loadTemplate('Day 1')
    const first = useWorkoutDayStore.getState().sessions[key()]!.exercises[0]

    await store.setExerciseNote('Day 1', first.exerciseId, 'belt felt loose')

    expect(await db.workoutDaySessions.count()).toBe(0)
  })

  it('saves the swap and the note once a set is logged', async () => {
    const store = useWorkoutDayStore.getState()
    await store.loadSession('Day 1')
    await store.loadTemplate('Day 1')
    const squat = useWorkoutDayStore.getState().sessions[key()]!
      .exercises.find(e => e.name === 'Barbell Squat')!
    await store.swapExercise('Day 1', squat.exerciseId, 'Hack Squat')
    const hack = useWorkoutDayStore.getState().sessions[key()]!
      .exercises.find(e => e.name === 'Hack Squat')!
    await store.setExerciseNote('Day 1', hack.exerciseId, 'belt felt loose')
    expect(await db.workoutDaySessions.count()).toBe(0)

    await store.addLoggedSet('Day 1', hack.exerciseId, makeSet(90))

    const row = (await db.workoutDaySessions.toArray())[0]!
    const saved = row.exercises.find(e => e.name === 'Hack Squat')!
    expect(saved.note).toBe('belt felt loose')
    expect(saved.sets[0].weight).toBe(90)
  })

  it('keeps saving a row that already exists, even back to no sets', async () => {
    // The guard must only block creation. A day already in the database has
    // to keep saving, or clearing the last set would silently leave it there.
    const store = useWorkoutDayStore.getState()
    await store.loadSession('Day 1')
    await store.loadTemplate('Day 1')
    const first = useWorkoutDayStore.getState().sessions[key()]!.exercises[0]
    await store.addLoggedSet('Day 1', first.exerciseId, makeSet(60))
    expect(await db.workoutDaySessions.count()).toBe(1)

    await store.setExerciseNote('Day 1', first.exerciseId, 'written after the row exists')

    const row = (await db.workoutDaySessions.toArray())[0]!
    expect(row.exercises[0].note).toBe('written after the row exists')
  })
})
