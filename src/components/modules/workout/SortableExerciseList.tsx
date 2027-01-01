import { useEffect, useRef, useState } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import type { ExerciseSessionState, LoggedSet, WorkoutDaySession } from '@/db/dexie'
import { bbbWork } from '@/lib/bbb'
import type { BbbDay } from '@/lib/bbb'
import type { WeekPrescription } from '@/lib/block'
import { circuitFor } from '@/lib/circuits'
import type { ProgressionSuggestion } from '@/lib/progress'
import type { ProgramExercise } from '@/data/obzen-program'
import { ExerciseCard } from './ExerciseCard'

interface Props {
  exercises: ExerciseSessionState[]
  programMap: Record<string, ProgramExercise>
  forearmFatigue: boolean
  onReorder: (newOrder: string[]) => void
  onStatusChange: (exerciseId: string, status: ExerciseSessionState['status']) => void
  onAddSet: (exerciseId: string, set: LoggedSet) => void
  onUpdateSet: (exerciseId: string, index: number, set: LoggedSet) => void
  onRemoveSet: (exerciseId: string, index: number) => void
  onRemoveExercise: (exerciseId: string) => void
  onSwapExercise?: (exerciseId: string, toName: string) => void
  progressions?: Record<string, ProgressionSuggestion>
  /** What was done last time, by exercise. */
  lastTimes?: Record<string, string | undefined>
  /** Boring But Big added to this date. */
  bbb?: BbbDay[]
  /**
   * The day itself, for resolving which circuit an exercise is in.
   *
   * The list already has every exercise, but a circuit's round count lives on
   * the session beside them, not on the entries — so the session is what has
   * to come down here.
   */
  session?: WorkoutDaySession
  /** The lift Start session was tapped for: open, and in view, until it is done. */
  startWith?: string | null
  /** What the running block asks for on this date. */
  plan?: WeekPrescription | null
}

export function SortableExerciseList({
  exercises,
  session,
  programMap,
  forearmFatigue,
  onReorder,
  onStatusChange,
  onAddSet,
  onUpdateSet,
  onRemoveSet,
  onRemoveExercise,
  onSwapExercise,
  progressions,
  lastTimes,
  bbb,
  startWith,
  plan,
}: Props) {
  const week = plan?.status === 'ready' ? plan : null
  // The first unfinished exercise is open until another is tapped. Finishing one
  // hands the turn back, so the next opens by itself.
  const pending = exercises.filter(e => e.status === 'pending')
  const [tapped, setTapped] = useState<string | null | undefined>(undefined)
  const openId = tapped === undefined
    ? (pending.find(e => e.exerciseId === startWith) ?? pending[0])?.exerciseId
    : tapped

  const list = useRef<HTMLDivElement>(null)
  const hasStart = !!startWith && exercises.some(e => e.exerciseId === startWith)
  useEffect(() => {
    if (hasStart) list.current?.querySelector('[data-open="true"]')?.scrollIntoView?.({ block: 'center' })
  }, [hasStart])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = exercises.findIndex(e => e.exerciseId === active.id)
    const newIndex = exercises.findIndex(e => e.exerciseId === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    const reordered = arrayMove(exercises, oldIndex, newIndex)
    onReorder(reordered.map(e => e.exerciseId))
  }

  const ids = exercises.map(e => e.exerciseId)

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Grabbed exercise ${active.id}. Use arrow keys to move.`,
          onDragOver: ({ active, over }) =>
            over ? `Exercise ${active.id} is over position ${over.id}.` : '',
          onDragEnd: ({ active, over }) =>
            over
              ? `Exercise ${active.id} dropped at position ${over.id}.`
              : `Exercise ${active.id} dropped. Sort cancelled.`,
          onDragCancel: ({ active }) => `Drag of exercise ${active.id} cancelled.`,
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div ref={list} className="space-y-2">
          {exercises.map(ex => (
            <ExerciseCard
              circuit={session ? circuitFor(session, ex.exerciseId) : null}
              key={ex.exerciseId}
              open={ex.exerciseId === openId}
              onToggle={() => setTapped(ex.exerciseId === openId ? null : ex.exerciseId)}
              exerciseState={ex}
              programExercise={programMap[ex.exerciseId]}
              forearmFatigue={forearmFatigue}
              onStatusChange={status => {
                onStatusChange(ex.exerciseId, status)
                setTapped(status === 'pending' ? ex.exerciseId : undefined)
              }}
              onAddSet={set => onAddSet(ex.exerciseId, set)}
              onUpdateSet={(i, set) => onUpdateSet(ex.exerciseId, i, set)}
              onRemoveSet={i => onRemoveSet(ex.exerciseId, i)}
              onRemoveExercise={() => onRemoveExercise(ex.exerciseId)}
              onSwapExercise={onSwapExercise && (toName => onSwapExercise(ex.exerciseId, toName))}
              presentExerciseIds={ids}
              progression={progressions?.[ex.exerciseId]}
              lastTime={lastTimes?.[ex.exerciseId]}
              bbb={session && bbbWork(ex.exerciseId, session.date, bbb ?? [], week?.supplemental ?? null)}
              plan={week?.lifts.find(l => l.exerciseId === ex.exerciseId)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
