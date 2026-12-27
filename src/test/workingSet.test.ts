/**
 * Which set of a day counted as the work.
 *
 * The logger has a flag for this. In eight months of real logging it was
 * tapped twice, so anything that waits for it never moves — the 5/3/1 tracker
 * sat every lift at week one forever. The flag is still honoured where it is
 * there, because it says what the lifter meant; where it is not, the heaviest
 * real set of the day is what the work was.
 */
import { describe, it, expect } from 'vitest'
import { workingSetFor } from '@/lib/workingSet'
import type { ExerciseSessionState } from '@/db/dexie'

const set = (weight: number, reps: number, isAmrap?: boolean) => ({
  setNumber: 1, weight, reps, unit: 'lbs' as const,
  timestamp: '2026-09-12T10:00:00.000Z',
  ...(isAmrap === undefined ? {} : { isAmrap }),
})

const entry = (sets: ReturnType<typeof set>[]): ExerciseSessionState => ({
  exerciseId: 'barbell-squat', muscle: 'legs', status: 'complete', sets,
} as ExerciseSessionState)

describe('workingSetFor', () => {
  it('takes the heaviest set when nothing is flagged', () => {
    const got = workingSetFor(entry([set(135, 5), set(225, 5), set(185, 5)]))
    expect(got?.weight).toBe(225)
  })

  it('prefers a flagged set, even when a heavier one is not flagged', () => {
    // The flag is the lifter saying which set was the test. A heavier joker
    // afterwards does not replace it.
    const got = workingSetFor(entry([set(225, 8, true), set(275, 1)]))
    expect(got?.weight).toBe(225)
  })

  it('takes the heaviest of several flagged sets', () => {
    const got = workingSetFor(entry([set(205, 5, true), set(245, 3, true)]))
    expect(got?.weight).toBe(245)
  })

  it('ignores sets that were never actually performed', () => {
    // A row with no reps is a prescription sitting in the logger, not work.
    const got = workingSetFor(entry([set(225, 0), set(185, 5)]))
    expect(got?.weight).toBe(185)
  })

  it('says nothing when nothing was performed', () => {
    expect(workingSetFor(entry([]))).toBeUndefined()
    expect(workingSetFor(entry([set(225, 0)]))).toBeUndefined()
  })

  it('does not let an unperformed flagged set beat a real one', () => {
    const got = workingSetFor(entry([set(315, 0, true), set(225, 5)]))
    expect(got?.weight).toBe(225)
  })
})
