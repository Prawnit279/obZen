/** The merged Progress cards: records with their history, volume both ways, bodyweight ratios. */
import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { WorkoutDaySession } from '@/db/dexie'
import { liftRecords } from '@/lib/progressTrends'
import { kgToLb } from '@/lib/progress'
import { useProgressStore } from '@/store/useProgressStore'
import { RecordsCard } from '@/components/modules/workout/progress/RecordsCard'
import { VolumeCard } from '@/components/modules/workout/progress/VolumeCard'
import { WeightCheckCard } from '@/components/modules/workout/progress/WeightCheckCard'
import { LiftTrendCard } from '@/components/modules/workout/progress/LiftTrendCard'

const TODAY = '2026-03-20'

/** Lat pulldown is a stack: the logged weight is the whole weight, with no bar to add. */
function pulldown(date: string, lb: number, reps = 5): WorkoutDaySession {
  return {
    date, dayLabel: 'Day 1', profileId: 'pronit', order: ['lat-pulldown'],
    exercises: [{
      exerciseId: 'lat-pulldown', name: 'Lat Pulldown', status: 'complete',
      sets: [{ setNumber: 1, reps, weight: lb, unit: 'lbs', timestamp: `${date}T10:00:00.000Z` }],
    }],
  } as WorkoutDaySession
}

beforeEach(() => useProgressStore.setState({ bodyweight: {} }))
afterEach(cleanup)

describe('liftRecords', () => {
  it('keeps one row per lift, with every record it set behind it', () => {
    const [row, ...rest] = liftRecords([pulldown('2026-01-05', 100), pulldown('2026-03-18', 120)], 80, TODAY)
    expect(rest).toEqual([])
    expect(row.history.filter(e => e.kind === 'weight').map(e => e.date)).toEqual(['2026-03-18', '2026-01-05'])
  })

  it('calls a record new for fourteen days, and no longer', () => {
    const fresh = (date: string) => liftRecords([pulldown('2026-01-05', 100), pulldown(date, 120)], 80, TODAY)[0].fresh
    expect(fresh('2026-03-06')).toMatchObject({ kind: 'weight', date: '2026-03-06' })
    expect(fresh('2026-03-05')).toBeNull()
  })

  it('does not call a first session a broken record', () => {
    expect(liftRecords([pulldown('2026-03-18', 100)], 80, TODAY)[0].fresh).toBeNull()
  })
})

describe('RecordsCard', () => {
  it('tags a fresh record, says what it beat, and opens its history', async () => {
    render(<RecordsCard records={liftRecords([pulldown('2026-01-05', 100), pulldown('2026-03-18', 120)], 80, TODAY)} />)
    expect(screen.getByText('New')).toBeInTheDocument()
    expect(screen.getByText(/up from 100 lb/)).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /lat pulldown/i }))
    const history = screen.getByRole('list', { name: /record history/i })
    expect(within(history).getAllByText('18 Mar 2026')).toHaveLength(2)
    expect(within(history).getByText('5 Jan 2026')).toBeInTheDocument()
  })
})

describe('RecordsCard without added weight', () => {
  it('counts the most reps instead of showing 0 lb', () => {
    const pullUps = (date: string, reps: number) => {
      const s = pulldown(date, 0, reps)
      return { ...s, exercises: s.exercises.map(e => ({ ...e, exerciseId: 'pull-ups', name: 'Pull-Ups' })) }
    }
    render(<RecordsCard records={liftRecords([pullUps('2026-01-05', 5), pullUps('2026-03-18', 8)], 80, TODAY)} />)
    expect(screen.getByText('8 reps')).toBeInTheDocument()
    expect(screen.queryByText(/0 lb ×/)).not.toBeInTheDocument()
  })
})

describe('VolumeCard', () => {
  it('shows this week by muscle, and offers a range only for the weeks', async () => {
    const { container } = render(<VolumeCard sessions={[pulldown('2026-03-18', 100)]} bodyweightKg={80} todayISO={TODAY} />)
    const open = () => container.querySelector('.fold-body[data-open="true"]') as HTMLElement
    expect(within(open()).getByText(/sets per muscle/i)).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'By week' }))
    expect(within(open()).getByRole('button', { name: /500 lb/, expanded: false })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'How far back' })).toBeInTheDocument()
  })
})

describe('what moved between tabs', () => {
  it('offers only the two measures in pounds on the trend', () => {
    render(<LiftTrendCard sessions={[pulldown('2026-03-18', 100)]} lifts={[{ id: 'lat-pulldown', name: 'Lat Pulldown' }]} signals={[]} todayISO={TODAY} />)
    const measures = screen.getByRole('group', { name: 'What the chart shows' })
    expect(within(measures).getAllByRole('button').map(b => b.textContent)).toEqual(['Est. 1RM', 'Top set'])
  })

  // Five reps at bodyweight is an estimated max of 1.17 times it.
  it('puts each lift against bodyweight on Body from the first weigh-in', () => {
    useProgressStore.setState({ bodyweight: { pronit: [{ date: '2026-03-18', kg: 80 }] } })
    render(<WeightCheckCard profileId="pronit" sessions={[pulldown('2026-03-18', kgToLb(80))]} keyLiftIds={['lat-pulldown']} fallbackKg={80} />)
    expect(screen.getByText('1.17×')).toBeInTheDocument()
  })
})
