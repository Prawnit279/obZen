import { describe, it, expect } from 'vitest'
import { matchExercise } from '@/lib/exerciseMatch'

const custom = [{ exerciseId: 'sled-drag', name: 'Sled Drag', muscle: 'legs' }]

describe('matchExercise', () => {
  it.each([
    ['bench press', 'bench-press'],
    ['Bench-Press', 'bench-press'],
    ['bench presses', 'bench-press'],
    ['Press, Bench', 'bench-press'],
    ['pull ups', 'pull-ups'],
    ['Pullup', 'pull-ups'],
    ['lat pull down', 'lat-pulldown'],
    ['BB Curl', 'barbell-curls'],
    ['dips', 'bar-dips'],          // an id that has been renamed
    ['sled drags', 'sled-drag'],   // one added by hand before
  ])('files "%s" under %s', (typed, id) => {
    expect(matchExercise(typed, custom).match?.exerciseId).toBe(id)
  })

  it('takes an exact name over a looser one', () => {
    // Both of these are in the catalog and mean the same thing.
    expect(matchExercise('DB Shoulder Press', []).match?.exerciseId).toBe('db-shoulder-press')
    expect(matchExercise('Dumbbell Shoulder Press', []).match?.exerciseId).toBe('dumbbell-shoulder-press')
  })

  it('offers a near miss rather than assuming it', () => {
    const r = matchExercise('bench perss', [])
    expect(r.match).toBeNull()
    expect(r.suggestion?.exerciseId).toBe('bench-press')
  })

  it.each(['Turkish Get-Up', 'abc', ''])('leaves "%s" as a new movement', typed => {
    expect(matchExercise(typed, custom)).toEqual({ match: null, suggestion: null })
  })
})
