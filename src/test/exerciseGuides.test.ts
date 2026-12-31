import { describe, it, expect } from 'vitest'
import { EXERCISE_GUIDES, guideFor, coreDetailFor, MUSCLE_LABEL } from '@/data/exercise-guides'
import { EXERCISE_LIBRARY, toExerciseId } from '@/data/obzen-program'

describe('exercise guides', () => {
  it('every guide names at least one primary muscle', () => {
    for (const [id, g] of Object.entries(EXERCISE_GUIDES)) {
      expect(g.primary.length, `${id} primary`).toBeGreaterThan(0)
    }
  })

  it('every muscle id used has a display label', () => {
    for (const [id, g] of Object.entries(EXERCISE_GUIDES)) {
      for (const m of [...g.primary, ...(g.secondary ?? [])]) {
        expect(MUSCLE_LABEL[m], `${id} uses unlabelled muscle ${m}`).toBeTruthy()
      }
    }
  })

  it('a muscle is never both primary and secondary for one exercise', () => {
    for (const [id, g] of Object.entries(EXERCISE_GUIDES)) {
      const overlap = (g.secondary ?? []).filter(m => g.primary.includes(m))
      expect(overlap, `${id} lists ${overlap.join(',')} twice`).toHaveLength(0)
    }
  })

  it('falls back to the muscle group for an unknown exercise', () => {
    expect(guideFor('not-a-real-exercise', 'legs')?.primary.length).toBeGreaterThan(0)
    expect(guideFor('not-a-real-exercise', undefined)).toBeUndefined()
  })
})

describe('library coverage', () => {
  it('has steps for every exercise in the library', () => {
    const without = EXERCISE_LIBRARY.filter(e => (guideFor(toExerciseId(e.name))?.steps.length ?? 0) < 3)
    expect(without.map(e => e.name)).toEqual([])
  })

  it('includes the movements added from the reference set', () => {
    const names = EXERCISE_LIBRARY.map(e => e.name)
    for (const n of ['Bar Dips', 'Pull-Ups', 'Chin-Ups', 'Barbell Curls', 'Zottman Curl',
                     'Barbell Rear Delt Row', 'Dumbbell Lateral Raises']) {
      expect(names, `${n} missing from library`).toContain(n)
    }
  })
})

describe('core lifts — the ones actually trained most', () => {
  const CORE = ['deadlift', 'barbell-squat', 'bench-press', 'hip-thrust-machine',
    'romanian-deadlift', 'pull-ups', 'leg-press', 'barbell-row', 'push-up',
    'hanging-leg-raises', 'bar-dips']

  it('each has setup, common mistakes and success cues', () => {
    for (const id of CORE) {
      const d = coreDetailFor(id)
      expect(d?.setup?.length, `${id} setup`).toBeGreaterThan(0)
      expect(d?.mistakes?.length, `${id} mistakes`).toBeGreaterThan(0)
      expect(d?.cues?.length, `${id} cues`).toBeGreaterThan(0)
    }
  })

  it('every mistake pairs a fault with its fix', () => {
    for (const id of CORE) {
      for (const m of coreDetailFor(id)!.mistakes!) {
        expect(m.wrong.length).toBeGreaterThan(0)
        expect(m.fix.length).toBeGreaterThan(0)
      }
    }
  })

  it('variants inherit their parent lift detail', () => {
    // Only where every word of it holds for the variant too.
    expect(coreDetailFor('barbell-back-squat')).toBe(coreDetailFor('barbell-squat'))
    expect(coreDetailFor('weighted-pull-ups')).toBe(coreDetailFor('pull-ups'))
    expect(coreDetailFor('weighted-push-ups')).toBe(coreDetailFor('push-up'))
    expect(coreDetailFor('assisted-dip')).toBe(coreDetailFor('bar-dips'))
  })

  it('a lift done another way has its own steps and faults, not another lift\'s', () => {
    const OWN = ['smith-machine-squat', 'goblet-squat', 'front-squat', 'trap-bar-deadlift', 'sumo-deadlift',
      'rack-pull', 'kettlebell-deadlift', 'dumbbell-rdl', 'single-leg-rdl', 'single-leg-hip-thrust', 'glute-bridge',
      'chin-ups', 'neutral-grip-pull-ups', 'band-assisted-pull-up', 'dumbbell-bench-press', 'close-grip-bench-press',
      'incline-bench-press', 'incline-dumbbell-press', 't-bar-row', 'seated-cable-row', 'one-arm-db-row',
      'chest-supported-row', 'machine-row', 'bench-dip', 'leg-lowers']
    const parents = CORE.map(id => coreDetailFor(id))
    for (const id of OWN) {
      expect(guideFor(id)?.steps.length, `${id} steps`).toBeGreaterThan(2)
      expect(coreDetailFor(id)?.mistakes?.length, `${id} mistakes`).toBeGreaterThan(1)
      expect(parents, `${id} borrows`).not.toContain(coreDetailFor(id))
    }
  })

  it('never mentions a bar where there is none', () => {
    for (const id of ['goblet-squat', 'kettlebell-deadlift', 'dumbbell-rdl', 'single-leg-rdl', 'single-leg-hip-thrust',
      'glute-bridge', 'dumbbell-bench-press', 'incline-dumbbell-press', 'one-arm-db-row', 'chest-supported-row',
      'machine-row', 'seated-cable-row', 'bench-dip', 'leg-lowers']) {
      expect(JSON.stringify([guideFor(id)?.steps, coreDetailFor(id)]), id).not.toMatch(/\bbar\b/i)
    }
  })

  it('leaves non-core movements without the extra detail', () => {
    expect(coreDetailFor('face-pull')).toBeUndefined()
  })
})
