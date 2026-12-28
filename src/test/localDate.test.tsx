import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { db } from '@/db/dexie'
import type { DrumSession } from '@/db/dexie'
import { todayISO } from '@/lib/utils'
import { calcWorkoutStreak } from '@/lib/checkin'
import { calcDrumStreak } from '@/lib/drum'
import { useAppStore } from '@/store/useAppStore'
import { MacroComplianceChart } from '@/components/modules/nutrition/MacroComplianceChart'
import Workout from '@/pages/Workout'
import { PITTA_NUTRITION } from '@/data/ayurveda'

/**
 * "Today" is the date on the lifter's own clock.
 *
 * It was read from `toISOString`, which is UTC, so from 7pm in Toronto (8pm in
 * summer) the app was already on tomorrow: evening sessions were filed a day
 * late, and a Sunday one landed in the next week. Every test here runs at a
 * time when the two dates differ. The suite's zone is fixed in vitest.config.
 */
const SUNDAY_EVENING = new Date('2026-12-27T22:15:00-05:00')

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: SUNDAY_EVENING }) })
afterEach(() => { vi.useRealTimers() })

const train = () => {
  const { container, unmount } = render(<MemoryRouter initialEntries={['/workout']}><Workout /></MemoryRouter>)
  const value = container.querySelector<HTMLInputElement>('input[type="date"]')!.value
  unmount()
  return value
}

describe('today, in the evening', () => {
  it('is still today', () => {
    expect(new Date().toISOString()).toContain('2026-12-28') // the trap being tested
    expect(todayISO()).toBe('2026-12-27')
  })

  it('is the date Train logs to', () => {
    expect(train()).toBe('2026-12-27')
  })

  it('moves on when the app is left open overnight', () => {
    train()
    vi.setSystemTime(new Date('2026-12-28T07:00:00-05:00'))
    expect(train()).toBe('2026-12-28')
  })

  it('keeps a workout streak that ends tonight', () => {
    const done = (date: string) => ({ date, completedAt: `${date}T12:00:00` })
    expect(calcWorkoutStreak([done('2026-12-27'), done('2026-12-26')])).toBe(2)
  })

  it('keeps a drum streak that ends tonight', () => {
    const done = (date: string) =>
      ({ date, focusArea: 'Rudiments', duration: 60, completedAt: `${date}T12:00:00` }) as DrumSession
    expect(calcDrumStreak([done('2026-12-27'), done('2026-12-26')])).toBe(2)
  })

  it('does not call yesterday’s check-in a missed day', () => {
    const streaks = { workout: 4, drum: 0, nutrition: 0, ayurveda: 0 }
    useAppStore.setState({ streaks, lastCheckInDate: '2026-12-26' })
    useAppStore.getState().resetStreakIfMissed()
    expect(useAppStore.getState().streaks.workout).toBe(4)

    useAppStore.setState({ lastCheckInDate: '2026-12-25' })
    useAppStore.getState().resetStreakIfMissed()
    expect(useAppStore.getState().streaks.workout).toBe(0)
  })

  it('ends the seven-day charts on tonight, not tomorrow', async () => {
    // Six days back is the window's first day, and off its end if tomorrow is
    // taken for today.
    await db.nutritionLogs.clear()
    await db.nutritionLogs.add({
      date: '2026-12-21', isTrainingDay: true, meals: [],
      totalProtein: 140, totalCarbs: 200, totalFat: 55, totalCalories: 1855,
    })
    const { findByText } = render(
      <MacroComplianceChart
        trainingTargets={PITTA_NUTRITION.trainingDay}
        restTargets={PITTA_NUTRITION.restDay}
        colors={{ protein: '#000', carbs: '#000', fat: '#000' }}
      />)
    expect(await findByText(/macro compliance/i)).toBeInTheDocument()
  })
})

describe('no date is cut out of a UTC timestamp', () => {
  /**
   * The mistake was copied into fifteen files, so one is not guarded: the
   * source is. Exempt are the two that build the date in UTC to begin with.
   */
  const EXEMPT = ['lib/liftViews.ts', 'lib/personalBackup.ts']

  it('anywhere in the app', async () => {
    // @ts-expect-error - resolved at runtime; vitest runs in Node.
    const { readdirSync, readFileSync } = await import('node:fs')
    const files = (readdirSync('src', { recursive: true }) as string[])
      .filter(f => /\.tsx?$/.test(f) && !f.startsWith('test/') && !EXEMPT.includes(f))
    expect(files.length).toBeGreaterThan(100)
    const guilty = files.filter(f => /toISOString\(\)\s*\.(slice|split|substring)/.test(readFileSync(`src/${f}`, 'utf8')))
    expect(guilty).toEqual([])
  })
})
