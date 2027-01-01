/**
 * Render smoke tests for the leaf components the Train and Progress
 * views compose.
 *
 * Same rationale as renderSmoke.test.tsx, which covers the views themselves: a
 * crash inside a component that nothing mounts is invisible to `tsc` and to the
 * pure-function suite, and surfaces only as a blank screen. These six had no
 * test mounting them at all. Mounting each one under real data — the shipped
 * guides, seeded sessions — is the point; the
 * assertions stay behavioural so the SVG geometry can be redrawn freely.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, waitFor, within, fireEvent, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import userEvent from '@testing-library/user-event'
import { db } from '@/db/dexie'
import type { LoggedSet } from '@/db/dexie'
import { useProfileStore } from '@/store/useProfileStore'
import { FRAME_PX, figureFor, isDrawnAllRound, playOf } from '@/data/exercise-figures'
import { EXERCISE_LIBRARY, toExerciseId } from '@/data/obzen-program'
import { ExerciseDetailSheet } from '@/components/modules/workout/ExerciseDetailSheet'
import { ProgressOverloadChart } from '@/components/modules/workout/progress/ProgressOverloadChart'
import { DailyMuscleLoadChart } from '@/components/modules/workout/progress/DailyMuscleLoadChart'
import { FiveThreeOneCard } from '@/components/modules/workout/tools/FiveThreeOneCard'
import { OneRmCard } from '@/components/modules/workout/tools/OneRmCard'
import { WilksDotsCard } from '@/components/modules/workout/tools/WilksDotsCard'
import { PROFILES } from '@/config/profiles'
import { AmrapCard } from '@/components/modules/workout/progress/AmrapCard'
import { MuscleSets } from '@/components/modules/workout/progress/MuscleVolumeCard'
import type { TmAdvice } from '@/lib/amrap'
import { TrainingWeeks } from '@/components/modules/workout/progress/AdherenceCard'
import { adherence } from '@/lib/progressTrends'
import { muscleReadings, TRACKED_MUSCLES } from '@/lib/muscleVolume'

// @ts-expect-error - resolved at runtime; vitest runs in Node.
const { readFileSync } = await import('node:fs')

// ── fixtures ─────────────────────────────────────────────────────────────────

function set(weight: number, reps: number): LoggedSet {
  return { setNumber: 1, weight, reps, unit: 'lbs', timestamp: '2026-08-10T10:00:00.000Z' }
}

/** Today in the app's local-date form — the weekly chart only looks back 7 days. */
function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

interface SeedExercise { exerciseId: string; name: string; muscle: string; weight: number; reps: number }

async function seedSession(profileId: string, date: string, exercises: SeedExercise[]) {
  await db.workoutDaySessions.add({
    date,
    dayLabel: 'Day 1',
    profileId,
    focus: 'Test',
    exercises: exercises.map(e => ({
      exerciseId: e.exerciseId,
      name: e.name,
      muscle: e.muscle,
      status: 'complete' as const,
      sets: [set(e.weight, e.reps)],
    })),
    order: exercises.map(e => e.exerciseId),
    completedAt: `${date}T11:00:00.000Z`,
  })
}

/** Every numeric attribute the SVG components emit, so bad geometry can't hide. */
function numericAttributes(container: HTMLElement): string[] {
  const values: string[] = []
  container.querySelectorAll('svg *').forEach(el => {
    for (const attr of Array.from(el.attributes)) values.push(attr.value)
  })
  return values
}

/**
 * Point `prefers-reduced-motion` at a fixed answer. jsdom ships no media-query
 * engine, so the hook has to be fed its match rather than asked for one.
 */
function prefersReducedMotion(reduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduced && query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }))
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  useProfileStore.setState({ activeId: 'pronit' })
  // Motion on by default; the reduced-motion tests opt in.
  prefersReducedMotion(false)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// ── ExerciseDetailSheet ──────────────────────────────────────────────────────

describe('ExerciseDetailSheet — renders without crashing', () => {
  it('shows its figure, its muscles and its steps', () => {
    render(
      <ExerciseDetailSheet
        exerciseId="deadlift" name="Deadlift" muscle="legs" target="4 × 5"
        onClose={() => {}}
      />
    )
    expect(screen.getByRole('heading', { name: 'Deadlift' })).toBeInTheDocument()
    expect(screen.getByText('4 × 5')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /deadlift, with the muscles it works/i })).toBeInTheDocument()
    expect(screen.getByText(/hamstrings · glutes/i)).toBeInTheDocument()
    expect(screen.getByText(/how to perform it/i)).toBeInTheDocument()
    expect(screen.getByText(/setting up/i)).toBeInTheDocument()
  })

  it('has every frame it plays on the sheet, and shows each sheet', () => {
    const files = Object.keys(import.meta.glob('/public/figures/*')).map(f => f.split('/').pop()!)
    // The front and back views are not exercises of their own: the button test covers those.
    const lift = (f: string) => {
      const id = f.replace('.avif', '')
      const seenFrom = id.replace(/-(front|back)$/, '')
      return !isDrawnAllRound(id) && isDrawnAllRound(seenFrom) ? seenFrom : id
    }
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      // The size of the picture, as an AVIF file states it.
      const bytes = readFileSync(`public/figures/${file}`)
      const at = bytes.indexOf('ispe') + 8
      const { columns, rep, still } = playOf(lift(file))
      const frames = Math.max(...rep.map(r => r.frame)) + 1
      expect([bytes.readUInt32BE(at), bytes.readUInt32BE(at + 4)], file)
        .toEqual([columns * FRAME_PX, Math.ceil(frames / columns) * FRAME_PX])
      expect(still).toBeLessThan(frames)
    }
    for (const id of files.map(lift)) {
      const { unmount } = render(<ExerciseDetailSheet exerciseId={id} name={id} onClose={() => {}} />)
      expect(screen.getByRole('img').getAttribute('src')).toContain(`figures/${id}.avif`)
      unmount()
    }
    // Opens every exercise in turn, so it needs longer than one test's usual five seconds.
  }, 20_000)

  it('never promises a drawing that is not on disk', () => {
    const files = import.meta.glob('/public/figures/*.avif')
    const promised = EXERCISE_LIBRARY.map(e => figureFor(toExerciseId(e.name))).filter(f => f !== undefined)
      .flatMap(f => isDrawnAllRound(f) ? [f, `${f}-front`, `${f}-back`] : [f])
    expect(promised.filter(f => !(`/public/figures/${f}.avif` in files))).toEqual([])
  })

  it('plays a rep up and back down, pausing at both ends', () => {
    const { rep } = playOf('deadlift')
    expect(rep.map(r => r.frame)).toEqual([...Array(16).keys(), 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
    expect([rep[0].ms, rep[15].ms]).toEqual([600, 450])
  })

  it.each([['walking-lunge', 40], ['suitcase-carry', 24], ['zottman-curl', 36]])(
    'plays %s round and round at one pace, never backwards', (figure, frames) => {
      const { rep } = playOf(figure)
      expect(rep.map(r => r.frame)).toEqual([...Array(frames).keys()])
      expect(new Set(rep.map(r => r.ms)).size).toBe(1)
    })

  describe('playing the figure', () => {
    const drawImage = vi.fn()
    const frameDrawn = () => drawImage.mock.lastCall!.slice(1, 3)
    beforeEach(() => {
      drawImage.mockClear()
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ clearRect: () => {}, drawImage } as never)
      vi.useFakeTimers()
    })
    afterEach(() => vi.useRealTimers())

    it('moves on by itself, and stops when the screen closes', () => {
      const { unmount } = render(<ExerciseDetailSheet exerciseId="bench-press" name="Bench Press" onClose={() => {}} />)
      expect(drawImage).not.toHaveBeenCalled()
      fireEvent.load(screen.getByRole('img'))
      expect(frameDrawn()).toEqual([0, 0])
      act(() => { vi.advanceTimersByTime(600) })
      expect(frameDrawn()).toEqual([FRAME_PX, 0])
      unmount()
      drawImage.mockClear()
      vi.advanceTimersByTime(5000)
      expect(drawImage).not.toHaveBeenCalled()
    })

    it('shows one frame to anyone who asks for less motion', () => {
      vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }))
      render(<ExerciseDetailSheet exerciseId="bench-press" name="Bench Press" onClose={() => {}} />)
      fireEvent.load(screen.getByRole('img'))
      act(() => { vi.advanceTimersByTime(5000) })
      expect(drawImage).toHaveBeenCalledTimes(1)
      expect(frameDrawn()).toEqual([3 * FRAME_PX, 3 * FRAME_PX])
      vi.unstubAllGlobals()
    })
  })

  it('shows the squat under the name the programme uses for it', () => {
    render(<ExerciseDetailSheet exerciseId="barbell-back-squat" name="Barbell Back Squat" onClose={() => {}} />)
    expect(screen.getByRole('img').getAttribute('src')).toContain('figures/barbell-squat.avif')
  })

  it('turns the figure to the front and back where those are drawn, and only there', () => {
    const { unmount } = render(<ExerciseDetailSheet exerciseId="barbell-squat" name="Barbell Squat" onClose={() => {}} />)
    expect(screen.getByRole('img')).toHaveAttribute('src', expect.stringContaining('barbell-squat.avif'))
    fireEvent.click(screen.getByRole('button', { name: 'Front' }))
    expect(screen.getByRole('img')).toHaveAttribute('src', expect.stringContaining('barbell-squat-front.avif'))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('img')).toHaveAttribute('src', expect.stringContaining('barbell-squat-back.avif'))
    unmount()
    render(<ExerciseDetailSheet exerciseId="bench-press" name="Bench Press" onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Front' })).toBeNull()
  })

  it('names the muscles without a picture where no figure is drawn, as for a lift of your own', () => {
    render(<ExerciseDetailSheet exerciseId="my-own-lift" name="My Own Lift" muscle="chest" onClose={() => {}} />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByText('Chest')).toBeInTheDocument()
  })

  it('mounts for an exercise with no guide', () => {
    render(<ExerciseDetailSheet exerciseId="not-a-real-lift" name="Mystery Lift" onClose={() => {}} />)
    expect(screen.getByText(/no guide for this movement yet/i)).toBeInTheDocument()
  })

  it('closes via the close button', async () => {
    const onClose = vi.fn()
    render(<ExerciseDetailSheet exerciseId="deadlift" name="Deadlift" onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('shows three swaps and keeps the rest behind one row', () => {
    render(<ExerciseDetailSheet exerciseId="goblet-squat" name="Goblet Squat" onSwap={() => {}} onClose={() => {}} />)
    for (const name of ['Leg Press', 'Front Squat', 'Smith Machine Squat']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: 'Inner Thigh Machine' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^More swaps/ }))
    expect(screen.getByRole('button', { name: 'Inner Thigh Machine' })).toBeInTheDocument()
  })

  it('names each common mistake, and opens it for the fix', () => {
    render(<ExerciseDetailSheet exerciseId="deadlift" name="Deadlift" onClose={() => {}} />)
    expect(screen.queryByText(/keep the lats engaged/i)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /bar drifts away from the shins/i }))
    expect(screen.getByText(/keep the lats engaged/i)).toBeInTheDocument()
  })

  it('swaps straight away when nothing has been logged', async () => {
    const onSwap = vi.fn()
    render(
      <ExerciseDetailSheet
        exerciseId="barbell-back-squat" name="Barbell Back Squat" loggedSetCount={0}
        onSwap={onSwap} onClose={() => {}}
      />
    )
    await userEvent.click(screen.getByRole('button', { name: /goblet squat/i }))
    expect(onSwap).toHaveBeenCalledWith('Goblet Squat')
  })

  it('confirms before a swap would discard logged sets', async () => {
    const onSwap = vi.fn()
    render(
      <ExerciseDetailSheet
        exerciseId="barbell-back-squat" name="Barbell Back Squat" loggedSetCount={3}
        onSwap={onSwap} onClose={() => {}}
      />
    )
    await userEvent.click(screen.getByRole('button', { name: /goblet squat/i }))

    expect(onSwap).not.toHaveBeenCalled()
    expect(screen.getByText(/your 3 logged sets will be lost/i)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /^swap$/i }))
    expect(onSwap).toHaveBeenCalledWith('Goblet Squat')
  })

  it('backs out of the confirm without swapping', async () => {
    const onSwap = vi.fn()
    render(
      <ExerciseDetailSheet
        exerciseId="barbell-back-squat" name="Barbell Back Squat" loggedSetCount={2}
        onSwap={onSwap} onClose={() => {}}
      />
    )
    await userEvent.click(screen.getByRole('button', { name: /goblet squat/i }))
    await userEvent.click(screen.getByRole('button', { name: /cancel/i }))

    expect(onSwap).not.toHaveBeenCalled()
    expect(screen.queryByText(/will be lost/i)).not.toBeInTheDocument()
  })

  it('disables a swap that is already on the day', async () => {
    const onSwap = vi.fn()
    render(
      <ExerciseDetailSheet
        exerciseId="barbell-back-squat" name="Barbell Back Squat"
        presentExerciseIds={['goblet-squat']} onSwap={onSwap} onClose={() => {}}
      />
    )
    expect(screen.getByRole('button', { name: /goblet squat/i })).toBeDisabled()
    expect(screen.getByText(/already added/i)).toBeInTheDocument()
  })
})

// ── ProgressOverloadChart ────────────────────────────────────────────────────

describe('ProgressOverloadChart — renders without crashing', () => {
  it('shows the empty state when nothing is logged', async () => {
    render(<ProgressOverloadChart />)
    expect(await screen.findByText(/log workouts to see overload progress/i)).toBeInTheDocument()
  })

  it('plots the active profile’s key lifts from day sessions', async () => {
    // The chart used to read a table nothing writes to; seeding real day
    // sessions is what proves it is wired to the live one.
    await seedSession('pronit', '2026-08-10', [
      { exerciseId: 'barbell-squat', name: 'Barbell Squat', muscle: 'legs', weight: 225, reps: 5 },
      { exerciseId: 'bench-press', name: 'Bench Press', muscle: 'chest', weight: 155, reps: 5 },
    ])
    await seedSession('pronit', '2026-08-17', [
      { exerciseId: 'barbell-squat', name: 'Barbell Squat', muscle: 'legs', weight: 245, reps: 5 },
    ])

    const { container } = render(<ProgressOverloadChart />)
    await screen.findByText(/progressive overload/i)

    await waitFor(() => expect(container.querySelectorAll('path[d]').length).toBeGreaterThan(0))
    expect(screen.getByText(/barbell squat/i)).toBeInTheDocument()
    expect(screen.getByText(/bench press/i)).toBeInTheDocument()
  })

  it('colours a lift by what it is, not where it sits in the list', async () => {
    // Coloured by position, bench wore deadlift's colour here and nowhere else.
    for (const [date, extra] of [['2026-08-10', 0], ['2026-08-17', 10]] as const) {
      await seedSession('pronit', date, [
        { exerciseId: 'bench-press', name: 'Bench Press', muscle: 'chest', weight: 155 + extra, reps: 5 },
        { exerciseId: 'deadlift', name: 'Deadlift', muscle: 'back', weight: 275 + extra, reps: 5 },
      ])
    }
    const { container } = render(<ProgressOverloadChart />)
    await screen.findByText(/progressive overload/i)

    const lines = [...container.querySelectorAll('path[stroke]')]
    expect(lines.map(p => p.getAttribute('stroke'))).toEqual(['var(--lift-bench)', 'var(--lift-deadlift)'])
    for (const line of lines) expect(line.getAttribute('d')).toContain('C')
  })

  it('ignores another profile’s training', async () => {
    await seedSession('aishwarya', '2026-08-10', [
      { exerciseId: 'barbell-squat', name: 'Barbell Squat', muscle: 'legs', weight: 95, reps: 8 },
    ])
    render(<ProgressOverloadChart />)
    expect(await screen.findByText(/log workouts to see overload progress/i)).toBeInTheDocument()
  })

  it('charts the profile’s configured key lifts and nothing else', async () => {
    const [firstLift] = PROFILES.pronit.progress.keyLiftIds
    await seedSession('pronit', '2026-08-10', [
      { exerciseId: firstLift, name: 'Barbell Squat', muscle: 'legs', weight: 225, reps: 5 },
      // Logged, but not a key lift — it must stay out of the legend.
      { exerciseId: 'leg-press', name: 'Leg Press', muscle: 'legs', weight: 300, reps: 10 },
    ])

    render(<ProgressOverloadChart />)
    await screen.findByText(/progressive overload/i)

    expect(screen.getByText(/barbell squat/i)).toBeInTheDocument()
    expect(screen.queryByText(/leg press/i)).not.toBeInTheDocument()
  })

  it('skips sets that were never performed', async () => {
    await db.workoutDaySessions.add({
      date: '2026-08-10',
      dayLabel: 'Day 1',
      profileId: 'pronit',
      focus: 'Test',
      exercises: [{
        exerciseId: 'barbell-squat', name: 'Barbell Squat', muscle: 'legs', status: 'pending',
        // A placeholder row from the logger — no reps, no timestamp.
        sets: [{ setNumber: 1, weight: 225, reps: 0, unit: 'lbs', timestamp: '' }],
      }],
      order: ['barbell-squat'],
    })
    render(<ProgressOverloadChart />)
    expect(await screen.findByText(/log workouts to see overload progress/i)).toBeInTheDocument()
  })
})

// ── DailyMuscleLoadChart ────────────────────────────────────────────────────────

describe('DailyMuscleLoadChart — renders without crashing', () => {
  it('shows the empty state for a week with no training', async () => {
    render(<DailyMuscleLoadChart />)
    expect(await screen.findByText(/no workout data this week/i)).toBeInTheDocument()
  })

  it('stacks volume by muscle group for the current week', async () => {
    await seedSession('pronit', todayIso(), [
      { exerciseId: 'barbell-squat', name: 'Barbell Squat', muscle: 'legs', weight: 225, reps: 5 },
      { exerciseId: 'bench-press', name: 'Bench Press', muscle: 'chest', weight: 155, reps: 5 },
    ])

    const { container } = render(<DailyMuscleLoadChart />)
    // Waits on the legend rather than a heading: the chart no longer titles
    // itself, because the Card it now sits in does that instead.
    await screen.findByText(/^legs$/i)

    await waitFor(() => expect(container.querySelectorAll('rect').length).toBeGreaterThan(0))
    expect(screen.queryByText(/no workout data this week/i)).not.toBeInTheDocument()
  })

  it('ignores another profile’s training', async () => {
    await seedSession('aishwarya', todayIso(), [
      { exerciseId: 'hip-thrust-machine', name: 'Hip Thrust Machine', muscle: 'legs', weight: 135, reps: 12 },
    ])
    render(<DailyMuscleLoadChart />)
    expect(await screen.findByText(/no workout data this week/i)).toBeInTheDocument()
  })

  it('leaves last week’s training out of the window', async () => {
    const old = new Date()
    old.setDate(old.getDate() - 30)
    const oldIso = `${old.getFullYear()}-${String(old.getMonth() + 1).padStart(2, '0')}-${String(old.getDate()).padStart(2, '0')}`
    await seedSession('pronit', oldIso, [
      { exerciseId: 'barbell-squat', name: 'Barbell Squat', muscle: 'legs', weight: 225, reps: 5 },
    ])
    render(<DailyMuscleLoadChart />)
    expect(await screen.findByText(/no workout data this week/i)).toBeInTheDocument()
  })

  it('names every muscle group in the legend', async () => {
    await seedSession('pronit', todayIso(), [
      { exerciseId: 'barbell-squat', name: 'Barbell Squat', muscle: 'legs', weight: 225, reps: 5 },
    ])
    render(<DailyMuscleLoadChart />)
    // Same re-anchoring as above — the legend is the chart's own, the title is
    // the Card's.
    await screen.findByText(/^legs$/i)

    for (const muscle of ['legs', 'back', 'shoulders', 'arms', 'chest', 'core']) {
      expect(screen.getByText(muscle)).toBeInTheDocument()
    }
  })
})

/** The calculators start as rows. */
const openTool = (name: RegExp) => userEvent.click(screen.getByRole('button', { name }))

// ── FiveThreeOneCard ─────────────────────────────────────────────────────────

describe('FiveThreeOneCard — renders without crashing', () => {
  // The card links to the 5/3/1 guide, so it needs a router around it.
  const renderCard = () =>
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <FiveThreeOneCard />
      </MemoryRouter>
    )

  it('opens to a training max prompt when there is no plan to start from', async () => {
    renderCard()
    await openTool(/what-if/i)
    expect(screen.getByText(/enter a training max/i)).toBeInTheDocument()
  })

  it('shows the sets for the training max typed in, rounded to 5 lb', async () => {
    renderCard()
    await openTool(/what-if/i)
    await userEvent.type(screen.getByLabelText(/^training max$/i), '275')
    // 85% of 275 = 233.75 -> 235.
    const work = screen.getByRole('group', { name: 'Work sets' })
    expect(within(work).getByText('235 lb')).toBeInTheDocument()
  })

  it('changes the sets with the week', async () => {
    renderCard()
    await openTool(/what-if/i)
    await userEvent.type(screen.getByLabelText(/^training max$/i), '200')
    await userEvent.selectOptions(screen.getByLabelText('Wave week'), '3')
    const work = screen.getByRole('group', { name: 'Work sets' })
    expect(within(work).getByText('190 lb')).toBeInTheDocument()
  })
})

// ── Tools form controls ──────────────────────────────────────────────────────

describe('Tools fields — every control names itself', () => {
  const renderIn = (ui: ReactElement) =>
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        {ui}
      </MemoryRouter>
    )

  it('reaches every calculator input by its visible label', async () => {
    // The labels used to be unassociated markup, so none of these resolved.
    renderIn(<OneRmCard />)
    await openTool(/1-rep max/i)
    expect(screen.getByLabelText(/^weight$/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^reps$/i)).toBeInTheDocument()

    cleanup()
    renderIn(<WilksDotsCard />)
    await openTool(/wilks/i)
    expect(screen.getByLabelText(/^bodyweight$/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/total \(or single lift\)/i)).toBeInTheDocument()

    cleanup()
    renderIn(<FiveThreeOneCard />)
    await openTool(/what-if/i)
    expect(screen.getByLabelText('Lift')).toBeInTheDocument()
    expect(screen.getByLabelText(/^training max$/i)).toBeInTheDocument()
  })

  it('gives each field its own id, so labels cannot cross-wire', async () => {
    const { container } = renderIn(<WilksDotsCard />)
    await openTool(/wilks/i)
    const ids = Array.from(container.querySelectorAll('input')).map(i => i.id)
    expect(ids.every(Boolean)).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('types into the field its label points at', async () => {
    renderIn(<OneRmCard />)
    await openTool(/1-rep max/i)
    await userEvent.type(screen.getByLabelText(/^weight$/i), '225')
    expect(screen.getByLabelText(/^weight$/i)).toHaveValue(225)
    expect(screen.getByLabelText(/^reps$/i)).toHaveValue(null)
  })

  it('says which segment is selected, not just which is tinted', async () => {
    renderIn(<WilksDotsCard />)
    await openTool(/wilks/i)
    const group = screen.getByRole('group', { name: /coefficient set/i })
    expect(group).toBeInTheDocument()

    const male = screen.getByRole('button', { name: /^male coefficients$/i })
    const female = screen.getByRole('button', { name: /^female coefficients$/i })
    expect(male).toHaveAttribute('aria-pressed', 'true')
    expect(female).toHaveAttribute('aria-pressed', 'false')
  })

  it('moves the pressed state when a segment is chosen', async () => {
    renderIn(<WilksDotsCard />)
    await openTool(/wilks/i)
    await userEvent.click(screen.getByRole('button', { name: /^female coefficients$/i }))
    expect(screen.getByRole('button', { name: /^female coefficients$/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^male coefficients$/i })).toHaveAttribute('aria-pressed', 'false')
  })
})

// ── AmrapCard ────────────────────────────────────────────────────────────────

describe('AmrapCard — renders without crashing', () => {
  const advice: TmAdvice[] = [
    {
      exerciseId: 'barbell-squat',
      set: { exerciseId: 'barbell-squat', dateISO: '2026-09-02', weightLb: 300, reps: 5, muscle: 'legs' },
      e1rmLb: 350, impliedTmLb: 315, priorTmLb: 290,
      incrementLb: 10, nextTmLb: 325, verdict: 'advance',
      reason: 'This set supports a Training Max of 315 lb.',
    },
  ]

  it('shows the next training max and the set behind it', () => {
    render(<AmrapCard advice={advice} />)
    expect(screen.getByText(/325 lb/)).toBeInTheDocument()
    expect(screen.getByText(/300 lb × 5/)).toBeInTheDocument()
  })

  it('stays silent when nothing has been flagged as an AMRAP', () => {
    const { container } = render(<AmrapCard advice={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('mounts every verdict the library can produce', () => {
    for (const verdict of ['advance', 'hold', 'reset'] as const) {
      const { unmount } = render(<AmrapCard advice={[{ ...advice[0], verdict }]} />)
      expect(screen.getByText(/next training max/i)).toBeInTheDocument()
      unmount()
    }
  })

  it('says where the comparison came from rather than implying a stored max', () => {
    render(<AmrapCard advice={advice} />)
    expect(screen.getByText(/stores no training max/i)).toBeInTheDocument()
  })
})

// ── MuscleSets ─────────────────────────────────────────────────────────

describe('TrainingWeeks', () => {
  it('heads each column with the day under it', () => {
    const data = adherence([], '2026-09-05', 2)
    const { container } = render(<TrainingWeeks data={data} />)
    const heads = [...container.querySelectorAll('span.uppercase.text-center')].map(s => s.textContent)
    const days = data.weeks[0].days.map(d =>
      new Date(`${d.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' }))
    expect(heads).toEqual(days)
    expect(heads).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S'])
  })
})

describe('MuscleSets — renders without crashing', () => {
  it('mounts every band without emitting NaN geometry', () => {
    const readings = muscleReadings(
      [{
        date: todayIso(), dayLabel: 'Day 1', profileId: 'pronit',
        order: ['bench-press'],
        exercises: [{
          exerciseId: 'bench-press', status: 'complete', muscle: 'chest',
          sets: [set(185, 8), set(185, 8), set(185, 8)],
        }],
      }],
      todayIso()
    )
    const { container } = render(<MuscleSets readings={readings} />)

    expect(screen.getByText(/sets per muscle/i)).toBeInTheDocument()
    for (const value of numericAttributes(container)) {
      expect(value).not.toMatch(/NaN/)
    }
  })

  it('lists every tracked group, including ones with no sets this week', () => {
    render(<MuscleSets readings={muscleReadings([], todayIso())} />)
    for (const muscle of TRACKED_MUSCLES) {
      expect(screen.getByText(new RegExp(`^${muscle}$`, 'i'))).toBeInTheDocument()
    }
  })

  it('calls an untrained muscle none logged rather than in range', () => {
    // Core's minimum is zero, so a naive band check would approve of skipping it.
    render(<MuscleSets readings={muscleReadings([], todayIso())} />)
    expect(screen.getAllByText(/none logged/i).length).toBe(TRACKED_MUSCLES.length)
  })

  it('names each landmark as a reference rather than a target', () => {
    render(<MuscleSets readings={muscleReadings([], todayIso())} />)
    expect(screen.getByText(/coaching heuristics rather than measured/i)).toBeInTheDocument()
  })
})
