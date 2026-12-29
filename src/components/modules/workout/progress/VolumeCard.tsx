import { useState } from 'react'
import type { WorkoutDaySession } from '@/db/dexie'
import { kgToLb } from '@/lib/progress'
import { muscleReadings } from '@/lib/muscleVolume'
import { volumeWeeks } from '@/lib/volumeWeeks'
import { RANGE_CHOICES } from '@/lib/liftViews'
import type { LiftRange } from '@/lib/liftViews'
import { Card, CardHeader } from '@/components/ui/Card'
import { InlineSelect } from '@/components/ui/InlineSelect'
import { SegmentedPill } from '@/components/ui/SegmentedPill'
import { BarChart } from './Charts'
import { DailyMuscleLoadChart } from './DailyMuscleLoadChart'
import { MuscleSets } from './MuscleVolumeCard'
import { WeekRows } from './VolumeHistoryCard'

type VolumeView = 'muscle' | 'week'

interface Props {
  sessions: WorkoutDaySession[]
  bodyweightKg: number
  todayISO: string
}

/** How much work was done: this week by muscle, or week against week. */
export function VolumeCard({ sessions, bodyweightKg, todayISO }: Props) {
  const [view, setView] = useState<VolumeView>('muscle')
  const [range, setRange] = useState<LiftRange>('8w')
  const [openWeek, setOpenWeek] = useState<string | null>(null)
  const weeks = volumeWeeks(sessions, bodyweightKg, range, todayISO)

  return (
    <Card>
      <CardHeader
        label="Volume"
        action={view === 'week' && (
          <InlineSelect
            label="How far back" value={range} options={RANGE_CHOICES}
            onChange={r => { setRange(r); setOpenWeek(null) }}
          />
        )}
      />
      <SegmentedPill<VolumeView>
        className="print-hide" label="Volume view" value={view} onChange={setView} grow
        options={[{ value: 'muscle', label: 'By muscle' }, { value: 'week', label: 'By week' }]}
      />

      {/* Both stay on the page, so the Print button gets both. */}
      <div className="fold-body flex flex-col" data-open={view === 'muscle'} style={{ gap: 14 }}>
        <MuscleSets readings={muscleReadings(sessions, todayISO)} />
        <h4 style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>Load by muscle, last 7 days</h4>
        <DailyMuscleLoadChart />
      </div>

      <div className="fold-body flex flex-col" data-open={view === 'week'} style={{ gap: 13 }}>
        <BarChart
          // The chart keeps its own selection, which a new range makes stale.
          key={range}
          data={weeks.map(w => ({ label: w.week.slice(-3), value: kgToLb(w.total.tonnageKg) }))}
          unit="lb"
          onSelect={i => setOpenWeek(weeks[i].week)}
        />
        <WeekRows weeks={weeks} sessions={sessions} bodyweightKg={bodyweightKg} open={openWeek} onOpen={setOpenWeek} />
      </div>
    </Card>
  )
}
