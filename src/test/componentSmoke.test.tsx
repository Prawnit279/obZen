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
import { render, screen, cleanup, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import userEvent from '@testing-library/user-event'
import { db } from '@/db/dexie'
import type { LoggedSet } from '@/db/dexie'
import { useProfileStore } from '@/store/useProfileStore'
import { MuscleFigure } from '@/components/modules/workout/MuscleFigure'
import { ExerciseDetailSheet } from '@/components/modules/workout/ExerciseDetailSheet'
import { ProgressOverloadChart } from '@/components/modules/workout/progress/ProgressOverloadChart'
import { DailyMuscleLoadChart } from '@/components/modules/workout/progress/DailyMuscleLoadChart'
import { FiveThreeOneCard } from '@/components/modules/workout/tools/FiveThreeOneCard'
import { OneRmCard } from '@/components/modules/workout/tools/OneRmCard'
import { WilksDotsCard } from '@/components/modules/workout/tools/WilksDotsCard'
import { MUSCLE_LABEL } from '@/data/exercise-guides'
import type { MuscleId } from '@/data/exercise-guides'
import { PROFILES } from '@/config/profiles'
import { AmrapCard } from '@/components/modules/workout/progress/AmrapCard'
import { MuscleSets } from '@/components/modules/workout/progress/MuscleVolumeCard'
import type { TmAdvice } from '@/lib/amrap'
import { TrainingWeeks } from '@/components/modules/workout/progress/AdherenceCard'
import { adherence } from '@/lib/progressTrends'
import { muscleReadings, TRACKED_MUSCLES } from '@/lib/muscleVolume'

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

// ── MuscleFigure ─────────────────────────────────────────────────────────────

describe('MuscleFigure — renders without crashing', () => {
  const ALL_MUSCLES = Object.keys(MUSCLE_LABEL) as MuscleId[]

  it('draws both the front and the back view', () => {
    render(<MuscleFigure primary={['glutes']} secondary={['hamstrings']} />)
    expect(screen.getByRole('img', { name: /front view of the muscles worked/i })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /back view of the muscles worked/i })).toBeInTheDocument()
  })

  it('mounts with no muscles highlighted', () => {
    const { container } = render(<MuscleFigure primary={[]} />)
    expect(container.querySelectorAll('svg').length).toBe(2)
  })

  it('shades every muscle the guides can name', () => {
    // Each MuscleId has to reach a drawn shape on one of the two figures,
    // otherwise a guide can list a muscle the diagram never highlights.
    const unshaded: MuscleId[] = []
    for (const id of ALL_MUSCLES) {
      const { container, unmount } = render(<MuscleFigure primary={[id]} />)
      if (!container.innerHTML.includes('var(--muscle-primary)')) unshaded.push(id)
      unmount()
    }
    expect(unshaded).toEqual([])
  })

  it('distinguishes primary movers from assisting muscles', () => {
    const { container } = render(<MuscleFigure primary={['chest']} secondary={['triceps']} />)
    expect(container.innerHTML).toContain('var(--muscle-primary)')
    expect(container.innerHTML).toContain('var(--muscle-secondary)')
  })

  it('takes every colour from a CSS variable', () => {
    const { container } = render(<MuscleFigure primary={['quads']} secondary={['glutes']} />)
    const colours = Array.from(container.querySelectorAll('svg *')).flatMap(el =>
      ['fill', 'stroke'].map(a => el.getAttribute(a)).filter((v): v is string => !!v && v !== 'none')
    )
    expect(colours.length).toBeGreaterThan(0)
    expect(colours.filter(c => !c.startsWith('var(--'))).toEqual([])
  })
})

// ── ExerciseDetailSheet ──────────────────────────────────────────────────────

describe('ExerciseDetailSheet — renders without crashing', () => {
  it('shows its muscles and its steps, and no stick figure', () => {
    render(
      <ExerciseDetailSheet
        exerciseId="deadlift" name="Deadlift" muscle="legs" target="4 × 5"
        onClose={() => {}}
      />
    )
    expect(screen.getByRole('heading', { name: 'Deadlift' })).toBeInTheDocument()
    expect(screen.getByText('4 × 5')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /animated demonstration/i })).toBeNull()
    expect(screen.getByRole('img', { name: /front view of the muscles worked/i })).toBeInTheDocument()
    expect(screen.getByText(/how to perform it/i)).toBeInTheDocument()
    expect(screen.getByText(/setting up/i)).toBeInTheDocument()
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
