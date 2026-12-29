/** Plan: ending a block takes two taps, and the program row is last. Invented dates. */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { db } from '@/db/dexie'
import { useBlockStore } from '@/store/useBlockStore'
import Plan from '@/pages/Plan'

beforeEach(async () => {
  await db.delete()
  await db.open()
  useBlockStore.setState({
    block: { programId: 'five-three-one', templateId: null, startedOn: '2026-01-05', trainingMaxLb: { deadlift: 365 } },
  })
})
afterEach(() => { cleanup(); useBlockStore.setState({ block: null }) })

const plan = () => render(<MemoryRouter><Plan /></MemoryRouter>)

describe('Plan', () => {
  it('keeps End block behind the menu', () => {
    plan()
    expect(screen.queryByRole('button', { name: 'End block' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Block options' }))
    expect(useBlockStore.getState().block).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'End block' }))
    expect(useBlockStore.getState().block).toBeNull()
  })

  it('ends on one Change program row and leaves the questionnaire to More', () => {
    plan()
    const rows = screen.getAllByRole('button', { expanded: false })
    expect(rows[rows.length - 1]).toHaveAccessibleName(/Change program/)
    expect(screen.queryByText('Questionnaire')).toBeNull()
  })

  it('opens the lift to train next', () => {
    plan()
    expect(screen.getByRole('button', { name: /^Deadlift/ })).toHaveAttribute('aria-expanded', 'true')
  })
})
