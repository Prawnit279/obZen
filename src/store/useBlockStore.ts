import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { programById } from '@/data/programs'
import type { AcceptedSession, TmEdit } from '@/lib/liftWave'
import { isBbbDay } from '@/lib/bbb'
import type { BbbDay } from '@/lib/bbb'

/**
 * The training block currently being run.
 *
 * Nothing else records which programme you are on, and every method tracker
 * needs to know — a 5/3/1 wave card cannot say which week it is without a start
 * date, and showing one at all is noise if you are not running 5/3/1.
 *
 * Null until a block is started. That is a real state, not a missing one: the
 * app worked without a programme before and still does, so the trackers simply
 * do not appear rather than guessing at a default.
 */
export interface ActiveBlock {
  programId: string
  /** The chosen variant, for programmes that offer several. Null when it has one shape. */
  templateId: string | null
  /** ISO date the block began, which is what cycle weeks are counted from. */
  startedOn: string
  /**
   * Training maxes in pounds, by exercise id, as the block was *started* with.
   *
   * Not the number a lift is running now: that is walked forward from the log
   * by `walkLift`, which reads each completed cycle off its own top sets. This
   * is only where the walk begins.
   */
  trainingMaxLb: Record<string, number>
  /**
   * Sessions taken as a week's work despite the top set falling short of it.
   *
   * The tracker will not advance a lift on a session that missed the
   * prescription, which is the point — but without a way to say "count it
   * anyway" a lift could strand on a travel gym's plates with no way out.
   * Accepting one also re-bases that lift's training max onto the weight
   * actually used, so the weeks after are asked at a number that is real.
   *
   * Absent on a block that has never needed one.
   */
  countedAnyway?: AcceptedSession[]
  /** Training maxes set by hand since the block began. Absent when there are none. */
  tmEdits?: TmEdit[]
  /** Days Boring But Big was added to. Absent when there are none. */
  bbb?: BbbDay[]
}

interface BlockState {
  block: ActiveBlock | null
  start: (block: ActiveBlock) => void
  /**
   * Sets a lift's training max from its next session on. `after` is its last
   * session's date. Changing the number the block began with instead would
   * re-judge every session already logged. A lift with none yet begins from it.
   */
  setTrainingMax: (exerciseId: string, lb: number, after: string | null) => void
  /** Takes a session that fell short as that week's work regardless. */
  countAnyway: (exerciseId: string, date: string) => void
  /** Adds Boring But Big to a day, replacing that lift's on the same day. */
  addBbb: (day: BbbDay) => void
  removeBbb: (day: BbbDay) => void
  end: () => void
}

/** Acceptances that survived storage: both fields present and well-formed. */
function validAcceptances(raw: unknown): AcceptedSession[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const kept = raw.filter((a): a is AcceptedSession =>
    a != null
    && typeof (a as AcceptedSession).exerciseId === 'string'
    && typeof (a as AcceptedSession).date === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test((a as AcceptedSession).date))
  return kept.length > 0 ? kept : undefined
}

/** Hand-set training maxes that survived storage, on the same terms. */
function validTmEdits(raw: unknown): TmEdit[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const kept = raw.filter((e): e is TmEdit =>
    e != null
    && typeof (e as TmEdit).exerciseId === 'string'
    && Number.isFinite((e as TmEdit).lb) && (e as TmEdit).lb > 0
    && ((e as TmEdit).after === null || /^\d{4}-\d{2}-\d{2}$/.test(String((e as TmEdit).after))))
  return kept.length > 0 ? kept : undefined
}

function withoutDay(days: BbbDay[] | undefined, day: BbbDay): BbbDay[] {
  return (days ?? []).filter(d => d.date !== day.date || d.exerciseId !== day.exerciseId)
}

export const useBlockStore = create<BlockState>()(
  persist(
    set => ({
      block: null,

      start: (block) => set({ block }),

      setTrainingMax: (exerciseId, lb, after) =>
        set(s => {
          if (s.block === null || !(lb > 0) || !Number.isFinite(lb)) return s
          if (!(s.block.trainingMaxLb[exerciseId] > 0)) {
            return { block: { ...s.block, trainingMaxLb: { ...s.block.trainingMaxLb, [exerciseId]: lb } } }
          }
          const others = (s.block.tmEdits ?? [])
            .filter(e => e.exerciseId !== exerciseId || e.after !== after)
          return { block: { ...s.block, tmEdits: [...others, { exerciseId, lb, after }] } }
        }),

      countAnyway: (exerciseId, date) =>
        set(s => {
          if (s.block === null) return s
          const already = (s.block.countedAnyway ?? [])
            .some(a => a.exerciseId === exerciseId && a.date === date)
          if (already) return s
          return {
            block: {
              ...s.block,
              countedAnyway: [...(s.block.countedAnyway ?? []), { exerciseId, date }],
            },
          }
        }),

      addBbb: (day) =>
        set(s => s.block === null ? s : {
          block: { ...s.block, bbb: [...withoutDay(s.block.bbb, day), day] },
        }),

      removeBbb: (day) =>
        set(s => s.block === null ? s : {
          block: { ...s.block, bbb: withoutDay(s.block.bbb, day) },
        }),

      end: () => set({ block: null }),
    }),
    {
      name: 'obzen-active-block',
      /**
       * Storage outlives the programme list. A block naming a programme this
       * build no longer has would put the trackers into a state with nothing
       * behind it, so it is dropped rather than carried forward.
       */
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<BlockState>
        const b = saved.block
        const valid =
          b != null
          && typeof b.programId === 'string'
          && programById(b.programId) !== undefined
          && typeof b.startedOn === 'string'
          && /^\d{4}-\d{2}-\d{2}$/.test(b.startedOn)
        return {
          ...current,
          block: valid
            ? {
                programId: b!.programId,
                templateId: typeof b!.templateId === 'string' ? b!.templateId : null,
                startedOn: b!.startedOn,
                trainingMaxLb: Object.fromEntries(
                  Object.entries(b!.trainingMaxLb ?? {})
                    .filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v > 0)
                ),
                // Same treatment as the maxes: a malformed entry is dropped
                // rather than carried into the walk, where it would silently
                // advance a lift on a session nobody accepted.
                countedAnyway: validAcceptances(b!.countedAnyway),
                tmEdits: validTmEdits(b!.tmEdits),
                bbb: Array.isArray(b!.bbb) ? b!.bbb.filter(isBbbDay) : undefined,
              }
            : null,
        }
      },
    }
  )
)
