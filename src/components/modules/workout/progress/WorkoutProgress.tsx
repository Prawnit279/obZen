import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'
import { belongsToProfile, sessionHasActivity } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'
import { useProgressStore } from '@/store/useProgressStore'
import { useProfileSettingsStore } from '@/store/useProfileSettingsStore'
import { PROFILES } from '@/config/profiles'
import { COMPETITION_LIFT_IDS, exerciseNameFor } from '@/data/obzen-program'
import {
  bestCurrentE1RM, sbdTotal, weeklyVolume, dotsScore, isoWeekKey, displayLb, kgToLb,
} from '@/lib/progress'
import { liftSignals, liftRecords, adherence, WEEK_COMPLETE_DAYS } from '@/lib/progressTrends'
import { trainedDates } from '@/lib/trainingWeek'
import type { BarMode } from '@/lib/barWeight'
import { todayISO } from '@/lib/utils'
import { Card } from '@/components/ui/Card'
import { InlineSelect } from '@/components/ui/InlineSelect'
import { SegmentedPill } from '@/components/ui/SegmentedPill'
import { LiftTrendCard } from './LiftTrendCard'
import { RecordsCard } from './RecordsCard'
import { StrengthStandards } from './StrengthStandards'
import { CalisthenicsCard } from './CalisthenicsCard'
import { VolumeCard } from './VolumeCard'
import { VolumeHistoryCard } from './VolumeHistoryCard'
import { WeeklyVolumeCard } from './WeeklyVolumeCard'
import { TrainingWeeks } from './AdherenceCard'
import { WeekGauge } from './WeekGauge'
import { WeightCheckCard } from './WeightCheckCard'
import { Stat } from './Stat'

/**
 * Progress is three readings of the same training, not one long list.
 *
 * Stacked, the screen ran to nearly six phone screens, and recovery sat below
 * every strength card. Split, each view is one or two.
 */
type ProgressView = 'strength' | 'body' | 'workload'

const PROGRESS_VIEWS: { value: ProgressView; label: string }[] = [
  { value: 'strength', label: 'Strength' },
  { value: 'body', label: 'Body' },
  { value: 'workload', label: 'Workload' },
]

/**
 * One view's cards.
 *
 * Closed views stay mounted and are hidden in CSS rather than unmounted: the
 * Print button prints the screen, and a sheet carrying a third of the training
 * would be worse than a long page. The hiding rule is scoped away from print.
 */
function Panel({ view, open, children }: {
  view: ProgressView
  open: ProgressView
  children: ReactNode
}) {
  return (
    <div className="progress-panel card-grid" data-open={view === open}>
      {children}
    </div>
  )
}

/** Internal maths is kg; the gym is in pounds, so display converts at the edge. */
const lb = (kgValue: number) => displayLb(kgValue)
/** Scores (DOTS/Wilks) are unitless — never convert them. */
const score = (n: number) => `${Math.round(n * 10) / 10}`

export function WorkoutProgress() {
  // The open view lives in the URL, so a reload, a share and the back button
  // all land where you were rather than on the default.
  const [searchParams, setSearchParams] = useSearchParams()
  const viewParam = searchParams.get('view') as ProgressView | null
  const view: ProgressView = PROGRESS_VIEWS.some(v => v.value === viewParam)
    ? viewParam!
    : 'strength'

  const setView = (next: ProgressView) => {
    const params = new URLSearchParams(searchParams)
    if (next === 'strength') params.delete('view')   // the default stays out
    else params.set('view', next)
    setSearchParams(params, { replace: true })
  }

  // Read before the loading and empty-state returns below — a hook after an
  // early return runs on some renders and not others.
  const barMode = useProfileSettingsStore(st => st.barMode)
  const setBarMode = useProfileSettingsStore(st => st.setBarMode)

  const { activeId } = useProfileStore()
  const profile = PROFILES[activeId]
  const cfg = profile.progress
  const latestBodyweight = useProgressStore(s => s.latestBodyweight)
  const bodyweightKg = latestBodyweight(activeId) ?? profile.body.bodyweightKg ?? 0
  const today = todayISO()

  const sessions = useLiveQuery<WorkoutDaySession[]>(
    () => db.workoutDaySessions.orderBy('date').toArray(),
    []
  )

  if (!sessions) {
    return <div className="py-10 text-center" style={{ fontSize: 'var(--text-base)', color: 'var(--ink-faint)' }}>Loading…</div>
  }

  // Everything below is computed from this profile's real training only.
  const mine = sessions.filter(s => belongsToProfile(s, activeId) && sessionHasActivity(s))

  const weightCard = (
    <WeightCheckCard
      profileId={activeId}
      sessions={mine}
      keyLiftIds={cfg.keyLiftIds}
      fallbackKg={profile.body.bodyweightKg}
    />
  )

  if (mine.length === 0) {
    // Weight tracking does not wait for a first workout, so its card stays.
    return (
      <div className="card-grid">
        <Card className="text-center">
          <p style={{ fontSize: 'var(--text-xl)', color: 'var(--ink-2)' }}>No training logged yet</p>
          <p style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>
            Log a few sessions and your strength trends, volume and PRs will appear here.
          </p>
        </Card>
        {weightCard}
      </div>
    )
  }

  // ── Key lifts ──────────────────────────────────────────────────────────────
  const keyLifts = cfg.keyLiftIds.map(id => ({
    id,
    name: exerciseNameFor(id),
    best: bestCurrentE1RM(mine, id, bodyweightKg),
  }))

  // The SBD total is the three competition lifts by definition — not whichever
  // lifts this profile happens to chart, which are configured separately.
  const total = sbdTotal(mine, COMPETITION_LIFT_IDS, barMode)

  // DOTS and the strength standards are calibrated against real lifted load, so
  // they always read the with-bar total. Letting them follow the toggle would
  // not show the same strength a second way — it would show a wrong score.
  const scored = barMode === 'with-bar'
    ? total
    : sbdTotal(mine, COMPETITION_LIFT_IDS, 'with-bar')
  const dots = cfg.showPowerlifting && profile.sex
    ? dotsScore(scored.totalKg, bodyweightKg, profile.sex)
    : 0

  // Bodyweight matters here: assisted and bodyweight work are scored on the
  // load actually moved, not on the number in the weight field.
  const volume = weeklyVolume(mine, bodyweightKg)
  // Look the current week up by key — `volume` only contains weeks that were
  // trained, so its last entry is the most recent *trained* week, which is not
  // the current one after any week off.
  const thisWeekVolume = volume.find(v => v.week === isoWeekKey(today))?.tonnageKg ?? 0

  return (
    <div className="space-y-4">
      {/* ── Stat row ───────────────────────────────────────────────────── */}
      <div className="card-grid-full grid grid-cols-2 sm:grid-cols-4 gap-2">
        {cfg.showPowerlifting ? (
          <>
            <Stat
              hero
              value={lb(total.totalKg)} unit="lb" label="SBD Total"
              sub={total.loggedCount < total.lifts.length
                ? `${total.loggedCount} of ${total.lifts.length} lifts logged`
                : 'all three logged'}
            />
            {dots > 0 && <Stat value={score(dots)} label="DOTS (est.)" sub={`at ${lb(bodyweightKg)} lb`} />}
          </>
        ) : (
          keyLifts.slice(0, 2).map(l => (
            <Stat key={l.id} value={l.best > 0 ? lb(l.best) : '—'} unit={l.best > 0 ? 'lb' : ''} label={l.name} sub="best e1RM" />
          ))
        )}
        <Stat value={String(mine.length)} label="Sessions" />
        <Stat
          value={Math.round(kgToLb(thisWeekVolume)).toLocaleString()}
          unit="lb" label="Volume" sub="this week"
        />
      </div>

      {/* The summary stays put; the tabs divide the detail beneath it. Stacked,
          this screen ran to nearly six phone screens on a 375px display. */}
      {/* Sits with the total it changes. Only the SBD figure and the lift
          trend follow it — DOTS and the standards stay on real load. */}
      {cfg.showPowerlifting && (
        <div className="card-grid-full print-hide flex items-center flex-wrap" style={{ gap: 10 }}>
          <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
            Total &amp; trend count
          </span>
          <InlineSelect
            label="Whether the SBD total counts the bar"
            value={barMode}
            onChange={(m: BarMode) => setBarMode(m)}
            options={[
              { value: 'with-bar' as BarMode, label: 'With bar' },
              { value: 'plates-only' as BarMode, label: 'Plates only' },
            ]}
          />
        </div>
      )}

      <SegmentedPill
        className="print-hide"
        label="Progress view"
        value={view}
        onChange={setView}
        grow
        options={PROGRESS_VIEWS}
      />

      <Panel view="strength" open={view}>
        <LiftTrendCard
          sessions={mine}
          lifts={keyLifts.map(l => ({ id: l.id, name: l.name }))}
          signals={liftSignals(mine, cfg.keyLiftIds, bodyweightKg)}
          todayISO={today}
          barMode={barMode}
        />
        <RecordsCard records={liftRecords(mine, bodyweightKg, today)} />
        {cfg.showPowerlifting && profile.sex && (
          <StrengthStandards total={scored} bodyweightKg={bodyweightKg} sex={profile.sex} />
        )}
      </Panel>

      <Panel view="body" open={view}>
        {weightCard}
        <CalisthenicsCard profileId={activeId} sessions={mine} keyLiftIds={cfg.keyLiftIds} todayISO={today} />
      </Panel>

      <Panel view="workload" open={view}>
        <WeeklyVolumeCard sessions={mine} bodyweightKg={bodyweightKg} todayISO={today} />
        <VolumeHistoryCard sessions={mine} bodyweightKg={bodyweightKg} todayISO={today} />
        <VolumeCard sessions={mine} todayISO={today} />
        <Card label="Attendance">
          {/* Counted by the function Home and Train use, so the three always agree. */}
          <WeekGauge trained={trainedDates(mine, isoWeekKey(today)).length} target={WEEK_COMPLETE_DAYS} />
          <TrainingWeeks data={adherence(mine, today)} />
        </Card>
      </Panel>
    </div>
  )
}
