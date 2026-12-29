import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/db/dexie'
import { AddExerciseSheet } from '@/components/modules/workout/AddExerciseSheet'

beforeEach(async () => { await db.delete(); await db.open() })
afterEach(cleanup)

const type = async (name: string, existingIds: string[] = []) => {
  const onAdd = vi.fn()
  render(<AddExerciseSheet currentDay="Day 1" existingIds={existingIds} onAdd={onAdd} onClose={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Custom' }))
  await userEvent.type(screen.getByPlaceholderText(/face pulls/i), name)
  return onAdd
}
const add = () => screen.getByRole<HTMLButtonElement>('button', { name: /add to today/i })

describe('typing an exercise by hand', () => {
  it('adds the one already in the app when the spelling differs', async () => {
    const onAdd = await type('bench presses')
    expect(screen.getByText(/same as bench press/i)).toBeTruthy()
    await userEvent.click(add())
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ exerciseId: 'bench-press', name: 'Bench Press', muscle: 'chest' }))
  })

  it('does not add one the day already holds', async () => {
    await type('bench presses', ['bench-press'])
    expect(screen.getByText(/already on this day/i)).toBeTruthy()
    expect(add().disabled).toBe(true)
  })

  it('offers a near miss as a tap', async () => {
    const onAdd = await type('bench perss')
    await userEvent.click(screen.getByRole('button', { name: /did you mean bench press/i }))
    await userEvent.click(add())
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ exerciseId: 'bench-press' }))
  })

  it('still adds something new', async () => {
    const onAdd = await type('Turkish Get-Up')
    await userEvent.click(add())
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ exerciseId: 'turkish-get-up', name: 'Turkish Get-Up', addedFrom: 'custom' }))
  })
})

describe('the size of the sheet', () => {
  it.each(['Other Days', 'Library', 'Custom'])('fills the screen on %s', async tab => {
    render(<AddExerciseSheet currentDay="Day 1" existingIds={[]} onAdd={() => {}} onClose={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: tab }))
    expect(screen.getByRole('dialog').style.maxHeight).toBe('')
    expect(screen.getByRole('dialog').innerHTML).not.toContain('max-h-')
  })
})
