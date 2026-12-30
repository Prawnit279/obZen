/** Following a Tactical Barbell template: the walk, the sets it asks for, and starting one. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'
import { ProgramMatch } from '@/components/modules/intake/ProgramMatchCard'
import { BlockCard } from '@/components/modules/workout/progress/BlockCard'
import { SetLogger } from '@/components/modules/workout/SetLogger'
import { blockProgress, weekPrescription } from '@/lib/block'
import type { LiftPrescription } from '@/lib/block'
import { coachTips } from '@/lib/coach'
import { useBlockStore } from '@/store/useBlockStore'
import type { ActiveBlock } from '@/store/useBlockStore'

const START = '2026-05-04'
const BAR = 45

const block = (templateId: string, over: Partial<ActiveBlock> = {}): ActiveBlock => ({
  programId: 'tactical-barbell', templateId, startedOn: START, trainingMaxLb: { 'barbell-squat': 300 }, ...over,
})

const dayAfter = (n: number) => {
  const d = new Date(Date.UTC(2026, 4, 4 + n))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

function squats(date: string, loads: number[], reps = 5): WorkoutDaySession {
  return {
    date, dayLabel: 'Day 1', profileId: 'pronit', order: ['barbell-squat'],
    exercises: [{
      exerciseId: 'barbell-squat', status: 'complete',
      sets: loads.map((lb, i) => ({
        setNumber: i + 1, weight: lb - BAR, reps, unit: 'lbs' as const, timestamp: `${date}T10:0${i}:00.000Z`,
      })),
    }],
  }
}

function squatOf(b: ActiveBlock, log: WorkoutDaySession[]): LiftPrescription {
  const p = weekPrescription(b, dayAfter(200), log)!
  if (p.status !== 'ready') throw new Error(p.reason)
  return p.lifts[0]
}

/** Does whatever the plan asks, `n` sessions in a row. */
function follow(b: ActiveBlock, n: number): WorkoutDaySession[] {
  return Array.from({ length: n }).reduce<WorkoutDaySession[]>((log, _, i) => {
    const { sets } = squatOf(b, log)
    return [...log, squats(dayAfter(i * 2), sets.map(s => s.weight), Number(sets[0].reps))]
  }, [])
}

const placeOf = (l: LiftPrescription) => [l.cycle, l.week, l.session!.number]

describe('walking a template', () => {
  it('asks for the first session off the max, with no AMRAP and no deload', () => {
    const l = squatOf(block('operator'), [])
    expect(l.sets).toEqual(Array(3).fill({ pct: 70, weight: 210, reps: '5', isAmrap: false }))
    expect(l).toMatchObject({ isDeload: false, maxLabel: 'Training max' })
  })

  it('works Zulu and Fighter off the one-rep max', () => {
    expect(squatOf(block('zulu'), []).maxLabel).toBe('One-rep max')
    expect(squatOf(block('fighter'), []).maxLabel).toBe('One-rep max')
  })

  it.each([['operator', 3], ['fighter', 2], ['zulu', 2], ['zulu-ia', 2], ['gladiator', 3], ['mass', 3]])(
    'moves %s on a week after %i sessions, and to a new cycle after six weeks', (id, perWeek) => {
      const b = block(id)
      expect(placeOf(squatOf(b, follow(b, perWeek - 1)))).toEqual([1, 1, perWeek])
      expect(placeOf(squatOf(b, follow(b, perWeek)))).toEqual([1, 2, 1])
      const done = squatOf(b, follow(b, perWeek * 6))
      expect(placeOf(done)).toEqual([2, 1, 1])
      // Only the lifter moves the number.
      expect(done).toMatchObject({ trainingMaxLb: 300, isDeload: false, tmVerdict: null })
    })

  it('follows the Zulu I/A and Mass tables', () => {
    const asks = (id: string, n: number) => {
      const { sets, session } = squatOf(block(id), follow(block(id), n))
      return [sets.length, session!.maxSets, Number(sets[0].reps), sets[0].pct]
    }
    expect([0, 1, 2, 3, 4, 5].map(n => asks('zulu-ia', n))).toEqual([
      [3, 5, 5, 70], [3, 5, 5, 75], [3, 5, 5, 80], [3, 5, 5, 85], [3, 5, 3, 90], [3, 5, 2, 95],
    ])
    expect([0, 3, 6, 9, 12, 15].map(n => asks('mass', n))).toEqual([
      [4, undefined, 6, 75], [4, undefined, 5, 80], [4, undefined, 3, 90],
      [4, undefined, 6, 75], [4, undefined, 4, 85], [4, undefined, 3, 90],
    ])
  })

  it('changes the second session of a week when the book does', () => {
    const b = block('zulu')
    expect(squatOf(b, follow(b, 1)).sets[0].pct).toBe(75)
  })

  it('does not count one set as the session', () => {
    const l = squatOf(block('operator'), [squats(START, [210])])
    expect(l.sessionsDone).toBe(0)
    expect(l.lastShort).toMatchObject({ askedSets: 3, madeSets: 1 })
  })

  it('counts progress in sessions', () => {
    const b = block('operator')
    expect(blockProgress(weekPrescription(b, dayAfter(20), follow(b, 4))!)).toEqual({ cycle: 1, done: 4, total: 18 })
  })
})

describe('what the coach says after a block', () => {
  const b = block('fighter')
  const tips = (sore: 'knee'[], sessions: number) => {
    const log = follow(b, sessions)
    return coachTips({ block: b, prescription: weekPrescription(b, dayAfter(200), log), sessions: log, sore, todayISO: dayAfter(200) })
      .find(t => t.id === 'block-done-barbell-squat')
  }

  it('offers another run or a test, and no test of something sore', () => {
    expect(tips([], 11)).toBeUndefined()
    expect(tips([], 12)!.action).toMatch(/test a new max/)
    expect(tips(['knee'], 12)!.action).not.toMatch(/test/)
  })
})

describe('on screen', () => {
  afterEach(cleanup)

  it('offers the work sets in Train, and does not count a warm-up as one', () => {
    const plan = squatOf(block('fighter'), [])
    const warmup = squats(START, [135]).exercises[0].sets
    render(<SetLogger exerciseId="barbell-squat" sets={warmup} plan={plan} onAddSet={vi.fn()} onUpdateSet={vi.fn()} onRemoveSet={vi.fn()} />)
    expect(screen.getByText(/work sets · 225 lb/)).toBeInTheDocument()
    expect(screen.getByText(/Do 3 or 4 work sets/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Warm-up' })).not.toBeInTheDocument()
  })

  it('shows the place in the week and which session fell short', async () => {
    const noop = vi.fn()
    render(<BlockCard block={block('zulu')} todayISO={START} sessions={[squats(START, [210, 210])]} nextId="barbell-squat"
      onCountAnyway={noop} onSetTrainingMax={noop} onAddBbb={noop} onRemoveBbb={noop} />)
    expect(screen.getByText(/wk 1, session 1 of 2/)).toBeInTheDocument()
    expect(screen.getByText(/2 of 3 sets at 210 lb/)).toBeInTheDocument()
    expect(screen.getByText(/0 of 12 sessions/)).toBeInTheDocument()
    // Lifts left out of a template were left out on purpose.
    expect(screen.queryByText('Set training max')).not.toBeInTheDocument()
  })
})

describe('starting a template', () => {
  const running: ActiveBlock = {
    programId: 'five-three-one', templateId: null, startedOn: START, trainingMaxLb: { 'barbell-squat': 200 },
  }

  beforeEach(async () => {
    await db.workoutDaySessions.clear()
    const one = squats(START, [300], 1)
    await db.workoutDaySessions.add({
      ...one,
      order: ['barbell-squat', 'bench-press', 'deadlift'],
      exercises: ['barbell-squat', 'bench-press', 'deadlift'].map(exerciseId => ({ ...one.exercises[0], exerciseId })),
    })
    useBlockStore.setState({ block: running })
  })
  afterEach(() => { cleanup(); useBlockStore.setState({ block: null }) })

  async function openPicker() {
    render(<MemoryRouter><ProgramMatch answers={{ conditioning: { kind: 'single', value: 'equal' } }} /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Choose a template' }))
    const sheet = within(screen.getByRole('dialog'))
    await waitFor(() => expect(sheet.getAllByRole('checkbox')).toHaveLength(3))
    return sheet
  }

  it('says what it replaces, and changes nothing until started', async () => {
    const sheet = await openPicker()
    expect(sheet.getByText(/replaces your 5\/3\/1 block/)).toBeInTheDocument()
    expect(useBlockStore.getState().block).toEqual(running)

    await userEvent.click(sheet.getByRole('button', { name: 'Start Operator' }))
    // 90% of a 300 lb single.
    expect(useBlockStore.getState().block).toMatchObject({
      programId: 'tactical-barbell', templateId: 'operator',
      trainingMaxLb: { 'barbell-squat': 270, 'bench-press': 270, deadlift: 270 },
    })
  })

  it('holds each template to its number of lifts and its own max', async () => {
    const sheet = await openPicker()
    await userEvent.selectOptions(sheet.getByLabelText('Template'), 'zulu')
    expect(sheet.getByText('Pick 1 more lift.')).toBeInTheDocument()
    expect(sheet.getByRole('button', { name: 'Start Zulu Standard' })).toBeDisabled()

    await userEvent.selectOptions(sheet.getByLabelText('Template'), 'fighter')
    await userEvent.click(sheet.getByRole('checkbox', { name: 'Deadlift' }))
    await userEvent.click(sheet.getByRole('button', { name: 'Start Fighter' }))
    expect(useBlockStore.getState().block?.trainingMaxLb).toEqual({ 'barbell-squat': 300, 'bench-press': 300 })
  })
})
