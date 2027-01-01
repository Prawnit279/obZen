import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/dexie'
import type { CheckIn, WorkoutDaySession } from '@/db/dexie'
import { PROFILES } from '@/config/profiles'
import { useBlockStore } from '@/store/useBlockStore'
import type { ActiveBlock } from '@/store/useBlockStore'
import { useIntakeStore } from '@/store/useIntakeStore'
import { useNextLiftStore } from '@/store/useNextLiftStore'
import { useProfileStore } from '@/store/useProfileStore'
import { useProgressStore } from '@/store/useProgressStore'
import { getRecentCheckIns } from '@/lib/checkin'
import { weekPrescription } from '@/lib/block'
import type { LiftPrescription, WeekPrescription } from '@/lib/block'
import { coachTips, rankTips, soreAreas } from '@/lib/coach'
import type { CoachTip, SoreArea } from '@/lib/coach'
import type { TmEdit } from '@/lib/liftWave'
import { nextLift } from '@/lib/nextLift'
import { progressTips } from '@/lib/progressTips'
import { belongsToProfile } from '@/lib/workoutSession'
import { todayISO } from '@/lib/utils'

export interface Coach {
  /** This profile's sessions, or undefined while the log is loading. */
  sessions: WorkoutDaySession[] | undefined
  block: ActiveBlock | null
  plan: WeekPrescription | null
  next: LiftPrescription | null
  pickNext: (exerciseId: string) => void
  tips: CoachTip[]
  sore: SoreArea[]
  setSore: (sore: SoreArea[]) => void
  acceptTrainingMax: (edit: TmEdit) => void
}

/** The coach's readings, the same on Home, Train and Plan. */
export function useCoach(): Coach {
  const activeId = useProfileStore(s => s.activeId)
  const bodyweightKg = useProgressStore(s => s.latestBodyweight(activeId))
    ?? PROFILES[activeId].body.bodyweightKg ?? 0
  const block = useBlockStore(s => s.block)
  const setTrainingMax = useBlockStore(s => s.setTrainingMax)
  const answers = useIntakeStore(s => s.answers)
  const soreLog = useIntakeStore(s => s.soreLog)
  const setAnswer = useIntakeStore(s => s.setAnswer)
  const { picked, pick } = useNextLiftStore()
  const today = todayISO()

  const all = useLiveQuery<WorkoutDaySession[]>(
    () => db.workoutDaySessions.orderBy('date').toArray(),
    []
  )
  // Today and the six days before it.
  const checkIns = useLiveQuery<CheckIn[]>(() => getRecentCheckIns(6), [today])
  const sessions = all?.filter(s => belongsToProfile(s, activeId))
  const log = sessions ?? []

  const sore = soreAreas(answers)
  const plan = block ? weekPrescription(block, today, log, soreLog) : null
  const inBlock = block ? log.filter(s => s.date >= block.startedOn) : log

  return {
    sessions, block, plan, sore,
    next: plan?.status === 'ready'
      ? nextLift(plan.lifts, log, today, picked?.date === today ? picked.exerciseId : null)
      : null,
    pickNext: id => pick(today, id),
    // Silent until the log is read, rather than briefly wrong.
    tips: sessions === undefined ? [] : rankTips([
      ...coachTips({ block, prescription: plan, sessions: inBlock, sore, todayISO: today }),
      ...progressTips({
        sessions, liftIds: PROFILES[activeId].progress.keyLiftIds, bodyweightKg, block, sore, checkIns, prescription: plan,
      }),
    ]),
    setSore: values => setAnswer('injuries', { ...answers.injuries, kind: 'multi', values }),
    acceptTrainingMax: e => setTrainingMax(e.exerciseId, e.lb, e.after),
  }
}
