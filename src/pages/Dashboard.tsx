import { useState, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/dexie'
import type { CheckIn } from '@/db/dexie'
import { useAyurvedaStore } from '@/store/useAyurvedaStore'
import { useAppStore } from '@/store/useAppStore'
import { calcWorkoutStreak, checkInTips } from '@/lib/checkin'
import { rankTips } from '@/lib/coach'
import { todayISO, formatDateLong, isPittaSeasonPeak } from '@/lib/utils'
import { WEEK_COMPLETE_DAYS } from '@/lib/progressTrends'
import { trainedDates } from '@/lib/trainingWeek'
import { isoWeekKey } from '@/lib/progress'
import { useProfileName } from '@/store/useProfileSettingsStore'
import { DoshaTip } from '@/components/modules/dashboard/DoshaTip'
import { useCoach } from '@/hooks/useCoach'
import { useGuidance } from '@/hooks/useGuidance'
import { Badge } from '@/components/ui/Badge'
import { CheckInModal } from '@/components/modules/dashboard/CheckInModal'
import { ReadinessCard } from '@/components/modules/dashboard/ReadinessCard'
import { TodaySessionCard } from '@/components/modules/dashboard/TodaySessionCard'
import { WeekStrip } from '@/components/modules/dashboard/WeekStrip'

export default function Dashboard() {
  const today = todayISO()
  const { checkAndReset, todayCompleted } = useAyurvedaStore()
  const { streaks, updateStreak } = useAppStore()
  const [checkInOpen, setCheckInOpen] = useState(false)
  const profileName = useProfileName()
  const coach = useCoach()
  const guidanceTips = useGuidance(coach.sessions)

  useEffect(() => { checkAndReset(today) }, [checkAndReset, today])

  const checkIn = useLiveQuery<CheckIn | undefined>(
    () => db.checkIns.where('date').equals(today).first(),
    [today]
  )
  const allSessions = useLiveQuery(
    () => db.workoutSessions.toArray(),
    []
  )

  // Update workout streak from real data
  useEffect(() => {
    if (!allSessions) return
    const streak = calcWorkoutStreak(allSessions)
    updateStreak('workout', streak)
  }, [allSessions, updateStreak])

  // Update ayurveda streak
  useEffect(() => {
    const morningTotal = 9 // from dinacharya
    const eveningTotal = 9
    if (todayCompleted.length >= Math.floor((morningTotal + eveningTotal) / 2)) {
      updateStreak('ayurveda', streaks.ayurveda > 0 ? streaks.ayurveda : 1)
    }
  }, [todayCompleted])

  // Counted as Train counts it, so the two always agree.
  const trainedThisWeek = trainedDates(coach.sessions ?? [], isoWeekKey(today)).length

  return (
    <div className="page-container wide">
      <div className="card-grid">
        {/* Header */}
        <div className="card-grid-full pt-2">
          <h1
            style={{
              fontSize: 'var(--text-6xl)', fontWeight: 700, letterSpacing: '-0.025em',
              lineHeight: 1.1, color: 'var(--ink)',
            }}
          >
            {formatDateLong(new Date())}
          </h1>
          <div style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)', marginTop: 2 }}>
            {profileName}'s day
          </div>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            {isPittaSeasonPeak() && (
              <Badge variant="red">Pitta Season</Badge>
            )}
          </div>
        </div>

        <ReadinessCard
          checkIn={checkIn}
          tips={rankTips([...checkInTips(checkIn), ...coach.tips, ...guidanceTips])}
          onCheckIn={() => setCheckInOpen(true)}
          onSetTrainingMax={coach.acceptTrainingMax}
        />

        {/* Absent until the log is read: a lift guessed without it can be the wrong one. */}
        {coach.sessions && <TodaySessionCard coach={coach} />}

        <DoshaTip />

        {/* This week's training (Mon–Sun) */}
        <WeekStrip summary={`${trainedThisWeek} of ${WEEK_COMPLETE_DAYS} days`} />
      </div>

      {/* Check-in modal — an overlay, so it sits outside the card grid. */}
      {/* Mounted afresh each time: kept mounted, it held its starting answers and would save those over the real ones. */}
      {checkInOpen && (
        <CheckInModal
          open
          existing={checkIn}
          onClose={() => setCheckInOpen(false)}
          onSaved={() => setCheckInOpen(false)}
        />
      )}
    </div>
  )
}
