import { describe, it, expect } from 'vitest'
import type { WorkoutDaySession, LoggedSet } from '@/db/dexie'
import {
  e1rmTrend, weeksToGoal, stallCheck, prFeed, liftSignals,
  deloadAdvice, adherence, liftBalance,
  STALL_WEEKS, TM_RESET_FRACTION, LAGGING_THRESHOLD, WEEK_COMPLETE_DAYS,
} from '@/lib/progressTrends'
import type { E1RMPoint } from '@/lib/progress'
import { isoWeekKey, lbToKg } from '@/lib/progress'
import { trainedDates } from '@/lib/trainingWeek'
import { DEFAULT_BAR_LB } from '@/lib/barWeight'

/** Deadlift is bar-loaded, so `set(100, 5)` is 100 in plates plus a bar. */
const BAR = lbToKg(DEFAULT_BAR_LB)

// ── Fixtures ─────────────────────────────────────────────────────────────────

function pt(date: string, e1rm: number): E1RMPoint {
  return { date, e1rm }
}

function set(weight: number, reps: number, unit: LoggedSet['unit'] = 'kg'): LoggedSet {
  return { setNumber: 1, weight, reps, unit, timestamp: '2026-08-01T10:00:00.000Z' }
}

function session(date: string, exerciseId: string, sets: LoggedSet[]): WorkoutDaySession {
  return {
    date,
    dayLabel: 'Day 1',
    profileId: 'pronit',
    exercises: [{ exerciseId, status: 'complete', sets }],
    order: [exerciseId],
  }
}

// ── Trend ────────────────────────────────────────────────────────────────────

describe('e1rmTrend', () => {
  it('measures a steady climb in kg per week', () => {
    // 10 kg over four weeks is 2.5 kg/week.
    const trend = e1rmTrend([
      pt('2026-08-03', 100), pt('2026-08-10', 102.5),
      pt('2026-08-17', 105), pt('2026-08-31', 110),
    ])!
    expect(trend.slopeKgPerWeek).toBeCloseTo(2.5, 4)
    expect(trend.latestKg).toBe(110)
    expect(trend.points).toBe(4)
    expect(trend.weeks).toBeCloseTo(4, 4)
  })

  it('reports a negative gradient when a lift is going backwards', () => {
    const trend = e1rmTrend([pt('2026-08-03', 120), pt('2026-08-17', 110)])!
    expect(trend.slopeKgPerWeek).toBeCloseTo(-5, 4)
  })

  it('is flat when nothing changed', () => {
    const trend = e1rmTrend([pt('2026-08-03', 100), pt('2026-08-17', 100)])!
    expect(trend.slopeKgPerWeek).toBeCloseTo(0, 6)
  })

  it('refuses to draw a direction through one point', () => {
    // A single session is a reading, not a trend.
    expect(e1rmTrend([pt('2026-08-03', 100)])).toBeNull()
    expect(e1rmTrend([])).toBeNull()
  })

  it('refuses when every session is the same day', () => {
    expect(e1rmTrend([pt('2026-08-03', 100), pt('2026-08-03', 110)])).toBeNull()
  })

  it('is not thrown off by an uneven session cadence', () => {
    // Same 2 kg/week line, sampled irregularly.
    const trend = e1rmTrend([
      pt('2026-08-03', 100), pt('2026-08-05', 100 + 2 * (2 / 7)),
      pt('2026-08-24', 106), pt('2026-08-31', 108),
    ])!
    expect(trend.slopeKgPerWeek).toBeCloseTo(2, 2)
  })
})

describe('weeksToGoal', () => {
  const climbing = e1rmTrend([pt('2026-08-03', 100), pt('2026-08-10', 105)])!

  it('divides the gap by the gradient', () => {
    // 105 now, +5/week, goal 120 -> 3 weeks.
    expect(weeksToGoal(climbing, 120)).toBeCloseTo(3, 4)
  })

  it('returns null once the goal is already met', () => {
    expect(weeksToGoal(climbing, 100)).toBeNull()
    expect(weeksToGoal(climbing, 105)).toBeNull()
  })

  it('will not project along a flat or falling line', () => {
    // Otherwise it prints a date the lift never arrives at.
    const falling = e1rmTrend([pt('2026-08-03', 120), pt('2026-08-10', 110)])!
    const flat = e1rmTrend([pt('2026-08-03', 100), pt('2026-08-10', 100)])!
    expect(weeksToGoal(falling, 150)).toBeNull()
    expect(weeksToGoal(flat, 150)).toBeNull()
  })
})

// ── Stall ────────────────────────────────────────────────────────────────────

describe('stallCheck', () => {
  it('flags a lift that has not beaten its best in four weeks', () => {
    const check = stallCheck([
      pt('2026-08-01', 140), pt('2026-08-08', 138),
      pt('2026-08-22', 139), pt('2026-08-29', 137),
    ])!
    expect(check.stalled).toBe(true)
    expect(check.weeksSincePeak).toBeCloseTo(4, 4)
    expect(check.peakKg).toBe(140)
    expect(check.peakDate).toBe('2026-08-01')
  })

  it('does not flag a lift that just set a record', () => {
    const check = stallCheck([
      pt('2026-08-01', 130), pt('2026-08-08', 135), pt('2026-08-29', 140),
    ])!
    expect(check.stalled).toBe(false)
    expect(check.weeksSincePeak).toBe(0)
  })

  it('measures from the peak to the last session, not to today', () => {
    // A long break is not a stall — only training that is not progressing is.
    const check = stallCheck([pt('2020-01-06', 100), pt('2020-01-13', 105)])!
    expect(check.weeksSincePeak).toBeCloseTo(0, 4)
    expect(check.stalled).toBe(false)
  })

  it('offers a training max at 90% of the peak', () => {
    const check = stallCheck([pt('2026-08-01', 200), pt('2026-09-19', 190)])!
    expect(check.stalled).toBe(true)
    expect(check.resetToKg).toBeCloseTo(200 * TM_RESET_FRACTION, 6)
    expect(TM_RESET_FRACTION).toBe(0.9)
  })

  it('needs two sessions before it will judge', () => {
    expect(stallCheck([pt('2026-08-01', 100)])).toBeNull()
    expect(stallCheck([])).toBeNull()
  })

  it('honours a custom window', () => {
    const points = [pt('2026-08-01', 140), pt('2026-08-15', 138)]
    expect(stallCheck(points, 1)!.stalled).toBe(true)
    expect(stallCheck(points, 8)!.stalled).toBe(false)
    expect(STALL_WEEKS).toBe(4)
  })
})

// ── PR feed ──────────────────────────────────────────────────────────────────

describe('prFeed', () => {
  it('reports each break, not each exercise', () => {
    // Three improving sessions is three records, where recentPRs gives one row.
    const feed = prFeed([
      session('2026-08-01', 'deadlift', [set(100, 5)]),
      session('2026-08-08', 'deadlift', [set(110, 5)]),
      session('2026-08-15', 'deadlift', [set(120, 5)]),
    ])
    const weights = feed.filter(e => e.kind === 'weight')
    weights.map(e => e.valueKg).forEach((v, i) =>
      expect(v).toBeCloseTo([120, 110, 100][i] + BAR, 2))
  })

  it('is most recent first', () => {
    const feed = prFeed([
      session('2026-08-01', 'deadlift', [set(100, 5)]),
      session('2026-08-15', 'deadlift', [set(120, 5)]),
    ])
    expect(feed[0].date > feed[feed.length - 1].date).toBe(true)
  })

  it('carries what each record beat', () => {
    const feed = prFeed([
      session('2026-08-01', 'deadlift', [set(100, 5)]),
      session('2026-08-08', 'deadlift', [set(110, 5)]),
    ])
    const weights = feed.filter(e => e.kind === 'weight')
    expect(weights[0].reps).toBe(5)
    expect(weights[0].valueKg).toBeCloseTo(110 + BAR, 2)
    expect(weights[0].previousKg!).toBeCloseTo(100 + BAR, 2)
    expect(weights[1].previousKg).toBeNull() // nothing to beat yet
    expect(weights[1].valueKg).toBeCloseTo(100 + BAR, 2)
  })

  it('says nothing about a lift that never improved', () => {
    const feed = prFeed([
      session('2026-08-01', 'deadlift', [set(100, 5)]),
      session('2026-08-08', 'deadlift', [set(90, 5)]),
      session('2026-08-15', 'deadlift', [set(95, 5)]),
    ])
    // Only the first session, which set the opening record.
    expect(feed.filter(e => e.kind === 'weight')).toHaveLength(1)
  })

  it('counts an estimated-1RM break even when the bar was lighter', () => {
    // 100x5 estimates ~116.7; 95x8 estimates ~120.3 — more work, less weight.
    const feed = prFeed([
      session('2026-08-01', 'deadlift', [set(100, 5)]),
      session('2026-08-08', 'deadlift', [set(95, 8)]),
    ])
    const kinds = feed.map(e => e.kind)
    expect(kinds).toContain('e1rm')
    expect(feed.find(e => e.kind === 'e1rm')!.date).toBe('2026-08-08')
    // The lighter bar is not a weight record.
    expect(feed.filter(e => e.kind === 'weight' && e.date === '2026-08-08')).toHaveLength(0)
  })

  it('does not report the opening session twice', () => {
    // The first session sets both records; the weight row already says so.
    const feed = prFeed([session('2026-08-01', 'deadlift', [set(100, 5)])])
    expect(feed).toHaveLength(1)
    expect(feed[0].kind).toBe('weight')
  })

  it('never calls more assistance a weight record', () => {
    // On an assisted lift a bigger number is more help, not more work.
    const feed = prFeed([
      session('2026-08-01', 'assisted-pull-up', [set(20, 6)]),
      session('2026-08-08', 'assisted-pull-up', [set(40, 6)]),
    ], 70)
    expect(feed.filter(e => e.kind === 'weight')).toHaveLength(0)
  })

  it('never calls a longer hold a weight record', () => {
    // For a timed movement the reps field is seconds.
    const feed = prFeed([
      session('2026-08-01', 'plank', [set(0, 30)]),
      session('2026-08-08', 'plank', [set(0, 60)]),
    ])
    expect(feed.filter(e => e.kind === 'weight')).toHaveLength(0)
  })

  it('keeps lifts separate', () => {
    const feed = prFeed([
      session('2026-08-01', 'deadlift', [set(100, 5)]),
      session('2026-08-01', 'bench-press', [set(60, 5)]),
    ])
    expect(new Set(feed.map(e => e.exerciseId))).toEqual(new Set(['deadlift', 'bench-press']))
  })

  it('ignores placeholder rows', () => {
    const placeholder: LoggedSet = { setNumber: 1, weight: 0, reps: 0, unit: 'kg', timestamp: '' }
    expect(prFeed([session('2026-08-01', 'deadlift', [placeholder])])).toEqual([])
  })

  it('names the movement rather than printing its id', () => {
    const feed = prFeed([session('2026-08-01', 'deadlift', [set(100, 5)])])
    expect(feed[0].name).toBe('Deadlift')
  })
})

// ── Per-lift summary ─────────────────────────────────────────────────────────

describe('liftSignals', () => {
  const sessions = [
    session('2026-08-01', 'deadlift', [set(100, 5)]),
    session('2026-08-08', 'deadlift', [set(110, 5)]),
    session('2026-08-15', 'deadlift', [set(120, 5)]),
  ]

  it('returns a row per requested lift, in order', () => {
    const signals = liftSignals(sessions, ['deadlift', 'bench-press'])
    expect(signals.map(s => s.exerciseId)).toEqual(['deadlift', 'bench-press'])
    expect(signals[0].name).toBe('Deadlift')
  })

  it('carries a trend for a lift with history', () => {
    const [deadlift] = liftSignals(sessions, ['deadlift'])
    expect(deadlift.trend!.slopeKgPerWeek).toBeGreaterThan(0)
    expect(deadlift.stall!.stalled).toBe(false)
  })

  it('leaves trend and stall null for a lift never logged', () => {
    const [bench] = liftSignals(sessions, ['bench-press'])
    expect(bench.trend).toBeNull()
    expect(bench.stall).toBeNull()
  })
})

// `sessionLoads` and `acwr` used to be covered here. Both were computed from
// a per-session RPE that eight months of real logging filled in three times,
// so the ratio they produced was almost always 'not enough rated sessions'.
// They are gone, and `deloadAdvice` below now reads only the log.

describe('deloadAdvice', () => {
  // Two lifts, each heavier in August than in September: stalled, and trending
  // down. Those are the two signals left now that weekly load is gone, and
  // both are read straight off the log.
  const sinking = liftSignals([
    session('2026-08-01', 'deadlift', [set(140, 5)]),
    session('2026-09-05', 'deadlift', [set(130, 5)]),
    session('2026-08-01', 'barbell-squat', [set(120, 5)]),
    session('2026-09-05', 'barbell-squat', [set(110, 5)]),
  ], ['deadlift', 'barbell-squat'])

  const oneStalled = liftSignals([
    session('2026-08-01', 'deadlift', [set(140, 5)]),
    session('2026-09-05', 'deadlift', [set(130, 5)]),
  ], ['deadlift'])

  const healthy = liftSignals([
    session('2026-08-01', 'deadlift', [set(100, 5)]),
    session('2026-08-08', 'deadlift', [set(110, 5)]),
  ], ['deadlift'])

  it('recommends when two signals agree', () => {
    const advice = deloadAdvice(sinking)
    expect(advice.recommend).toBe(true)
    expect(advice.reasons).toHaveLength(2)
  })

  it('holds back on a single signal', () => {
    // One lift stalling is noise, not a case.
    expect(deloadAdvice(oneStalled).recommend).toBe(false)
    expect(deloadAdvice(oneStalled).reasons).toHaveLength(1)
  })

  it('says nothing when training is going well', () => {
    const advice = deloadAdvice(healthy)
    expect(advice.recommend).toBe(false)
    expect(advice.reasons).toEqual([])
  })

  it('names the lift when only one has stalled', () => {
    expect(deloadAdvice(oneStalled).reasons[0]).toMatch(/Deadlift/)
  })

  it('counts lifts rather than naming them once several have stalled', () => {
    expect(deloadAdvice(sinking).reasons[0]).toMatch(/2 lifts/)
  })
})

// ── Adherence ────────────────────────────────────────────────────────────────

describe('adherence', () => {
  const TODAY = '2026-09-05' // a Saturday
  const on = (date: string) => session(date, 'deadlift', [set(100, 5)])

  it('lays the window out oldest week first, Monday to Sunday', () => {
    const a = adherence([], TODAY, 3)
    expect(a.weeks).toHaveLength(3)
    expect(a.weeks[0].days).toHaveLength(7)
    expect(a.weeks[0].days[0].weekday).toBe(1)
    expect(a.weeks[0].days[6].weekday).toBe(0)
    expect(a.weeks[0].startISO < a.weeks[2].startISO).toBe(true)
  })

  it('ends on the week containing today', () => {
    const a = adherence([], TODAY, 2)
    const last = a.weeks[a.weeks.length - 1]
    expect(last.days.some(d => d.date === TODAY)).toBe(true)
  })

  it('puts a Sunday session in the week it closes, not the one after', () => {
    const a = adherence([on('2026-08-30')], TODAY, 2)
    expect(a.weeks.map(w => w.trained)).toEqual([1, 0])
  })

  it('keeps the week open through its Sunday, then judges it on Monday', () => {
    const days = [on('2026-08-31'), on('2026-09-02')]
    const sunday = adherence(days, '2026-09-06', 1)
    expect(sunday.weeks[0].startISO).toBe('2026-08-31')
    expect(sunday.weeks[0].state).toBe('in-progress')
    expect(adherence(days, '2026-09-07', 2).weeks[0].state).toBe('incomplete')
  })

  it('counts every week as Home and Train do', () => {
    // Every day for three weeks but one, so each boundary is crossed.
    const logged = Array.from({ length: 20 }, (_, i) => {
      const d = new Date('2026-08-16T12:00:00')
      d.setDate(d.getDate() + i)
      return on(d.toLocaleDateString('en-CA'))
    })
    for (const w of adherence(logged, TODAY, 4).weeks) {
      expect(w.trained, w.startISO).toBe(trainedDates(logged, isoWeekKey(w.startISO)).length)
    }
  })

  it('marks any day that was trained, whichever day it is', () => {
    // Sunday — under the old fixed schedule this was a rest day and the
    // session counted as 'extra'. There is no such thing now.
    const a = adherence([on('2026-08-30')], TODAY, 2)
    expect(a.weeks.flatMap(w => w.days).find(d => d.date === '2026-08-30')!.state).toBe('trained')
    expect(a.trained).toBe(1)
  })

  it('never marks a day missed', () => {
    const a = adherence([], TODAY, 4)
    const states = new Set(a.weeks.flatMap(w => w.days).map(d => d.state))
    expect(states.has('rest')).toBe(true)
    expect([...states]).not.toContain('missed')
  })

  it('leaves a day still to come as future', () => {
    const a = adherence([], '2026-08-31', 1) // Monday: the rest of the week is ahead
    const tuesday = a.weeks[0].days.find(d => d.weekday === 2)!
    expect(tuesday.date).toBe('2026-09-01')
    expect(tuesday.state).toBe('future')
  })

  it('completes a finished week that reached the target', () => {
    const a = adherence(
      [on('2026-08-24'), on('2026-08-26'), on('2026-08-28')],
      TODAY, 2,
    )
    expect(a.weeks[0].trained).toBe(3)
    expect(a.weeks[0].state).toBe('complete')
    expect(a.completeWeeks).toBe(1)
  })

  it('counts a week complete on any three days, not the scheduled ones', () => {
    // Tue, Sat, Sun — none of them the old Mon/Wed/Fri.
    const a = adherence(
      [on('2026-08-25'), on('2026-08-29'), on('2026-08-30')],
      TODAY, 2,
    )
    expect(a.weeks[0].state).toBe('complete')
  })

  it('marks a finished week short of the target incomplete', () => {
    const a = adherence([on('2026-08-24'), on('2026-08-26')], TODAY, 2)
    expect(a.weeks[0].trained).toBe(2)
    expect(a.weeks[0].state).toBe('incomplete')
    expect(a.completeWeeks).toBe(0)
    expect(a.finishedWeeks).toBe(1)
  })

  it('leaves the week in progress alone until it ends', () => {
    // Today is Saturday, so this week still has today and Sunday to run.
    const a = adherence([on('2026-08-31')], TODAY, 2)
    const current = a.weeks[a.weeks.length - 1]
    expect(current.state).toBe('in-progress')
    expect(current.trained).toBe(1)
  })

  it('does not count the week in progress toward the rate', () => {
    const a = adherence([on('2026-08-24'), on('2026-08-26'), on('2026-08-28')], TODAY, 2)
    expect(a.finishedWeeks).toBe(1)
    expect(a.completeWeeks).toBe(1)
  })

  it('needs the target met, not merely approached', () => {
    const two = adherence([on('2026-08-24'), on('2026-08-26')], TODAY, 2)
    expect(two.weeks[0].state).toBe('incomplete')
    expect(WEEK_COMPLETE_DAYS).toBe(3)
  })
})

// ── Lift balance ─────────────────────────────────────────────────────────────

describe('liftBalance', () => {
  const at = (squat: number, bench: number, dead: number) => [
    { exerciseId: 'barbell-squat', name: 'Barbell Squat', e1rm: squat },
    { exerciseId: 'bench-press', name: 'Bench Press', e1rm: bench },
    { exerciseId: 'deadlift', name: 'Deadlift', e1rm: dead },
  ]

  it('measures each lift against the squat', () => {
    const { lifts } = liftBalance(at(100, 75, 120))
    expect(lifts.find(l => l.exerciseId === 'bench-press')!.ratio).toBeCloseTo(0.75, 4)
    expect(lifts.find(l => l.exerciseId === 'deadlift')!.ratio).toBeCloseTo(1.2, 4)
  })

  it('finds nothing lagging when the lifts match the reference', () => {
    const { lagging } = liftBalance(at(100, 75, 120))
    expect(lagging).toBeNull()
  })

  it('names the lift that is furthest behind', () => {
    // Bench at 0.55 of squat against an expected 0.75.
    const { lagging } = liftBalance(at(100, 55, 120))
    expect(lagging!.exerciseId).toBe('bench-press')
    expect(lagging!.index).toBeCloseTo(0.55 / 0.75, 4)
  })

  it('stays quiet when a lift is only slightly behind', () => {
    // Within the threshold — normal variation, not a finding.
    expect(liftBalance(at(100, 70, 120)).lagging).toBeNull()
    expect(LAGGING_THRESHOLD).toBe(0.9)
  })

  it('says nothing until all three lifts are logged', () => {
    // Calling a lift lagging when it has never been recorded would be wrong
    // in a way the reader cannot see.
    expect(liftBalance(at(100, 75, 0)).lifts).toEqual([])
    expect(liftBalance(at(0, 75, 120)).lagging).toBeNull()
  })

  it('ignores lifts with no reference ratio', () => {
    const { lifts } = liftBalance([
      ...at(100, 75, 120),
      { exerciseId: 'goblet-squat', name: 'Goblet Squat', e1rm: 40 },
    ])
    expect(lifts.map(l => l.exerciseId)).not.toContain('goblet-squat')
  })
})
