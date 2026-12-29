import { useState } from 'react'
import type { WorkoutDaySession } from '@/db/dexie'
import type { LiftSignal } from '@/lib/progressTrends'
import {
  liftPoints, LIFT_MEASURES, RANGE_CHOICES, MEASURE_AXIS_LABEL,
} from '@/lib/liftViews'
import type { LiftMeasure, LiftRange } from '@/lib/liftViews'
import type { BarMode } from '@/lib/barWeight'
import { Card, CardHeader } from '@/components/ui/Card'
import { InlineSelect } from '@/components/ui/InlineSelect'
import { SegmentedPill } from '@/components/ui/SegmentedPill'
import { LineChart, ChartEmpty } from './Charts'
import { TrendRates } from './TrendCards'

export interface TrackedLift {
  id: string
  name: string
}

interface Props {
  sessions: WorkoutDaySession[]
  lifts: TrackedLift[]
  signals: LiftSignal[]
  todayISO: string
  /** Whether plotted weights count the bar. Follows the SBD toggle. */
  barMode?: BarMode
}

const ALL = '__all__'

/** The two that read in pounds. Strength per pound of bodyweight sits on Body. */
const MEASURES = LIFT_MEASURES.filter(m => m.value === 'e1rm' || m.value === 'topSet')

/** Each lift over time, as an estimated max or as the heaviest set. */
export function LiftTrendCard({ sessions, lifts, signals, todayISO, barMode = 'with-bar' }: Props) {
  const [measure, setMeasure] = useState<LiftMeasure>('e1rm')
  const [range, setRange] = useState<LiftRange>('all')
  const [focus, setFocus] = useState<string>(ALL)

  const shown = focus === ALL ? lifts : lifts.filter(l => l.id === focus)

  const series = shown
    .map(l => ({
      label: l.name,
      points: liftPoints(sessions, l.id, measure, [], range, todayISO, barMode),
    }))
    .filter(s => s.points.length > 0)

  return (
    <Card>
      <CardHeader
        label="Lift trend"
        action={
          <span className="flex items-center" style={{ gap: 14 }}>
            {lifts.length > 1 && (
              <InlineSelect
                label="Which lift" value={focus} onChange={setFocus}
                options={[{ value: ALL, label: 'All lifts' }, ...lifts.map(l => ({ value: l.id, label: l.name }))]}
              />
            )}
            <InlineSelect label="How far back" value={range} onChange={setRange} options={RANGE_CHOICES} />
          </span>
        }
      />
      <SegmentedPill label="What the chart shows" value={measure} onChange={setMeasure} options={MEASURES} grow />

      {series.length === 0
        ? <ChartEmpty text="Nothing logged in this window." />
        : <LineChart series={series} yLabel={MEASURE_AXIS_LABEL[measure]} />}

      {/* Rate of change is about pounds moved per week, so it belongs to the
          default reading. */}
      {measure === 'e1rm' && focus === ALL && <TrendRates signals={signals} />}
    </Card>
  )
}
