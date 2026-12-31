/** Home: today's readiness, the lift to do, and advice moved here from Progress. Invented dates. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { db } from '@/db/dexie'
import type { CheckIn, LoggedSet, WorkoutDaySession } from '@/db/dexie'
import { PROFILE_ID } from '@/config/profiles'
import Dashboard from '@/pages/Dashboard'
import { useBlockStore } from '@/store/useBlockStore'
import type { ActiveBlock } from '@/store/useBlockStore'
import { useIntakeStore } from '@/store/useIntakeStore'
import { useNextLiftStore } from '@/store/useNextLiftStore'
import { checkInTips } from '@/lib/checkin'
import { rankTips } from '@/lib/coach'
import { nextLift } from '@/lib/nextLift'
import { progressTips } from '@/lib/progressTips'
import { weekPrescription } from '@/lib/block'

const TODAY = '2027-06-09'
const Train = () => <p>Train is open {useLocation().search}</p>
const set = (weight: number, reps: number, extra: Partial<LoggedSet> = {}): LoggedSet =>
  ({ setNumber: 1, weight, reps, unit: 'lbs', timestamp: '2027-06-01T12:00:00.000Z', ...extra })
const session = (date: string, exerciseId: string, sets: LoggedSet[]): WorkoutDaySession => ({
  date, dayLabel: 'Day 1', profileId: PROFILE_ID, order: [exerciseId],
  exercises: [{ exerciseId, status: 'complete', sets }],
})
const block: ActiveBlock = {
  programId: 'five-three-one', templateId: null, startedOn: '2027-06-01',
  trainingMaxLb: { 'barbell-squat': 300, 'bench-press': 200, deadlift: 340 },
}
const next = (log: WorkoutDaySession[], picked: string | null = null) => {
  const plan = weekPrescription(block, TODAY, log)!
  return plan.status === 'ready' ? nextLift(plan.lifts, log, TODAY, picked)?.exerciseId : undefined
}

describe('the lift to do next', () => {
  const log = [
    session('2027-06-02', 'bench-press', [set(65, 5)]),
    session('2027-06-05', 'deadlift', [set(100, 5)]),
    session('2027-06-07', 'barbell-squat', [set(100, 5)]),
  ]

  it('is the one trained longest ago, or never', () => {
    expect(next(log)).toBe('bench-press')
    expect(next(log.slice(0, 2))).toBe('barbell-squat')
  })

  it('is the one picked, until its top set is made today', () => {
    expect(next(log, 'deadlift')).toBe('deadlift')
    const made = session(TODAY, 'deadlift', [set(245, 6, { isAmrap: true })])
    expect(next([...log, made], 'deadlift')).toBe('bench-press')
  })

  it('stays on a lift already started today', () => {
    expect(next([...log, session(TODAY, 'barbell-squat', [set(75, 5)])])).toBe('barbell-squat')
  })
})

describe('advice moved from Progress', () => {
  const allOut = [session('2027-06-02', 'bench-press', [set(155, 5, { isAmrap: true })])]
  const tips = (over: Partial<Parameters<typeof progressTips>[0]> = {}) => progressTips({
    sessions: allOut, liftIds: ['bench-press'], bodyweightKg: 75, block: null, sore: [], ...over,
  }).map(t => t.id)

  it('gives the next training max, unless that adds weight to something sore', () => {
    expect(tips()).toEqual(['next-tm-bench-press'])
    expect(tips({ sore: ['shoulder'] })).toEqual([])
  })

  it('leaves the training max to the block while one runs the lift', () => {
    expect(tips({ block })).toEqual([])
  })

  it('calls out a stalled lift, with a reset only when no plan sets it', () => {
    const stalled = [['2027-04-01', 200], ['2027-05-01', 180], ['2027-06-01', 180]]
      .map(([date, lb]) => session(String(date), 'bench-press', [set(Number(lb), 5)]))
    const stall = (b: ActiveBlock | null) =>
      progressTips({ sessions: stalled, liftIds: ['bench-press'], bodyweightKg: 75, block: b, sore: [] })
        .find(t => t.id === 'stall-bench-press')!.action
    expect(stall(null)).toMatch(/resetting the training max to \d+ lb/)
    expect(stall(block)).toMatch(/Your plan sets its next weights/)
  })
})

describe('what leads the readiness card', () => {
  const checkIn: CheckIn = { date: TODAY, mood: 3, energy: 2, soreness: 'high', forearmFatigue: true }

  it('puts today’s warnings first and the standing sore note last', () => {
    const tip = (id: string, tone: 'watch' | 'suggest' | 'note') => ({ id, tone, headline: id, action: '', basis: '' })
    expect(rankTips([...checkInTips(checkIn), tip('sore', 'watch'), tip('n', 'note'), tip('w', 'watch')]).map(t => t.id))
      .toEqual(['low-readiness', 'forearm', 'w', 'n', 'sore'])
  })

  it('says nothing about a good day, or none logged', () => {
    expect(checkInTips(undefined)).toEqual([])
    expect(checkInTips({ ...checkIn, energy: 3, soreness: 'mild', forearmFatigue: false })).toEqual([])
  })
})

describe('Home', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00-04:00`) })
    await db.delete()
    await db.open()
    useNextLiftStore.setState({ picked: null })
    useIntakeStore.setState({ answers: { injuries: { kind: 'multi', values: ['knee'] } } })
    useBlockStore.setState({ block })
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    useBlockStore.setState({ block: null })
    useIntakeStore.setState({ answers: {} })
  })
  const home = () => render(
    <MemoryRouter><Routes>
      <Route path="/" element={<Dashboard />} /><Route path="/workout" element={<Train />} />
    </Routes></MemoryRouter>
  )

  it('opens a saved check-in with the answers it was given', async () => {
    await db.checkIns.add({ date: TODAY, mood: 5, energy: 1, sleep: 2, soreness: 'high', forearmFatigue: true, notes: 'made up' })
    render(<MemoryRouter><Dashboard /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit check-in' }))
    const pressed = within(screen.getByRole('dialog')).getAllByRole('button', { pressed: true }).map(b => b.textContent)
    expect(pressed).toEqual(['5', '1', '2'])
    expect(screen.getByDisplayValue('made up')).toBeInTheDocument()
  })

  it('shows the picked lift’s sets and starts the session', async () => {
    home()
    fireEvent.change(await screen.findByLabelText('Lift for today'), { target: { value: 'deadlift' } })
    expect(screen.getByText(/Training max 340 lb/)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Work sets' })).getByText('65%')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
    expect(screen.getByText('Train is open ?start=deadlift')).toBeInTheDocument()
  })

  it('leads with the check-in’s warning and folds the rest', async () => {
    await db.checkIns.add({ date: TODAY, mood: 3, energy: 1, soreness: 'none', forearmFatigue: false })
    home()
    expect(await screen.findByText('Low readiness today.')).toBeInTheDocument()
    expect(screen.queryByText(/Holding back for your knee/)).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: /more tip/ }))
    expect(screen.getByText(/Holding back for your knee/)).toBeInTheDocument()
  })

  it('still offers a session with no plan running', async () => {
    useBlockStore.setState({ block: null })
    home()
    expect(await screen.findByRole('button', { name: 'Start session' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Lift for today')).toBeNull()
  })
})
