import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { db } from '@/db/dexie'
import { PROFILE_ID } from '@/config/profiles'
import Workout from '@/pages/Workout'

/** Only the date box changes the date being logged. Invented week: Wed 9 June 2027. */
const Where = () => <output>{useLocation().pathname}</output>
const train = () => render(
  <MemoryRouter initialEntries={['/workout']}>
    <Routes><Route path="/workout" element={<Workout />} /><Route path="*" element={<Where />} /></Routes>
  </MemoryRouter>
)
const date = () => document.querySelector<HTMLInputElement>('#session-date')!.value
const tab = (name: RegExp) => screen.findByRole('button', { name }, { timeout: 5000 })
const lit = () => [...document.querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent)
  .filter(t => /^(Day \d|Rest)$/.test(t!))

let monday: number
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-06-09T12:00:00-04:00') })
  await db.delete()
  await db.open()
  monday = await db.workoutDaySessions.add({
    date: '2027-06-07', dayLabel: 'Day 1', profileId: PROFILE_ID, order: ['deadlift'],
    exercises: [{
      exerciseId: 'deadlift', status: 'complete',
      sets: [{ setNumber: 1, weight: 100, reps: 5, unit: 'lbs', timestamp: '2027-06-07T16:00:00.000Z' }],
    }],
  }) as number
})
afterEach(() => { cleanup(); vi.useRealTimers() })

describe('day tabs in Train', () => {
  it('open an earlier day’s session instead of moving the date to it', async () => {
    train()
    fireEvent.click(await tab(/^Day 1, trained/))
    expect(screen.getByText(`/workout/session/${monday}`)).toBeTruthy()
  })

  it('keep a date picked by hand', async () => {
    train()
    await tab(/^Day 1, trained/)
    fireEvent.change(document.querySelector('#session-date')!, { target: { value: '2027-06-08' } })
    fireEvent.click(await tab(/^Day 2, not yet trained/))
    expect(date()).toBe('2027-06-08')
  })

  it('light up one tab at a time', async () => {
    train()
    await tab(/^Day 1, trained/) // the week has loaded
    expect(lit()).toEqual(['Day 2'])
    fireEvent.click(screen.getByRole('button', { name: 'Rest' }))
    expect(lit()).toEqual(['Rest'])
  })
})
