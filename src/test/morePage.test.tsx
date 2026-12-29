/** More: rows in groups, and no group left standing empty by the feature flags. */
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import More from '@/pages/More'
import * as features from '@/config/features'
import { useIntakeStore } from '@/store/useIntakeStore'

afterEach(() => { cleanup(); useIntakeStore.setState({ answers: {} }) })

const show = () => render(<MemoryRouter><More /></MemoryRouter>)

describe('More', () => {
  it('leads to the questionnaire and settings, each in its group', () => {
    show()
    const row = (group: string, name: RegExp) =>
      within(screen.getByRole('region', { name: group })).getByRole('link', { name })
    expect(row('Training', /Questionnaire/)).toHaveAttribute('href', '/intake')
    expect(row('App', /Settings/)).toHaveAttribute('href', '/settings')
  })

  it('drops a group whose every module is switched off', () => {
    show()
    expect(Boolean(screen.queryByRole('region', { name: 'Wellness' })))
      .toBe(features.SHOW_AYURVEDA_LOG || features.SHOW_VEDIC)
  })

  it('says how far through the questionnaire you are', () => {
    useIntakeStore.setState({ answers: { injuries: { kind: 'multi', values: ['knee'] } } })
    show()
    expect(screen.getByText(/^1 of \d+ answered$/)).toBeInTheDocument()
  })
})
