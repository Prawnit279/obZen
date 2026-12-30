/** Train: one exercise open at a time, with the set to do next marked. Invented dates. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { db } from '@/db/dexie'
import { PROFILE_ID } from '@/config/profiles'
import { useWorkoutDayStore } from '@/store/useWorkoutDayStore'
import Workout from '@/pages/Workout'

const TODAY = '2027-06-09'
const saved = { setNumber: 1, weight: 100, reps: 5, unit: 'lbs' as const, timestamp: `${TODAY}T16:00:00.000Z` }

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00-04:00`) })
  useWorkoutDayStore.setState({ sessions: {} })
  await db.delete()
  await db.open()
  await db.checkIns.add({ date: TODAY, mood: 3, energy: 1, soreness: 'high', forearmFatigue: true })
  await db.workoutDaySessions.add({
    date: TODAY, dayLabel: 'Day 1', profileId: PROFILE_ID, order: ['deadlift', 'bar-dips', 'face-pulls'],
    exercises: [
      { exerciseId: 'deadlift', name: 'Deadlift', status: 'pending', sets: [saved, { ...saved, setNumber: 2, reps: 0, timestamp: '' }] },
      { exerciseId: 'bar-dips', name: 'Bar Dips', status: 'pending', sets: [] },
      { exerciseId: 'face-pulls', name: 'Face Pulls', status: 'pending', sets: [] },
    ],
  })
})
afterEach(() => { cleanup(); vi.useRealTimers() })

const train = async () => {
  render(<MemoryRouter initialEntries={['/workout']}><Workout /></MemoryRouter>)
  await row(/^Deadlift/)
}
const row = (name: RegExp) => screen.findByRole('button', { name }, { timeout: 5000 })
const isOpen = async (name: RegExp) => (await row(name)).getAttribute('aria-expanded') === 'true'

describe('the exercise list in Train', () => {
  it('opens the first unfinished exercise and leaves the rest as rows with a set count', async () => {
    await train()
    expect(await isOpen(/^Deadlift.*1 set$/)).toBe(true)
    expect(await isOpen(/^Bar Dips.*0 sets$/)).toBe(false)
  })

  it('opens another when tapped, and closes the first', async () => {
    await train()
    fireEvent.click(await row(/^Face Pulls/))
    expect(await isOpen(/^Face Pulls/)).toBe(true)
    expect(await isOpen(/^Deadlift/)).toBe(false)
  })

  it('moves on by itself once an exercise is complete', async () => {
    await train()
    fireEvent.click(screen.getByRole('button', { name: 'Complete Deadlift' }))
    await waitFor(async () => expect(await isOpen(/^Bar Dips/)).toBe(true))
  })

  it('marks the first set not saved yet', async () => {
    await train()
    const next = document.querySelectorAll('[data-open="true"] [aria-current="step"]')
    expect([...next].map(x => x.textContent)).toEqual([expect.stringMatching(/^Set 2/)])
  })

  it('keeps numbers typed and not saved while another exercise is open', async () => {
    await train()
    const weight = () => document.querySelector<HTMLInputElement>('[data-open="true"] [aria-label="Weight, set 2"]')!
    fireEvent.change(weight(), { target: { value: '225' } })
    fireEvent.click(await row(/^Face Pulls/))
    fireEvent.click(await row(/^Deadlift/))
    expect(weight().value).toBe('225')
  })

  it('leaves the readiness warning to Home', async () => {
    await train()
    expect(screen.queryByText(/low readiness/i)).toBeNull()
    expect(screen.getByRole('button', { name: 'Add exercise' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Finish workout' })).toBeInTheDocument()
  })
})

describe('adding from the Exercises section', () => {
  const addPlank = async () => {
    fireEvent.click(await row(/^Calisthenics/))
    fireEvent.click(await row(/^Core/))
    fireEvent.click(await row(/^Add Plank to today$/))
    await row(/^Plank is on today$/)
  }

  it('puts the exercise on the day already under way, once', async () => {
    render(<MemoryRouter initialEntries={['/workout?tab=exercises']}><Workout /></MemoryRouter>)
    await addPlank()
    expect(screen.getByRole('button', { name: 'Plank is on today' })).toBeDisabled()
    const [day] = await db.workoutDaySessions.toArray()
    expect(day.order).toEqual(['deadlift', 'bar-dips', 'face-pulls', 'plank'])
  })

  it('saves nothing before a set is logged, and still leaves the plan to load', async () => {
    await db.workoutDaySessions.clear()
    render(<MemoryRouter initialEntries={['/workout?tab=exercises']}><Workout /></MemoryRouter>)
    await addPlank()
    expect(await db.workoutDaySessions.count()).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Program' }))
    expect(await row(/^Load Day 1/)).toBeInTheDocument()
    await useWorkoutDayStore.getState().startSession('Day 1', 'deadlift', TODAY)
    const [day] = Object.values(useWorkoutDayStore.getState().sessions)
    expect(day.order).toEqual(expect.arrayContaining(['plank', 'deadlift', 'weighted-pull-ups']))
  })
})

describe('Start session on Home', () => {
  const start = async (lift: string) => {
    render(<MemoryRouter initialEntries={[`/workout?start=${lift}`]}><Workout /></MemoryRouter>)
    await screen.findByRole('button', { name: 'Finish workout' }, { timeout: 5000 })
  }
  const today = () => db.workoutDaySessions.where('date').equals(TODAY).count()

  it('loads the day and opens it at the lift', async () => {
    await db.workoutDaySessions.clear()
    await start('deadlift')
    expect(await isOpen(/^Deadlift.*0 sets$/)).toBe(true)
    expect(await isOpen(/^Weighted Pull-ups/)).toBe(false)
    expect(await today()).toBe(0)
  })

  it('puts the lift first when the day does not hold it', async () => {
    await db.workoutDaySessions.clear()
    await start('bench-press')
    expect(await isOpen(/^Bench Press/)).toBe(true)
    expect(Object.values(useWorkoutDayStore.getState().sessions)[0].order.slice(0, 2)).toEqual(['bench-press', 'weighted-pull-ups'])
  })

  it('leaves a day already under way as it stands', async () => {
    await start('bench-press')
    expect(await isOpen(/^Deadlift.*1 set$/)).toBe(true)
    expect(screen.queryByRole('button', { name: /^Bench Press/ })).toBeNull()
  })

  it('does not bring back a lift taken out after starting', async () => {
    await db.workoutDaySessions.clear()
    await start('bench-press')
    await useWorkoutDayStore.getState().removeExercise('Day 1', 'bench-press', TODAY)
    fireEvent.click(screen.getByRole('button', { name: 'History' }))
    fireEvent.click(screen.getByRole('button', { name: 'Program' }))
    expect(await isOpen(/^Weighted Pull-ups/)).toBe(true)
    expect(screen.queryByRole('button', { name: /^Bench Press/ })).toBeNull()
  })
})
