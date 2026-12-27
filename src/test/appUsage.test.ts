/**
 * What the app is used for, read from its own rows.
 *
 * The readings here are the ones that would have caught features this app
 * actually shipped dead: a rating filled on three days out of a hundred and
 * eleven, a flag the 5/3/1 tracker waited on that was set twice in eight
 * months, and ten exercises a day of which the back half was never reached.
 */
import { describe, it, expect } from 'vitest'
import { appUsage, IGNORED_BELOW, MIN_OFFERS_TO_JUDGE } from '@/lib/appUsage'
import type { WorkoutDaySession, LoggedSet } from '@/db/dexie'

const set = (over: Partial<LoggedSet> = {}): LoggedSet => ({
  setNumber: 1, weight: 100, reps: 5, unit: 'lbs',
  timestamp: '2026-09-12T10:00:00.000Z', ...over,
} as LoggedSet)

/** An exercise that was offered; `sets` empty means it was never touched. */
const ex = (exerciseId: string, sets: LoggedSet[] = []) => ({
  exerciseId, name: exerciseId, muscle: 'legs',
  status: sets.length > 0 ? 'complete' : 'pending', sets,
})

const day = (date: string, exercises: ReturnType<typeof ex>[], over: Partial<WorkoutDaySession> = {}) => ({
  date, dayLabel: 'Day 1', profileId: 'pronit',
  exercises, order: exercises.map(e => e.exerciseId), ...over,
} as WorkoutDaySession)

describe('appUsage — days nobody trained', () => {
  it('separates a day put on screen from a day that was trained', () => {
    const r = appUsage([
      day('2026-09-01', [ex('barbell-squat', [set()])]),
      day('2026-09-02', [ex('barbell-squat'), ex('leg-press')]),
      day('2026-09-03', [ex('barbell-squat')]),
    ])
    expect(r.daysWithAList).toBe(3)
    expect(r.untouchedDays).toBe(2)
  })

  it('ignores a day that never got a list at all', () => {
    const r = appUsage([day('2026-09-01', [])])
    expect(r.daysWithAList).toBe(0)
    expect(r.untouchedDays).toBe(0)
  })

  it('counts what was offered only on days that were trained', () => {
    // The untrained day's four exercises were never refused — nobody showed up.
    const r = appUsage([
      day('2026-09-01', [ex('barbell-squat', [set()]), ex('leg-press')]),
      day('2026-09-02', [ex('a'), ex('b'), ex('c'), ex('d')]),
    ])
    expect(r.offeredOnTrainedDays).toBe(2)
    expect(r.touchedOnTrainedDays).toBe(1)
  })
})

describe('appUsage — fields nobody fills', () => {
  const sessions = [
    day('2026-09-01', [ex('barbell-squat', [set({ isAmrap: true }), set()])], { completedAt: '2026-09-01T11:00:00.000Z', focus: 'Legs' }),
    day('2026-09-02', [ex('barbell-squat', [set(), set()])]),
  ]

  const find = (label: string) => appUsage(sessions).fields.find(f => f.label === label)!

  it('counts a day-level field over days', () => {
    const finished = find('Session marked finished')
    expect(finished.filled).toBe(1)
    expect(finished.outOf).toBe(2)
    expect(finished.unit).toBe('days')
  })

  it('counts a set-level field over sets, not days', () => {
    const amrap = find('AMRAP flag')
    expect(amrap.filled).toBe(1)
    expect(amrap.outOf).toBe(4)
    expect(amrap.unit).toBe('sets')
  })

  it('reports a field nobody has ever used as zero rather than omitting it', () => {
    // A field with no uses is the whole point of the reading; dropping it for
    // having no data would hide exactly the case worth seeing.
    const assist = find('Assistance flag')
    expect(assist.filled).toBe(0)
    expect(assist.outOf).toBe(4)
  })

  it('does not count a set that was never performed', () => {
    const r = appUsage([day('2026-09-01', [ex('barbell-squat', [set(), set({ reps: 0 })])])])
    expect(r.fields.find(f => f.label === 'Set carries added weight')!.outOf).toBe(1)
  })

  it('does not read a bodyweight set as a filled-in weight', () => {
    // A bodyweight set stores 0. Counting that as "filled" made the row read
    // 100% on a log where a third of the sets carry no external load at all,
    // which is the opposite of what the reading is for.
    const r = appUsage([day('2026-09-01', [
      ex('bar-dips', [set({ weight: 0 }), set({ weight: 0 })]),
      ex('barbell-squat', [set({ weight: 225 })]),
    ])])
    const w = r.fields.find(f => f.label === 'Set carries added weight')!
    expect(w.filled).toBe(1)
    expect(w.outOf).toBe(3)
  })

  it('counts an exercise note over entries, not over sets', () => {
    const r = appUsage([day('2026-09-01', [
      ex('barbell-squat', [set(), set(), set()]),
      ex('leg-press', [set()]),
    ])])
    const note = r.fields.find(f => f.label === 'Exercise note')!
    expect(note.outOf).toBe(2)
    expect(note.unit).toBe('entries')
  })
})

describe('appUsage — movements that keep being skipped', () => {
  /** `n` days on which `taken` of them were trained. */
  const offered = (id: string, n: number, taken: number) =>
    Array.from({ length: n }, (_, i) =>
      day(`2026-09-${String(i + 1).padStart(2, '0')}`, [
        ex('barbell-squat', [set()]),            // keeps every day "trained"
        ex(id, i < taken ? [set()] : []),
      ]))

  it('names a movement offered often and trained rarely', () => {
    const r = appUsage(offered('barbell-row', 10, 1))
    expect(r.ignored.map(m => m.exerciseId)).toContain('barbell-row')
  })

  it('leaves a movement alone when it is mostly being done', () => {
    const r = appUsage(offered('barbell-row', 10, 8))
    expect(r.ignored.map(m => m.exerciseId)).not.toContain('barbell-row')
  })

  it('will not judge a movement on too few outings', () => {
    // Offered three times, never trained — damning if it meant anything, but
    // three is not a pattern and the threshold says so.
    //
    // The count is a literal on purpose. Writing it as
    // `MIN_OFFERS_TO_JUDGE - 1` moves the fixture with the constant, so
    // lowering the constant shrinks the fixture to nothing and the assertion
    // passes for the wrong reason. It did, until a mutation caught it.
    expect(MIN_OFFERS_TO_JUDGE).toBe(4)
    expect(appUsage(offered('barbell-row', 3, 0)).ignored).toHaveLength(0)
    // ...and one more outing is enough to speak.
    expect(appUsage(offered('barbell-row', 4, 0)).ignored.map(m => m.exerciseId))
      .toContain('barbell-row')
  })

  it('reads the threshold it documents', () => {
    const below = appUsage(offered('barbell-row', 20, 6))   // 0.30
    const above = appUsage(offered('barbell-row', 20, 8))   // 0.40
    expect(6 / 20).toBeLessThan(IGNORED_BELOW)
    expect(8 / 20).toBeGreaterThan(IGNORED_BELOW)
    expect(below.ignored.map(m => m.exerciseId)).toContain('barbell-row')
    expect(above.ignored.map(m => m.exerciseId)).not.toContain('barbell-row')
  })

  it('puts the most ignored first', () => {
    const r = appUsage([
      ...offered('rarely-done', 10, 0),
      ...offered('sometimes-done', 10, 3),
    ])
    expect(r.ignored[0].exerciseId).toBe('rarely-done')
  })

  it('does not hold an untrained day against a movement', () => {
    // Ten days offered, none trained at all: the movement was never refused.
    const r = appUsage(Array.from({ length: 10 }, (_, i) =>
      day(`2026-09-${String(i + 1).padStart(2, '0')}`, [ex('barbell-row')])))
    expect(r.ignored).toHaveLength(0)
  })
})

describe('appUsage — a movement logged under an older slug', () => {
  /**
   * `shoulder-press-(bar)` predates the slug rule that strips punctuation, and
   * 21 real sessions carry it. Counted apart from `shoulder-press-bar` the
   * movement reads as two half-used ones, and the one actually being trained
   * looks like the one abandoned — which nearly chose the wrong press to keep.
   */
  it('merges both slugs into one verdict', () => {
    // Nine offers under the old slug, trained once; one under the new, trained
    // once. Apart, the old looks damning and the new looks perfect. Together
    // it is 2 of 10: one movement, one record.
    const underOld = Array.from({ length: 9 }, (_, i) =>
      day(`2026-09-0${i + 1}`, [
        ex('barbell-squat', [set()]),
        ex('shoulder-press-(bar)', i === 0 ? [set()] : []),
      ]))
    const underNew = [day('2026-09-20', [
      ex('barbell-squat', [set()]),
      ex('shoulder-press-bar', [set()]),
    ])]

    const r = appUsage([...underOld, ...underNew])
    const press = r.ignored.filter(m => m.exerciseId.includes('shoulder'))
    expect(press).toHaveLength(1)
    expect(press[0].exerciseId).toBe('shoulder-press-bar')
    expect(press[0].offered).toBe(10)
    expect(press[0].trained).toBe(2)
  })

  it('names the movement rather than echoing the stranded slug', () => {
    const r = appUsage(Array.from({ length: 6 }, (_, i) =>
      day(`2026-09-0${i + 1}`, [
        ex('barbell-squat', [set()]),
        ex('shoulder-press-(bar)'),
      ])))
    expect(r.ignored.find(m => m.exerciseId === 'shoulder-press-bar')!.name)
      .toBe('Shoulder Press (Bar)')
  })
})
