/**
 * Turning a block into this week's sets.
 *
 * The rule throughout: nothing is invented. A programme whose numbers were
 * never supplied says so; a lift with no training max is absent rather than
 * given a guessed one; and the percentages come from `strengthTools`, which has
 * its own tests, rather than being restated here.
 */
import { describe, it, expect } from 'vitest'
import { weekPrescription, blockProgress, amrapHistory } from '@/lib/block'
import { walkLift } from '@/lib/liftWave'
import type { WeekPrescription } from '@/lib/block'
import type { ActiveBlock } from '@/store/useBlockStore'
import type { WorkoutDaySession } from '@/db/dexie'
import { fiveThreeOneWave, bbbSet } from '@/lib/strengthTools'
import { programById } from '@/data/programs'
import { exerciseNameFor } from '@/data/obzen-program'

const START = '2026-09-07'          // a Monday
const wk = (n: number) => {
  const d = new Date(Date.UTC(2026, 8, 7 + (n - 1) * 7))
  return d.toISOString().slice(0, 10)
}

function block(over: Partial<ActiveBlock> = {}): ActiveBlock {
  return {
    programId: 'five-three-one',
    templateId: null,
    startedOn: START,
    trainingMaxLb: { 'barbell-squat': 315, 'bench-press': 225 },
    ...over,
  }
}

/**
 * One logged day for a lift. The last set carries the AMRAP flag, as the
 * logger's toggle sets it, unless `flagTop` says otherwise.
 */
function session(
  date: string,
  exerciseId: string,
  sets: [number, number][],
  flagTop = true
): WorkoutDaySession {
  return {
    date,
    dayLabel: 'Day 1' as const,
    profileId: 'pronit',
    order: [exerciseId],
    exercises: [{
      exerciseId,
      status: 'complete' as const,
      sets: sets.map(([weight, reps], i) => ({
        setNumber: i + 1, weight, reps,
        unit: 'lbs' as const, timestamp: `${date}T10:0${i}:00.000Z`,
        isAmrap: flagTop && i === sets.length - 1,
      })),
    }],
  }
}

/** The training maxes `block()` starts every lift from. */
const BASE_TM: Record<string, number> = { 'barbell-squat': 315, 'bench-press': 225 }

/** Every barbell lift here is loaded on a 45 lb bar. */
const BAR_LB = 45

/**
 * A working session that makes the weight week `n` asks for.
 *
 * The tracker only advances a lift on a session that met the prescription, so
 * a fixture lifting the same weight every week would stall on week two — which
 * is the behaviour under test, not a convenience to design around.
 */
function onPlan(n: 1 | 2 | 3, date: string, exerciseId: string): WorkoutDaySession {
  const wave = fiveThreeOneWave(BASE_TM[exerciseId] ?? 315, n)
  const top = wave[wave.length - 1]
  return session(date, exerciseId, [
    [100, 5], [120, 5], [top.weight - BAR_LB, Number(top.reps.replace('+', '')) + 2],
  ])
}

/**
 * A trained day that is not a working one — real sets, nothing flagged. A
 * deload and a pile of accessory work both look like this, which is the point.
 */
const unflagged = (date: string, exerciseId: string) =>
  session(date, exerciseId, [[115, 5], [135, 5], [160, 5]], false)

/** `n` consecutive on-prescription sessions for a lift, one a week from the start. */
const after = (n: number, ...exerciseIds: string[]) =>
  exerciseIds.flatMap(id =>
    Array.from({ length: n }, (_, i) => onPlan(((i % 3) + 1) as 1 | 2 | 3, wk(i + 1), id)))

/** No training logged at all, which puts every lift on its first session. */
const NOTHING: WorkoutDaySession[] = []

/**
 * Narrows to a week that actually prescribes.
 *
 * The union exists so "has a reason" and "has lifts" cannot both be true, and
 * a cast here would walk straight past the thing it is protecting — so this
 * asserts the discriminant before narrowing.
 */
function ready(p: WeekPrescription | null) {
  expect(p?.status).toBe('ready')
  return p as Extract<WeekPrescription, { status: 'ready' }>
}

/** The mirror of `ready`, for a week that cannot prescribe. */
function unavailable(p: WeekPrescription | null) {
  expect(p?.status).toBe('unavailable')
  return p as Extract<WeekPrescription, { status: 'unavailable' }>
}

// ── Where in the cycle ───────────────────────────────────────────────────────

describe('the week it reports', () => {
  it('counts weeks and cycles from the start', () => {
    expect(weekPrescription(block(), wk(1), NOTHING)).toMatchObject({ week: 1, cycle: 1 })
    expect(weekPrescription(block(), wk(3), NOTHING)).toMatchObject({ week: 3, cycle: 1 })
    expect(weekPrescription(block(), wk(5), NOTHING)).toMatchObject({ week: 1, cycle: 2 })
  })

  it('marks the deload week', () => {
    expect(weekPrescription(block(), wk(4), NOTHING)?.isDeload).toBe(true)
    expect(weekPrescription(block(), wk(3), NOTHING)?.isDeload).toBe(false)
  })

  it('reports nothing before the block began', () => {
    expect(weekPrescription(block(), '2026-09-01', NOTHING)).toBeNull()
  })

  it('reports nothing for a programme this build does not have', () => {
    expect(weekPrescription(block({ programId: 'gone' }), wk(1), NOTHING)).toBeNull()
  })
})

// ── The sets themselves ──────────────────────────────────────────────────────

describe('what it prescribes', () => {
  it('gives each lift the wave for that week, off its own training max', () => {
    const p = ready(weekPrescription(block(), wk(1), NOTHING))
    const squat = p.lifts.find(l => l.exerciseId === 'barbell-squat')!
    // Deferred to strengthTools rather than restated — if the wave changes
    // there, this follows rather than disagreeing.
    expect(squat.sets).toEqual(fiveThreeOneWave(315, 1))
    expect(squat.trainingMaxLb).toBe(315)
  })

  it('changes the wave as sessions are logged, not as the calendar turns', () => {
    const squatOf = (p: ReturnType<typeof ready>) => p.lifts.find(l => l.exerciseId === 'barbell-squat')!.sets
    // Same day either side. Only the log differs.
    const first = squatOf(ready(weekPrescription(block(), wk(9), NOTHING)))
    const third = squatOf(ready(weekPrescription(block(), wk(9), after(2, 'barbell-squat'))))
    expect(first).toEqual(fiveThreeOneWave(315, 1))
    expect(third).toEqual(fiveThreeOneWave(315, 3))
    expect(third[third.length - 1].reps).toMatch(/1\+?/)
  })

  it('asks for the deload once the three working weeks are done', () => {
    const p = ready(weekPrescription(block(), wk(1), after(3, 'barbell-squat')))
    const squat = p.lifts.find(l => l.exerciseId === 'barbell-squat')!
    expect(squat.isDeload).toBe(true)
    // Off whatever training max the cycle earned, not the one it started on.
    expect(squat.sets).toEqual(fiveThreeOneWave(squat.trainingMaxLb, 'deload'))
    expect(squat.sets.every(s => !s.isAmrap)).toBe(true)
  })

  it('holds a lift that was never logged while another moves on', () => {
    const p = ready(weekPrescription(block(), wk(9), after(2, 'barbell-squat')))
    expect(p.lifts.find(l => l.exerciseId === 'barbell-squat')!.week).toBe(3)
    expect(p.lifts.find(l => l.exerciseId === 'bench-press')!.week).toBe(1)
  })

  it('works the next cycle off whatever the top sets earned', () => {
    // Three working sessions and a deload: cycle two, week one, and a training
    // max that came from the AMRAP rather than from a fixed step.
    const done = [...after(3, 'barbell-squat'), unflagged(wk(4), 'barbell-squat')]
    const p = ready(weekPrescription(block(), wk(1), done))
    const squat = p.lifts.find(l => l.exerciseId === 'barbell-squat')!
    expect(squat).toMatchObject({ cycle: 2, week: 1, isDeload: false })
    const earned = walkLift({
      program: programById('five-three-one')!, startedOn: START,
      baseTmLb: 315, exerciseId: 'barbell-squat', sessions: done, accepted: [],
    })
    expect(squat.trainingMaxLb).toBe(earned.trainingMaxLb)
    expect(squat.sets).toEqual(fiveThreeOneWave(earned.trainingMaxLb, 1))
  })

  it('leaves out a lift with no training max rather than guessing one', () => {
    const p = ready(weekPrescription(block({ trainingMaxLb: { 'barbell-squat': 315, deadlift: 0 } }), wk(1), NOTHING))
    expect(p.lifts.map(l => l.exerciseId)).toEqual(['barbell-squat'])
  })

  it('prescribes nothing at all when no training max is set', () => {
    // The block is fine; it just has no maxes — so this is a `ready` week with
    // an empty list, not an unavailable one. The union keeps those apart.
    const p = ready(weekPrescription(block({ trainingMaxLb: {} }), wk(1), NOTHING))
    expect(p.lifts).toEqual([])
  })
})

// ── Supplemental work ────────────────────────────────────────────────────────

describe('supplemental volume', () => {
  it('is absent on the programme that carries none', () => {
    expect(ready(weekPrescription(block(), wk(1), NOTHING)).supplemental).toBeNull()
  })

  it('is five sets of ten on the one that does', () => {
    const p = ready(weekPrescription(block({ programId: 'bbb' }), wk(1), NOTHING))
    expect(p.supplemental).toHaveLength(2)
    const squat = p.supplemental!.find(s => /squat/i.test(s.label))!
    expect(squat).toMatchObject({ sets: 5, reps: 10, weightLb: bbbSet(315, 50).weight })
  })

  it('is dropped for a lift on its deload', () => {
    // A deload carrying five sets of ten is not a deload.
    const bbb = block({ programId: 'bbb' })
    const p = ready(weekPrescription(bbb, wk(1), after(3, 'barbell-squat', 'bench-press')))
    expect(p.supplemental).toBeNull()
  })

  it('keeps it for the lift still mid-cycle when another is deloading', () => {
    const bbb = block({ programId: 'bbb' })
    const p = ready(weekPrescription(bbb, wk(1), after(3, 'barbell-squat')))
    expect(p.supplemental!.map(x => x.label)).toEqual([exerciseNameFor('bench-press')])
  })
})

// ── Programmes that cannot prescribe ─────────────────────────────────────────

describe('a programme whose numbers were never supplied', () => {
  it('says what it is waiting for, not merely that it cannot', () => {
    const p = unavailable(weekPrescription(block({ programId: 'tactical-barbell', templateId: 'operator' }), wk(1), NOTHING))
    // No `lifts` to assert empty any more — the type does not carry them on
    // this branch at all, which is the point of the union.
    //
    // The specific message matters. "No prescription encoded" is true of any
    // programme without a wave; this one has to name the numbers it wants, or
    // there is nothing to act on.
    expect(p.reason).toMatch(/set counts|percentages|blocks/i)
    expect(p.reason).toBe(programById('tactical-barbell')!.needs)
  })

  it('still reports where in the cycle you are', () => {
    // The block is real even when the prescription is not.
    const p = weekPrescription(block({ programId: 'tactical-barbell', templateId: 'operator' }), wk(2), NOTHING)!
    expect(p.week).toBe(2)
    expect(p.template?.name).toBe('Operator')
  })
})

// ── Progress through the block ───────────────────────────────────────────────

describe('blockProgress', () => {
  const at = (b: ActiveBlock, today: string, sessions: WorkoutDaySession[]) =>
    blockProgress(weekPrescription(b, today, sessions)!)
  /** Three weeks made for each lift named. */
  const cycleOf = (...ids: string[]) => ids.flatMap(id =>
    ([1, 2, 3] as const).map(n => onPlan(n, wk(n), id)))

  it('counts the top sets made, not the weeks gone by', () => {
    const made = [onPlan(1, wk(1), 'barbell-squat')]
    expect(at(block(), wk(1), made)).toEqual({ cycle: 1, done: 1, total: 6 })
    expect(at(block(), wk(9), made)).toEqual({ cycle: 1, done: 1, total: 6 })
  })

  it('stays on a cycle until every lift has finished it', () => {
    expect(at(block(), wk(4), cycleOf('barbell-squat'))).toEqual({ cycle: 1, done: 3, total: 6 })
    expect(at(block(), wk(4), cycleOf('barbell-squat', 'bench-press'))).toEqual({ cycle: 2, done: 0, total: 6 })
  })

  it('has nothing to count without lifts, or without a prescription', () => {
    expect(at(block({ trainingMaxLb: {} }), wk(1), [])).toBeNull()
    expect(at(block({ programId: 'tactical-barbell', templateId: 'operator' }), wk(2), [])).toBeNull()
  })
})

describe('a training max set by hand', () => {
  it('reaches the Plan card and the top-set history alike', () => {
    const b = block({ tmEdits: [{ exerciseId: 'barbell-squat', lb: 200, after: null }] })
    const log = [onPlan(1, wk(1), 'barbell-squat')]
    const squat = weekPrescription(b, wk(1), log)!
    expect(squat.status === 'ready' && squat.lifts.find(l => l.exerciseId === 'barbell-squat')!.trainingMaxLb).toBe(200)
    expect(amrapHistory(b, log, 'barbell-squat')[0].prescribedWeightLb).toBe(fiveThreeOneWave(200, 1)[2].weight)
  })
})

// ── Top sets against what was asked for ──────────────────────────────────────

describe('amrapHistory', () => {
  /** Week one off a 315 training max: 205, 235, 270 — the last one an AMRAP. */
  const weekOne = (date: string, topReps: number) =>
    session(date, 'barbell-squat', [[160, 5], [190, 5], [225, topReps]])

  it('reads the set the lifter flagged as the top set', () => {
    const [attempt] = amrapHistory(block(), [weekOne(wk(1), 8)], 'barbell-squat')
    expect(attempt.reps).toBe(8)
    // 225 logged as plates, plus the 45 lb bar.
    expect(attempt.weightLb).toBeCloseTo(270, 0)
  })

  it('records a session that was never flagged, which is nearly all of them', () => {
    // This used to return nothing. Across eight months of real logging two
    // sets carried the flag, so the card was empty for a lifter who had in
    // fact squatted twenty times.
    const unflagged = {
      ...weekOne(wk(1), 8),
      exercises: [{
        exerciseId: 'barbell-squat',
        status: 'complete' as const,
        sets: [{
          setNumber: 1, weight: 225, reps: 8,
          unit: 'lbs' as const, timestamp: `${wk(1)}T10:00:00.000Z`,
        }],
      }],
    }
    const [attempt] = amrapHistory(block(), [unflagged], 'barbell-squat')
    expect(attempt).toMatchObject({ week: 1, reps: 8 })
  })

  it('takes the heaviest flagged set when a day has more than one', () => {
    const twice = session(wk(1), 'barbell-squat', [[225, 8], [245, 3]])
    // Both flagged by the fixture would be wrong — only the last is. Flag both
    // explicitly to pin which one wins.
    twice.exercises[0].sets = twice.exercises[0].sets.map(s => ({ ...s, isAmrap: true }))
    const [attempt] = amrapHistory(block(), [twice], 'barbell-squat')
    expect(attempt.reps).toBe(3)
    expect(attempt.weightLb).toBeCloseTo(290, 0)   // 245 plates plus the bar
  })

  it('does not let a heavier unflagged set displace the flagged one', () => {
    // A joker single above the top set is heavier and is not the AMRAP.
    const withJoker = session(wk(1), 'barbell-squat', [[225, 8], [275, 1]])
    withJoker.exercises[0].sets = withJoker.exercises[0].sets.map((s, i) => ({
      ...s, isAmrap: i === 0,
    }))
    const [attempt] = amrapHistory(block(), [withJoker], 'barbell-squat')
    expect(attempt.reps).toBe(8)
    expect(attempt.weightLb).toBeCloseTo(270, 0)
  })

  it('compares the reps against the week, not against a fixed number', () => {
    // Each week's own weight, so the lift actually walks week one to week three.
    const history = amrapHistory(block(), after(3, 'barbell-squat'), 'barbell-squat')
    expect(history.map(a => a.targetReps)).toEqual([5, 3, 1])
    // `onPlan` takes two more reps than the week asks for.
    expect(history.map(a => a.repsVsTarget)).toEqual([2, 2, 2])
  })

  it('takes the rep target from the wave rather than restating it', () => {
    // The same source the prescription uses, so the two cannot disagree.
    const history = amrapHistory(block(), after(3, 'barbell-squat'), 'barbell-squat')
    for (const week of [1, 2, 3] as const) {
      const amrap = fiveThreeOneWave(315, week).find(x => x.isAmrap)!
      expect(history[week - 1].targetReps).toBe(Number(amrap.reps.replace('+', '')))
    }
  })

  it('files a session that fell short under the week it was still on', () => {
    // Week one made, week two missed: the second attempt is week two's, and
    // the lift has not moved past it.
    const history = amrapHistory(block(), [
      ...after(1, 'barbell-squat'), weekOne(wk(2), 5),
    ], 'barbell-squat')
    expect(history.map(a => a.week)).toEqual([1, 2])
    expect(history[1].prescribedWeightLb).toBe(
      fiveThreeOneWave(315, 2).find(x => x.isAmrap)!.weight)
  })

  it('reports coming up short as a negative', () => {
    const [attempt] = amrapHistory(block(), [weekOne(wk(1), 3)], 'barbell-squat')
    expect(attempt.repsVsTarget).toBe(-2)
  })

  it('files a light day as short of the week rather than dropping it', () => {
    // A deload reads this way now: the day happened, and its top set did not
    // meet what the week asked. Dropping it would hide a session that was
    // trained, which the old flag-gated rule did to almost every session.
    const [attempt] = amrapHistory(block(), [unflagged(wk(4), 'barbell-squat')], 'barbell-squat')
    expect(attempt.repsVsTarget).toBeLessThanOrEqual(0)
    expect(attempt.weightLb).toBeLessThan(attempt.prescribedWeightLb)
  })

  it('ignores anything logged before the block began', () => {
    // Four consecutive days, so they cover all four positions in the cycle. A
    // single date could be excluded for landing on a deload rather than for
    // predating the block, and would still pass with the start date ignored.
    const before = ['2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06']
    expect(amrapHistory(block(), before.map(d => weekOne(d, 9)), 'barbell-squat')).toEqual([])
  })

  it('counts the first day of the block itself', () => {
    // The boundary the test above leans on: excluded up to the start, included
    // from it.
    expect(amrapHistory(block(), [weekOne(START, 6)], 'barbell-squat')).toHaveLength(1)
  })

  it('ignores other lifts', () => {
    const history = amrapHistory(block(), [
      weekOne(wk(1), 6),
      session(wk(1), 'bench-press', [[185, 4]]),
    ], 'barbell-squat')
    expect(history).toHaveLength(1)
    expect(history[0].exerciseId).toBe('barbell-squat')
  })

  it('gives nothing for a lift the block carries no training max for', () => {
    // The same rule the prescription follows: absent beats guessed. Without a
    // training max there is no wave, so there is no target to have missed.
    const history = amrapHistory(block(), [session(wk(1), 'deadlift', [[315, 5]])], 'deadlift')
    expect(history).toEqual([])
  })

  it('skips a session where the lift was only warmed up, never logged', () => {
    const empty = { ...session(wk(1), 'barbell-squat', []), exercises: [
      { exerciseId: 'barbell-squat', status: 'skipped' as const, sets: [] },
    ] }
    expect(amrapHistory(block(), [empty], 'barbell-squat')).toEqual([])
  })

  it('returns attempts oldest first, whatever order the sessions arrive in', () => {
    const history = amrapHistory(block(), [
      weekOne(wk(3), 1), weekOne(wk(1), 5), weekOne(wk(2), 3),
    ], 'barbell-squat')
    expect(history.map(a => a.date)).toEqual([wk(1), wk(2), wk(3)])
  })

  it('says what the week prescribed, so a mismatched weight is visible', () => {
    const [attempt] = amrapHistory(block(), [weekOne(wk(1), 5)], 'barbell-squat')
    const amrap = fiveThreeOneWave(315, 1).find(s => s.isAmrap)!
    expect(attempt.prescribedWeightLb).toBe(amrap.weight)
  })

  it('says what the week prescribed even when the set matched it', () => {
    // `e1rmLb` used to be asserted here. It was computed for every attempt and
    // never read by anything, so it was dropped rather than kept warm by its
    // own test — `lib/amrap.ts` already derives an estimated max from flagged
    // sets, and that one has a consumer.
    const [attempt] = amrapHistory(block(), [weekOne(wk(1), 5)], 'barbell-squat')
    expect(attempt.prescribedWeightLb).toBe(fiveThreeOneWave(315, 1).find(s => s.isAmrap)!.weight)
  })

  it('gives nothing for a programme with no wave encoded', () => {
    const tb = block({ programId: 'tactical-barbell', templateId: 'operator' })
    expect(amrapHistory(tb, [weekOne(wk(1), 5)], 'barbell-squat')).toEqual([])
  })
})
