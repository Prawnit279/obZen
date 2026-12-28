import { EXERCISE_LIBRARY, libraryFor, toExerciseId } from '@/data/obzen-program'

/**
 * Which movement a typed name means.
 *
 * An exercise is identified by the slug of its name, so "bench presses" began a
 * second history beside Bench Press. Spelling, plurals, hyphens, word order and
 * the usual abbreviations are matched outright; a typo is only offered, since a
 * near miss can also be a different lift.
 */
export interface KnownExercise {
  exerciseId: string
  name: string
  muscle?: string
}

const CATALOG: KnownExercise[] = EXERCISE_LIBRARY.map(e => ({
  exerciseId: toExerciseId(e.name), name: e.name, muscle: e.muscle,
}))

const ABBREVIATIONS: Record<string, string> = {
  db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', rdl: 'romanian deadlift',
}

/** Letters a typo may differ by, and the shortest name that is judged on it. */
const MAX_TYPO = 2
const MIN_TYPO_LENGTH = 6

const singular = (word: string) =>
  word.length > 2 ? word.replace(/(ch|sh|ss)es$/, '$1').replace(/([^s])s$/, '$1') : word

function wordsOf(name: string): string[] {
  return name.toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .flatMap(w => (ABBREVIATIONS[singular(w)] ?? ABBREVIATIONS[w] ?? singular(w)).split(' '))
}

/** Run together, so "pull down" and "pulldown" are one. */
const joined = (name: string) => wordsOf(name).join('')
/** Order ignored, so "Press, Bench" is Bench Press. */
const unordered = (name: string) => wordsOf(name).sort().join(' ')

/** How many letters apart two strings are (Levenshtein). */
function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row.push(Math.min(row[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)))
    }
    previous = row
  }
  return previous[b.length]
}

/** `logged` is what the lifter has added by hand before; it wins over the catalog. */
export function matchExercise(
  typed: string,
  logged: KnownExercise[]
): { match: KnownExercise | null; suggestion: KnownExercise | null } {
  const key = joined(typed)
  if (!key) return { match: null, suggestion: null }

  const known = [...logged, ...CATALOG]
  const entry = libraryFor(toExerciseId(typed))
  const id = entry ? toExerciseId(entry.name) : toExerciseId(typed)
  const match = known.find(k => k.exerciseId === id)
    ?? known.find(k => joined(k.name) === key || unordered(k.name) === unordered(typed))
  if (match) return { match, suggestion: null }

  if (key.length < MIN_TYPO_LENGTH) return { match: null, suggestion: null }
  const nearest = known
    .map(k => ({ k, d: distance(key, joined(k.name)) }))
    .reduce((best, x) => (x.d < best.d ? x : best))
  return { match: null, suggestion: nearest.d <= MAX_TYPO ? nearest.k : null }
}
