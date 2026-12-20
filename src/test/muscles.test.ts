import { describe, it, expect } from 'vitest'
import { EXERCISES } from '@/data/exercises'
import { MUSCLE_GROUP, ALL_MUSCLES } from '@/data/muscles'
import type { Muscle } from '@/data/muscles'

/**
 * The fine taxonomy exists to drive the muscle highlight on the exercise
 * figures, so the invariants here are the ones a wrong highlight would break.
 */
describe('fine muscle taxonomy', () => {
  it('maps every muscle to a coarse group', () => {
    ALL_MUSCLES.forEach(m => expect(MUSCLE_GROUP[m]).toBeTruthy())
  })

  it('gives every exercise at least one primary muscle to highlight', () => {
    const untagged = EXERCISES.filter(e => !e.primaryMuscles?.length).map(e => e.id)
    expect(untagged).toEqual([])
  })

  it('never lists a muscle as both primary and assisting', () => {
    const overlapping = EXERCISES
      .filter(e => e.assistingMuscles?.some(m => e.primaryMuscles.includes(m)))
      .map(e => e.id)
    expect(overlapping).toEqual([])
  })

  it('only uses muscles the taxonomy knows', () => {
    const known = new Set<Muscle>(ALL_MUSCLES)
    const unknown = EXERCISES.flatMap(e =>
      [...e.primaryMuscles, ...(e.assistingMuscles ?? [])].filter(m => !known.has(m)))
    expect(unknown).toEqual([])
  })

  /**
   * The coarse group should agree with at least one primary muscle, or the
   * highlight would light up a region the exercise is not filed under.
   *
   * Shrugs are the one real disagreement: the library files them under
   * shoulders while the traps are anatomically back. Listed here so the
   * mismatch stays visible instead of being silently tolerated.
   */
  it('agrees with the coarse group it is filed under', () => {
    const CROSSOVER = new Set(['db-shrugs'])
    const mismatched = EXERCISES
      .filter(e => !CROSSOVER.has(e.id))
      .filter(e => !e.primaryMuscles.some(m => MUSCLE_GROUP[m] === e.muscleGroup))
      .map(e => `${e.id} (${e.muscleGroup})`)
    expect(mismatched).toEqual([])
  })
})
