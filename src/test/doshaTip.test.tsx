import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { DoshaTip } from '@/components/modules/dashboard/DoshaTip'
import { DOSHA_GUIDANCE, dailyTipFor } from '@/data/doshas'
import { PITTA_RUNS_HIGH, PITTA_TIPS } from '@/data/pitta-guide'
import { useProfileSettingsStore } from '@/store/useProfileSettingsStore'

const setDosha = (d: 'Pitta' | 'Vata') => useProfileSettingsStore.getState().setDosha(d)

beforeEach(() => useProfileSettingsStore.getState().reset())
afterEach(cleanup)

describe('dailyTipFor', () => {
  it('reaches every Pitta tip once before repeating', () => {
    const all = [...DOSHA_GUIDANCE.Pitta.daily, ...PITTA_TIPS.flatMap(g => g.lines)]
    const seen = all.map((_, i) => dailyTipFor('Pitta', '2026-05-04', i))
    expect(new Set(seen)).toEqual(new Set(all))
    expect(dailyTipFor('Pitta', '2026-05-04', all.length)).toBe(seen[0])
  })

  it('keeps Pitta tips out of the other types', () => {
    const { daily } = DOSHA_GUIDANCE.Vata
    expect(daily).toContain(dailyTipFor('Vata', '2026-05-04', 7))
  })
})

describe('DoshaTip', () => {
  it('shows a different tip when asked', () => {
    const { container } = render(<DoshaTip />)
    const tip = () => container.querySelector('[aria-live]')!.textContent
    const first = tip()
    fireEvent.click(screen.getByRole('button', { name: 'Another tip' }))
    expect(tip()).not.toBe(first)
  })

  it('opens everything on Pitta, and closes again', () => {
    render(<DoshaTip />)
    fireEvent.click(screen.getByRole('button', { name: 'Pitta guide' }))
    const guide = within(screen.getByRole('dialog'))
    expect(guide.getByText(PITTA_TIPS[0].lines[0])).toBeTruthy()

    fireEvent.click(guide.getByRole('button', { name: 'Daily routine' }))
    expect(guide.getByText('Tongue scraping')).toBeTruthy()
    expect(guide.queryByText(/triphala|nasya/i)).toBeNull()

    fireEvent.click(guide.getByRole('button', { name: 'When Pitta runs high' }))
    expect(guide.getByText(PITTA_RUNS_HIGH[0].lines[0])).toBeTruthy()
    expect(guide.getByText(/not as medical advice/)).toBeTruthy()

    fireEvent.click(guide.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('gives another type its own guide, without the Pitta sections', () => {
    setDosha('Vata')
    render(<DoshaTip />)
    fireEvent.click(screen.getByRole('button', { name: 'Vata guide' }))
    const guide = within(screen.getByRole('dialog'))
    expect(guide.queryByRole('button', { name: 'Daily routine' })).toBeNull()
    expect(guide.getByText(DOSHA_GUIDANCE.Vata.principle)).toBeTruthy()
  })
})
