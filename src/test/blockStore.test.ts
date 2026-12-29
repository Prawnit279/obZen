import { describe, it, expect, beforeEach } from 'vitest'
import { useBlockStore } from '@/store/useBlockStore'

const base = { programId: 'five-three-one', templateId: null, startedOn: '2026-09-07', trainingMaxLb: { deadlift: 300 } }
const store = () => useBlockStore.getState()
beforeEach(() => { useBlockStore.setState({ block: base }) })

describe('setTrainingMax', () => {
  it('records the change beside the number the block began with', () => {
    store().setTrainingMax('deadlift', 280, '2026-09-14')
    expect(store().block).toEqual({ ...base, tmEdits: [{ exerciseId: 'deadlift', lb: 280, after: '2026-09-14' }] })
  })

  it('replaces one made since the same session', () => {
    store().setTrainingMax('deadlift', 280, '2026-09-14')
    store().setTrainingMax('deadlift', 290, '2026-09-14')
    expect(store().block!.tmEdits).toEqual([{ exerciseId: 'deadlift', lb: 290, after: '2026-09-14' }])
  })

  it('gives a lift with none a number to start from', () => {
    store().setTrainingMax('bench-press', 200, null)
    expect(store().block).toEqual({ ...base, trainingMaxLb: { deadlift: 300, 'bench-press': 200 } })
  })

  it('ignores nonsense', () => {
    store().setTrainingMax('deadlift', 0, null)
    store().setTrainingMax('deadlift', NaN, null)
    expect(store().block).toEqual(base)
  })

  it('survives a reload, dropping an entry that does not read', async () => {
    store().setTrainingMax('deadlift', 280, null)
    const saved = JSON.parse(localStorage.getItem('obzen-active-block')!)
    saved.state.block.tmEdits.push({ exerciseId: 'deadlift', lb: 'heavy', after: null })
    localStorage.setItem('obzen-active-block', JSON.stringify(saved))
    await useBlockStore.persist.rehydrate()
    expect(store().block!.tmEdits).toEqual([{ exerciseId: 'deadlift', lb: 280, after: null }])
  })
})

describe('Boring But Big days', () => {
  const day = (pct: 50 | 60, exerciseId = 'deadlift') => ({ date: '2026-09-14', exerciseId, pct, weightLb: 150 })
  const store = () => useBlockStore.getState()

  it('holds one per lift per day, the latest winning, and removes just that one', () => {
    store().addBbb(day(50))
    store().addBbb(day(60))
    store().addBbb(day(50, 'bench-press'))
    expect(store().block?.bbb).toEqual([day(60), day(50, 'bench-press')])

    store().removeBbb(day(60))
    expect(store().block?.bbb).toEqual([day(50, 'bench-press')])
  })
})
