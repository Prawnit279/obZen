import { describe, it, expect } from 'vitest'
import { EXERCISE_GUIDES, guideFor, coreDetailFor, MUSCLE_LABEL } from '@/data/exercise-guides'
import { EXERCISE_LIBRARY } from '@/data/obzen-program'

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
    // A back squat should get the squat guidance, a chin-up the pull-up's.
    expect(coreDetailFor('barbell-back-squat')).toBe(coreDetailFor('barbell-squat'))
    expect(coreDetailFor('chin-ups')).toBe(coreDetailFor('pull-ups'))
    expect(coreDetailFor('seated-cable-row')).toBe(coreDetailFor('barbell-row'))
    expect(coreDetailFor('assisted-dip')).toBe(coreDetailFor('bar-dips'))
  })

  it('leaves non-core movements without the extra detail', () => {
    expect(coreDetailFor('face-pull')).toBeUndefined()
  })
})
