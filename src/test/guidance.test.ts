/**
 * The guidance readings.
 *
 * Every tip here is arithmetic over things the app already records — sessions
 * logged, days planned, questions answered, flags set. None of them prescribes
 * training, and that is the line this file exists to hold: a tip may say a
 * number is missing or stale, and may point at a feature that cannot work
 * without it, but it must never supply a percentage, a set count or a weight.
 *
 * The second rule is silence. A reading with nothing behind it produces no tip
 * rather than a cautious one — the whole point of the hedging convention is
 * that an absent number stays absent instead of becoming a default the reader
 * cannot see.
 */
import { describe, it, expect } from 'vitest'
import { guidance, MIN_FINISHED_WEEKS, STALE_WEIGH_IN_WEEKS, UNDER_PLAN_RATIO } from '@/lib/guidance'
import type { GuidanceReading } from '@/lib/guidance'
import type { WorkoutDaySession } from '@/db/dexie'
import type { IntakeAnswers } from '@/lib/intake'
import type { ActiveBlock } from '@/store/useBlockStore'
import { adherence } from '@/lib/progressTrends'

const TODAY = '2026-09-18'

/** Nothing logged, nothing answered, no block — the silent base case. */
function reading(over: Partial<GuidanceReading> = {}): GuidanceReading {
  return {
    settings: { trainingDays: 4, weightGoal: null },
    answers: {},
    block: null,
    sessions: [],
    lastWeighInISO: null,
    adherence: { weeks: [], trained: 0, completeWeeks: 0, finishedWeeks: 0 },
    todayISO: TODAY,
    ...over,
  }
}

const ids = (r: GuidanceReading) => guidance(r).map(t => t.id)

/** Enough history for the week tip to speak, with the counts under test. */
const withPlanAnd = (
  sessions: WorkoutDaySession[],
  a: { trained: number; completeWeeks: number; finishedWeeks: number }
) => reading({ sessions, adherence: { weeks: [], ...a } })

/** A session with one squat set, optionally flagged. */
function squatDay(date: string, flags: Partial<{ isAmrap: boolean }> = {}): WorkoutDaySession {
  return {
    date,
    dayLabel: 'Day 1',
    profileId: 'pronit',
    order: ['barbell-squat'],
    exercises: [{
      exerciseId: 'barbell-squat',
      status: 'complete',
      sets: [{
        setNumber: 1, weight: 225, reps: 5,
        unit: 'lbs', timestamp: `${date}T10:00:00.000Z`, ...flags,
      }],
    }],
  } as WorkoutDaySession
}

const block: ActiveBlock = {
  programId: 'five-three-one',
  templateId: null,
  startedOn: '2026-09-07',
  trainingMaxLb: { 'barbell-squat': 315 },
}

// ── Silence ──────────────────────────────────────────────────────────────────

describe('a reading with nothing behind it', () => {
  it('produces no tips at all rather than cautious ones', () => {
    expect(guidance(reading())).toEqual([])
  })

  it('stays silent on adherence until enough days have been planned', () => {
    // One missed week is not a pattern, and calling it one would train the
    // reader to ignore the card.
    const barely = reading({
      sessions: [squatDay('2026-07-13'), squatDay('2026-09-14')],
      adherence: { weeks: [], trained: 1, completeWeeks: 0, finishedWeeks: MIN_FINISHED_WEEKS - 1 },
    })
    expect(ids(barely)).not.toContain('short-weeks')
  })

  it('says nothing about a stale weigh-in when no goal is set', () => {
    // Without a goal there is nothing the old weight is making wrong.
    const noGoal = reading({ lastWeighInISO: '2026-01-01' })
    expect(ids(noGoal)).not.toContain('stale-weigh-in')
  })
})

// ── Training against the plan ────────────────────────────────────────────────

describe('weeks that came up short', () => {
  /**
   * Enough history for the gap to be judgeable. The tip is gated on weeks
   * logged — see `MIN_WEEKS_LOGGED` — so a fixture with no sessions is a
   * fixture the tip will correctly ignore.
   */
  const logged = [squatDay('2026-07-13'), squatDay('2026-09-14')]
  const withWeeks = (adherence: GuidanceReading['adherence']) =>
    reading({ sessions: logged, adherence })

  const missing = withWeeks({ weeks: [], trained: 9, completeWeeks: 2, finishedWeeks: 8 })

  it('names the gap once there is enough of a window to mean something', () => {
    const tip = guidance(missing).find(t => t.id === 'short-weeks')!
    expect(tip).toBeDefined()
    expect(tip.basis).toMatch(/2 of 8 finished weeks/)
  })

  it('points at the short weeks rather than at training more in general', () => {
    const tip = guidance(missing).find(t => t.id === 'short-weeks')!
    expect(tip.action).toMatch(/short week/i)
  })

  it('names the target in the headline, so the bar is never implied', () => {
    const tip = guidance(missing).find(t => t.id === 'short-weeks')!
    expect(tip.headline).toMatch(/3 days/)
  })

  it('says nothing when most weeks are landing', () => {
    const kept = withWeeks({ weeks: [], trained: 22, completeWeeks: 7, finishedWeeks: 8 })
    expect(ids(kept)).not.toContain('short-weeks')
  })

  it('stays quiet until enough weeks have finished to see a pattern', () => {
    // Two finished weeks, both short — still not a pattern worth naming.
    const early = withWeeks({ weeks: [], trained: 2, completeWeeks: 0, finishedWeeks: 2 })
    expect(ids(early)).not.toContain('short-weeks')
  })

  it('never judges the week still running', () => {
    // A week in progress is not in `finishedWeeks`, so it cannot drag the
    // rate down on a Monday with nothing logged yet.
    const monday = withWeeks({ weeks: [], trained: 12, completeWeeks: 4, finishedWeeks: 4 })
    expect(ids(monday)).not.toContain('short-weeks')
  })
})

// The block used to need a flag the lifter had to remember, and a tip here
// chased them for it. The heaviest set of the day is read now, so there is no
// flag to be missing and nothing for a tip to say. `src/test/workingSet.test.ts`
// covers what replaced it.

// ── A lift the block cannot prescribe ────────────────────────────────────────

describe('a trained lift with no training max', () => {
  it('names the lift the block is silent about', () => {
    const benched = reading({
      block,
      sessions: [{
        ...squatDay('2026-09-08'),
        order: ['bench-press'],
        exercises: [{
          exerciseId: 'bench-press',
          status: 'complete',
          sets: [{ setNumber: 1, weight: 185, reps: 5, unit: 'lbs', timestamp: '2026-09-08T10:00:00.000Z' }],
        }],
      } as WorkoutDaySession],
    })
    const tip = guidance(benched).find(t => t.id === 'block-lift-missing-tm')!
    expect(tip).toBeDefined()
    expect(tip.headline).toMatch(/bench/i)
  })

  it('does not name a lift that already has one', () => {
    const squatted = reading({ block, sessions: [squatDay('2026-09-08')] })
    expect(ids(squatted)).not.toContain('block-lift-missing-tm')
  })

  it('does not name a lift that has never been trained', () => {
    // Suggesting a training max for a lift nobody does would be noise.
    const tips = guidance(reading({ block, sessions: [squatDay('2026-09-08')] }))
    expect(tips.some(t => /deadlift/i.test(t.headline))).toBe(false)
  })
})

// ── The questionnaire ────────────────────────────────────────────────────────

describe('an unfinished questionnaire', () => {
  it('calls the match provisional and says how far through it is', () => {
    const answers: IntakeAnswers = { 'primary-goal': { kind: 'single', value: 'strength' } }
    const tip = guidance(reading({ answers })).find(t => t.id === 'intake-incomplete')!
    expect(tip).toBeDefined()
    expect(tip.basis).toMatch(/1 of 20/)
  })

  it('says nothing when none of it has been started', () => {
    // An untouched questionnaire is not an unfinished one, and the app worked
    // without it before.
    expect(ids(reading())).not.toContain('intake-incomplete')
  })
})

// ── Recovery against load ────────────────────────────────────────────────────

// Two describes covering a tip that weighed recovery headroom against the
// week's load used to sit here. The load half was computed from a
// per-session RPE filled in on three days out of a hundred and eleven, so
// the tip could not fire; `deloadAdvice` keeps what the log can answer.


// ── Bodyweight going stale ───────────────────────────────────────────────────

describe('a stale weigh-in', () => {
  const goal = { direction: 'lose' as const, pace: 'steady' as const }

  it('speaks once the weight behind the goal is old enough to mislead', () => {
    const stale = reading({
      settings: { trainingDays: 4, weightGoal: goal },
      lastWeighInISO: '2026-07-01',
    })
    const tip = guidance(stale).find(t => t.id === 'stale-weigh-in')!
    expect(tip).toBeDefined()
    expect(tip.basis).toMatch(/weeks/)
  })

  it('stays quiet while the weight is current', () => {
    const fresh = reading({
      settings: { trainingDays: 4, weightGoal: goal },
      lastWeighInISO: '2026-09-15',
    })
    expect(ids(fresh)).not.toContain('stale-weigh-in')
  })

  it('asks for a first weigh-in rather than calling nothing stale', () => {
    const never = reading({ settings: { trainingDays: 4, weightGoal: goal }, lastWeighInISO: null })
    expect(ids(never)).toContain('no-weigh-in')
    expect(ids(never)).not.toContain('stale-weigh-in')
  })

  it('uses the threshold it documents', () => {
    const justInside = new Date(Date.UTC(2026, 8, 18) - (STALE_WEIGH_IN_WEEKS - 1) * 7 * 86_400_000)
    const fresh = reading({
      settings: { trainingDays: 4, weightGoal: goal },
      lastWeighInISO: justInside.toISOString().slice(0, 10),
    })
    expect(ids(fresh)).not.toContain('stale-weigh-in')
  })
})

// ── The shape of every tip ───────────────────────────────────────────────────

describe('every tip, whatever it says', () => {
  const everything = reading({
    settings: { trainingDays: 4, weightGoal: { direction: 'lose', pace: 'steady' } },
    answers: {
      'primary-goal': { kind: 'single', value: 'strength' },
      sleep: { kind: 'single', value: 'under-5' },
      'life-stress': { kind: 'single', value: 'high' },
    },
    block,
    sessions: [squatDay('2026-07-13'), squatDay('2026-09-08'), squatDay('2026-09-15')],
    lastWeighInISO: '2026-06-01',
    adherence: { weeks: [], trained: 9, completeWeeks: 2, finishedWeeks: 8 },
  })

  it('finds several at once without repeating itself', () => {
    const found = guidance(everything)
    expect(found.length).toBeGreaterThan(2)
    expect(new Set(found.map(t => t.id)).size).toBe(found.length)
  })

  it('says what it read, never asserting bare', () => {
    for (const tip of guidance(everything)) {
      expect(tip.basis.length, tip.id).toBeGreaterThan(0)
      expect(tip.headline.length, tip.id).toBeGreaterThan(0)
      expect(tip.action.length, tip.id).toBeGreaterThan(0)
    }
  })

  it('prescribes no training numbers anywhere', () => {
    // The line this module must not cross. Percentages, weights and set×rep
    // schemes come from the programme, which has its own sources.
    for (const tip of guidance(everything)) {
      const text = `${tip.headline} ${tip.action}`
      expect(text, tip.id).not.toMatch(/\d+\s*%/)
      expect(text, tip.id).not.toMatch(/\d+\s*(lb|kg)\b/)
      expect(text, tip.id).not.toMatch(/\d+\s*×\s*\d+/)
    }
  })

  it('is stable — the same reading gives the same tips in the same order', () => {
    expect(guidance(everything)).toEqual(guidance(everything))
  })

  it('puts what is going wrong above what is merely unset', () => {
    // Order is sorted rather than left to the order the checks run in, so a
    // tip added at the bottom of the function cannot outrank a warning.
    const order = { watch: 0, suggest: 1, note: 2 }
    const tones = guidance(everything).map(t => order[t.tone])
    expect(tones).toEqual([...tones].sort((a, b) => a - b))
  })

  it('keeps a warning first even when it is found last', () => {
    // The stale weigh-in is checked last and is a note; the unkept plan is
    // checked first and is a watch. Reversing the sort would show it.
    const found = guidance(everything)
    expect(found[0].tone).toBe('watch')
    expect(found[found.length - 1].tone).toBe('note')
  })

  it('sorts rather than relying on the order the checks happen to run in', () => {
    // The case the sort exists for, and the only one that can prove it is
    // there: `intake-incomplete` is a note found fourth, `no-weigh-in` is a
    // suggestion found fifth. In the order they are appended the note comes
    // first. Every other combination is already in tone order by accident, so
    // deleting the sort passes all of them.
    const noteBeforeSuggest = reading({
      answers: { 'primary-goal': { kind: 'single', value: 'strength' } },
      settings: { trainingDays: 4, weightGoal: { direction: 'lose', pace: 'steady' } },
      lastWeighInISO: null,
    })
    const found = guidance(noteBeforeSuggest).map(t => t.id)
    expect(found).toEqual(['no-weigh-in', 'intake-incomplete'])
  })
})

// ── Against the real adherence, not a hand-built one ─────────────────────────

describe('a log that has only just started', () => {
  /**
   * Every other test in this file hands `guidance` an `Adherence` built by
   * hand, which once let a production defect hide: the old `planned` came
   * from the calendar window rather than from how long the lifter had been
   * training, so the threshold meant to stop a short history reading as a
   * collapse never engaged. These go through the real function, which now
   * counts only weeks that have finished.
   */
  it('does not accuse a lifter one session in of short weeks', () => {
    const first = squatDay('2026-09-17')
    const real = adherence([first], TODAY)

    // The fixture is only honest if enough weeks really have finished.
    expect(real.finishedWeeks).toBeGreaterThan(MIN_FINISHED_WEEKS)

    const tips = guidance(reading({
      sessions: [first],
      adherence: real,
      settings: { trainingDays: 4, weightGoal: null },
    }))
    expect(tips.map(t => t.id)).not.toContain('short-weeks')
  })

  it('still names a real gap once there is enough history to judge', () => {
    // Ten weeks of log, two sessions in all — no week ever reached three.
    const sessions = ['2026-07-13', '2026-08-20'].map(d => squatDay(d))
    const real = adherence(sessions, TODAY)
    expect(real.completeWeeks).toBe(0)
    const tips = guidance(reading({
      sessions,
      adherence: real,
      settings: { trainingDays: 4, weightGoal: null },
    }))
    expect(tips.map(t => t.id)).toContain('short-weeks')
  })
})

// ── Boundaries and branches the fixtures above walked past ───────────────────

describe('the thresholds, at their actual edges', () => {
  const logged = [squatDay('2026-07-13'), squatDay('2026-09-14')]

  it('reads the ratio it documents, not merely something between the fixtures', () => {
    // A constant anywhere between the ordinary fixtures would pass, leaving
    // the documented 0.7 pinned by nothing. These two straddle it by one week.
    const quiet = withPlanAnd(logged, { trained: 30, completeWeeks: 17, finishedWeeks: 24 }) // 0.708
    const loud = withPlanAnd(logged, { trained: 28, completeWeeks: 16, finishedWeeks: 24 })  // 0.667
    expect(17 / 24).toBeGreaterThan(UNDER_PLAN_RATIO)
    expect(16 / 24).toBeLessThan(UNDER_PLAN_RATIO)
    expect(ids(quiet)).not.toContain('short-weeks')
    expect(ids(loud)).toContain('short-weeks')
  })

  it('treats the finished-weeks floor as inclusive', () => {
    // `>=` against `>` was untested: the fixtures were one below and far above.
    const atFloor = withPlanAnd(logged, {
      trained: 0, completeWeeks: 0, finishedWeeks: MIN_FINISHED_WEEKS,
    })
    expect(ids(atFloor)).toContain('short-weeks')
  })

  it('treats a weigh-in exactly at the threshold as stale', () => {
    const goal = { direction: 'lose' as const, pace: 'steady' as const }
    const exactly = new Date(Date.UTC(2026, 8, 18) - STALE_WEIGH_IN_WEEKS * 7 * 86_400_000)
    const at = reading({
      settings: { trainingDays: 4, weightGoal: goal },
      lastWeighInISO: exactly.toISOString().slice(0, 10),
    })
    expect(ids(at)).toContain('stale-weigh-in')
  })
})


describe('a lift opened but never logged', () => {
  it('does not count as trained', () => {
    // The logger seeds placeholder rows, so an exercise can be present with no
    // real sets. Without the `realSets` filter, merely opening bench press and
    // walking away would have the block tip naming it as missing a training
    // max.
    const placeholderOnly = {
      date: '2026-09-08',
      dayLabel: 'Day 1' as const,
      profileId: 'pronit',
      order: ['bench-press'],
      exercises: [{
        exerciseId: 'bench-press',
        status: 'pending' as const,
        sets: [{ setNumber: 1, weight: 0, reps: 0, unit: 'lbs' as const, timestamp: '' }],
      }],
    } as WorkoutDaySession

    const tips = ids(reading({ block, sessions: [placeholderOnly] }))
    expect(tips).not.toContain('block-lift-missing-tm')
  })
})
