/** The optional effort tap and sleep rating, and what the coach makes of them. Dates here are invented. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { CheckInModal } from '@/components/modules/dashboard/CheckInModal'
import { SetLogger } from '@/components/modules/workout/SetLogger'
import { db } from '@/db/dexie'
import type { CheckIn, LoggedSet, WorkoutDaySession } from '@/db/dexie'
import { progressTips } from '@/lib/progressTips'

afterEach(cleanup)

const set = (weight: number, over: Partial<LoggedSet> = {}): LoggedSet => ({
  setNumber: 1, weight, reps: 5, unit: 'lbs', timestamp: '2027-06-01T10:00:00.000Z', ...over,
})

describe('the effort tap', () => {
  const show = (exerciseId: string, sets: LoggedSet[]) => {
    const onUpdateSet = vi.fn()
    render(<SetLogger exerciseId={exerciseId} sets={sets} onAddSet={() => {}} onUpdateSet={onUpdateSet} onRemoveSet={() => {}} />)
    return onUpdateSet
  }
  const tap = (n: string) => fireEvent.click(within(screen.getByRole('group', { name: /^Effort/ })).getByRole('button', { name: n }))

  it('rates the heaviest set of a main lift, and only that one', () => {
    const sets = [set(95), set(155), set(135), set(185, { isSupplemental: true })]
    const onUpdateSet = show('bench-press', sets)
    tap('9')
    expect(onUpdateSet).toHaveBeenCalledWith(1, { ...sets[1], effort: 9 })
  })

  it('takes a rating back when it is tapped again', () => {
    const onUpdateSet = show('bench-press', [set(155, { effort: 9 })])
    expect(screen.getByRole('button', { name: '9' })).toHaveAttribute('aria-pressed', 'true')
    tap('9')
    expect(onUpdateSet.mock.calls[0][1]).not.toHaveProperty('effort')
  })

  it('does not ask before the sets are done, or about any other lift', () => {
    for (const [id, sets] of [
      ['bench-press', []], ['bench-press', [set(155), set(0, { reps: 0, timestamp: '' })]], ['leg-press', [set(155)]],
    ] as [string, LoggedSet[]][]) {
      show(id, sets)
      expect(screen.queryByRole('group', { name: /^Effort/ })).toBeNull()
      cleanup()
    }
  })
})

describe('the sleep rating', () => {
  beforeEach(async () => { await db.delete(); await db.open() })

  const save = async (rate?: string) => {
    const onClose = vi.fn()
    render(<CheckInModal open onClose={onClose} onSaved={() => {}} />)
    if (rate) fireEvent.click(within(screen.getByRole('group', { name: 'Sleep' })).getByRole('button', { name: rate }))
    fireEvent.click(screen.getByRole('button', { name: /save check-in/i }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    return (await db.checkIns.toArray())[0]
  }

  it('is saved with the check-in', async () => expect((await save('2')).sleep).toBe(2))
  it('stays empty when skipped, rather than an average nobody gave', async () => expect((await save()).sleep).toBeUndefined())
})

describe('why a lift stalled', () => {
  const session = (date: string, sets: LoggedSet[]): WorkoutDaySession => ({
    date, dayLabel: 'Day 1', completedAt: `${date}T12:00:00.000Z`,
    exercises: [{ exerciseId: 'bench-press', status: 'complete', sets }], order: ['bench-press'],
  } as unknown as WorkoutDaySession)
  const log = (efforts: (number | undefined)[]) => [
    session('2027-04-01', [set(200)]),
    ...efforts.map((effort, i) => session(`2027-06-0${i + 1}`, [set(95, { effort: 10 }), set(180, effort ? { effort } : {})])),
  ]
  const checkIn = (over: Partial<CheckIn>): CheckIn =>
    ({ date: '2027-06-03', mood: 3, energy: 3, soreness: 'none', forearmFatigue: false, ...over })
  const basis = (sessions: WorkoutDaySession[], checkIns: CheckIn[] = []) => progressTips({
    sessions, liftIds: ['bench-press'], bodyweightKg: 75, block: null, sore: [], checkIns,
  }).find(t => t.id === 'stall-bench-press')?.basis

  it('names hard top sets once the last three were all 9 or 10', () => {
    expect(basis(log([9, 10, 9]))).toMatch(/last three top sets were all effort 9 or 10/)
    expect(basis(log([9, 8, 9]))).not.toMatch(/effort/)
  })

  it('does not guess from sets nobody rated', () => {
    expect(basis(log([9, undefined, 9]))).not.toMatch(/effort/)
    expect(basis(log([undefined, 9]))).not.toMatch(/effort/)
  })

  it('names poor sleep or low energy from three check-ins, not two', () => {
    const low = [checkIn({ sleep: 2 }), checkIn({ energy: 1 }), checkIn({ sleep: 1, energy: 2 })]
    expect(basis(log([]).concat(log([8, 8]).slice(1)), low)).toMatch(/sleep or energy low on 3 check-ins in the last week/)
    expect(basis(log([8, 8]), [...low.slice(1), checkIn({})])).not.toMatch(/sleep/)
  })

  it('says nothing about a lift that is still moving', () => {
    expect(basis([session('2027-06-01', [set(180, { effort: 10 })]), session('2027-06-03', [set(190, { effort: 10 })])])).toBeUndefined()
  })
})
