import type { WorkoutDaySession } from '@/db/dexie'
import { muscleReadings } from '@/lib/muscleVolume'
import { Card } from '@/components/ui/Card'
import { DailyMuscleLoadChart } from './DailyMuscleLoadChart'
import { MuscleSets } from './MuscleVolumeCard'

/** This week's work by muscle. Week against week is in the two cards after it. */
export function VolumeCard({ sessions, todayISO }: { sessions: WorkoutDaySession[]; todayISO: string }) {
  return (
    <Card label="Volume by muscle">
      <MuscleSets readings={muscleReadings(sessions, todayISO)} />
      <h4 style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>Load by muscle, last 7 days</h4>
      <DailyMuscleLoadChart />
    </Card>
  )
}
