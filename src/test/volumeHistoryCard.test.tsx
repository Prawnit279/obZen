/**
 * Every week at once, newest first.
 *
 * The Volume card answers what a chosen week held, one at a time. This answers
 * how the last several compare — which is a different question, and the one a
 * chart cannot answer without being tapped once per week and remembered.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VolumeHistoryCard } from '@/components/modules/workout/progress/VolumeHistoryCard'
import type { WorkoutDaySession, LoggedSet } from '@/db/dexie'

afterEach(cleanup)

const TODAY = '2026-10-22'        // a Thursday
const LAST_WEEK = '2026-10-15'
const TWO_BACK = '2026-10-08'

/** A machine set, so no bar weight complicates the arithmetic. */
function set(lb: number, reps: number): LoggedSet {
  return { setNumber: 1, weight: lb, reps, unit: 'lbs', timestamp: `${TODAY}T10:00:00.000Z` }
}

function session(date: string, sets: LoggedSet[], exerciseId = 'leg-press'): WorkoutDaySession {
  return {
    date, dayLabel: 'Day 1', profileId: 'pronit',
    exercises: [{ exerciseId, status: 'complete', sets }],
    order: [exerciseId],
  } as WorkoutDaySession
}

function show(sessions: WorkoutDaySession[]) {
  render(<VolumeHistoryCard sessions={sessions} bodyweightKg={0} todayISO={TODAY} />)
}

/** The rows, in the order they are rendered. */
function rowTexts(): string[] {
  return screen.getAllByRole('button')
    // Anchored: a row's text begins with its date and runs straight into the
    // figures ("19 Oct2,000 lb"), and the range pills begin with a digit but a
    // lower-case word.
    .filter(b => /^\d{1,2} [A-Z]/.test(b.textContent ?? ''))
    .map(b => b.textContent ?? '')
}

describe('VolumeHistoryCard', () => {
  it('shows nothing at all before anything is logged', () => {
    const { container } = render(
      <VolumeHistoryCard sessions={[]} bodyweightKg={0} todayISO={TODAY} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('lists weeks newest first', () => {
    // A history is read backwards from now, unlike the chart beside it, which
    // runs left to right because time does.
    show([session(TWO_BACK, [set(100, 10)]), session(TODAY, [set(200, 10)])])
    const texts = rowTexts()
    expect(texts[0]).toMatch(/19 Oct/)
    expect(texts[texts.length - 1]).not.toMatch(/19 Oct/)
  })

  it('shows tonnage and sets together, not one behind a toggle', () => {
    // Two readings of one week, and the comparison between them is often the
    // point — the same tonnage over fewer sets is heavier work.
    show([session(TODAY, [set(200, 10), set(200, 10)])])
    expect(screen.getByText(/4,000 lb/)).toBeInTheDocument()
    expect(screen.getByText(/2 sets/)).toBeInTheDocument()
  })

  it('compares each week with the one before it', () => {
    show([session(LAST_WEEK, [set(100, 10)]), session(TODAY, [set(200, 10)])])
    // 2,000 this week against 1,000 last: a thousand up.
    expect(screen.getByText('+1,000')).toBeInTheDocument()
  })

  it('offers no comparison for the oldest week in view', () => {
    show([session(LAST_WEEK, [set(100, 10)]), session(TODAY, [set(200, 10)])])
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('marks an untrained week rather than leaving the row blank', () => {
    // The gaps are much of what a history is for, and a blank row reads as a
    // rendering fault rather than as a week off.
    show([session(TWO_BACK, [set(100, 10)]), session(TODAY, [set(200, 10)])])
    expect(screen.getAllByText('no training').length).toBeGreaterThan(0)
  })

  it('does not compare a trained week against a week off', () => {
    // A thousand-pound "gain" over a rest week is arithmetic, not progress.
    show([session(TWO_BACK, [set(100, 10)]), session(TODAY, [set(200, 10)])])
    const latest = screen.getAllByRole('button').find(b => /19 Oct/.test(b.textContent ?? ''))!
    expect(within(latest).queryByText(/^\+/)).toBeNull()
  })

  it('opens a week into the exercises that made it', async () => {
    show([session(TODAY, [set(200, 10)], 'leg-press')])
    const row = screen.getAllByRole('button').find(b => /19 Oct/.test(b.textContent ?? ''))!
    await userEvent.click(row)
    expect(screen.getByText('Leg Press')).toBeInTheDocument()
  })

  it('closes it again, and opens one week at a time', async () => {
    show([session(LAST_WEEK, [set(100, 10)]), session(TODAY, [set(200, 10)])])
    const rows = screen.getAllByRole('button').filter(b => /\d+ Oct/.test(b.textContent ?? ''))

    await userEvent.click(rows[0])
    expect(screen.getAllByText('Leg Press')).toHaveLength(1)
    await userEvent.click(rows[1])
    // Opening another closes the first — two open lists is a longer card with
    // no more answered.
    expect(screen.getAllByText('Leg Press')).toHaveLength(1)
    await userEvent.click(rows[1])
    expect(screen.queryByText('Leg Press')).not.toBeInTheDocument()
  })

  it('does not offer to open a week with nothing in it', async () => {
    show([session(TWO_BACK, [set(100, 10)]), session(TODAY, [set(200, 10)])])
    const empty = screen.getAllByRole('button').find(b => /no training/.test(b.textContent ?? ''))!
    expect(empty).toBeDisabled()
  })

  it('reaches further back when asked', async () => {
    const old = session('2026-08-06', [set(300, 10)])
    show([old, session(TODAY, [set(200, 10)])])
    expect(screen.queryByText(/6 Aug|3 Aug/)).not.toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('How far back'), '6m')
    expect(screen.getByText(/3 Aug/)).toBeInTheDocument()
  })
})
