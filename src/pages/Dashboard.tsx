import { useState, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/dexie'
import type { CheckIn } from '@/db/dexie'
import { useAyurvedaStore } from '@/store/useAyurvedaStore'
import { useNutritionStore } from '@/store/useNutritionStore'
import { useAppStore } from '@/store/useAppStore'
import { calcWorkoutStreak, checkInTips } from '@/lib/checkin'
import { rankTips } from '@/lib/coach'
import {
  todayISO, formatDateLong, getPlanetaryDay,
  getMoonPhaseName, isPittaSeasonPeak, isSaturday,
} from '@/lib/utils'
import { VEDIC_REMEDIES } from '@/data/vedic-remedies'
import { WEEK_COMPLETE_DAYS } from '@/lib/progressTrends'
import { trainedDates } from '@/lib/trainingWeek'
import { isoWeekKey } from '@/lib/progress'
import { SHOW_NUTRITION, SHOW_VEDIC, SHOW_ASTROLOGY } from '@/config/features'
import { useProfileName } from '@/store/useProfileSettingsStore'
import { DoshaTip } from '@/components/modules/dashboard/DoshaTip'
import { useCoach } from '@/hooks/useCoach'
import { useGuidance } from '@/hooks/useGuidance'
import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Badge } from '@/components/ui/Badge'
import { CheckInModal } from '@/components/modules/dashboard/CheckInModal'
import { ReadinessCard } from '@/components/modules/dashboard/ReadinessCard'
import { TodaySessionCard } from '@/components/modules/dashboard/TodaySessionCard'
import { WeekStrip } from '@/components/modules/dashboard/WeekStrip'
import { useNavigate } from 'react-router-dom'

function getDailyRemedy() {
  const day = new Date().getDate()
  return VEDIC_REMEDIES[day % VEDIC_REMEDIES.length]
}

export default function Dashboard() {
  const navigate = useNavigate()
  const today = todayISO()
  const { checkAndReset, todayCompleted } = useAyurvedaStore()
  const { streaks, updateStreak } = useAppStore()
  const { isTrainingDay } = useNutritionStore()
  const [checkInOpen, setCheckInOpen] = useState(false)
  const profileName = useProfileName()
  const coach = useCoach()
  const guidanceTips = useGuidance(coach.sessions)

  useEffect(() => { checkAndReset(today) }, [checkAndReset, today])

  const checkIn = useLiveQuery<CheckIn | undefined>(
    () => db.checkIns.where('date').equals(today).first(),
    [today]
  )
  const nutritionLog = useLiveQuery(
    () => db.nutritionLogs.where('date').equals(today).first(),
    [today]
  )
  const upcomingEvents = useLiveQuery(
    () => db.calendarEvents.where('date').aboveOrEqual(today).limit(3).toArray(),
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

  const planetaryDay = getPlanetaryDay()
  const dailyRemedy = getDailyRemedy()
  // Counted as Train counts it, so the two always agree.
  const trainedThisWeek = trainedDates(coach.sessions ?? [], isoWeekKey(today)).length

  const targets = isTrainingDay
    ? { protein: 150, carbs: 270, fat: 59, calories: 2550 }
    : { protein: 145, carbs: 210, fat: 52, calories: 2250 }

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
            {SHOW_ASTROLOGY && (
              <>
                <span className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-dim">
                  {planetaryDay.planet} Day
                </span>
                <span className="text-noir-dim">·</span>
                <span className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-dim">
                  {getMoonPhaseName()}
                </span>
              </>
            )}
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

        {SHOW_ASTROLOGY && isSaturday() && (
          <Card label="Saturn day">
            <p style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>Om Shani Namaha · Service · No new starts.</p>
          </Card>
        )}

        {/* This week's training (Mon–Sun) */}
        <WeekStrip summary={`${trainedThisWeek} of ${WEEK_COMPLETE_DAYS} days`} />

        {/* Nutrition */}
        {SHOW_NUTRITION && (
          <Card
            className="cursor-pointer hover:border-noir-strong transition-colors"
            onClick={() => navigate('/nutrition')}
          >
            <CardHeader
              label="Nutrition"
              action={
                <Badge variant={isTrainingDay ? 'accent' : 'dim'}>
                  {isTrainingDay ? 'Training' : 'Rest'}
                </Badge>
              }
            />
            <div className="space-y-2.5">
              <ProgressBar label="Protein" value={nutritionLog?.totalProtein ?? 0} max={targets.protein} showLabel compact />
              <ProgressBar label="Carbs" value={nutritionLog?.totalCarbs ?? 0} max={targets.carbs} showLabel compact />
              <ProgressBar label="Fat" value={nutritionLog?.totalFat ?? 0} max={targets.fat} showLabel compact />
              <ProgressBar label="Calories" value={nutritionLog?.totalCalories ?? 0} max={targets.calories} showLabel compact />
            </div>
          </Card>
        )}

        {/* Vedic remedy */}
        {SHOW_VEDIC && (
          <Card>
            <CardHeader label={`Vedic · ${dailyRemedy.planet}`} />
            <p style={{ fontSize: 'var(--text-base)', lineHeight: 1.55, fontStyle: 'italic', color: 'var(--ink-2)' }}>
              "{dailyRemedy.affirmation}"
            </p>
            {dailyRemedy.remedies[0] && (
              <p style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>{dailyRemedy.remedies[0]}</p>
            )}
          </Card>
        )}

        {/* Upcoming events */}
        {upcomingEvents && upcomingEvents.length > 0 && (
          <Card>
            <CardHeader label="Upcoming" />
            <div className="space-y-2">
              {upcomingEvents.map(event => (
                <div key={event.id} className="flex items-center justify-between py-1.5 border-b border-noir-border last:border-0">
                  <div>
                    <div className="text-[length:var(--text-md)] text-noir-accent">{event.title}</div>
                    <div className="text-[length:var(--text-xs)] text-noir-dim">{event.date}{event.startTime ? ` · ${event.startTime}` : ''}</div>
                  </div>
                  <Badge variant="dim">{event.category}</Badge>
                </div>
              ))}
            </div>
          </Card>
        )}


      </div>

      {/* Check-in modal — an overlay, so it sits outside the card grid. */}
      <CheckInModal
        open={checkInOpen}
        existing={checkIn}
        onClose={() => setCheckInOpen(false)}
        onSaved={() => setCheckInOpen(false)}
      />
    </div>
  )
}
