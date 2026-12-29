/**
 * Boring But Big added to a single day of a 5/3/1 block.
 *
 * The risk worth pinning is not the arithmetic but the side effects: these sets
 * are light, so anything that reads them as main work would call the day a
 * failed week or a lift getting weaker.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { bbbDay, finishedBbb, suggestBbb } from '@/lib/bbb'
import type { BbbDay } from '@/lib/bbb'
import { weekPrescription } from '@/lib/block'
import { e1rmSeries } from '@/lib/progress'
import { BlockCard } from '@/components/modules/workout/progress/BlockCard'
import { SetLogger } from '@/components/modules/workout/SetLogger'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { LoggedSet, WorkoutDaySession } from '@/db/dexie'

afterEach(cleanup)

const SQUAT = 'barbell-squat'
const BENCH = 'bench-press'
const D1 = '2026-09-07'
const D2 = '2026-09-14'
const D3 = '2026-09-21'

const set = (weight: number, reps: number, supplemental = false): LoggedSet => ({
  setNumber: 1, weight, reps, unit: 'lbs', timestamp: '2026-09-07T10:00:00.000Z',
  ...(supplemental ? { isSupplemental: true } : {}),
})
const day = (date: string, exerciseId: string, sets: LoggedSet[]): WorkoutDaySession => ({
  date, dayLabel: 'Day 1', profileId: 'pronit', order: [exerciseId],
  exercises: [{ exerciseId, muscle: 'legs', status: 'complete', sets }],
})
const fives = (n: number, reps = 10) => Array.from({ length: n }, () => set(115, reps, true))

const block: ActiveBlock = {
  programId: 'five-three-one', templateId: null, startedOn: D1,
  trainingMaxLb: { [SQUAT]: 315, [BENCH]: 225 },
}

describe('how heavy to go', () => {
  const at = (pct: 50 | 60 | 70, date = D1): BbbDay => bbbDay(date, SQUAT, 315, pct)

  it('starts on the lightest step', () => {
    expect(suggestBbb(SQUAT, [], [], D2).pct).toBe(50)
  })

  it('steps up once all five sets of ten were logged', () => {
    expect(suggestBbb(SQUAT, [at(50)], [day(D1, SQUAT, fives(5))], D2).pct).toBe(60)
  })

  it('repeats a weight that was not finished', () => {
    expect(suggestBbb(SQUAT, [at(50)], [day(D1, SQUAT, fives(4))], D2).pct).toBe(50)
    expect(suggestBbb(SQUAT, [at(50)], [day(D1, SQUAT, [...fives(4), ...fives(1, 8)])], D2).pct).toBe(50)
  })

  it('stays on the top step, and keeps each lift to its own history', () => {
    const done = [day(D1, SQUAT, fives(5))]
    expect(suggestBbb(SQUAT, [at(70)], done, D2).pct).toBe(70)
    expect(suggestBbb(BENCH, [at(70)], done, D2).pct).toBe(50)
  })

  it('does not count main sets as the five', () => {
    expect(finishedBbb(at(50), [day(D1, SQUAT, Array.from({ length: 5 }, () => set(115, 10)))])).toBe(false)
  })
})

describe('what a light day leaves alone', () => {
  const made = day(D1, SQUAT, [set(225, 7)]) // 270 with the bar: week one's top set
  const light = day(D2, SQUAT, fives(5))

  it('neither moves the lift nor reads as falling short', () => {
    const p = weekPrescription(block, D3, [made, light])
    if (p?.status !== 'ready') throw new Error('expected a prescription')
    const squat = p.lifts.find(l => l.exerciseId === SQUAT)!
    expect(squat.week).toBe(2)
    expect(squat.lastShort).toBeNull()
  })

  it('does not put a dip in the strength trend', () => {
    expect(e1rmSeries([made, light], SQUAT).map(x => x.date)).toEqual([D1])
  })
})

describe('adding it from the Plan card', () => {
  const show = (b: ActiveBlock, onAddBbb = vi.fn(), onRemoveBbb = vi.fn()) => {
    render(
      <BlockCard block={b} todayISO={D1} sessions={[]} onCountAnyway={() => {}} onSetTrainingMax={() => {}}
        onAddBbb={onAddBbb} onRemoveBbb={onRemoveBbb} />
    )
    return { onAddBbb, onRemoveBbb }
  }

  it('adds the lift it sits under at the picked share of its own training max', () => {
    const { onAddBbb } = show(block)
    const squat = within(document.querySelector(`[data-lift="${SQUAT}"]`) as HTMLElement)
    fireEvent.click(squat.getByRole('button', { name: 'Add Boring But Big today' }))
    fireEvent.click(screen.getByRole('button', { name: '60%' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(onAddBbb).toHaveBeenCalledWith({ date: D1, exerciseId: SQUAT, pct: 60, weightLb: 190 })
  })

  it('shows what was added today and takes it off again', () => {
    const added = bbbDay(D1, SQUAT, 315, 50)
    const { onRemoveBbb } = show({ ...block, bbb: [added] })
    expect(screen.getByRole('group', { name: 'BBB' }).textContent).toMatch(/50%5 × 10.*160 lb/)
    fireEvent.click(screen.getByRole('button', { name: /Remove Boring But Big/ }))
    expect(onRemoveBbb).toHaveBeenCalledWith(added)
  })

  it('is not offered on a block that already has it every session', () => {
    show({ ...block, programId: 'bbb' })
    expect(screen.queryByRole('button', { name: 'Add Boring But Big today' })).toBeNull()
  })
})

describe('logging it', () => {
  const log = (sets: LoggedSet[], onAddSet = vi.fn(), weightLb = 160) => {
    render(<SetLogger exerciseId={SQUAT} sets={sets} bbb={{ date: D1, exerciseId: SQUAT, pct: 50, weightLb }}
      onAddSet={onAddSet} onUpdateSet={() => {}} onRemoveSet={() => {}} />)
    return onAddSet
  }

  it('offers five sets filled in with the plates, each one tap to save', () => {
    const onAddSet = log([set(225, 5)])
    expect(screen.getAllByText(/^BBB \d$/)).toHaveLength(5)
    fireEvent.click(screen.getAllByRole('button', { name: 'Save set' })[0])
    expect(onAddSet).toHaveBeenCalledWith(expect.objectContaining({ weight: 115, reps: 10, isSupplemental: true }))
  })

  it('offers only what is left', () => {
    log([set(225, 5), ...fives(3)])
    expect(screen.getAllByText(/^BBB \d$/).map(x => x.textContent)).toEqual(['BBB 4', 'BBB 5'])
  })

  it('can be saved when the weight is just the bar', () => {
    const onAddSet = log([set(20, 5)], vi.fn(), 45)
    fireEvent.click(screen.getAllByRole('button', { name: 'Save set' })[0])
    expect(onAddSet).toHaveBeenCalledWith(expect.objectContaining({ weight: 0, reps: 10 }))
  })
})
