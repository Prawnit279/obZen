import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Sheet } from '@/components/ui/Sheet'
import { Search, Plus, ChevronDown } from 'lucide-react'
import { getProgram, EXERCISE_LIBRARY, formatTarget, libraryFor, toExerciseId } from '@/data/obzen-program'
import { groupByFamily } from '@/data/exercise-families'
import { useProfileStore } from '@/store/useProfileStore'
import type { MuscleGroup, LibraryExercise } from '@/data/obzen-program'
import type { FamilyId } from '@/data/exercise-families'
import { db } from '@/db/dexie'
import type { ExerciseSessionState, DayLabel } from '@/db/dexie'
import { matchExercise } from '@/lib/exerciseMatch'
import type { KnownExercise } from '@/lib/exerciseMatch'
import { belongsToProfile, loggedExercises } from '@/lib/workoutSession'
import { cn } from '@/lib/utils'

type Tab = 'other' | 'library' | 'custom'

const MUSCLE_GROUPS: MuscleGroup[] = ['legs', 'back', 'shoulders', 'arms', 'chest', 'core']

interface Props {
  currentDay: DayLabel
  existingIds: string[]
  onAdd: (exercise: ExerciseSessionState) => void
  onClose: () => void
}

export function makeExerciseState(
  name: string,
  addedFrom: ExerciseSessionState['addedFrom'],
  opts?: { exerciseId?: string; muscle?: string; target?: string }
): ExerciseSessionState {
  return {
    exerciseId: opts?.exerciseId ?? toExerciseId(name),
    name,
    muscle: opts?.muscle,
    target: opts?.target,
    status: 'pending',
    sets: [],
    addedFrom,
  }
}

// ---------------------------------------------------------------------------
// Other Days tab
// ---------------------------------------------------------------------------

function OtherDaysTab({
  currentDay,
  existingIds,
  onAdd,
}: { currentDay: DayLabel; existingIds: string[]; onAdd: (ex: ExerciseSessionState) => void }) {
  const activeId = useProfileStore(s => s.activeId)
  const otherDays = (['Day 1', 'Day 2', 'Day 3'] as const).filter(d => d !== currentDay)

  return (
    <div className="space-y-4">
      {otherDays.map(day => {
        const program = getProgram(activeId)[day]
        const available = program.exercises.filter(ex => !existingIds.includes(toExerciseId(ex.name)))
        return (
          <div key={day}>
            <div className="text-[length:var(--text-xs)] uppercase tracking-widest mb-2" style={{ color: 'var(--ink-faint)' }}>
              {day} — {program.focus}
            </div>
            {available.length === 0 ? (
              <p className="text-[length:var(--text-base)]" style={{ color: 'var(--ink-faint)' }}>All exercises already added.</p>
            ) : (
              <div className="space-y-1">
                {available.map(ex => (
                  <button
                    key={ex.name}
                    onClick={() => onAdd(makeExerciseState(ex.name, day, {
                      muscle: ex.muscle,
                      target: formatTarget(ex),
                    }))}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-[var(--r-control)] text-left transition-opacity hover:opacity-70"
                    style={{ background: 'var(--elevated)', border: '1px solid var(--hairline)' }}
                  >
                    <div>
                      <div className="text-[length:var(--text-lg)]" style={{ color: 'var(--ink)' }}>{ex.name}</div>
                      <div className="text-[length:var(--text-sm)] uppercase tracking-widest" style={{ color: 'var(--ink-faint)' }}>
                        {ex.muscle}{formatTarget(ex) && ` · ${formatTarget(ex)}`}
                      </div>
                    </div>
                    <Plus size={14} style={{ color: 'var(--ink-dim)' }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Library tab
// ---------------------------------------------------------------------------

/** One pickable movement. Shared by the grouped list and the ungrouped tail. */
function LibraryRow({
  ex,
  onAdd,
}: { ex: LibraryExercise; onAdd: (ex: ExerciseSessionState) => void }) {
  return (
    <button
      onClick={() => onAdd(makeExerciseState(ex.name, 'library', {
        muscle: ex.muscle,
        target: formatTarget(ex),
      }))}
      className="w-full flex items-center justify-between px-3 py-2.5 rounded-[var(--r-control)] text-left transition-opacity hover:opacity-70"
      style={{ background: 'var(--elevated)', border: '1px solid var(--hairline)' }}
    >
      <div>
        <div className="text-[length:var(--text-lg)] flex items-center gap-2" style={{ color: 'var(--ink)' }}>
          {ex.name}
          {ex.isCore && (
            <span className="text-[length:var(--text-2xs)] uppercase tracking-widest px-1 py-0.5 rounded-[var(--r-control)]" style={{ color: 'var(--ink-dim)', border: '1px solid var(--border-strong)' }}>Core</span>
          )}
        </div>
        <div className="text-[length:var(--text-sm)] uppercase tracking-widest" style={{ color: 'var(--ink-faint)' }}>
          {/* `formatTarget` rather than sets×reps: the movements carried over
              from the load-based programme have no sets/reps at all, and were
              rendering as a bare "×". */}
          {ex.muscle}{formatTarget(ex) && ` · ${formatTarget(ex)}`}
        </div>
      </div>
      <Plus size={14} style={{ color: 'var(--ink-dim)' }} />
    </button>
  )
}

function LibraryTab({
  existingIds,
  onAdd,
}: { existingIds: string[]; onAdd: (ex: ExerciseSessionState) => void }) {
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all')
  const [expanded, setExpanded] = useState<FamilyId[]>([])

  const filtered = EXERCISE_LIBRARY.filter(ex => {
    const matchSearch = !search || ex.name.toLowerCase().includes(search.toLowerCase())
    const matchMuscle = muscle === 'all' || ex.muscle === muscle
    return matchSearch && matchMuscle && !existingIds.includes(toExerciseId(ex.name))
  })

  const { groups, ungrouped } = groupByFamily(filtered, ex => toExerciseId(ex.name))

  // Searching opens everything: a hit inside a collapsed family looks like no
  // hit at all, and the whole point of typing is to skip the browsing. The
  // headers stop being toggles while that holds — see `disabled` below.
  const searching = search.trim().length > 0
  const isOpen = (id: FamilyId) => searching || expanded.includes(id)
  const toggle = (id: FamilyId) => setExpanded(prev =>
    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
  )

  return (
    // Fills the sheet, so the search stays put while the list scrolls under it.
    <div className="h-full flex flex-col gap-3">
      {/* Search */}
      <div className="relative shrink-0">
        <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-faint)' }} />
        <input
          type="text"
          placeholder="Search exercises..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full rounded-[var(--r-control)] border pl-8 pr-3 py-2 text-[length:var(--text-md)] bg-transparent focus:outline-none"
          style={{ borderColor: 'var(--hairline)', color: 'var(--ink)' }}
        />
      </div>

      {/* Muscle filter */}
      <div className="flex flex-wrap gap-1.5 shrink-0">
        {(['all', ...MUSCLE_GROUPS] as const).map(g => (
          <button
            key={g}
            onClick={() => setMuscle(g)}
            className={cn(
              'px-2.5 py-1 rounded-[var(--r-control)] text-[length:var(--text-2xs)] uppercase tracking-widest transition-colors',
              muscle === g ? 'text-white' : 'hover:opacity-70'
            )}
            style={{
              border: '1px solid ' + (muscle === g ? '#888888' : 'var(--hairline)'),
              color: muscle === g ? 'var(--ink)' : 'var(--ink-faint)',
              background: muscle === g ? 'var(--elevated)' : 'transparent',
            }}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Exercise list, grouped by parent lift. No result cap: a cap can hide a
          whole family behind a collapsed header, which reads as an empty one. */}
      <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="text-[length:var(--text-sm)]" style={{ color: 'var(--ink-faint)' }}>No exercises found.</p>
        ) : (
          <>
            {groups.map(({ family, members }) => {
              const open = isOpen(family.id)
              return (
                <div key={family.id} className="space-y-1">
                  <button
                    onClick={() => toggle(family.id)}
                    /* While searching every family is forced open, so the
                       header has nothing to toggle. Left live it would flip
                       hidden state on a tap that visibly does nothing. */
                    disabled={searching}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-[var(--r-control)] text-left transition-opacity hover:opacity-70"
                    style={{ background: 'var(--card-accent)', border: '1px solid var(--hairline)' }}
                    aria-expanded={open}
                  >
                    <span className="text-[length:var(--text-md)] uppercase tracking-widest" style={{ color: 'var(--ink-2)' }}>
                      {family.label}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-[length:var(--text-sm)]" style={{ color: 'var(--ink-faint)' }}>
                        {members.length}
                      </span>
                      <ChevronDown
                        size={13}
                        style={{
                          color: 'var(--ink-dim)',
                          transform: open ? 'rotate(180deg)' : 'none',
                          transition: 'transform var(--t-fast) var(--ease-out)',
                        }}
                      />
                    </span>
                  </button>
                  {open && (
                    <div className="space-y-1 pl-2">
                      {members.map(ex => <LibraryRow key={ex.name} ex={ex} onAdd={onAdd} />)}
                    </div>
                  )}
                </div>
              )
            })}
            {/* Anything the categorisation has never heard of, rather than
                dropping it on the floor. */}
            {ungrouped.map(ex => <LibraryRow key={ex.name} ex={ex} onAdd={onAdd} />)}
          </>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Custom tab
// ---------------------------------------------------------------------------

function CustomTab({
  existingIds,
  onAdd,
}: { existingIds: string[]; onAdd: (ex: ExerciseSessionState) => void }) {
  const activeId = useProfileStore(s => s.activeId)
  const [name, setName] = useState('')
  const [muscle, setMuscle] = useState<MuscleGroup>('legs')

  // Movements added by hand before, so typing one again finds it.
  const logged = useLiveQuery(async () => {
    const sessions = await db.workoutDaySessions.toArray()
    const known = sessions
      .filter(s => belongsToProfile(s, activeId))
      .flatMap(loggedExercises)
      .flatMap((e): [string, KnownExercise][] => e.name && !libraryFor(e.exerciseId)
        ? [[e.exerciseId, { exerciseId: e.exerciseId, name: e.name, muscle: e.muscle }]]
        : [])
    return [...new Map(known).values()]
  }, [activeId])

  const { match, suggestion } = matchExercise(name, logged ?? [])
  const isOnDay = existingIds.includes(match?.exerciseId ?? toExerciseId(name.trim()))
  const canAdd = name.trim() !== '' && !isOnDay

  const handleSubmit = () => {
    if (!canAdd) return
    onAdd(match
      ? makeExerciseState(match.name, 'custom', { exerciseId: match.exerciseId, muscle: match.muscle ?? muscle })
      : makeExerciseState(name.trim(), 'custom', { muscle }))
    setName('')
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="text-[length:var(--text-2xs)] uppercase tracking-widest block mb-1" style={{ color: 'var(--ink-faint)' }}>
          Exercise Name
        </label>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Face Pulls"
          className="w-full rounded-[var(--r-control)] border px-3 py-2 text-[length:var(--text-md)] bg-transparent focus:outline-none"
          style={{ borderColor: 'var(--hairline)', color: 'var(--ink)' }}
        />
        {/* A new spelling would start a second history, so say which one this
            joins. A typo is only offered: it may well be a different lift. */}
        <p role="status" className="text-[length:var(--text-sm)] mt-1.5" style={{ color: 'var(--ink-dim)' }}>
          {isOnDay
            ? `${match?.name ?? name.trim()} is already on this day.`
            : match && `Same as ${match.name}, so it joins that history.`}
        </p>
        {suggestion && (
          <button
            onClick={() => setName(suggestion.name)}
            className="text-[length:var(--text-sm)] py-1.5 underline"
            style={{ color: 'var(--ink-2)' }}
          >
            Did you mean {suggestion.name}?
          </button>
        )}
      </div>

      {/* A movement the app knows already has one. */}
      {!match?.muscle && <div>
        <label className="text-[length:var(--text-2xs)] uppercase tracking-widest block mb-1" style={{ color: 'var(--ink-faint)' }}>
          Muscle Group
        </label>
        <div className="flex flex-wrap gap-1.5">
          {MUSCLE_GROUPS.map(g => (
            <button
              key={g}
              onClick={() => setMuscle(g)}
              className={cn('px-2.5 py-1 rounded-[var(--r-control)] text-[length:var(--text-2xs)] uppercase tracking-widest transition-colors')}
              style={{
                border: '1px solid ' + (muscle === g ? '#888888' : 'var(--hairline)'),
                color: muscle === g ? 'var(--ink)' : 'var(--ink-faint)',
                background: muscle === g ? 'var(--elevated)' : 'transparent',
              }}
            >
              {g}
            </button>
          ))}
        </div>
      </div>}

      <button
        onClick={handleSubmit}
        disabled={!canAdd}
        className="w-full py-2.5 rounded-[var(--r-control)] text-[length:var(--text-sm)] uppercase tracking-widest transition-opacity disabled:opacity-30"
        style={{ border: '1px solid var(--accent)', color: 'var(--ink)' }}
      >
        Add to Today
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main sheet
// ---------------------------------------------------------------------------

export function AddExerciseSheet({ currentDay, existingIds, onAdd, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('other')

  const handleAdd = (ex: ExerciseSessionState) => {
    onAdd(ex)
    onClose()
  }

  const TABS: { key: Tab; label: string }[] = [
    { key: 'other', label: 'Other Days' },
    { key: 'library', label: 'Library' },
    { key: 'custom', label: 'Custom' },
  ]

  const tabStrip = (
  <div className="flex shrink-0" style={{ borderBottom: '1px solid var(--hairline)' }}>
    {TABS.map(t => (
      <button
        key={t.key}
        onClick={() => setTab(t.key)}
        className="flex-1 py-2.5 text-[length:var(--text-sm)] uppercase tracking-widest transition-colors"
        style={{
          color: tab === t.key ? 'var(--ink)' : 'var(--ink-faint)',
          borderBottom: tab === t.key ? '2px solid var(--violet-400)' : '2px solid transparent',
        }}
      >
        {t.label}
      </button>
    ))}
  </div>
  )

  return (
    <Sheet title="Add Exercise" onClose={onClose} fullScreen pinned={tabStrip}>
          {tab === 'other' && (
            <OtherDaysTab currentDay={currentDay} existingIds={existingIds} onAdd={handleAdd} />
          )}
          {tab === 'library' && (
            <LibraryTab existingIds={existingIds} onAdd={handleAdd} />
          )}
          {tab === 'custom' && (
            <CustomTab existingIds={existingIds} onAdd={handleAdd} />
          )}
    </Sheet>
  )
}
