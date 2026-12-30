/** Train shows a plan lift's own sets, filled in and ready to save. Invented numbers and dates. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { db } from '@/db/dexie'
import type { LoggedSet, WorkoutDaySession } from '@/db/dexie'
import { PROFILE_ID } from '@/config/profiles'
import { prescriptionOn } from '@/lib/block'
import { useBlockStore } from '@/store/useBlockStore'
import type { ActiveBlock } from '@/store/useBlockStore'
import { useWorkoutDayStore } from '@/store/useWorkoutDayStore'
import { SetLogger } from '@/components/modules/workout/SetLogger'
import Workout from '@/pages/Workout'

const TODAY = '2027-06-09'
const SQUAT = 'barbell-squat'
/** Plates only, the way sets are logged; the bar adds 45. */
const set = (weight: number, reps: number, extra: Partial<LoggedSet> = {}): LoggedSet =>
  ({ setNumber: 1, weight, reps, unit: 'lbs', timestamp: `${TODAY}T16:00:00.000Z`, ...extra })
const session = (date: string, sets: LoggedSet[]): WorkoutDaySession => ({
  date, dayLabel: 'Day 1', profileId: PROFILE_ID, order: [SQUAT],
  exercises: [{ exerciseId: SQUAT, status: 'pending', sets }],
})
const block: ActiveBlock = {
  programId: 'five-three-one', templateId: null, startedOn: '2027-06-01', trainingMaxLb: { [SQUAT]: 200 },
}
const lift = (log: WorkoutDaySession[], b = block, date = TODAY) => {
  const p = prescriptionOn(b, date, log)
  return p?.status === 'ready' ? p.lifts[0] : undefined
}
afterEach(cleanup)

describe('what the plan asked for going into a day', () => {
  // Week 1 of a 200 lb training max tops out at 85%, 170 lb.
  const made = session(TODAY, [set(125, 6, { isAmrap: true })])

  it('stays put once the day’s own top set is made', () => {
    expect(lift([made])!.week).toBe(1)
    expect(lift([made], block, '2027-06-11')!.week).toBe(2)
  })

  it('leaves out a training max set after the day', () => {
    const edited = { ...block, tmEdits: [{ exerciseId: SQUAT, lb: 220, after: TODAY }] }
    expect(lift([made], edited)!.trainingMaxLb).toBe(200)
    expect(lift([made], edited, '2027-06-11')!.trainingMaxLb).toBe(220)
  })
})

describe('the plan’s sets in the logger', () => {
  const log = (sets: LoggedSet[]) => {
    const onAddSet = vi.fn()
    render(<SetLogger exerciseId={SQUAT} sets={sets} plan={lift([])} onAddSet={onAddSet} onUpdateSet={() => {}} onRemoveSet={() => {}} />)
    return onAddSet
  }
  const work = () => within(screen.getByRole('group', { name: 'Work sets' }))

  it('fills in the plates and reps, each one tap to save', () => {
    const onAddSet = log([])
    expect(screen.getByRole('group', { name: 'Warm-up' })).toBeInTheDocument()
    expect(work().getByText(/Week 1 work sets · 130, 150, 170 lb with the bar/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Save set' })).toHaveLength(3)
    fireEvent.click(screen.getAllByRole('button', { name: 'Save set' })[0])
    expect(onAddSet).toHaveBeenCalledWith(expect.objectContaining({ weight: 85, reps: 5 }))
  })

  it('leaves the top set’s reps to be counted, and flags it', () => {
    const onAddSet = log([set(85, 5), set(105, 5)])
    const reps = screen.getByPlaceholderText('5+')
    fireEvent.click(work().getByRole('button', { name: 'Save set' }))
    expect(onAddSet).not.toHaveBeenCalled()
    fireEvent.change(reps, { target: { value: '7' } })
    fireEvent.click(work().getByRole('button', { name: 'Save set' }))
    expect(onAddSet).toHaveBeenCalledWith(expect.objectContaining({ weight: 125, reps: 7, isAmrap: true }))
  })

  it('does not take a logged warm-up or assistance set for a work set', () => {
    log([set(35, 5), set(75, 3), set(85, 10, { isSupplemental: true })])
    expect(work().getAllByRole('button', { name: 'Save set' })).toHaveLength(3)
  })

  it('is gone once all three are logged', () => {
    log([set(85, 5), set(105, 5), set(125, 7, { isAmrap: true })])
    expect(screen.queryByRole('group', { name: 'Work sets' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Warm-up' })).toBeNull()
  })
})

describe('Train with a block running', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00-04:00`) })
    useWorkoutDayStore.setState({ sessions: {} })
    useBlockStore.setState({ block })
    await db.delete()
    await db.open()
  })
  afterEach(() => { vi.useRealTimers(); useBlockStore.setState({ block: null }) })
  const train = (id = SQUAT) => render(<MemoryRouter initialEntries={[`/workout?start=${id}`]}><Workout /></MemoryRouter>)

  it('shows the plan’s sets, with no second opinion on the weight', async () => {
    // Twice at the top of the range, which would otherwise suggest more.
    const past = ['2027-05-20', '2027-05-25'].map(d => session(d, [set(90, 12), set(90, 12), set(90, 12)]))
    await db.workoutDaySessions.bulkAdd(past.map(s => ({
      ...s, order: ['bench-press'], exercises: s.exercises.map(e => ({ ...e, exerciseId: 'bench-press' })),
    })))
    useBlockStore.setState({ block: null })
    train('bench-press')
    expect(await screen.findByText(/^Try .* lb today/, {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Work sets' })).toBeNull()

    useBlockStore.setState({ block: { ...block, trainingMaxLb: { 'bench-press': 200 } } })
    expect(await screen.findByRole('group', { name: 'Work sets' })).toBeInTheDocument()
    expect(screen.queryByText(/^Try .* lb today/)).toBeNull()
  })

  it('keeps the day’s numbers while its sets are saved one by one', async () => {
    train()
    const save = async () => fireEvent.click(within(await screen.findByRole('group', { name: 'Work sets' }, { timeout: 5000 }))
      .getAllByRole('button', { name: 'Save set' })[0])
    await save()
    await screen.findByText(/work sets · 150, 170 lb/)
    await save()
    await screen.findByText(/work sets · 170 lb/)
    fireEvent.change(screen.getByPlaceholderText('5+'), { target: { value: '6' } })
    await save()
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Work sets' })).toBeNull())
    await waitFor(async () => expect((await db.workoutDaySessions.where('date').equals(TODAY).first())?.exercises
      .find(e => e.exerciseId === SQUAT)?.sets.map(s => [s.weight, s.reps])).toEqual([[85, 5], [105, 5], [125, 6]]))
  })
})
