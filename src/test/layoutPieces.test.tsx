/** The shared fold and dropdown every screen is built from. */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { Fold } from '@/components/ui/Fold'
import { InlineSelect } from '@/components/ui/InlineSelect'

afterEach(cleanup)

describe('Fold', () => {
  it('opens in place, and says whether it is open', () => {
    render(<Fold title="Row">body</Fold>)
    const row = screen.getByRole('button', { name: 'Row' })
    expect(row).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('body')).toBeNull()
    fireEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById(row.getAttribute('aria-controls')!)).toHaveTextContent('body')
  })

  it('leaves the state to its list when told which row is open', () => {
    const onToggle = vi.fn()
    render(<Fold title="Row" open={false} onToggle={onToggle}>body</Fold>)
    fireEvent.click(screen.getByRole('button'))
    expect(onToggle).toHaveBeenCalledOnce()
    expect(screen.queryByText('body')).toBeNull()
  })

  it('keeps a printable body on the page while closed', () => {
    render(<Fold title="Row" printable>body</Fold>)
    expect(screen.getByText('body')).toHaveAttribute('data-open', 'false')
  })
})

describe('InlineSelect', () => {
  it('hands back the option itself, so a number stays a number', () => {
    const onChange = vi.fn()
    render(<InlineSelect label="Week" value={1} onChange={onChange}
      options={[{ value: 1, label: 'Week 1' }, { value: 2, label: 'Week 2' }]} />)
    fireEvent.change(screen.getByLabelText('Week'), { target: { value: '2' } })
    expect(onChange).toHaveBeenCalledWith(2)
  })
})
