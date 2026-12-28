/**
 * Walking a lift through the wave on what it actually lifted.
 *
 * The rule: a logged day moves the lift on only when its flagged top set was
 * at or above the weight that week asked for, judged against the training max
 * in force *at the time* rather than today's. Anything short leaves the lift
 * where it was, which is the whole point — the tracker follows the programme,
 * not the calendar and not mere attendance.
 */
import { describe, it, expect } from 'vitest'
import { walkLift } from '@/lib/liftWave'
import { programById } from '@/data/programs'
import { fiveThreeOneWave } from '@/lib/strengthTools'
import type { WorkoutDaySession } from '@/db/dexie'

const FTO = programById('five-three-one')!
const START = '2026-09-07'
const wk = (n: number) =>
  new Date(Date.UTC(2026, 8, 7 + (n - 1) * 7)).toISOString().slice(0, 10)

/** 'barbell-squat' carries a 45 lb bar, so plate weight is the load minus 45. */
const BAR = 45
const plates = (loadedLb: number) => loadedLb - BAR

/** The weight a given week's top set asks for, off a training max. */
function topOf(tm: number, week: 1 | 2 | 3): number {
  const sets = fiveThreeOneWave(tm, week)
  return sets[sets.length - 1].weight
}

/** One logged day whose flagged top set was lifted at `loadedLb`. */
function day(date: string, loadedLb: number, reps = 5, flagTop = true): WorkoutDaySession {
  return {
    date, dayLabel: 'Day 1', profileId: 'pronit', order: ['barbell-squat'],
    exercises: [{
      exerciseId: 'barbell-squat', muscle: 'legs', status: 'complete',
      sets: [{
        setNumber: 1, weight: plates(loadedLb), reps, unit: 'lbs',
        timestamp: `${date}T10:00:00.000Z`, isAmrap: flagTop,
      }],
    }],
  }
}

const walk = (sessions: WorkoutDaySession[], accepted: { exerciseId: string; date: string }[] = []) =>
  walkLift({ program: FTO, startedOn: START, baseTmLb: 315, exerciseId: 'barbell-squat', sessions, accepted })

describe('walkLift', () => {
  it('starts on week one at the block\'s own training max', () => {
    expect(walk([])).toMatchObject({ week: 1, cycle: 1, trainingMaxLb: 315, sessionsDone: 0 })
  })

  it('moves the lift on when the top set hits the prescribed weight', () => {
    expect(walk([day(wk(1), topOf(315, 1))])).toMatchObject({ week: 2, sessionsDone: 1 })
  })

  it('does not move the lift on when the top set was short', () => {
    // Half a plate under. Exact was the rule chosen: nothing below counts.
    const short = topOf(315, 1) - 2.5
    expect(walk([day(wk(1), short)])).toMatchObject({ week: 1, sessionsDone: 0 })
  })

  it('counts a session lifted heavier than prescribed', () => {
    expect(walk([day(wk(1), topOf(315, 1) + 20)])).toMatchObject({ week: 2, sessionsDone: 1 })
  })

  it('judges each week against the weight that week asked for', () => {
    // Week one's weight repeated in week two is short of week two's ask.
    const sessions = [day(wk(1), topOf(315, 1)), day(wk(2), topOf(315, 1))]
    expect(walk(sessions)).toMatchObject({ week: 2, sessionsDone: 1 })
  })

  it('walks a full cycle when every week is hit', () => {
    const sessions = [
      day(wk(1), topOf(315, 1)), day(wk(2), topOf(315, 2)), day(wk(3), topOf(315, 3)),
    ]
    expect(walk(sessions)).toMatchObject({ cycle: 2, week: 1, sessionsDone: 3, isDeload: true })
  })

  it('counts a day that made the weight whether or not it was flagged', () => {
    // The flag was tapped twice in eight months of real logging. Waiting for
    // it held every lift at week one forever.
    expect(walk([day(wk(1), topOf(315, 1), 5, false)])).toMatchObject({ week: 2, sessionsDone: 1 })
  })

  it('takes a light day after a completed cycle as the deload', () => {
    const cycle = [
      day(wk(1), topOf(315, 1)), day(wk(2), topOf(315, 2)), day(wk(3), topOf(315, 3)),
    ]
    expect(walk(cycle)).toMatchObject({ isDeload: true })
    // Something logged after it, too light to count, is what a deload is.
    expect(walk([...cycle, day(wk(4), 135, 5, false)])).toMatchObject({ isDeload: false })
  })

  it('reports why a session did not count, so the card can say so', () => {
    const short = topOf(315, 1) - 5
    const [step] = walk([day(wk(1), short)]).steps
    expect(step).toMatchObject({ date: wk(1), counted: false, askedLb: topOf(315, 1), liftedLb: short })
  })
})

describe('accepting a session that fell short', () => {
  it('counts it, so the lift is never stranded', () => {
    const short = topOf(315, 1) - 10
    const accepted = [{ exerciseId: 'barbell-squat', date: wk(1) }]
    expect(walk([day(wk(1), short)], accepted)).toMatchObject({ week: 2, sessionsDone: 1 })
  })

  it('re-bases the training max onto what was actually lifted', () => {
    // Week one's top set is 85% of the training max. Accepting 255 lb there
    // means the lift is really running a 300 lb training max, not 315.
    const accepted = [{ exerciseId: 'barbell-squat', date: wk(1) }]
    const got = walk([day(wk(1), 255)], accepted)
    expect(got.trainingMaxLb).toBe(300)
    expect(got.week).toBe(2)
  })

  it('prescribes the following week off the re-based number', () => {
    const accepted = [{ exerciseId: 'barbell-squat', date: wk(1) }]
    const after = walk([day(wk(1), 255), day(wk(2), topOf(300, 2))], accepted)
    expect(after).toMatchObject({ week: 3, sessionsDone: 2, trainingMaxLb: 300 })
  })

  it('leaves a session that already matched exactly alone', () => {
    const accepted = [{ exerciseId: 'barbell-squat', date: wk(1) }]
    expect(walk([day(wk(1), topOf(315, 1))], accepted).trainingMaxLb).toBe(315)
  })

  it('ignores an acceptance aimed at another lift', () => {
    const accepted = [{ exerciseId: 'bench-press', date: wk(1) }]
    expect(walk([day(wk(1), topOf(315, 1) - 10)], accepted)).toMatchObject({ week: 1, sessionsDone: 0 })
  })
})

describe('a training max set by hand', () => {
  const edited = (sessions: WorkoutDaySession[], after: string | null, lb = 200) => walkLift({
    program: FTO, startedOn: START, baseTmLb: 315, exerciseId: 'barbell-squat', sessions, accepted: [],
    edits: [{ exerciseId: 'barbell-squat', lb, after }],
  })

  it('applies from the next session, leaving what was already judged alone', () => {
    const done = [day(wk(1), topOf(315, 1))]
    const before = walk(done)
    const now = edited(done, wk(1))
    expect(now.steps).toEqual(before.steps)
    expect(now).toMatchObject({ week: 2, trainingMaxLb: 200 })
  })

  it('judges the sessions after it by the new number', () => {
    const w = edited([day(wk(1), topOf(315, 1)), day(wk(2), topOf(200, 2))], wk(1))
    expect(w.steps[1]).toMatchObject({ askedLb: topOf(200, 2), counted: true })
    expect(w.week).toBe(3)
  })

  it('applies from the start when nothing had been logged', () => {
    expect(edited([day(wk(1), topOf(200, 1))], null).week).toBe(2)
  })

  it('stops showing why the old number was held or reset', () => {
    const cycle = [day(wk(1), topOf(315, 1)), day(wk(2), topOf(315, 2)), day(wk(3), topOf(315, 3))]
    expect(walk(cycle).tmVerdict).not.toBeNull()
    expect(edited(cycle, wk(3))).toMatchObject({ trainingMaxLb: 200, tmVerdict: null, tmReason: null })
  })

  it('ignores one meant for another lift', () => {
    const w = walkLift({
      program: FTO, startedOn: START, baseTmLb: 315, exerciseId: 'barbell-squat', sessions: [], accepted: [],
      edits: [{ exerciseId: 'deadlift', lb: 200, after: null }],
    })
    expect(w.trainingMaxLb).toBe(315)
  })
})
