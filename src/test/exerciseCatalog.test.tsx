import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ExerciseCatalog } from '@/components/modules/workout/ExerciseCatalog'
import { EXERCISE_LIBRARY, formatTarget, libraryFor } from '@/data/obzen-program'
import { guideFor } from '@/data/exercise-guides'
import { equipmentFor, styleFor } from '@/lib/exerciseStyle'

const named = (name: string) => EXERCISE_LIBRARY.find(ex => ex.name === name)!

describe('how the catalog is sorted', () => {
  it.each([
    ['Bench Press', 'power', 'barbell'],
    ['T-Bar Row', 'power', 'barbell'],
    ['Hammer Curls', 'power', 'dumbbell'],
    ['Suitcase Carry', 'power', 'dumbbell'],
    ['EZ-Bar Curl', 'power', 'ez-bar'],
    ['Lat Pulldown', 'power', 'machine'],
    ['Smith Machine Squat', 'power', 'machine'],
  ])('%s is %s, %s', (name, style, equipment) => {
    expect(styleFor(named(name))).toBe(style)
    expect(equipmentFor(named(name))).toBe(equipment)
  })

  it.each(['Weighted Pull-ups', 'Bar Dips', 'Push-Up', 'Plank', 'Hanging Leg Raises', 'Pistol Squat'])(
    '%s is calisthenics', name => expect(styleFor(named(name))).toBe('calisthenics'))

  it('files every kettlebell drill under kettlebell, with steps and no made-up sets', () => {
    const bells = EXERCISE_LIBRARY.filter(ex => styleFor(ex) === 'kettlebell')
    expect(bells).toHaveLength(16)
    for (const ex of bells) {
      const id = ex.name.toLowerCase().replace(/ /g, '-')
      if (id !== 'kettlebell-deadlift') expect(guideFor(id)?.steps.length, ex.name).toBeGreaterThan(2)
    }
    expect(formatTarget(named('Kettlebell Snatch'))).toBe('')
  })

  it('gives the pistol squat its own steps, not the pull-up ones', () => {
    expect(libraryFor('pistol-squat')?.progressionPath).toEqual([
      'Full squat', 'Box pistol', 'Assisted pistol', 'Free pistol',
    ])
    expect(libraryFor('push-up')?.progressionPath).toContain('Negatives')
  })
})

describe('the Exercises section', () => {
  it('opens a style, then a muscle group, then the exercise', () => {
    render(<ExerciseCatalog todayIds={[]} onAdd={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /^Kettlebell/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Core/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Kettlebell Windmill' }))
    expect(within(screen.getByRole('dialog')).getByText('How to perform it')).toBeInTheDocument()
  })

  it('narrows powerlifting to one kind of equipment', () => {
    render(<ExerciseCatalog todayIds={[]} onAdd={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /^Powerlifting/ }))
    expect(screen.getByRole('button', { name: /^Legs/ })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Equipment'), { target: { value: 'ez-bar' } })
    expect(screen.queryByRole('button', { name: /^Legs/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Arms/ }))
    expect(screen.getByRole('button', { name: /^EZ-Bar Curl/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Hammer Curls/ })).toBeNull()
  })

  it('searches every style at once', () => {
    render(<ExerciseCatalog todayIds={[]} onAdd={() => {}} />)
    fireEvent.change(screen.getByLabelText('Search exercises'), { target: { value: 'squat' } })
    expect(screen.getByRole('button', { name: /^Pistol Squat/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Barbell Squat/ })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search exercises'), { target: { value: 'zzz' } })
    expect(screen.getByText('No exercises found.')).toBeInTheDocument()
  })
})
