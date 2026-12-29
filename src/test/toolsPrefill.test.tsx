/** The calculators start from the log, and typing never writes to it. Invented dates. */
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import type { WorkoutDaySession } from '@/db/dexie'
import { PROFILE_ID } from '@/config/profiles'
import { latestTopSet } from '@/lib/workingSet'
import { lbToKg } from '@/lib/progress'
import { useProgressStore } from '@/store/useProgressStore'
import { OneRmCard } from '@/components/modules/workout/tools/OneRmCard'
import { WilksDotsCard } from '@/components/modules/workout/tools/WilksDotsCard'

const LIFTS = ['barbell-squat', 'bench-press', 'deadlift']

/** One lift on one day; each set is plates × reps. */
const day = (date: string, exerciseId: string, sets: [number, number][], supplemental = false) => ({
  date, dayLabel: 'Day 1', order: [exerciseId],
  exercises: [{
    exerciseId, status: 'complete',
    sets: sets.map(([weight, reps], i) => ({
      setNumber: i + 1, weight, reps, unit: 'lbs', timestamp: `${date}T16:00:00.000Z`,
      ...(supplemental ? { isSupplemental: true } : {}),
    })),
  }],
}) as unknown as WorkoutDaySession

afterEach(() => { cleanup(); useProgressStore.setState({ bodyweight: {} }) })

describe('latestTopSet', () => {
  it('takes the newest day, whatever order the log is in, with the bar added', () => {
    const log = [
      day('2027-05-10', 'deadlift', [[180, 5], [230, 3]]),
      day('2027-05-03', 'barbell-squat', [[270, 5]]),
    ]
    expect(latestTopSet(log, LIFTS)).toEqual({ exerciseId: 'deadlift', date: '2027-05-10', weightLb: 275, reps: 3 })
  })

  it('skips other lifts and assistance sets', () => {
    const log = [
      day('2027-05-12', 'leg-press', [[400, 10]]),
      day('2027-05-11', 'barbell-squat', [[90, 10]], true),
      day('2027-05-03', 'bench-press', [[130, 5]]),
    ]
    expect(latestTopSet(log, LIFTS)?.exerciseId).toBe('bench-press')
    expect(latestTopSet([], LIFTS)).toBeNull()
  })
})

describe('calculators that start filled in', () => {
  it('opens 1-rep max on the last top set, names it, and lets it be changed', () => {
    render(<OneRmCard last={{ exerciseId: 'deadlift', date: '2027-05-10', weightLb: 275, reps: 3 }} />)
    fireEvent.click(screen.getByRole('button', { name: /1-rep max/i }))
    expect(screen.getByText(/Deadlift, Mon, May 10/)).toBeInTheDocument()
    expect(screen.getByLabelText('Weight')).toHaveValue(275)

    fireEvent.change(screen.getByLabelText('Weight'), { target: { value: '' } })
    expect(screen.getByLabelText('Weight')).toHaveValue(null)
  })

  it('opens Wilks on the latest weigh-in', () => {
    useProgressStore.setState({ bodyweight: { [PROFILE_ID]: [{ date: '2027-05-01', kg: lbToKg(171.4) }] } })
    render(<WilksDotsCard />)
    fireEvent.click(screen.getByRole('button', { name: /wilks/i }))
    expect(screen.getByLabelText('Bodyweight')).toHaveValue(171.4)
  })
})
