import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'
import { belongsToProfile, sessionHasActivity } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'
import { useProgressStore } from '@/store/useProgressStore'
import { weightTrend } from '@/lib/bodyweight'
import { PROFILES } from '@/config/profiles'
import {
  EXERCISE_LIBRARY, toExerciseId, COMPETITION_LIFT_IDS, libraryFor, exerciseNameFor,
} from '@/data/obzen-program'
import {
  e1rmSeries, bestCurrentE1RM, sbdTotal, weeklyVolume, fillWeeks, recentPRs,
  dotsScore, strengthStandard, trackingSeries, weeklyRepVolume, delta, isoWeekKey, displayLb, kgToLb,
} from '@/lib/progress'
import { todayISO } from '@/lib/utils'
import { Card } from '@/components/ui/Card'
import { SegmentedPill } from '@/components/ui/SegmentedPill'
import { useProfileSettingsStore } from '@/store/useProfileSettingsStore'
import { useBlockStore } from '@/store/useBlockStore'
import type { BarMode } from '@/lib/barWeight'
import { LiftTrendCard } from './LiftTrendCard'
import { AmrapHistoryCard } from './AmrapHistoryCard'
import { WeeklyVolumeCard } from './WeeklyVolumeCard'
import { VolumeHistoryCard } from './VolumeHistoryCard'
import { LineChart, BarChart, ChartEmpty, liftHue } from './Charts'
import {
  liftSignals, prFeed, deloadAdvice, adherence, liftBalance, WEEK_COMPLETE_DAYS,
} from '@/lib/progressTrends'
import { tmAdvice } from '@/lib/amrap'
import { muscleReadings } from '@/lib/muscleVolume'
import { Stat } from './Stat'
import { StallCard } from './TrendCards'
import { AdherenceCard } from './AdherenceCard'
import { WeekGauge } from './WeekGauge'
import { trainedDates } from '@/lib/trainingWeek'
import { BalanceCard } from './BalanceCard'
import { ProgressionLadder } from './ProgressionLadder'
import { AmrapCard } from './AmrapCard'
import { MuscleVolumeCard } from './MuscleVolumeCard'
import { DailyMuscleLoadChart } from './DailyMuscleLoadChart'
import { ProgressOverloadChart } from './ProgressOverloadChart'
import { WeightCheckCard } from './WeightCheckCard'

/** Shared so the store selector returns a stable reference when empty. */
const NO_WEIGH_INS: never[] = []

const CARD = { background: 'var(--card)', border: '1px solid var(--hairline)' } as const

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
  const block = useBlockStore(st => st.block)
  const barMode = useProfileSettingsStore(st => st.barMode)
  const setBarMode = useProfileSettingsStore(st => st.setBarMode)

  const { activeId } = useProfileStore()
  const profile = PROFILES[activeId]
  const cfg = profile.progress
  const latestBodyweight = useProgressStore(s => s.latestBodyweight)
  const bodyweightKg = latestBodyweight(activeId) ?? profile.body.bodyweightKg ?? 0
  // The smoothed weigh-in history, so a lift can be read per pound of lifter.
  const weighIns = useProgressStore(s => s.bodyweight[activeId] ?? NO_WEIGH_INS)
  const bodyTrend = useMemo(() => weightTrend(weighIns), [weighIns])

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
        <div
          className="text-center space-y-2"
          style={{ ...CARD, borderRadius: 'var(--r-card)', padding: 24 }}
        >
          <p style={{ fontSize: 'var(--text-xl)', color: 'var(--ink-2)' }}>No training logged yet</p>
          <p style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>
            Log a few sessions and your strength trends, volume and PRs will appear here.
          </p>
        </div>
        {weightCard}
      </div>
    )
  }

  // ── Key lifts ──────────────────────────────────────────────────────────────
  const keyLifts = cfg.keyLiftIds.map(id => ({
    id,
    name: exerciseNameFor(id),
    best: bestCurrentE1RM(mine, id, bodyweightKg),
    series: e1rmSeries(mine, id, bodyweightKg),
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
  const thisWeekKey = isoWeekKey(todayISO())
  const thisWeekVolume = volume.find(v => v.week === thisWeekKey)?.tonnageKg ?? 0
  const prs = recentPRs(mine, bodyweightKg).slice(0, 6)

  // Direction and staleness per key lift, and the record breaks behind them.
  const signals = liftSignals(mine, cfg.keyLiftIds, bodyweightKg)
  const stalled = signals.filter(s => s.stall?.stalled)
  const feed = prFeed(mine, bodyweightKg).slice(0, 8)

  // Load and recovery — all of it rests on session RPE, so it stays hidden
  // until enough sessions have actually been rated to mean something.
  const deload = deloadAdvice(signals)

  // What the last all-out set on each key lift implies for the next cycle.
  // Empty until sets are actually flagged as AMRAPs.
  const amrap = tmAdvice(mine, cfg.keyLiftIds)

  // Hard sets per muscle group for the current week. The counts are measured;
  // the reference ranges they sit against are heuristics, and the card says so.
  const muscles = muscleReadings(mine, todayISO())

  // Plan against actual, and how the three competition lifts sit relative to
  // each other. Both read from what is already computed above.
  const attendance = adherence(mine, todayISO())
  const balance = liftBalance(total.lifts)
  // Monday to Sunday, the count Home and Train show — not the last row of
  // `attendance`, whose weeks start on Sunday and so disagree with both.
  const trainedThisWeek = trainedDates(mine, thisWeekKey).length


  // ── Bodyweight-mode movements this profile has actually logged ─────────────
  const loggedIds = [...new Set(mine.flatMap(s => s.exercises.map(e => e.exerciseId)))]
  const bodyweightMovements = loggedIds
    .map(id => ({ id, entry: libraryFor(id) }))
    .filter(x => x.entry && x.entry.trackingMode !== 'load')
    .map(x => ({ id: x.id, entry: x.entry! }))

  // Ladders cover every bodyweight movement in the catalog for this profile's
  // programme, whether or not it has been logged yet.
  const ladderMovements = EXERCISE_LIBRARY.filter(ex => ex.progressionPath)
    .filter(ex => loggedIds.includes(toExerciseId(ex.name)) || cfg.keyLiftIds.includes(toExerciseId(ex.name)))

  return (
    <div className="space-y-4">
      {/* ── Stat row ───────────────────────────────────────────────────── */}
      <div className="card-grid-full flex flex-wrap gap-2">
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
          <SegmentedPill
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
      {/* ── Lift trend, however you want to read it ────────────────────── */}
      {/* The block itself moved to Plan — it says what to do, which is not what
          this screen is for. Its top-set history stays: that is a record of how
          the prescription went, which is exactly what this screen is for. */}
      {block && <AmrapHistoryCard block={block} sessions={mine} />}

      <LiftTrendCard
        sessions={mine}
        lifts={keyLifts.map(l => ({ id: l.id, name: l.name }))}
        trend={bodyTrend}
        signals={signals}
        todayISO={todayISO()}
        barMode={barMode}
      />

      {/* Every key lift's heaviest working set on one axis, all of it at once.
          It overlaps the card above — that card's "Top set" measure plots the
          same numbers, with a range selector and a lift filter this one has
          not got — and it is mounted here deliberately anyway: a single fixed
          all-time view of the three lifts together takes no choosing, which is
          the one thing the configurable card cannot offer.

          It titles itself, so the Card around it carries no label. */}
      <Card>
        <ProgressOverloadChart />
      </Card>

      {/* ── Lifts that have stopped moving ─────────────────────────────── */}
      {stalled.length > 0 && <StallCard signals={stalled} />}

      {/* ── Next training max, off the last AMRAP ──────────────────────── */}
      <AmrapCard advice={amrap} />

      {/* ── Standards (powerlifting) or bodyweight trend ───────────────── */}
      {cfg.showPowerlifting && profile.sex && (
        <Card label="Strength standards (est.)">
          <div className="space-y-3">
            {[...scored.lifts.map(l => ({ key: l.exerciseId, name: l.name, value: l.e1rm })),
              { key: 'total', name: 'Total', value: scored.totalKg }].map((row, i) => {
              const std = strengthStandard(row.key, row.value, bodyweightKg, profile.sex!)
              if (!std) return null
              // Scale each row against its own Elite threshold, so a full bar
              // means Elite for that lift rather than for a male deadlift.
              const pct = Math.min(100, (std.ratio / std.eliteRatio) * 100)
              // The total is the sum, not a lift — it takes the accent rather
              // than borrowing another lift's hue.
              const hue = row.key === 'total' ? 'var(--violet-200)' : liftHue(row.name, i)
              return (
                <div key={row.key} className="flex flex-col" style={{ gap: 6 }}>
                  <div className="flex items-baseline justify-between" style={{ fontSize: 'var(--text-base)' }}>
                    <span style={{ color: 'var(--ink-2)' }}>{row.name}</span>
                    <span style={{ color: 'var(--ink-dim)' }}>
                      {std.band}
                      <span
                        className="ml-2"
                        style={{ color: 'var(--ink-dim)', fontVariantNumeric: 'tabular-nums' }}
                      >
                        {Math.round(std.ratio * 100) / 100}×BW
                      </span>
                    </span>
                  </div>
                  <div
                    style={{
                      height: 6, borderRadius: 'var(--r-bar)',
                      background: 'rgba(255,255,255,0.06)', overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`, height: '100%',
                        borderRadius: 'var(--r-bar)',
                        background: hue,
                        transition: 'width var(--t-base) var(--ease-out)',
                      }}
                    />
                  </div>
                  {std.toNextKg !== null && std.nextBand && (
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
                      {lb(std.toNextKg)} lb to {std.nextBand}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <p
            style={{
              fontSize: 'var(--text-sm)', color: 'var(--ink-faint)',
              paddingTop: 12, borderTop: '1px solid var(--hairline-soft)',
            }}
          >
            Bands and the DOTS score are reference estimates — worth checking against a
            source you trust before treating them as authoritative.
          </p>
        </Card>
      )}

      {/* ── How the lifts sit against each other ────────────────────────── */}
      {cfg.showPowerlifting && balance.lifts.length > 0 && <BalanceCard report={balance} />}

      <Card label="Personal records">
        {prs.length === 0 ? (
          <ChartEmpty text="No PRs yet." />
        ) : (
          <ul className="space-y-2">
            {prs.map(pr => (
              // Name and the lift itself lead; the estimate and date are
              // secondary and sit under them. On one row at phone width the
              // name was the part that got clipped, which is the wrong loser.
              <li key={pr.exerciseId} className="flex flex-col" style={{ gap: 2 }}>
                <div className="flex items-baseline justify-between gap-3">
                  <span style={{ fontSize: 'var(--text-xl)', color: 'var(--ink-2)' }}>{pr.name}</span>
                  <span
                    className="shrink-0"
                    style={{
                      fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--ink)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {lb(pr.weightKg)} lb × {pr.reps}
                  </span>
                </div>
                <div
                  className="flex items-baseline justify-between gap-3"
                  style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', fontVariantNumeric: 'tabular-nums' }}
                >
                  <span>~{lb(pr.e1rm)} est. 1RM</span>
                  <span>{pr.date}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* ── Records as they were set ───────────────────────────────────── */}
      {feed.length > 0 && (
        <Card label="Recent breaks">
          <ul className="space-y-2.5">
            {feed.map((ev, i) => (
              <li key={`${ev.exerciseId}-${ev.date}-${ev.kind}-${i}`} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0" style={{ fontSize: 'var(--text-base)', color: 'var(--ink-2)' }}>
                  {ev.name}
                  {/* A qualifier on the name, so it sits at the label size
                      rather than inheriting body and reading as equal weight. */}
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
                    {ev.kind === 'e1rm' ? ' · est. 1RM' : ''}
                  </span>
                </span>
                <span
                  className="shrink-0 flex items-baseline"
                  style={{ gap: 8, fontVariantNumeric: 'tabular-nums' }}
                >
                  <span style={{ fontSize: 'var(--text-base)', fontWeight: 700, color: 'var(--ok)' }}>
                    {lb(ev.valueKg)} lb{ev.reps ? ` × ${ev.reps}` : ''}
                  </span>
                  {/* What it beat — a record means little without the number
                      it replaced. */}
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
                    {ev.previousKg === null ? 'first' : `from ${lb(ev.previousKg)}`}
                  </span>
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)' }}>{ev.date.slice(5)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      </Panel>

      <Panel view="body" open={view}>
        {weightCard}

      {/* Moved here from Strength, which carried eleven cards while this
          view carried one. The line is what supplies the resistance: a
          barbell lift is Strength, and a movement where your own body is
          the load belongs beside the weight that body is. Records and
          standards stayed in Strength — they are readings about the lifts,
          and filing them here to even the numbers up would have been
          tidying rather than categorising. */}
      {/* ── Bodyweight-mode cards ──────────────────────────────────────── */}
      {bodyweightMovements.map(({ id, entry }) => {
        // Assistance is a weight, so convert it for display; seconds and reps
        // are unit-free and pass through unchanged.
        const rawSeries = trackingSeries(mine, id, entry.trackingMode)
        const series = entry.trackingMode === 'assisted'
          ? rawSeries.map(p => ({ ...p, value: kgToLb(p.value) }))
          : rawSeries
        const change = delta(series)
        const latest = series.length > 0 ? series[series.length - 1].value : 0
        const unit = entry.trackingMode === 'timed' ? 's' : entry.trackingMode === 'assisted' ? 'lb' : 'reps'
        // For assistance, down is progress — so a negative delta is good.
        const improving = entry.trackingMode === 'assisted' ? change < 0 : change > 0

        return (
          <Card key={id} label={entry.name}>
            <div className="flex items-baseline gap-3 mb-3">
              <span
                style={{
                  fontSize: 'var(--text-5xl)', fontWeight: 700, letterSpacing: '-0.02em',
                  color: 'var(--ink)', fontVariantNumeric: 'tabular-nums',
                }}
              >
                {Math.round(latest * 10) / 10}
              </span>
              <span style={{ fontSize: 'var(--text-base)', color: 'var(--ink-faint)' }}>{unit}</span>
              {series.length > 1 && (
                <span
                  style={{
                    fontSize: 'var(--text-base)', fontWeight: 500,
                    color: improving ? 'var(--ok)' : 'var(--ink-faint)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {change > 0 ? '+' : ''}{Math.round(change * 10) / 10} {unit}
                  {entry.trackingMode === 'assisted' && ' assist'}
                </span>
              )}
            </div>
            <LineChart
              series={[{ label: entry.name, points: series }]}
              goal={entry.trackingMode === 'assisted' ? { value: 0, label: 'unassisted' } : undefined}
            />
            {entry.trackingMode === 'bodyweight-reps' && (
              <div className="mt-3">
                <div
                  className="uppercase"
                  style={{ fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.12em', color: 'var(--ink-dim)', marginBottom: 6 }}
                >
                  Weekly rep volume
                </div>
                <BarChart
                  data={fillWeeks(weeklyRepVolume(mine, id), todayISO(), 8)
                    .map(v => ({ label: v.week.slice(-3), value: v.tonnageKg }))}
                  unit="reps"
                />
              </div>
            )}
          </Card>
        )
      })}

      {/* ── Progression ladders ────────────────────────────────────────── */}
      {ladderMovements.map(ex => (
        <ProgressionLadder
          key={ex.name}
          profileId={activeId}
          exerciseId={toExerciseId(ex.name)}
          name={ex.name}
          path={ex.progressionPath!}
          assistanceKg={
            ex.trackingMode === 'assisted'
              ? trackingSeries(mine, toExerciseId(ex.name), 'assisted').slice(-1)[0]?.value
              : undefined
          }
        />
      ))}
      </Panel>

      <Panel view="workload" open={view}>
      {/* ── A lighter week, when the log asks for one ──────────────────── */}
      {/* Read from stalled lifts and lifts trending down. The acute:chronic
          ratio that used to lead this panel came from a per-session RPE that
          was almost never filled in, so it never had enough to say. */}
      {deload.recommend && (
        <Card label="Worth a lighter week">
          <ul style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>
            {deload.reasons.map(reason => <li key={reason}>{reason}</li>)}
          </ul>
        </Card>
      )}

      <WeekGauge trained={trainedThisWeek} target={WEEK_COMPLETE_DAYS} />

      {/* ── Sets per muscle ───────────────────────────────────────────── */}
      <MuscleVolumeCard readings={muscles} />

      {/* Tonnage per muscle per day, which is a different question from the
          card above it (sets per muscle for the week) and from the one below
          (tonnage for the week, undivided). It was stranded on Home's Weekly
          tab when that tab went; this is the view it belongs to. */}
      <Card label="Load by muscle, last 7 days">
        <DailyMuscleLoadChart />
      </Card>

      <WeeklyVolumeCard
        sessions={mine}
        bodyweightKg={bodyweightKg}
        todayISO={todayISO()}
      />

      {/* Directly under it: one subject, two readings. The card above answers
          what a chosen week held; this answers how the last several compare
          without choosing each one in turn. */}
      <VolumeHistoryCard
        sessions={mine}
        bodyweightKg={bodyweightKg}
        todayISO={todayISO()}
      />

      {/* ── Plan vs actual ─────────────────────────────────────────────── */}
      <AdherenceCard data={attendance} />
      </Panel>
    </div>
  )
}
