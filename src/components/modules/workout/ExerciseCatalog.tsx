import { useState } from 'react'
import { Check, Plus, Search } from 'lucide-react'
import { EXERCISE_LIBRARY, formatTarget, toExerciseId } from '@/data/obzen-program'
import type { LibraryExercise, MuscleGroup } from '@/data/obzen-program'
import { equipmentFor, styleFor } from '@/lib/exerciseStyle'
import type { Equipment, ExerciseStyle } from '@/lib/exerciseStyle'
import { Card } from '@/components/ui/Card'
import { CollapsibleCard } from '@/components/ui/CollapsibleCard'
import { Fold } from '@/components/ui/Fold'
import { InlineSelect } from '@/components/ui/InlineSelect'
import { ExerciseDetailSheet } from './ExerciseDetailSheet'

interface Props {
  /** What today's session already holds. */
  todayIds: string[]
  onAdd: (ex: LibraryExercise) => void
}

const STYLES: { id: ExerciseStyle; label: string }[] = [
  { id: 'power', label: 'Powerlifting' },
  { id: 'calisthenics', label: 'Calisthenics' },
  { id: 'kettlebell', label: 'Kettlebell' },
]

const MUSCLES: { id: MuscleGroup; label: string }[] = [
  { id: 'legs', label: 'Legs' }, { id: 'back', label: 'Back' }, { id: 'chest', label: 'Chest' },
  { id: 'shoulders', label: 'Shoulders' }, { id: 'arms', label: 'Arms' }, { id: 'core', label: 'Core' },
]

const EQUIPMENT: { value: Equipment | 'all'; label: string }[] = [
  { value: 'all', label: 'All equipment' },
  { value: 'barbell', label: 'Barbell' },
  { value: 'dumbbell', label: 'Dumbbell' },
  { value: 'ez-bar', label: 'EZ bar' },
  { value: 'machine', label: 'Machine or cable' },
]

const equipmentLabel = (ex: LibraryExercise) => EQUIPMENT.find(e => e.value === equipmentFor(ex))!.label

/** Every exercise the app knows, by style and then by muscle. */
export function ExerciseCatalog({ todayIds, onAdd }: Props) {
  const [search, setSearch] = useState('')
  const [equipment, setEquipment] = useState<Equipment | 'all'>('all')
  const [shown, setShown] = useState<LibraryExercise | null>(null)

  const query = search.trim().toLowerCase()
  const row = { onPick: setShown, onAdd, todayIds }
  const hits = query ? EXERCISE_LIBRARY.filter(ex => ex.name.toLowerCase().includes(query)) : []

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={14} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-faint)' }} />
        <input
          type="search"
          aria-label="Search exercises"
          placeholder="Search exercises"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full rounded-[var(--r-control)] border pl-9 pr-3 py-2.5 bg-transparent"
          // 16px, or iOS zooms the page into the field.
          style={{ borderColor: 'var(--hairline)', color: 'var(--ink)', fontSize: 16 }}
        />
      </div>

      {query ? (
        <Card>
          {hits.length === 0
            ? <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>No exercises found.</p>
            : (
              <Rows
                list={hits} {...row}
                note={ex => styleFor(ex) === 'power' ? equipmentLabel(ex) : STYLES.find(s => s.id === styleFor(ex))!.label}
              />
            )}
        </Card>
      ) : STYLES.map(({ id, label }) => {
        const all = EXERCISE_LIBRARY.filter(ex => styleFor(ex) === id)
        const isPower = id === 'power'
        const list = isPower && equipment !== 'all' ? all.filter(ex => equipmentFor(ex) === equipment) : all
        return (
          <CollapsibleCard key={id} label={label} summary={all.length}>
            {isPower && (
              <InlineSelect label="Equipment" value={equipment} options={EQUIPMENT} onChange={setEquipment} />
            )}
            <div>
              {MUSCLES.map(muscle => {
                const members = list.filter(ex => ex.muscle === muscle.id)
                return members.length > 0 && (
                  <div key={muscle.id} style={{ borderTop: '1px solid var(--hairline-soft)' }}>
                    <Fold
                      title={<span style={{ fontSize: 'var(--text-lg)', color: 'var(--ink)' }}>{muscle.label}</span>}
                      summary={members.length}
                    >
                      <Rows
                        list={members} {...row}
                        note={isPower && equipment === 'all' ? equipmentLabel : undefined}
                      />
                    </Fold>
                  </div>
                )
              })}
            </div>
          </CollapsibleCard>
        )
      })}

      {shown && (
        <ExerciseDetailSheet
          exerciseId={toExerciseId(shown.name)}
          name={shown.name}
          muscle={shown.muscle}
          target={formatTarget(shown)}
          onClose={() => setShown(null)}
        />
      )}
    </div>
  )
}

function Rows({ list, note, onPick, onAdd, todayIds }: Props & {
  list: LibraryExercise[]
  note?: (ex: LibraryExercise) => string
  onPick: (ex: LibraryExercise) => void
}) {
  return (
    <ul>
      {list.map(ex => {
        const isOnToday = todayIds.includes(toExerciseId(ex.name))
        return (
        <li key={ex.name} className="flex items-center">
          <button
            onClick={() => onPick(ex)}
            className="flex-1 min-w-0 flex items-center justify-between text-left transition-opacity hover:opacity-80"
            style={{ gap: 12, minHeight: 44 }}
          >
            <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-2)' }}>{ex.name}</span>
            {note && <span className="shrink-0" style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>{note(ex)}</span>}
          </button>
          <button
            onClick={() => onAdd(ex)}
            disabled={isOnToday}
            aria-label={isOnToday ? `${ex.name} is on today` : `Add ${ex.name} to today`}
            className="shrink-0 flex items-center justify-end transition-opacity hover:opacity-70"
            style={{ width: 44, height: 44, color: isOnToday ? 'var(--complete-text)' : 'var(--ink-dim)' }}
          >
            {isOnToday ? <Check size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
          </button>
        </li>
        )
      })}
    </ul>
  )
}
