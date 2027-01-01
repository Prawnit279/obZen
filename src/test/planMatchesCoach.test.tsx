/** The numbers shown before a session have to be the ones the coach would give. Invented numbers and dates. */
import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import type { LoggedSet, WorkoutDaySession } from '@/db/dexie'
import { amrapHistory, weekPrescription } from '@/lib/block'
import { coachTips } from '@/lib/coach'
import { lastTime } from '@/lib/lastTime'
import { collectPersonal, restorePersonal, validatePersonal } from '@/lib/personalBackup'
import { progressTips } from '@/lib/progressTips'
import { trackSore, wasSore } from '@/lib/soreLog'
import type { SoreSpan } from '@/lib/soreLog'
import { BlockCard } from '@/components/modules/workout/progress/BlockCard'
import { SetLogger } from '@/components/modules/workout/SetLogger'
import { useIntakeStore } from '@/store/useIntakeStore'
import type { ActiveBlock } from '@/store/useBlockStore'

const SQUAT = 'barbell-squat'
const BENCH = 'bench-press'
const TODAY = '2027-12-01'
const date = (n: number) => new Date(Date.UTC(2027, 0, 4 + n * 7)).toISOString().slice(0, 10)
const set = (weight: number, reps: number, extra: Partial<LoggedSet> = {}): LoggedSet =>
  ({ setNumber: 1, weight, reps, unit: 'lbs', timestamp: '2027-01-04T10:00:00.000Z', ...extra })
/** Weights here have the bar on; the log holds plates. */
const day = (d: string, sets: [number, number][], exerciseId = SQUAT): WorkoutDaySession => ({
  date: d, dayLabel: 'Day 1', profileId: 'pronit', order: [exerciseId],
  exercises: [{ exerciseId, status: 'complete', sets: sets.map(([lb, reps]) => set(lb - 45, reps)) }],
})
const block = (extra: Partial<ActiveBlock> = {}): ActiveBlock => ({
  programId: 'five-three-one', templateId: null, startedOn: date(0), trainingMaxLb: { [SQUAT]: 200 }, ...extra,
})
const lift = (b: ActiveBlock, log: WorkoutDaySession[], sore: SoreSpan[] = []) => {
  const p = weekPrescription(b, TODAY, log, sore)
  if (p?.status !== 'ready') throw new Error('expected a prescription')
  return p.lifts[0]
}
/** `n` sessions that do exactly what was asked, plus `extraReps`. */
function follow(b: ActiveBlock, n: number, { sore = [], extraReps = 0, before = [], id = SQUAT }: {
  sore?: SoreSpan[]; extraReps?: number; before?: WorkoutDaySession[]; id?: string
} = {}) {
  return Array.from({ length: n }).reduce<WorkoutDaySession[]>((log, _, i) => {
    const at = lift(b, log, sore)
    const top = [0.85, 0.9, 0.95][at.week - 1] * at.trainingMaxLb
    return [...log, day(date(i), [[Math.round(top / 5) * 5, [5, 3, 1][at.week - 1] + extraReps]], id)]
  }, before)
}

describe('the training max after a cycle', () => {
  it('goes up 10 lb on a lower-body lift and 5 on an upper, however many reps were made', () => {
    expect(lift(block(), follow(block(), 3))).toMatchObject({ trainingMaxLb: 210, tmVerdict: 'advance' })
    expect(lift(block(), follow(block(), 3, { extraReps: 6 })).trainingMaxLb).toBe(210)
    expect(lift(block(), follow(block(), 9)).trainingMaxLb).toBe(230)
    const bench = block({ trainingMaxLb: { [BENCH]: 150 } })
    expect(lift(bench, follow(bench, 3, { id: BENCH })).trainingMaxLb).toBe(155)
  })

  it('builds on a lowered number instead of jumping back to an old best', () => {
    const b = block({ trainingMaxLb: { [SQUAT]: 170 } })
    expect(lift(b, follow(b, 3, { before: [day('2026-11-02', [[225, 5]])] })).trainingMaxLb).toBe(180)
  })
})

describe('whether a top set counts', () => {
  it('needs the reps as well as the weight', () => {
    expect(lift(block(), [day(date(0), [[170, 4]])])).toMatchObject({ week: 1, lastShort: { reps: 4, askedReps: '5+' } })
    expect(lift(block(), [day(date(0), [[170, 5]])]).week).toBe(2)
  })

  it('takes any set that made both, whatever was tried after it', () => {
    expect(lift(block(), [day(date(0), [[170, 5], [190, 2]])]).week).toBe(2)
  })

  it('keeps the training max when a heavy set short on reps is counted anyway', () => {
    const b = block({ countedAnyway: [{ exerciseId: SQUAT, date: date(0) }] })
    expect(lift(b, [day(date(0), [[190, 2]])])).toMatchObject({ week: 2, trainingMaxLb: 200 })
  })

  it('says what was missing', () => {
    render(<BlockCard block={block()} todayISO={TODAY} sessions={[day(date(0), [[170, 4]])]} nextId={SQUAT}
      onCountAnyway={() => {}} onSetTrainingMax={() => {}} onAddBbb={() => {}} onRemoveBbb={() => {}} />)
    expect(screen.getByText(/lifted 170 × 4, asked 170 × 5\+/)).toBeInTheDocument()
  })
})

describe('the training max test', () => {
  const log = follow(block(), 9)
  const sore: SoreSpan[] = [{ area: 'knee', from: date(9), to: null }]

  it('is what the plan fills in when the coach asks for it', () => {
    const plan = lift(block(), log)
    expect(plan).toMatchObject({ isTest: true, isDeload: false, trainingMaxLb: 230 })
    expect(plan.sets.map(s => `${s.weight}×${s.reps}`)).toEqual(['160×5', '185×5', '205×3', '230×3–5'])
    const p = weekPrescription(block(), TODAY, log)
    const tip = coachTips({ block: block(), prescription: p, sessions: log, sore: [], todayISO: TODAY })
      .find(t => t.id === `tm-test-${SQUAT}`)
    expect(tip?.action).toContain(plan.sets.map(s => `${s.weight}×${s.reps}`).join(', '))
  })

  it('leaves the last set’s reps to be counted', () => {
    render(<SetLogger exerciseId={SQUAT} sets={[]} plan={lift(block(), log)} onAddSet={() => {}} onUpdateSet={() => {}} onRemoveSet={() => {}} />)
    expect(screen.getByText(/Training max test · 160, 185, 205, 230 lb/)).toBeInTheDocument()
    expect(screen.getByPlaceholderText('3–5')).toHaveValue(null)
  })

  it('counts as the week’s work, passed or not', () => {
    for (const reps of [3, 1]) expect(lift(block(), [...log, day(date(9), [[205, 3], [230, reps]])])).toMatchObject({ week: 2, isTest: false })
  })

  it('is not put in front of a sore lift', () => {
    expect(lift(block(), log, sore)).toMatchObject({ isTest: false, isDeload: true })
  })
})

describe('a lift that loads something sore', () => {
  const span = (from: string, to: string | null): SoreSpan[] => [{ area: 'knee', from, to }]

  it('is held, and carries on by one step once cleared', () => {
    const log = follow(block(), 3)
    expect(lift(block(), log, span(date(1), null))).toMatchObject({ trainingMaxLb: 200, tmVerdict: 'hold' })
    expect(lift(block(), log, span(date(1), date(3)))).toMatchObject({ trainingMaxLb: 210 })
  })

  it('does not save up the increases it missed, or take back earlier ones', () => {
    const sore = span(date(1), date(7))
    expect(lift(block(), follow(block(), 9, { sore }), sore).trainingMaxLb).toBe(210)
    const late = span(date(4), null)
    expect(lift(block(), follow(block(), 6, { sore: late }), late).trainingMaxLb).toBe(210)
  })

  it('leaves the other lifts alone', () => {
    expect(wasSore(SQUAT, [{ area: 'shoulder', from: date(0), to: null }], date(1))).toBe(false)
    expect(wasSore(BENCH, [{ area: 'shoulder', from: date(0), to: null }], date(1))).toBe(true)
  })
})

describe('when something was sore', () => {
  const knee = { injuries: { kind: 'multi' as const, values: ['knee'] } }

  it('opens when marked and closes when cleared', () => {
    const open = trackSore([], knee, date(0))
    expect(open).toEqual([{ area: 'knee', from: date(0), to: null }])
    expect(trackSore(open, knee, date(1))).toEqual(open)
    expect(trackSore(open, {}, date(2))).toEqual([{ area: 'knee', from: date(0), to: date(2) }])
    expect(trackSore(open, {}, date(0))).toEqual([])
  })

  describe('in the saved answers', () => {
    beforeEach(() => { localStorage.clear(); useIntakeStore.setState({ answers: {}, seen: [], soreLog: [] }) })
    it('follows the answer', () => {
      useIntakeStore.getState().setAnswer('injuries', knee.injuries)
      expect(useIntakeStore.getState().soreLog).toMatchObject([{ area: 'knee', to: null }])
      useIntakeStore.getState().clearAnswer('injuries')
      expect(useIntakeStore.getState().soreLog).toEqual([])
    })

    it('comes back with a backup, and a broken one is refused', () => {
      const soreLog: SoreSpan[] = [{ area: 'knee', from: date(0), to: null }]
      useIntakeStore.setState({ answers: knee, soreLog })
      const saved = validatePersonal(JSON.parse(JSON.stringify(collectPersonal())))
      useIntakeStore.setState({ answers: {}, seen: [], soreLog: [] })
      restorePersonal(saved)
      expect(useIntakeStore.getState().soreLog).toEqual(soreLog)
      expect(() => validatePersonal({ intake: { soreLog: [{ area: 'toe', from: date(0), to: null }] } })).toThrow(/soreLog/)
    })

    it('starts from today for answers saved before this was kept, and keeps the rest', async () => {
      localStorage.setItem('obzen-intake', JSON.stringify({ state: { answers: knee, seen: ['injuries'], completedAt: null }, version: 0 }))
      await useIntakeStore.persist.rehydrate()
      expect(useIntakeStore.getState()).toMatchObject({ answers: knee, seen: ['injuries'], soreLog: [{ area: 'knee', to: null }] })
      expect(JSON.parse(localStorage.getItem('obzen-intake')!).state.soreLog).toHaveLength(1)
    })
  })
})

describe('the coach on training maxes', () => {
  const tips = (b: ActiveBlock | null, sessions: WorkoutDaySession[], sore: 'knee'[] = []) => progressTips({
    sessions, liftIds: [SQUAT], bodyweightKg: 75, block: b, sore, prescription: b && weekPrescription(b, TODAY, sessions),
  })

  it('warns when one set by hand is above the best lift on record', () => {
    const log = [day(date(0), [[170, 5]])]
    const high = tips(block({ tmEdits: [{ exerciseId: SQUAT, lb: 250, after: date(0) }] }), log)
    expect(high.find(t => t.id === `tm-high-${SQUAT}`)).toMatchObject({ tone: 'watch', setTm: { exerciseId: SQUAT, lb: 180, after: date(0) } })
    expect(tips(block({ tmEdits: [{ exerciseId: SQUAT, lb: 180, after: date(0) }] }), log).map(t => t.id)).not.toContain(`tm-high-${SQUAT}`)
  })

  it('does not warn about a number the plan reached by itself', () => {
    expect(tips(block(), follow(block(), 3)).map(t => t.id)).not.toContain(`tm-high-${SQUAT}`)
  })

  it('gives one number, not two, for a stalled lift with no plan', () => {
    const log = [day(date(0), [[200, 5]]), day(date(5), [[165, 5]]), day(date(8), [[165, 5]])]
    const said = tips(null, log).filter(t => /training max/i.test(t.action))
    expect(said).toHaveLength(1)
    expect(said[0].id).toBe(`stall-${SQUAT}`)
  })
})

describe('what was done last time', () => {
  const said = (...args: Parameters<typeof lastTime>) => lastTime(...args)?.replace(/\u00a0/g, ' ')
  const log = (exerciseId: string, sets: LoggedSet[], d = date(1)): WorkoutDaySession => ({
    date: d, dayLabel: 'Day 1', order: [exerciseId], exercises: [{ exerciseId, status: 'complete', sets }],
  })

  it('reads as it was typed, with the newest day winning', () => {
    const press = [log('shoulder-press-bar', [set(50, 5)], date(0)), log('shoulder-press-bar', [set(0, 10), set(20, 8), set(30, 5)])]
    expect(said(press, 'shoulder-press-bar')).toMatch(/^Last time .+: bar × 10, 20 × 8, 30 × 5 plates$/)
    expect(said([log('bar-dips', [set(0, 10), set(0, 8)])], 'bar-dips')).toMatch(/: BW × 10, BW × 8$/)
    expect(said([log('leg-press', [set(80, 6, { unit: 'kg' })])], 'leg-press')).toMatch(/: 80 kg × 6$/)
    expect(said([log('plank', [set(0, 30)])], 'plank')).toMatch(/: 30 sec$/)
  })

  it('finds sets logged under an old name, and says nothing without any', () => {
    expect(said([log('dips', [set(0, 10)])], 'bar-dips')).toContain('BW × 10')
    expect(said([], 'bar-dips')).toBeUndefined()
  })
})

afterEach(cleanup)

it('keeps the top-set history on the same weeks as the plan', () => {
  const log = follow(block(), 3)
  expect(amrapHistory(block(), log, SQUAT).map(a => a.week)).toEqual([1, 2, 3])
})
