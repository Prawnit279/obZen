import { useState, useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, AlertTriangle, Zap } from 'lucide-react'
import { getProgram, EXERCISE_LIBRARY, toExerciseId, PULL_HEAVY_EXERCISES, FOREARM_LOAD_EXERCISES } from '@/data/obzen-program'
import type { ProgramExercise } from '@/data/obzen-program'
import { canonicalExerciseId } from '@/data/exercise-renames'
import { useProfileStore } from '@/store/useProfileStore'
import { belongsToProfile } from '@/lib/workoutSession'
import { suggestProgression } from '@/lib/progress'
import type { ProgressionSuggestion } from '@/lib/progress'
import { db } from '@/db/dexie'
import { isoWeekKey } from '@/lib/progress'
import { weekSlots, trainedDates } from '@/lib/trainingWeek'
import { WEEK_COMPLETE_DAYS } from '@/lib/progressTrends'
import type { DaySlot } from '@/lib/trainingWeek'
import { soreAreas, soreFor } from '@/lib/coach'
import { useIntakeStore } from '@/store/useIntakeStore'
import { useBlockStore } from '@/store/useBlockStore'
import { exerciseNameFor, LIBRARY_BY_ID } from '@/data/obzen-program'
import { useProfileSettingsStore } from '@/store/useProfileSettingsStore'
import type { DayLabel } from '@/db/dexie'
import { todayISO } from '@/lib/utils'
import { useWorkoutDayStore, selectDaySession, selectOrderedExercises } from '@/store/useWorkoutDayStore'
import type { ExerciseSessionState } from '@/db/dexie'
import { DaySummaryBar } from '@/components/modules/workout/DaySummaryBar'
import { SortableExerciseList } from '@/components/modules/workout/SortableExerciseList'
import { CircuitsCard } from '@/components/modules/workout/CircuitsCard'
import { AddExerciseSheet } from '@/components/modules/workout/AddExerciseSheet'
import { WorkoutHistory } from '@/components/modules/workout/WorkoutHistory'
import { SegmentedPill } from '@/components/ui/SegmentedPill'
import { StrengthTools } from '@/components/modules/workout/tools/StrengthTools'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------


/** Progress is its own top-level section, so Train does not repeat it here. */
type Tab = 'program' | 'history' | 'tools'

const ALL_DAYS: DayLabel[] = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6']

/**
 * exerciseId → ProgramExercise for the active profile's days, with the shared
 * library as a fallback so exercises added from the library or the other
 * profile's program still resolve a name/prescription.
 */
function buildProgramMap(profileId: string): Record<string, ProgramExercise> {
  const map: Record<string, ProgramExercise> = {}
  for (const ex of EXERCISE_LIBRARY) {
    map[toExerciseId(ex.name)] = ex
  }
  const program = getProgram(profileId)
  for (const day of Object.keys(program)) {
    for (const ex of program[day]?.exercises ?? []) {
      map[toExerciseId(ex.name)] = ex
    }
  }
  return map
}

// ---------------------------------------------------------------------------
// Rest day card
// ---------------------------------------------------------------------------

function RestDayCard() {
  return (
    <div
      className="rounded-[var(--r-control)] p-6 text-center space-y-2"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <div className="text-[length:var(--text-lg)]" style={{ color: 'var(--ink)' }}>Rest Day</div>
      <div className="text-[length:var(--text-md)]" style={{ color: 'var(--ink-dim)' }}>Light recovery only.</div>
      <div
        className="text-[length:var(--text-sm)] pl-3 text-left max-w-xs mx-auto mt-3"
        style={{ color: 'var(--ink-faint)', borderLeft: '1px solid var(--border-strong)' }}
      >
        Pitta: recovery is productive. Avoid the urge to overtrain.
      </div>
    </div>
  )
}


// ---------------------------------------------------------------------------
// Day view component
// ---------------------------------------------------------------------------

interface DayViewProps {
  dayLabel: DayLabel
  forearmFatigue: boolean
  lowReadiness: boolean
  /** The date being logged — today unless the user picked a past one. */
  sessionDate: string
}

function DayView({ dayLabel, forearmFatigue, lowReadiness, sessionDate }: DayViewProps) {
  const store = useWorkoutDayStore()
  const activeId = useProfileStore(s => s.activeId)
  const session = selectDaySession(store.sessions, dayLabel, sessionDate, activeId)
  const [showAddSheet, setShowAddSheet] = useState(false)

  // Load this profile's session for this day+date (reloads when any changes)
  useEffect(() => {
    store.loadSession(dayLabel, sessionDate)
  }, [dayLabel, activeId, sessionDate]) // eslint-disable-line react-hooks/exhaustive-deps

  const block = useBlockStore(s => s.block)
  const bbb = (block?.bbb ?? []).filter(d => d.date === sessionDate)
  const bbbNotInDay = bbb.filter(d => !session?.exercises.some(e => e.exerciseId === d.exerciseId))

  const program = getProgram(activeId)[dayLabel]
  const programMap = useMemo(() => buildProgramMap(activeId), [activeId])

  const answers = useIntakeStore(s => s.answers)

  // Add-load suggestions come from this profile's own logged history, and are
  // held back on anything that loads a sore area.
  const allSessions = useLiveQuery(() => db.workoutDaySessions.toArray(), []) ?? []
  const progressions = useMemo(() => {
    const mine = allSessions.filter(s => belongsToProfile(s, activeId) && s.date < sessionDate)
    const out: Record<string, ProgressionSuggestion> = {}
    const sore = soreAreas(answers)
    for (const ex of session?.exercises ?? []) {
      if (soreFor(ex.exerciseId, sore).length > 0) continue
      const prog = programMap[ex.exerciseId]
      const s = suggestProgression(mine, ex.exerciseId, prog?.reps, prog?.muscle)
      if (s) out[ex.exerciseId] = s
    }
    return out
  }, [allSessions, activeId, sessionDate, session, programMap, answers])

  // Derive ordered exercises
  const orderedExercises = useMemo(() => {
    if (!session) return []
    return selectOrderedExercises(session)
  }, [session])

  // Forearm/pull warning for the day
  const hasFlaggedExercises = forearmFatigue && orderedExercises.some(ex => {
    const prog = programMap[ex.exerciseId]
    return prog && (PULL_HEAVY_EXERCISES.includes(prog.name) || FOREARM_LOAD_EXERCISES.includes(prog.name))
  })

  if (!session) {
    return (
      <div className="flex items-center justify-center py-12">
        <span className="text-[length:var(--text-sm)] uppercase tracking-widest" style={{ color: 'var(--ink-faint)' }}>
          Loading...
        </span>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Day summary bar */}
      <DaySummaryBar
        dayLabel={dayLabel}
        focus={session.focus ?? program.focus}
        exercises={session.exercises}
      />

      {/* Readiness warnings */}
      {lowReadiness && (
        <div
          className="flex items-start gap-2 p-3 rounded-[var(--r-control)]"
          style={{ border: '1px solid rgba(127,29,29,0.4)' }}
        >
          <AlertTriangle size={14} style={{ color: 'var(--red)', marginTop: 1 }} className="shrink-0" />
          <span className="text-[length:var(--text-sm)]" style={{ color: 'var(--ink-dim)' }}>
            Low readiness — consider reducing volume or choosing a rest day.
          </span>
        </div>
      )}
      {hasFlaggedExercises && (
        <div
          className="flex items-start gap-2 p-3 rounded-[var(--r-control)]"
          style={{ border: '1px solid rgba(161,98,7,0.4)' }}
        >
          <Zap size={14} style={{ color: '#ca8a04', marginTop: 1 }} className="shrink-0" />
          <span className="text-[length:var(--text-sm)]" style={{ color: 'var(--ink-dim)' }}>
            Forearm fatigue active — pull-heavy exercises flagged.
          </span>
        </div>
      )}

      {/* Empty state — load a template or build the day manually */}
      {orderedExercises.length === 0 && (
        <div
          className="text-center space-y-3"
          style={{
            padding: 20, borderRadius: 'var(--r-card)',
            background: 'var(--card)', border: '1px dashed var(--hairline)',
          }}
        >
          <p style={{ fontSize: 'var(--text-lg)', color: 'var(--ink-dim)' }}>
            No exercises yet — load the {dayLabel} template as a starting point, or add your own below.
          </p>
          {/* The one primary action on this screen, so it takes the primary fill. */}
          <button
            onClick={() => store.loadTemplate(dayLabel, sessionDate)}
            className="w-full transition-transform active:scale-[0.98]"
            style={{
              padding: '15px 0', border: 'none', cursor: 'pointer', borderRadius: 16,
              background: 'var(--primary-fill)',
              boxShadow: 'var(--primary-shadow)',
              fontSize: 'var(--text-lg)', fontWeight: 700, letterSpacing: '0.02em', color: 'var(--on-primary)',
            }}
          >
            Load {dayLabel} · {program.focus}
          </button>
        </div>
      )}

      {/* Sortable exercise list */}
      {orderedExercises.length > 0 && (
        <SortableExerciseList
          session={session}
          exercises={orderedExercises}
          programMap={programMap}
          forearmFatigue={forearmFatigue}
          dayLabel={dayLabel}
          onReorder={newOrder => store.reorderExercises(dayLabel, newOrder, sessionDate)}
          onStatusChange={(exerciseId, status) => store.updateExerciseStatus(dayLabel, exerciseId, status, sessionDate)}
          onAddSet={(exerciseId, set) => store.addLoggedSet(dayLabel, exerciseId, set, sessionDate)}
          onUpdateSet={(exerciseId, index, set) => store.updateLoggedSet(dayLabel, exerciseId, index, set, sessionDate)}
          onRemoveSet={(exerciseId, index) => store.removeLoggedSet(dayLabel, exerciseId, index, sessionDate)}
          onRemoveExercise={exerciseId => store.removeExercise(dayLabel, exerciseId, sessionDate)}
          onSwapExercise={(exerciseId, toName) => store.swapExercise(dayLabel, exerciseId, toName, sessionDate)}
          progressions={progressions}
          bbb={bbb}
        />
      )}

      {/* Boring But Big on a lift this day does not hold. Offered once the day
          has something in it, so it does not take the template's place. */}
      {orderedExercises.length > 0 && bbbNotInDay.map(d => (
        <button
          key={d.exerciseId}
          onClick={() => store.addExercise(dayLabel, {
            exerciseId: d.exerciseId,
            name: exerciseNameFor(d.exerciseId),
            muscle: LIBRARY_BY_ID[d.exerciseId]?.muscle,
            status: 'pending',
            sets: [],
            addedFrom: 'library',
          }, sessionDate)}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[var(--r-control)] text-[length:var(--text-md)] transition-opacity hover:opacity-70"
          style={{ border: '1px solid rgb(var(--accent-soft-rgb) / 0.45)', color: 'var(--ink-2)' }}
        >
          <Plus size={14} />
          Add {exerciseNameFor(d.exerciseId)} for Boring But Big
        </button>
      ))}

      {/* Circuits, built from what is already in the day. */}
      <CircuitsCard
        session={session}
        onCreate={(name, rounds, exerciseIds) => store.createCircuit(
          dayLabel,
          { id: `c-${Date.now().toString(36)}`, name, rounds },
          exerciseIds,
          sessionDate
        )}
        onDrop={id => store.dropCircuit(dayLabel, id, sessionDate)}
        onRounds={(id, rounds) => store.changeCircuitRounds(dayLabel, id, rounds, sessionDate)}
        onPullOut={exerciseId => store.pullFromCircuit(dayLabel, exerciseId, sessionDate)}
      />

      {/* Add Exercise button */}
      <button
        onClick={() => setShowAddSheet(true)}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[var(--r-control)] text-[length:var(--text-md)] uppercase tracking-widest transition-opacity hover:opacity-70"
        style={{ border: '1px dashed var(--border)', color: 'var(--ink-dim)' }}
      >
        <Plus size={14} />
        Add Exercise
      </button>

      {/* Complete workout */}
      {orderedExercises.length > 0 && (
        session.completedAt ? (
          <div className="flex flex-col" style={{ gap: 10 }}>
            <div
              className="text-center text-[length:var(--text-base)] uppercase tracking-widest py-2.5 rounded-[var(--r-control)]"
              style={{ color: 'var(--complete-text)', border: '1px solid var(--complete-border)', background: 'var(--complete-bg)' }}
            >
              ✓ Workout Complete
            </div>
          </div>
        ) : (
          <div className="flex flex-col" style={{ gap: 10 }}>
            <button
              onClick={() => store.completeSession(dayLabel, sessionDate)}
              className="w-full py-3 rounded-[var(--r-control)] text-[length:var(--text-base)] uppercase tracking-widest transition-opacity hover:opacity-80"
              style={{ border: '1px solid var(--complete-border)', color: 'var(--complete-text)' }}
            >
              Complete Workout
            </button>
          </div>
        )
      )}

      {/* Add exercise sheet */}
      {showAddSheet && (
        <AddExerciseSheet
          currentDay={dayLabel}
          existingIds={session.exercises.map(e =>
            // Canonical, because the picker compares these against the slug of a
            // current catalog name. A set logged before a rename still carries
            // the old id, which would miss — and the picker would offer a
            // movement already in the session, splitting the lift across two ids.
            canonicalExerciseId(e.exerciseId)
          )}
          onAdd={(ex: ExerciseSessionState) => store.addExercise(dayLabel, ex, sessionDate)}
          onClose={() => setShowAddSheet(false)}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

const TABS: Tab[] = ['program', 'history', 'tools']

export default function Workout() {
  // Read on each render, not once per load: an app left open overnight would
  // otherwise go on logging to yesterday.
  const today = todayISO()
  // "Edit sets for this day" in a past session links here with the date and day,
  // so editing a finished workout lands on the right session.
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const linkedDate = searchParams.get('date')
  const linkedDay = searchParams.get('day') as DayLabel | null

  /**
   * The open tab lives in the URL, not in component state.
   *
   * Opening a logged day pushes /workout/session/:id, and coming back from it
   * returns to /workout. When the tab was local state that meant landing on
   * Program every time, however you got here — the back button looked broken
   * while doing exactly what it was asked. In the URL, the tab comes back with
   * the history entry, and a particular tab can be linked to.
   */
  const tabParam = searchParams.get('tab') as Tab | null
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'program'

  const setTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams)
    // Program is the default, so it stays out of the URL rather than making
    // every visit to Train carry a query string.
    if (next === 'program') params.delete('tab')
    else params.set('tab', next)
    setSearchParams(params, { replace: true })
  }

  const [selectedDay, setSelectedDay] = useState<DayLabel | 'Rest'>(
    linkedDay && ALL_DAYS.includes(linkedDay) ? linkedDay : 'Day 1'
  )
  // Which date is being logged — today unless the user backdates a session.
  const [sessionDate, setSessionDate] = useState<string>(linkedDate ?? today)
  const activeProfileId = useProfileStore(s => s.activeId)
  const trainingDays = useProfileSettingsStore(s => s.trainingDays)

  // This week's sessions, so the day slots can never be fewer than the days
  // actually trained.
  const thisWeek = useLiveQuery(
    () => db.workoutDaySessions
      .filter(s => belongsToProfile(s, activeProfileId) && isoWeekKey(s.date) === isoWeekKey(today))
      .toArray(),
    [activeProfileId, today]
  )
  const slots = weekSlots(thisWeek ?? [], isoWeekKey(today), trainingDays, today)

  /**
   * What tapping a slot does. It never changes the date being logged: only the
   * date box does that. A tab that moved it meant looking back at Monday and
   * then logging today's sets to Monday.
   *
   * So a session trained on another day opens on its own page, which has its
   * own way into editing. An untrained slot is the week's next day on whichever
   * date is set, and all of them are the *same* one, because a date can only be
   * one training day however far down the list it is tapped.
   */
  const openSlot = (slot: DaySlot) => {
    if (slot.session && slot.session.date !== sessionDate) {
      navigate(`/workout/session/${slot.session.id}`)
      return
    }
    const next = Math.min(slots.filter(x => x.session).length + 1, ALL_DAYS.length)
    setSelectedDay(slot.session?.dayLabel ?? `Day ${next}` as DayLabel)
  }

  const holds = (slot: DaySlot) =>
    slot.session?.dayLabel === selectedDay && slot.session.date === sessionDate
  const nextSlot = slots.find(x => !x.session)
  const isOpen = (slot: DaySlot) =>
    holds(slot) || (slot === nextSlot && selectedDay !== 'Rest' && !slots.some(holds))

  const todayCheckIn = useLiveQuery(
    () => db.checkIns.where('date').equals(today).first(),
    [today]
  )
  const forearmFatigue = todayCheckIn?.forearmFatigue ?? false
  const lowEnergy = (todayCheckIn?.energy ?? 5) <= 2
  const highSoreness = todayCheckIn?.soreness === 'high'
  const lowReadiness = lowEnergy || highSoreness

  // The same count the week card and Home show, by the same rule. This used to
  // be a rolling seven days gated on `completedAt`, which disagreed with both:
  // a calendar week is what a week target is counted in, and a day that holds
  // logged sets is trained whether or not the session was ever tapped
  // complete — 45 of 111 real days carry that stamp.
  const weekSessions = useLiveQuery(
    async () => {
      const all = await db.workoutDaySessions.toArray()
      return trainedDates(all.filter(s => belongsToProfile(s, activeProfileId)), isoWeekKey(today)).length
    },
    [activeProfileId, today]
  )

  return (
    <div className="page-container space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pt-2 gap-2">
        <div className="min-w-0">
          <div
            className="uppercase"
            style={{ fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.12em', color: 'var(--ink-dim)' }}
          >
            Obzen Program
          </div>
          <h1 style={{ fontSize: 'var(--text-6xl)', fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--ink)' }}>
            Workout
          </h1>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', fontVariantNumeric: 'tabular-nums' }}>
            {weekSessions ?? 0}/{WEEK_COMPLETE_DAYS} this week
          </div>
        </div>
      </div>

      {/* Tabs */}
      <SegmentedPill
        label="Train section"
        value={tab}
        onChange={setTab}
        grow
        options={[
          { value: 'program' as Tab, label: 'Program' },
          { value: 'history' as Tab, label: 'History' },
          { value: 'tools' as Tab, label: 'Tools' },
        ]}
      />

      {tab === 'history' && <WorkoutHistory />}

      {tab === 'tools' && <StrengthTools />}

      {tab === 'program' && (
        <>
          {/* Day selector */}
          <div className="flex gap-2">
            {slots.map(slot => {
              const open = isOpen(slot)
              return (
              <button
                key={slot.day}
                onClick={() => openSlot(slot)}
                aria-pressed={open}
                aria-label={`Day ${slot.day}${slot.session ? ', trained' : ', not yet trained'}`}
                className="flex-1 uppercase transition-colors"
                style={{
                  padding: '10px 0',
                  borderRadius: 'var(--r-control)',
                  fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.08em',
                  border: `1px solid ${open ? 'rgb(var(--accent-soft-rgb) / 0.45)' : 'var(--hairline)'}`,
                  background: open ? 'rgb(var(--accent-rgb) / 0.14)' : 'transparent',
                  // A trained slot reads at full strength; one still to come is
                  // dimmed, so the week's shape is legible without tapping it.
                  color: open ? 'var(--ink)' : slot.session ? 'var(--ink-dim)' : 'var(--ink-ghost)',
                }}
              >
                Day {slot.day}
              </button>
              )
            })}
            <button
              onClick={() => setSelectedDay('Rest')}
              aria-pressed={selectedDay === 'Rest'}
              className="uppercase transition-colors"
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--r-control)',
                fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.08em',
                border: `1px solid ${selectedDay === 'Rest' ? 'rgb(var(--accent-soft-rgb) / 0.45)' : 'var(--hairline)'}`,
                background: selectedDay === 'Rest' ? 'rgb(var(--accent-rgb) / 0.14)' : 'transparent',
                color: selectedDay === 'Rest' ? 'var(--ink)' : 'var(--ink-faint)',
              }}
            >
              Rest
            </button>
          </div>

          {/* Session date — defaults to today; pick a past date to log a
              workout you forgot to enter at the gym. */}
          {selectedDay !== 'Rest' && (
            <div
              className="flex items-center justify-between gap-3"
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--r-inset)',
                background: 'var(--card)',
                // A past date is a deliberate, easy-to-miss state — the accent
                // border is what makes it obvious the log is not for today.
                border: `1px solid ${sessionDate === today ? 'var(--hairline)' : 'rgb(var(--accent-soft-rgb) / 0.45)'}`,
              }}
            >
              <label
                htmlFor="session-date"
                className="uppercase shrink-0"
                style={{ fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.12em', color: 'var(--ink-dim)' }}
              >
                {sessionDate === today ? 'Logging today' : 'Logging past date'}
              </label>
              <div className="flex items-center gap-2">
                {sessionDate !== today && (
                  <button
                    onClick={() => setSessionDate(today)}
                    className="uppercase transition-opacity hover:opacity-70"
                    style={{ fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.08em', color: 'var(--violet-100)' }}
                  >
                    Today
                  </button>
                )}
                <input
                  id="session-date"
                  type="date"
                  value={sessionDate}
                  max={today}
                  onChange={e => setSessionDate(e.target.value || today)}
                  className="bg-transparent focus:outline-none"
                  style={{
                    padding: '5px 8px', borderRadius: 'var(--r-control)',
                    fontSize: 'var(--text-base)', border: '1px solid var(--hairline)', color: 'var(--ink-2)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Day content */}
          {selectedDay === 'Rest' ? (
            <RestDayCard />
          ) : (
            <DayView
              dayLabel={selectedDay}
              forearmFatigue={forearmFatigue}
              lowReadiness={lowReadiness}
              sessionDate={sessionDate}
            />
          )}
        </>
      )}
    </div>
  )
}
