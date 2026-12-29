/**
 * The coach on the Plan page. What matters most is what it does not say: a
 * lift that loads a sore area gets no nudge to do more, whatever the log shows.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { coachTips, nameAreas, soreAreas, soreFor } from '@/lib/coach'
import type { SoreArea } from '@/lib/coach'
import { weekPrescription } from '@/lib/block'
import { bbbDay, finishedBbb, suggestBbb } from '@/lib/bbb'
import { CoachCard } from '@/components/modules/workout/progress/CoachCard'
import { BlockCard } from '@/components/modules/workout/progress/BlockCard'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { LoggedSet, WorkoutDaySession } from '@/db/dexie'

afterEach(cleanup)

const SQUAT = 'barbell-squat'
const START = '2026-01-05'
const date = (n: number) => new Date(Date.UTC(2026, 0, 5 + n * 7)).toISOString().slice(0, 10)

const set = (weight: number, reps: number, extra: Partial<LoggedSet> = {}): LoggedSet =>
  ({ setNumber: 1, weight, reps, unit: 'lbs', timestamp: '2026-01-05T10:00:00.000Z', ...extra })
const day = (d: string, exerciseId: string, sets: LoggedSet[]): WorkoutDaySession => ({
  date: d, dayLabel: 'Day 1', profileId: 'pronit', order: [exerciseId],
  exercises: [{ exerciseId, muscle: 'legs', status: 'complete', sets }],
})

const block = (extra: Partial<ActiveBlock> = {}): ActiveBlock => ({
  programId: 'five-three-one', templateId: null, startedOn: START, trainingMaxLb: { [SQUAT]: 200 }, ...extra,
})
const tips = (b: ActiveBlock, sessions: WorkoutDaySession[], sore: SoreArea[] = []) => coachTips({
  block: b, sessions, sore, todayISO: date(20), prescription: weekPrescription(b, date(20), sessions),
})
const ids = (...args: Parameters<typeof tips>) => tips(...args).map(t => t.id)

/** `n` squat sessions that each make their week, whatever the training max has become. */
function squats(n: number): WorkoutDaySession[] {
  return Array.from({ length: n }).reduce<WorkoutDaySession[]>((log, _, i) => {
    const p = weekPrescription(block(), date(20), log)
    if (p?.status !== 'ready') throw new Error('expected a prescription')
    const lift = p.lifts[0]
    const pct = [0.85, 0.9, 0.95][lift.week - 1]
    const asked = Math.round((lift.trainingMaxLb * pct) / 5) * 5
    return [...log, day(date(i), SQUAT, [set(asked - 45, 5)])]
  }, [])
}
const tmAfter = (log: WorkoutDaySession[], b = block()) => {
  const p = weekPrescription(b, date(20), log)
  if (p?.status !== 'ready') throw new Error('expected a prescription')
  return p.lifts[0].trainingMaxLb
}

describe('checking the training max', () => {
  it('asks after three cycles, and not before', () => {
    expect(ids(block(), squats(6))).not.toContain(`tm-test-${SQUAT}`)
    expect(ids(block(), squats(8))).not.toContain(`tm-test-${SQUAT}`)
    expect(ids(block(), squats(9))).toContain(`tm-test-${SQUAT}`)
  })

  it('offers a lower number when the test falls short, and stops once it is taken', () => {
    const log = squats(9)
    const tm = tmAfter(log)
    const short = [...log, day(date(9), SQUAT, [set(tm - 45, 2)])]
    const tip = tips(block(), short).find(t => t.id === `tm-low-${SQUAT}`)
    expect(tip?.setTm?.lb).toBeLessThan(tm)
    expect(tip?.setTm?.after).toBe(date(9))
    expect(ids(block({ tmEdits: [tip!.setTm!] }), short)).not.toContain(`tm-low-${SQUAT}`)
  })

  it('leaves the number alone when the test is passed or was not taken', () => {
    const log = squats(9)
    const tm = tmAfter(log)
    expect(ids(block(), [...log, day(date(9), SQUAT, [set(tm - 45, 3)])])).not.toContain(`tm-low-${SQUAT}`)
    expect(ids(block(), squats(10))).not.toContain(`tm-low-${SQUAT}`)
  })
})

describe('calisthenics', () => {
  const dips = (n: number, reps: number, d = START) => day(d, 'bar-dips', Array.from({ length: n }, () => set(0, reps)))

  it('says add weight at three sets of eight, on the newest day only', () => {
    expect(ids(block(), [dips(3, 8)])).toContain('weighted-bar-dips')
    expect(ids(block(), [dips(2, 8)])).not.toContain('weighted-bar-dips')
    expect(ids(block(), [dips(3, 7)])).not.toContain('weighted-bar-dips')
    expect(ids(block(), [dips(3, 8), dips(3, 5, date(1))])).not.toContain('weighted-bar-dips')
  })

  it('mentions muscle-ups only once both pull-ups and dips are there', () => {
    const pulls = day(START, 'pull-ups', [set(0, 15)])
    expect(ids(block(), [dips(1, 15)])).not.toContain('muscle-up')
    expect(ids(block(), [dips(1, 15), pulls])).toContain('muscle-up')
  })
})

describe('Boring But Big', () => {
  const dead = bbbDay(START, 'deadlift', 300, 50)
  const supp = (n: number) => day(START, 'deadlift', Array.from({ length: n }, () => set(105, 10, { isSupplemental: true })))

  it('offers something lighter after deadlifts were started and not finished', () => {
    expect(ids(block({ bbb: [dead] }), [supp(3)])).toContain('bbb-deadlift')
    expect(ids(block({ bbb: [dead] }), [supp(5)])).not.toContain('bbb-deadlift')
    expect(ids(block({ bbb: [dead] }), [])).not.toContain('bbb-deadlift')
  })

  it('is three sets on a deload, which does not earn a heavier one', () => {
    const light = bbbDay(START, 'deadlift', 300, 50, true)
    expect(light.sets).toBe(3)
    expect(finishedBbb(light, [supp(3)])).toBe(true)
    expect(suggestBbb('deadlift', [light], [supp(3)], date(1)).pct).toBe(50)
  })
})

describe('sore areas', () => {
  const ready = [
    ...squats(9),
    day(date(0), 'bar-dips', Array.from({ length: 3 }, () => set(0, 15))),
    day(date(0), 'pull-ups', [set(0, 15)]),
  ]

  it('holds back everything that loads one, and says so', () => {
    expect(ids(block(), ready)).toEqual([`tm-test-${SQUAT}`, 'weighted-bar-dips', 'muscle-up'])
    expect(ids(block(), ready, ['shoulder'])).toEqual(['sore', `tm-test-${SQUAT}`])
    expect(ids(block(), ready, ['knee'])).toEqual(['sore', 'weighted-bar-dips', 'muscle-up'])
    expect(ids(block(), ready, ['shoulder', 'lowback', 'knee'])).toEqual(['sore'])
  })

  it('still lowers a training max that is too high', () => {
    const log = squats(9)
    const short = [...log, day(date(9), SQUAT, [set(tmAfter(log) - 45, 1)])]
    expect(ids(block(), short, ['knee'])).toContain(`tm-low-${SQUAT}`)
  })

  it('treats a movement it does not know as loading all of them', () => {
    expect(soreFor('something-custom', ['knee'])).toEqual(['knee'])
    expect(soreFor('bench-press', ['knee'])).toEqual([])
  })

  it('reads them from the questionnaire, ignoring "none"', () => {
    expect(soreAreas({ injuries: { kind: 'multi', values: ['knee', 'none', 'shoulder'] } })).toEqual(['shoulder', 'knee'])
    expect(soreAreas({})).toEqual([])
    expect(nameAreas(['knee', 'lowback', 'shoulder'])).toBe('shoulder, lower back and knee')
  })

  it('keeps Boring But Big on its lightest step for a sore lift', () => {
    const done = bbbDay(START, SQUAT, 200, 60)
    const log = [day(START, SQUAT, Array.from({ length: 5 }, () => set(75, 10, { isSupplemental: true })))]
    render(<BlockCard block={block({ bbb: [done] })} todayISO={date(1)} sessions={log} sore={['knee']}
      onCountAnyway={() => {}} onSetTrainingMax={() => {}} onAddBbb={() => {}} onRemoveBbb={() => {}} onEnd={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add to today' }))
    expect(screen.getByText(/Suggested 50%\. Your knee is marked as sore/)).toBeInTheDocument()
  })
})

describe('the card', () => {
  it('marks and clears a sore area', () => {
    const onSoreChange = vi.fn()
    render(<CoachCard tips={[]} sore={['knee']} onSoreChange={onSoreChange} onSetTrainingMax={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Shoulder' }))
    fireEvent.click(screen.getByRole('button', { name: 'Knee' }))
    expect(onSoreChange.mock.calls).toEqual([[['knee', 'shoulder']], [[]]])
  })

  it('changes a training max only when tapped', () => {
    const onSetTrainingMax = vi.fn()
    const setTm = { exerciseId: SQUAT, lb: 180, after: START }
    render(<CoachCard sore={[]} onSoreChange={() => {}} onSetTrainingMax={onSetTrainingMax}
      tips={[{ id: 'x', tone: 'watch', headline: 'h', action: 'a', basis: 'b', setTm }]} />)
    expect(onSetTrainingMax).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Set it to 180 lb' }))
    expect(onSetTrainingMax).toHaveBeenCalledWith(setTm)
  })
})
