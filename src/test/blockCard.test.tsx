/**
 * The current-block card.
 *
 * `walkLift` and `weekPrescription` have their own tests — what is pinned here
 * is only what the card decides for itself: that it shows each lift's own week
 * rather than one week for the block, that a lift held up by a short session
 * says so and offers a way through, and that the block header reads as elapsed
 * time rather than as a prescription.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within, fireEvent } from '@testing-library/react'
import { BlockCard } from '@/components/modules/workout/progress/BlockCard'
import { fiveThreeOneWave } from '@/lib/strengthTools'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { WorkoutDaySession } from '@/db/dexie'

afterEach(cleanup)

const START = '2026-09-07'
const wk = (n: number) =>
  new Date(Date.UTC(2026, 8, 7 + (n - 1) * 7)).toISOString().slice(0, 10)

const BASE_TM: Record<string, number> = { 'barbell-squat': 315, 'bench-press': 225 }
const BAR_LB = 45

const block: ActiveBlock = {
  programId: 'five-three-one',
  templateId: null,
  startedOn: START,
  trainingMaxLb: { 'barbell-squat': 315, 'bench-press': 225 },
}

/** One logged day whose flagged top set moved `loadedLb`, bar included. */
function day(date: string, exerciseId: string, loadedLb: number, flagTop = true): WorkoutDaySession {
  return {
    date, dayLabel: 'Day 1', profileId: 'pronit', order: [exerciseId],
    exercises: [{
      exerciseId, muscle: exerciseId === 'bench-press' ? 'chest' : 'legs', status: 'complete',
      sets: [{
        setNumber: 1, weight: loadedLb - BAR_LB, reps: 7, unit: 'lbs',
        timestamp: `${date}T10:00:00.000Z`, isAmrap: flagTop,
      }],
    }],
  }
}

/** The weight week `n` asks of a lift at its starting training max. */
function asks(n: 1 | 2 | 3, exerciseId: string): number {
  const wave = fiveThreeOneWave(BASE_TM[exerciseId] ?? 315, n)
  return wave[wave.length - 1].weight
}

/** `n` consecutive sessions that each make the weight. */
const onPlan = (n: number, exerciseId: string) =>
  Array.from({ length: n }, (_, i) => {
    const week = ((i % 3) + 1) as 1 | 2 | 3
    return day(wk(i + 1), exerciseId, asks(week, exerciseId))
  })

const noop = () => {}

/**
 * The whole block for one lift — name, training max, any held-up session and
 * the sets. Addressed by exercise id rather than by walking up from the name,
 * which lands on the name's own row and silently puts the rest out of scope.
 */
const liftRow = (exerciseId: string) => {
  const el = document.querySelector(`[data-lift="${exerciseId}"]`)
  expect(el).not.toBeNull()
  return el as HTMLElement
}
const setRow = (exerciseId: string, name: string) =>
  within(liftRow(exerciseId)).getByRole('group', { name })
const SQUAT = 'barbell-squat'
const BENCH = 'bench-press'

describe('BlockCard', () => {
  it('shows each lift on its own week, not one week for the block', () => {
    render(
      <BlockCard block={block} todayISO={wk(9)} sessions={onPlan(2, 'barbell-squat')}
        onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />
    )
    expect(within(liftRow(SQUAT)).getByText(/wk 3/)).toBeTruthy()
    expect(within(liftRow(BENCH)).getByText(/wk 1/)).toBeTruthy()
  })

  it('calls out the deload on the lift that owes one', () => {
    render(
      <BlockCard block={block} todayISO={wk(4)} sessions={onPlan(3, 'barbell-squat')}
        onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />
    )
    expect(within(liftRow(SQUAT)).getByText(/deload/)).toBeTruthy()
    expect(within(liftRow(BENCH)).queryByText(/deload/)).toBeNull()
  })

  it('heads the block with the top sets made, which agree with the lifts below', () => {
    render(<BlockCard block={block} todayISO={wk(9)} sessions={onPlan(2, SQUAT)}
      onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    expect(screen.getByText(/2 of 6 top sets/)).toBeTruthy()
    const bar = screen.getByRole('progressbar')
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax')]).toEqual(['2', '6'])
  })

  it('advances on work that made the weight, flagged or not', () => {
    const unflagged = [day(wk(1), 'barbell-squat', asks(1, 'barbell-squat'), false)]
    render(<BlockCard block={block} todayISO={wk(3)} sessions={unflagged} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    expect(within(liftRow(SQUAT)).getByText(/wk 2/)).toBeTruthy()
  })

  it('still does not advance on work that came up short', () => {
    const light = [day(wk(1), 'barbell-squat', asks(1, 'barbell-squat') - 20, false)]
    render(<BlockCard block={block} todayISO={wk(3)} sessions={light} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    expect(within(liftRow(SQUAT)).getByText(/wk 1/)).toBeTruthy()
  })

  it('says nothing at all before the block began', () => {
    const { container } = render(
      <BlockCard block={block} todayISO="2026-09-01" sessions={[]} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />
    )
    expect(container.firstChild).toBeNull()
  })
})

describe('a lift held up by a session that fell short', () => {
  const short = [day(wk(1), 'barbell-squat', asks(1, 'barbell-squat') - 10)]

  it('does not advance it', () => {
    render(<BlockCard block={block} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    expect(within(liftRow(SQUAT)).getByText(/wk 1/)).toBeTruthy()
  })

  it('says which session, and what it was short of', () => {
    render(<BlockCard block={block} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    const row = liftRow(SQUAT)
    expect(within(row).getByText(/lifted 260/)).toBeTruthy()
    expect(within(row).getByText(/asked 270/)).toBeTruthy()
  })

  it('offers to take it anyway, naming the lift and the day', () => {
    const onCountAnyway = vi.fn()
    render(<BlockCard block={block} todayISO={wk(2)} sessions={short} onCountAnyway={onCountAnyway} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    fireEvent.click(within(liftRow(SQUAT)).getByText(/Count it anyway/))
    expect(onCountAnyway).toHaveBeenCalledWith('barbell-squat', wk(1))
  })

  it('stops offering once the session has been accepted', () => {
    const accepted: ActiveBlock = { ...block, countedAnyway: [{ exerciseId: 'barbell-squat', date: wk(1) }] }
    render(<BlockCard block={accepted} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    const row = liftRow(SQUAT)
    expect(within(row).queryByText(/Count it anyway/)).toBeNull()
    expect(within(row).getByText(/wk 2/)).toBeTruthy()
  })

  it('re-bases the training max onto what was accepted', () => {
    // 260 lb at week one's 85% means the lift is really running 305, not 315.
    const accepted: ActiveBlock = { ...block, countedAnyway: [{ exerciseId: 'barbell-squat', date: wk(1) }] }
    render(<BlockCard block={accepted} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    expect(within(liftRow(SQUAT)).getByText(/TM 305 lb/)).toBeTruthy()
  })

  it('leaves a lift alone that never logged anything', () => {
    render(<BlockCard block={block} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    expect(within(liftRow(BENCH)).queryByText(/Count it anyway/)).toBeNull()
  })
})

describe('changing a training max', () => {
  const show = (sessions: WorkoutDaySession[] = []) => {
    const onSet = vi.fn()
    render(<BlockCard block={block} todayISO={wk(2)} sessions={sessions}
      onCountAnyway={noop} onSetTrainingMax={onSet} onAddBbb={noop} onRemoveBbb={noop} />)
    return onSet
  }
  const edit = (value: string) => {
    fireEvent.click(screen.getByRole('button', { name: /change training max for barbell squat/i }))
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  }

  it('saves it from the last session on, so past ones keep their result', () => {
    const onSet = show(onPlan(1, SQUAT))
    edit('300')
    expect(onSet).toHaveBeenCalledWith(SQUAT, 300, wk(1))
    expect(screen.queryByRole('spinbutton')).toBeNull()
  })

  it.each(['', '0', '-5'])('does not save "%s"', value => {
    const onSet = show()
    edit(value)
    expect(onSet).not.toHaveBeenCalled()
  })

  it('lets a lift with none be given one', () => {
    const onSet = show()
    fireEvent.click(screen.getByRole('button', { name: /set training max for deadlift/i }))
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '400' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSet).toHaveBeenCalledWith('deadlift', 400, null)
  })
})

describe('the weight without the bar', () => {
  const show = (b: ActiveBlock) => render(
    <BlockCard block={b} todayISO={wk(1)} sessions={[]} onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />
  )

  it('sits beside every set of the wave', () => {
    show(block)
    for (const s of fiveThreeOneWave(BASE_TM[SQUAT], 1)) {
      expect(within(liftRow(SQUAT)).getByText(`${s.weight - BAR_LB} plates`)).toBeInTheDocument()
    }
  })

  it('covers the Boring But Big sets too', () => {
    // Half of a 315 training max is 160 to the nearest five.
    show({ ...block, programId: 'bbb', trainingMaxLb: { [SQUAT]: 315 } })
    expect(within(setRow(SQUAT, 'BBB')).getByText('115 plates')).toBeInTheDocument()
  })

  it('says bar only when the set is no heavier than the bar', () => {
    show({ ...block, trainingMaxLb: { [BENCH]: 70 } })
    expect(within(setRow(BENCH, 'Work sets')).getByText('bar only')).toBeInTheDocument()
  })
})

describe('the warm-up', () => {
  const show = (trainingMaxLb: Record<string, number>, sessions: WorkoutDaySession[] = []) =>
    render(<BlockCard block={{ ...block, trainingMaxLb }} todayISO={wk(4)} sessions={sessions}
      onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
  const rows = (id: string, name: string) =>
    [...setRow(id, name).querySelectorAll('.grid')].map(r => [...r.children].map(c => c.textContent).join(' | '))

  it('is three lighter sets off the training max, apart from the work sets', () => {
    show({ [SQUAT]: 200 })
    expect(rows(SQUAT, 'Warm-up')).toEqual(['40% | 5 | 35 plates80 lb', '50% | 5 | 55 plates100 lb', '60% | 3 | 75 plates120 lb'])
    expect(rows(SQUAT, 'Work sets')[0]).toBe('65% | 5 | 85 plates130 lb')
  })

  it('never asks for less than the bar', () => {
    show({ [BENCH]: 95 })
    expect(rows(BENCH, 'Warm-up')).toEqual(['40% | 5 | bar only45 lb', '50% | 5 | 5 plates50 lb', '60% | 3 | 10 plates55 lb'])
  })

  it('is left off a deload, which is that light already', () => {
    show(BASE_TM, onPlan(3, SQUAT))
    expect(within(liftRow(SQUAT)).queryByRole('group', { name: 'Warm-up' })).toBeNull()
    expect(setRow(BENCH, 'Warm-up')).toBeInTheDocument()
  })
})

describe('one lift open at a time', () => {
  const show = () => render(<BlockCard block={block} todayISO={wk(1)} sessions={[]} nextId={SQUAT}
    onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
  const open = () => [...document.querySelectorAll('[data-lift]')]
    .filter(x => x.querySelector('[aria-expanded="true"]'))
    .map(x => x.getAttribute('data-lift'))

  it('opens the next lift and leaves the rest as rows with their training max', () => {
    show()
    expect(open()).toEqual([SQUAT])
    expect(within(liftRow(BENCH)).getByText('TM 225 lb')).toBeInTheDocument()
    expect(within(liftRow(SQUAT)).queryByText('TM 315 lb')).toBeNull()
  })

  it('swaps to the one tapped', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: /^Bench Press/ }))
    expect(open()).toEqual([BENCH])
  })
})
