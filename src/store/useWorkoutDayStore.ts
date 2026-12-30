import { create } from 'zustand'
import { db } from '@/db/dexie'
import type { WorkoutDaySession, ExerciseSessionState, LoggedSet, DayLabel, Circuit } from '@/db/dexie'
import { todayISO } from '@/lib/utils'
import { getProgram, formatTarget, toExerciseId, exerciseNameFor, LIBRARY_BY_ID } from '@/data/obzen-program'
import {
  addCircuit, removeCircuit, setCircuitRounds, removeFromCircuit, emptyCircuitIds,
} from '@/lib/circuits'
import { useProfileStore } from '@/store/useProfileStore'
import { sessionProfile, sessionHasActivity } from '@/lib/workoutSession'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** The profile whose program/history is currently active. */
function activeProfile(): string {
  return useProfileStore.getState().activeId
}

/** Build session-state rows from a day template (name/muscle/target persisted). */
function buildTemplateExercises(
  dayLabel: DayLabel,
  profileId: string
): ExerciseSessionState[] {
  const program = getProgram(profileId)[dayLabel]
  if (!program) return []
  return program.exercises.map(ex => ({
    exerciseId: toExerciseId(ex.name),
    name: ex.name,
    muscle: ex.muscle,
    target: formatTarget(ex),
    cue: ex.cue,
    coached: ex.coached,
    status: 'pending' as const,
    sets: [],
    addedFrom: dayLabel,
  }))
}

// ---------------------------------------------------------------------------
// Store state / actions
// ---------------------------------------------------------------------------

interface WorkoutDayState {
  // sessions keyed by `${dayLabel}::${date}`
  sessions: Record<string, WorkoutDaySession>
  loading: boolean

  loadSession: (dayLabel: DayLabel, date?: string) => Promise<void>
  loadTemplate: (dayLabel: DayLabel, date?: string) => Promise<void>
  /** Home's Start session: the day's template, plus the lift when the day lacks it. */
  startSession: (dayLabel: DayLabel, liftId: string | null, date?: string) => Promise<void>
  completeSession: (dayLabel: DayLabel, date?: string) => Promise<void>
  updateExerciseStatus: (dayLabel: DayLabel, exerciseId: string, status: ExerciseSessionState['status'], date?: string) => Promise<void>
  addLoggedSet: (dayLabel: DayLabel, exerciseId: string, set: LoggedSet, date?: string) => Promise<void>
  updateLoggedSet: (dayLabel: DayLabel, exerciseId: string, setIndex: number, set: LoggedSet, date?: string) => Promise<void>
  removeLoggedSet: (dayLabel: DayLabel, exerciseId: string, setIndex: number, date?: string) => Promise<void>
  reorderExercises: (dayLabel: DayLabel, newOrder: string[], date?: string) => Promise<void>
  addExercise: (dayLabel: DayLabel, exercise: ExerciseSessionState, date?: string) => Promise<void>
  removeExercise: (dayLabel: DayLabel, exerciseId: string, date?: string) => Promise<void>
  swapExercise: (dayLabel: DayLabel, exerciseId: string, toName: string, date?: string) => Promise<void>
  setExerciseNote: (dayLabel: DayLabel, exerciseId: string, note: string, date?: string) => Promise<void>
  /** Groups exercises already in the session into a circuit. */
  createCircuit: (dayLabel: DayLabel, circuit: Circuit, exerciseIds: string[], date?: string) => Promise<void>
  /** Ungroups a circuit. The exercises and their sets stay in the session. */
  dropCircuit: (dayLabel: DayLabel, circuitId: string, date?: string) => Promise<void>
  changeCircuitRounds: (dayLabel: DayLabel, circuitId: string, rounds: number, date?: string) => Promise<void>
  pullFromCircuit: (dayLabel: DayLabel, exerciseId: string, date?: string) => Promise<void>
  updateExerciseUnit: (dayLabel: DayLabel, exerciseId: string, unit: 'lbs' | 'kg', date?: string) => Promise<void>
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useWorkoutDayStore = create<WorkoutDayState>((set, get) => {
  // Guards the first insert per key so a brand-new day is created exactly once,
  // even if several mutations fire before the add resolves.
  const pendingCreate: Record<string, Promise<number>> = {}

  /**
   * Persist the current in-memory session for `key`. On the first write it
   * inserts the row (guarded) and patches the store with the new id; afterwards
   * it upserts the full session. Placeholder sessions never call this, so simply
   * opening or tabbing a day no longer writes anything.
   */
  async function persist(key: string): Promise<void> {
    const session = get().sessions[key]
    if (!session) return

    if (session.id != null) {
      await db.workoutDaySessions.put(session)
      return
    }

    // Never create a row for a day that was never trained. "Holds no
    // exercises" was too weak a test: swapping a movement, adding one, or
    // writing a note all left six untouched template entries behind, and a
    // row with them in it. That is the same phantom day that loading a
    // template used to leave — 55 of them in eight months — and every
    // consumer already filters these out through `sessionHasActivity`, so
    // they were storage and nothing more.
    //
    // The same test on both sides now: a day is real once a set is logged or
    // the session is marked complete. Until then the plan lives in memory,
    // and the first logged set persists all of it, swaps and notes included.
    // Rows that already exist keep saving above, so clearing the last set
    // still writes.
    if (!sessionHasActivity(session)) return

    // Guard only concurrent inserts for the *current* in-flight session. The
    // entry is always cleared once settled, so a later session for the same key
    // (new day, profile switch, or after a DB reset) inserts its own row rather
    // than reusing — and overwriting — an earlier row's id.
    if (!pendingCreate[key]) {
      pendingCreate[key] = db.workoutDaySessions
        .add(session)
        .then(newId => {
          set(s => {
            const cur = s.sessions[key]
            return cur ? { sessions: { ...s.sessions, [key]: { ...cur, id: newId as number } } } : {}
          })
          return newId as number
        })
        .finally(() => { delete pendingCreate[key] })
    }

    const id = await pendingCreate[key]
    // Write the freshest state (any mutations that landed during the insert).
    const latest = get().sessions[key]
    if (latest) await db.workoutDaySessions.put({ ...latest, id })
  }

  /** Apply an immutable update to a session and persist it. */
  async function mutate(
    key: string,
    updater: (session: WorkoutDaySession) => WorkoutDaySession
  ): Promise<void> {
    const session = get().sessions[key]
    if (!session) return
    set(s => ({ sessions: { ...s.sessions, [key]: updater(session) } }))
    await persist(key)
  }

  return {
    sessions: {},
    loading: false,

    loadSession: async (dayLabel, date = todayISO()) => {
      const profileId = activeProfile()
      const key = `${profileId}::${dayLabel}::${date}`
      if (get().sessions[key]) return // already loaded

      set({ loading: true })
      try {
        const existing = await db.workoutDaySessions
          .where('date').equals(date)
          .filter(s => s.dayLabel === dayLabel && sessionProfile(s) === profileId)
          .first()

        if (existing) {
          set(s => ({ sessions: { ...s.sessions, [key]: existing }, loading: false }))
        } else {
          // In-memory only — nothing is written until the user logs something.
          const newSession: WorkoutDaySession = { date, dayLabel, profileId, exercises: [], order: [] }
          set(s => ({ sessions: { ...s.sessions, [key]: newSession }, loading: false }))
        }
      } catch {
        set({ loading: false })
      }
    },

    // Load a day template as a starting point. Non-destructive: appends any
    // template exercise not already present and stamps the focus label.
    loadTemplate: async (dayLabel, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      const session = get().sessions[key]
      if (!session) return

      const profileId = activeProfile()
      const existingIds = new Set(session.exercises.map(e => e.exerciseId))
      const additions = buildTemplateExercises(dayLabel, profileId).filter(e => !existingIds.has(e.exerciseId))
      if (additions.length === 0 && session.focus) return

      // In memory only, the same discipline `loadSession` keeps above. A plan
      // put on screen and then not trained is not a session, and should leave
      // nothing behind: eight months of real use left 55 phantom days this
      // way, each holding a full untouched template. The first logged set
      // persists the whole day through `mutate`, this list included, so a day
      // that is actually trained still saves everything it was offered.
      set(st => ({
        sessions: {
          ...st.sessions,
          [key]: {
            ...session,
            exercises: [...session.exercises, ...additions],
            order: [...session.order, ...additions.map(e => e.exerciseId)],
            focus: session.focus ?? getProgram(profileId)[dayLabel]?.focus,
          },
        },
      }))
    },

    // A day with something logged is under way, so it is left as it stands: the
    // lift Home shows moves on once a top set is made. In memory only, for the
    // reason `loadTemplate` gives.
    startSession: async (dayLabel, liftId, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      const session = get().sessions[key]
      if (!session || sessionHasActivity(session)) return

      // The plan stamps a focus. Anything added before it was loaded does not.
      if (!session.focus) await get().loadTemplate(dayLabel, date)
      if (!liftId) return
      set(st => {
        const day = st.sessions[key]
        if (!day || day.order.includes(liftId)) return {}
        const lift: ExerciseSessionState = {
          exerciseId: liftId, name: exerciseNameFor(liftId), muscle: LIBRARY_BY_ID[liftId]?.muscle,
          status: 'pending', sets: [], addedFrom: 'library',
        }
        return {
          sessions: {
            ...st.sessions,
            [key]: { ...day, exercises: [lift, ...day.exercises], order: [liftId, ...day.order] },
          },
        }
      })
    },

    // Mark the day's workout complete (stamps completedAt for history/streaks).
    completeSession: async (dayLabel, date = todayISO()) => {
      const profileId = activeProfile()
      const key = `${profileId}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        completedAt: new Date().toISOString(),
        focus: s.focus ?? getProgram(profileId)[dayLabel]?.focus,
      }))
    },

    updateExerciseStatus: async (dayLabel, exerciseId, status, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        exercises: s.exercises.map(e => e.exerciseId === exerciseId ? { ...e, status } : e),
      }))
    },

    addLoggedSet: async (dayLabel, exerciseId, loggedSet, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        exercises: s.exercises.map(e =>
          e.exerciseId === exerciseId ? { ...e, sets: [...e.sets, loggedSet] } : e
        ),
      }))
    },

    updateLoggedSet: async (dayLabel, exerciseId, setIndex, loggedSet, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        exercises: s.exercises.map(e => {
          if (e.exerciseId !== exerciseId) return e
          return { ...e, sets: e.sets.map((set, i) => i === setIndex ? loggedSet : set) }
        }),
      }))
    },

    removeLoggedSet: async (dayLabel, exerciseId, setIndex, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        exercises: s.exercises.map(e => {
          if (e.exerciseId !== exerciseId) return e
          const sets = e.sets.filter((_, i) => i !== setIndex).map((set, i) => ({ ...set, setNumber: i + 1 }))
          return { ...e, sets }
        }),
      }))
    },

    reorderExercises: async (dayLabel, newOrder, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({ ...s, order: newOrder }))
    },

    addExercise: async (dayLabel, exercise, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        exercises: [...s.exercises, exercise],
        order: [...s.order, exercise.exerciseId],
      }))
    },

    // Drop an exercise from the day entirely (added by mistake). Any sets
    // logged against it go with it — the UI confirms before calling this.
    removeExercise: async (dayLabel, exerciseId, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        exercises: s.exercises.filter(e => e.exerciseId !== exerciseId),
        order: s.order.filter(id => id !== exerciseId),
      }))
    },

    // Replace a movement with one of its listed alternatives, in place. Any
    // sets already logged stay with the old exercise's slot being replaced —
    // swapping is meant for before you start, not mid-exercise.
    swapExercise: async (dayLabel, exerciseId, toName, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      const newId = toExerciseId(toName)
      const entry = LIBRARY_BY_ID[newId]

      await mutate(key, s => {
        if (s.exercises.some(e => e.exerciseId === newId)) return s // already there
        const replacement: ExerciseSessionState = {
          exerciseId: newId,
          name: toName,
          muscle: entry?.muscle,
          target: entry ? formatTarget(entry) : undefined,
          status: 'pending',
          sets: [],
          addedFrom: 'library',
        }
        return {
          ...s,
          exercises: s.exercises.map(e => (e.exerciseId === exerciseId ? replacement : e)),
          order: s.order.map(id => (id === exerciseId ? newId : id)),
        }
      })
    },

    createCircuit: async (dayLabel, circuit, exerciseIds, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, sess => addCircuit(sess, circuit, exerciseIds))
    },

    dropCircuit: async (dayLabel, circuitId, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, sess => removeCircuit(sess, circuitId))
    },

    changeCircuitRounds: async (dayLabel, circuitId, rounds, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, sess => setCircuitRounds(sess, circuitId, rounds))
    },

    pullFromCircuit: async (dayLabel, exerciseId, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      // Sweeping any circuit this empties, so none is left as a heading with
      // nothing under it.
      await mutate(key, sess => {
        const without = removeFromCircuit(sess, exerciseId)
        return emptyCircuitIds(without).reduce(removeCircuit, without)
      })
    },

    setExerciseNote: async (dayLabel, exerciseId, note, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        exercises: s.exercises.map(e => e.exerciseId === exerciseId ? { ...e, note } : e),
      }))
    },

    updateExerciseUnit: async (dayLabel, exerciseId, unit, date = todayISO()) => {
      const key = `${activeProfile()}::${dayLabel}::${date}`
      await mutate(key, s => ({
        ...s,
        exercises: s.exercises.map(e => {
          if (e.exerciseId !== exerciseId) return e
          return { ...e, sets: e.sets.map(set => ({ ...set, unit })) }
        }),
      }))
    },
  }
})

// ---------------------------------------------------------------------------
// Selector helpers
// ---------------------------------------------------------------------------

export function selectDaySession(
  sessions: Record<string, WorkoutDaySession>,
  dayLabel: DayLabel,
  date = todayISO(),
  profileId = useProfileStore.getState().activeId
): WorkoutDaySession | undefined {
  return sessions[`${profileId}::${dayLabel}::${date}`]
}

export function selectOrderedExercises(session: WorkoutDaySession): ExerciseSessionState[] {
  const map = Object.fromEntries(session.exercises.map(e => [e.exerciseId, e]))
  return session.order.map(id => map[id]).filter(Boolean)
}
