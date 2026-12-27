import { useLiveQuery } from 'dexie-react-hooks'
import { Card } from '@/components/ui/Card'
import { db } from '@/db/dexie'
import { appUsage, MODULE_TABLES, type FieldUse, type UsageReading } from '@/lib/appUsage'
import { belongsToProfile } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'

const pct = (n: number, of: number) => (of === 0 ? 0 : Math.round((n / of) * 100))

/** Below this, a field is doing nothing for the room it takes. */
const COLD = 20

function FieldRow({ f }: { f: FieldUse }) {
  const share = pct(f.filled, f.outOf)
  const cold = share < COLD
  return (
    <div className="flex flex-col" style={{ gap: 4 }}>
      <div className="flex items-baseline justify-between" style={{ gap: 10 }}>
        <span style={{ fontSize: 'var(--text-base)', color: 'var(--ink)' }}>{f.label}</span>
        <span
          style={{
            fontSize: 'var(--text-sm)', fontVariantNumeric: 'tabular-nums',
            color: cold ? 'var(--ink-faint)' : 'var(--ink-dim)',
          }}
        >
          {f.filled} of {f.outOf} {f.unit}
        </span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
        <div
          style={{
            width: `${share}%`, height: '100%', borderRadius: 3,
            background: cold ? 'var(--ink-ghost)' : 'var(--violet-400)',
          }}
        />
      </div>
    </div>
  )
}

/**
 * What the app is actually used for.
 *
 * Every number here is derived from rows already on this device. There is no
 * event log and nothing is sent anywhere — the readings exist because every
 * feature this app shipped dead was visible in its own data first.
 */
export function UsageCard() {
  const activeId = useProfileStore(s => s.activeId)

  const reading = useLiveQuery<UsageReading | undefined>(
    async () => {
      const all = await db.workoutDaySessions.toArray()
      return appUsage(all.filter(s => belongsToProfile(s, activeId)))
    },
    [activeId],
  )

  const moduleRows = useLiveQuery(
    async () => Promise.all(
      MODULE_TABLES.map(async m => ({
        label: m.label,
        rows: (await Promise.all(m.tables.map(t => db.table(t).count())))
          .reduce((a, b) => a + b, 0),
      }))
    ),
    [],
  )

  if (!reading) return null

  const reach = pct(reading.touchedOnTrainedDays, reading.offeredOnTrainedDays)
  const empty = (moduleRows ?? []).filter(m => m.rows === 0)
  const used = (moduleRows ?? []).filter(m => m.rows > 0)

  return (
    <Card label="What you actually use">
      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
        Read from what is already on this phone. Nothing is tracked and nothing
        is sent anywhere — these are your own rows, counted.
      </p>

      {/* ── How much of a session gets logged ──────────────────────────── */}
      <div className="flex items-baseline" style={{ gap: 8 }}>
        <span
          style={{
            fontSize: 'var(--text-5xl)', fontWeight: 700, letterSpacing: '-0.02em',
            color: 'var(--ink)', fontVariantNumeric: 'tabular-nums',
          }}
        >
          {reach}%
        </span>
        <span style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>
          of what the logger offers gets logged, on a day you train
        </span>
      </div>

      {reading.untouchedDays > 0 && (
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)' }}>
          {reading.untouchedDays} of {reading.daysWithAList} days got a plan on
          screen and nothing logged.
        </p>
      )}

      {/* ── Fields, by how often they are filled ───────────────────────── */}
      <div className="flex flex-col" style={{ gap: 12, marginTop: 4 }}>
        <h3
          className="uppercase"
          style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.08em', color: 'var(--ink-faint)' }}
        >
          Fields, by how often you fill them
        </h3>
        {reading.fields.map(f => <FieldRow key={f.label} f={f} />)}
      </div>

      {/* ── Movements offered and skipped ──────────────────────────────── */}
      {reading.ignored.length > 0 && (
        <div className="flex flex-col" style={{ gap: 8, marginTop: 4 }}>
          <h3
            className="uppercase"
            style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.08em', color: 'var(--ink-faint)' }}
          >
            Offered often, trained rarely
          </h3>
          {reading.ignored.slice(0, 6).map(m => (
            <div key={m.exerciseId} className="flex items-baseline justify-between" style={{ gap: 10 }}>
              <span style={{ fontSize: 'var(--text-base)', color: 'var(--ink)' }}>{m.name}</span>
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', fontVariantNumeric: 'tabular-nums' }}>
                {m.trained} of {m.offered} days · {m.sets} sets
              </span>
            </div>
          ))}
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
            Worth dropping from the template, or swapping for something you
            will actually do.
          </p>
        </div>
      )}

      {/* ── Modules with nothing in them ───────────────────────────────── */}
      {moduleRows && (
        <div className="flex flex-col" style={{ gap: 6, marginTop: 4 }}>
          <h3
            className="uppercase"
            style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.08em', color: 'var(--ink-faint)' }}
          >
            Modules
          </h3>
          <p style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>
            {used.length > 0 && <>In use: {used.map(m => `${m.label} (${m.rows})`).join(', ')}. </>}
            {empty.length > 0 && <>Nothing ever written: {empty.map(m => m.label).join(', ')}.</>}
          </p>
        </div>
      )}
    </Card>
  )
}
