import { describe, it, expect } from 'vitest'
import type { WorkoutDaySession, LoggedSet } from '@/db/dexie'
import {
  latestAmrapSets, tmAdvice,
  TM_FRACTION, RESET_BAND, UPPER_INCREMENT_LB, LOWER_INCREMENT_LB,
} from '@/lib/amrap'

// ── Fixtures ─────────────────────────────────────────────────────────────────
//
// `barbell-squat` and `bench-press` are bar-loaded, so `set(300, 5)` means 300
// in plates and 345 on the bar. A 5/3/1 training max is a whole-bar number, so
// that is what these expectations are written in.

/** The bar every fixture below is loaded on. */
const BAR = 45

function set(weight: number, reps: number, isAmrap?: boolean): LoggedSet {
  return {
    setNumber: 1, weight, reps, unit: 'lbs',
    timestamp: '2026-08-01T10:00:00.000Z',
    ...(isAmrap === undefined ? {} : { isAmrap }),
  }
}

function session(
  date: string,
  exerciseId: string,
  sets: LoggedSet[],
  muscle = 'legs'
): WorkoutDaySession {
  return {
    date,
    dayLabel: 'Day 1',
    profileId: 'pronit',
    exercises: [{ exerciseId, status: 'complete', muscle, sets }],
    order: [exerciseId],
  }
}

// ── latestAmrapSets ──────────────────────────────────────────────────────────

describe('latestAmrapSets', () => {
  it('picks the newest flagged set for each lift', () => {
    const sessions = [
      session('2026-08-01', 'barbell-squat', [set(300, 5, true)]),
      session('2026-08-15', 'barbell-squat', [set(315, 4, true)]),
      session('2026-08-08', 'bench-press', [set(200, 6, true)], 'chest'),
    ]
    const found = latestAmrapSets(sessions, ['barbell-squat', 'bench-press'])

    expect(found).toHaveLength(2)
    const squat = found.find(a => a.exerciseId === 'barbell-squat')!
    expect(squat.dateISO).toBe('2026-08-15')
    expect(squat.weightLb).toBe(315 + BAR)
    expect(squat.reps).toBe(4)
  })

  it('reads the heaviest set when nothing was flagged', () => {
    // An unflagged rep count may have been prescribed rather than a limit, so
    // reading it can understate the lift — and the next session corrects that.
    // Waiting for the flag instead produced no reading at all for eight
    // months, which corrects nothing.
    const sessions = [session('2026-08-01', 'barbell-squat', [set(255, 5), set(300, 5)])]
    expect(latestAmrapSets(sessions, ['barbell-squat'])[0].weightLb).toBe(300 + BAR)
  })

  it('still prefers the flagged set where the lifter marked one', () => {
    const sessions = [session('2026-08-01', 'barbell-squat', [set(275, 8, true), set(315, 1)])]
    expect(latestAmrapSets(sessions, ['barbell-squat'])[0].weightLb).toBe(275 + BAR)
  })

  it('ignores placeholder rows the logger has not saved', () => {
    const placeholder: LoggedSet = {
      setNumber: 1, weight: 300, reps: 0, unit: 'lbs', timestamp: '', isAmrap: true,
    }
    expect(latestAmrapSets([session('2026-08-01', 'barbell-squat', [placeholder])], ['barbell-squat']))
      .toEqual([])
  })

  it('converts a kilo set into pounds so the 5/3/1 maths stays in one unit', () => {
    const kg: LoggedSet = {
      setNumber: 1, weight: 100, reps: 5, unit: 'kg',
      timestamp: '2026-08-01T10:00:00.000Z', isAmrap: true,
    }
    const [found] = latestAmrapSets([session('2026-08-01', 'barbell-squat', [kg])], ['barbell-squat'])
    expect(found.weightLb).toBeCloseTo(220.46 + BAR, 1)
  })

  it('returns nothing for a lift that was never trained', () => {
    expect(latestAmrapSets([], ['barbell-squat'])).toEqual([])
  })

  it('takes the heaviest when one session flags more than one set', () => {
    const sessions = [
      session('2026-08-01', 'barbell-squat', [set(275, 8, true), set(315, 3, true)]),
    ]
    expect(latestAmrapSets(sessions, ['barbell-squat'])[0].weightLb).toBe(315 + BAR)
  })
})

// ── tmAdvice ─────────────────────────────────────────────────────────────────

describe('tmAdvice', () => {
  it('seeds a Training Max from a first AMRAP and adds the cycle jump', () => {
    // 300 plates = 345 on the bar -> Epley e1RM 402.5 -> TM 360 -> next 370.
    const sessions = [session('2026-08-15', 'barbell-squat', [set(300, 5, true)])]
    const [advice] = tmAdvice(sessions, ['barbell-squat'])

    expect(advice.e1rmLb).toBe(405)   // rounded to the nearest 5
    expect(advice.impliedTmLb).toBe(360)
    expect(advice.priorTmLb).toBeNull()
    expect(advice.incrementLb).toBe(LOWER_INCREMENT_LB)
    expect(advice.nextTmLb).toBe(370)
    expect(advice.verdict).toBe('advance')
  })

  it('advances when the AMRAP still supports the Training Max', () => {
    const sessions = [
      // Earlier, weaker session sets the prior bar.
      session('2026-08-01', 'barbell-squat', [set(275, 5, true)]),
      session('2026-08-15', 'barbell-squat', [set(300, 5, true)]),
    ]
    const [advice] = tmAdvice(sessions, ['barbell-squat'])

    expect(advice.priorTmLb).toBe(335) // 275 plates = 320 -> 373.3 e1RM -> TM 335
    expect(advice.impliedTmLb).toBe(360)
    expect(advice.verdict).toBe('advance')
    expect(advice.nextTmLb).toBe(370)
  })

  it('holds when the AMRAP slips but stays inside the reset band', () => {
    // Prior TM 360; today implies 335, which is 93% of it — a bad day, not a stall.
    const sessions = [
      session('2026-08-01', 'barbell-squat', [set(300, 5, true)]),
      session('2026-08-15', 'barbell-squat', [set(275, 5, true)]),
    ]
    const [advice] = tmAdvice(sessions, ['barbell-squat'])

    expect(advice.priorTmLb).toBe(360)
    expect(advice.impliedTmLb).toBe(335)
    expect(advice.verdict).toBe('hold')
    expect(advice.nextTmLb).toBe(360) // repeat, do not jump
  })

  it('resets to 90% of the prior Training Max once the lift falls out of the band', () => {
    // Prior TM 360; today implies 285, which is 79% — the 5/3/1 reset case.
    const sessions = [
      session('2026-08-01', 'barbell-squat', [set(300, 5, true)]),
      session('2026-08-15', 'barbell-squat', [set(225, 5, true)]),
    ]
    const [advice] = tmAdvice(sessions, ['barbell-squat'])

    expect(advice.verdict).toBe('reset')
    expect(advice.nextTmLb).toBe(325) // roundTo5(360 * 0.9)
  })

  it('uses the smaller jump for upper-body lifts', () => {
    const sessions = [session('2026-08-15', 'bench-press', [set(200, 5, true)], 'chest')]
    const [advice] = tmAdvice(sessions, ['bench-press'])

    expect(advice.incrementLb).toBe(UPPER_INCREMENT_LB)
    expect(advice.impliedTmLb).toBe(255) // 200 plates = 245 -> 285.8 e1RM -> 255
    expect(advice.nextTmLb).toBe(260)
  })

  it('advises from an unflagged session rather than staying silent', () => {
    // Silence used to be the output here. It is not the honest one: eight
    // months of logging carried two flagged sets, so the advice never spoke.
    const sessions = [session('2026-08-15', 'barbell-squat', [set(300, 5)])]
    const [advice] = tmAdvice(sessions, ['barbell-squat'])
    expect(advice).toBeDefined()
    expect(advice.exerciseId).toBe('barbell-squat')
  })

  it('says nothing for a lift that was never trained', () => {
    // The remaining reason to stay quiet, and the only one left.
    expect(tmAdvice([session('2026-08-15', 'bench-press', [set(200, 5)], 'chest')],
      ['barbell-squat'])).toEqual([])
  })

  it('reports one entry per lift, newest first', () => {
    const sessions = [
      session('2026-08-01', 'bench-press', [set(200, 5, true)], 'chest'),
      session('2026-08-15', 'barbell-squat', [set(300, 5, true)]),
    ]
    const advice = tmAdvice(sessions, ['barbell-squat', 'bench-press'])

    expect(advice.map(a => a.exerciseId)).toEqual(['barbell-squat', 'bench-press'])
  })

  it('carries a reason for every verdict', () => {
    const sessions = [
      session('2026-08-01', 'barbell-squat', [set(300, 5, true)]),
      session('2026-08-15', 'barbell-squat', [set(225, 5, true)]),
    ]
    expect(tmAdvice(sessions, ['barbell-squat'])[0].reason).toMatch(/\S/)
  })
})

// ── Constants ────────────────────────────────────────────────────────────────

describe('5/3/1 constants', () => {
  it('keeps the Training Max at the book’s 90% of estimated max', () => {
    expect(TM_FRACTION).toBe(0.9)
  })

  it('resets only after a lift drops more than a tenth off its best', () => {
    expect(RESET_BAND).toBe(0.9)
  })

  it('jumps upper body in 5 lb and lower body in 10 lb', () => {
    expect(UPPER_INCREMENT_LB).toBe(5)
    expect(LOWER_INCREMENT_LB).toBe(10)
  })
})
