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
