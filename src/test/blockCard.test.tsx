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
const SQUAT = 'barbell-squat'
const BENCH = 'bench-press'

describe('BlockCard', () => {
  it('shows each lift on its own week, not one week for the block', () => {
    render(
      <BlockCard block={block} todayISO={wk(9)} sessions={onPlan(2, 'barbell-squat')}
        onCountAnyway={noop} onEnd={noop} />
    )
    expect(within(liftRow(SQUAT)).getByText(/wk 3/)).toBeTruthy()
    expect(within(liftRow(BENCH)).getByText(/wk 1/)).toBeTruthy()
  })

  it('calls out the deload on the lift that owes one', () => {
    render(
      <BlockCard block={block} todayISO={wk(4)} sessions={onPlan(3, 'barbell-squat')}
        onCountAnyway={noop} onEnd={noop} />
    )
    expect(within(liftRow(SQUAT)).getByText(/deload/)).toBeTruthy()
    expect(within(liftRow(BENCH)).queryByText(/deload/)).toBeNull()
  })

  it('reads the block header as elapsed time, so it cannot pass for a prescription', () => {
    render(<BlockCard block={block} todayISO={wk(3)} sessions={[]} onCountAnyway={noop} onEnd={noop} />)
    expect(screen.getByText(/elapsed/)).toBeTruthy()
  })

  it('advances on work that made the weight, flagged or not', () => {
    const unflagged = [day(wk(1), 'barbell-squat', asks(1, 'barbell-squat'), false)]
    render(<BlockCard block={block} todayISO={wk(3)} sessions={unflagged} onCountAnyway={noop} onEnd={noop} />)
    expect(within(liftRow(SQUAT)).getByText(/wk 2/)).toBeTruthy()
  })

  it('still does not advance on work that came up short', () => {
    const light = [day(wk(1), 'barbell-squat', asks(1, 'barbell-squat') - 20, false)]
    render(<BlockCard block={block} todayISO={wk(3)} sessions={light} onCountAnyway={noop} onEnd={noop} />)
    expect(within(liftRow(SQUAT)).getByText(/wk 1/)).toBeTruthy()
  })

  it('says nothing at all before the block began', () => {
    const { container } = render(
      <BlockCard block={block} todayISO="2026-09-01" sessions={[]} onCountAnyway={noop} onEnd={noop} />
    )
    expect(container.firstChild).toBeNull()
  })
})

describe('a lift held up by a session that fell short', () => {
  const short = [day(wk(1), 'barbell-squat', asks(1, 'barbell-squat') - 10)]

  it('does not advance it', () => {
    render(<BlockCard block={block} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onEnd={noop} />)
    expect(within(liftRow(SQUAT)).getByText(/wk 1/)).toBeTruthy()
  })

  it('says which session, and what it was short of', () => {
    render(<BlockCard block={block} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onEnd={noop} />)
    const row = liftRow(SQUAT)
    expect(within(row).getByText(/lifted 260/)).toBeTruthy()
    expect(within(row).getByText(/asked 270/)).toBeTruthy()
  })

  it('offers to take it anyway, naming the lift and the day', () => {
    const onCountAnyway = vi.fn()
    render(<BlockCard block={block} todayISO={wk(2)} sessions={short} onCountAnyway={onCountAnyway} onEnd={noop} />)
    fireEvent.click(within(liftRow(SQUAT)).getByText(/Count it anyway/))
    expect(onCountAnyway).toHaveBeenCalledWith('barbell-squat', wk(1))
  })

  it('stops offering once the session has been accepted', () => {
    const accepted: ActiveBlock = { ...block, countedAnyway: [{ exerciseId: 'barbell-squat', date: wk(1) }] }
    render(<BlockCard block={accepted} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onEnd={noop} />)
    const row = liftRow(SQUAT)
    expect(within(row).queryByText(/Count it anyway/)).toBeNull()
    expect(within(row).getByText(/wk 2/)).toBeTruthy()
  })

  it('re-bases the training max onto what was accepted', () => {
    // 260 lb at week one's 85% means the lift is really running 305, not 315.
    const accepted: ActiveBlock = { ...block, countedAnyway: [{ exerciseId: 'barbell-squat', date: wk(1) }] }
    render(<BlockCard block={accepted} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onEnd={noop} />)
    expect(within(liftRow(SQUAT)).getByText(/TM 305 lb/)).toBeTruthy()
  })

  it('leaves a lift alone that never logged anything', () => {
    render(<BlockCard block={block} todayISO={wk(2)} sessions={short} onCountAnyway={noop} onEnd={noop} />)
    expect(within(liftRow(BENCH)).queryByText(/Count it anyway/)).toBeNull()
  })
})
