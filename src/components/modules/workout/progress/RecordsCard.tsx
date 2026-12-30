import type { LiftRecord, PREvent } from '@/lib/progressTrends'
import { displayLb } from '@/lib/progress'
import { localDateFromISO } from '@/lib/utils'
import { Card } from '@/components/ui/Card'
import { Fold } from '@/components/ui/Fold'
import { ChartEmpty } from './Charts'

/** Lifts shown before the rest fold away. */
const SHOWN = 6

const faint = { fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', fontVariantNumeric: 'tabular-nums' } as const

function shortDate(iso: string): string {
  return localDateFromISO(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** What a record beat: "up from 215 lb", or "est. max up from 250 lb". */
function beat(e: PREvent): string {
  return `${e.kind === 'e1rm' ? 'est. max ' : ''}up from ${displayLb(e.previousKg!)} lb`
}

/** Each lift's best, with every record it broke on the way behind a tap. */
export function RecordsCard({ records }: { records: LiftRecord[] }) {
  const rest = records.slice(SHOWN)
  return (
    <Card label="Records">
      {records.length === 0 ? <ChartEmpty text="No records yet." /> : (
        <div>
          {records.slice(0, SHOWN).map(r => <RecordRow key={r.exerciseId} record={r} />)}
          {rest.length > 0 && (
            <div style={{ borderTop: '1px solid var(--hairline-soft)' }}>
              <Fold
                printable
                title={
                  <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
                    {rest.length} more {rest.length === 1 ? 'lift' : 'lifts'}
                  </span>
                }
              >
                <div>{rest.map(r => <RecordRow key={r.exerciseId} record={r} />)}</div>
              </Fold>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

function RecordRow({ record: r }: { record: LiftRecord }) {
  return (
    <div style={{ borderTop: '1px solid var(--hairline-soft)' }}>
      <Fold
        title={
          <>
            <span className="flex items-center" style={{ gap: 8, fontSize: 'var(--text-lg)', color: 'var(--ink)' }}>
              {r.name}
              {r.fresh && (
                <span
                  style={{
                    padding: '1px 8px', borderRadius: 'var(--r-pill)', fontSize: 'var(--text-sm)',
                    color: 'var(--ok)', border: '1px solid var(--complete-border)',
                  }}
                >
                  New
                </span>
              )}
            </span>
            <span className="block" style={faint}>
              {r.e1rm > 0 && `est. max ${displayLb(r.e1rm)} lb`}
              {r.fresh && ` · ${beat(r.fresh)}`}
            </span>
          </>
        }
        summary={<span style={{ color: 'var(--ink-2)' }}>{r.weightKg > 0 ? `${displayLb(r.weightKg)} lb × ${r.reps}` : `${r.reps} ${r.reps === 1 ? 'rep' : 'reps'}`}</span>}
      >
        <ul className="flex flex-col" style={{ gap: 6 }} aria-label={`${r.name} record history`}>
          {r.history.map(e => (
            <li key={`${e.date}-${e.kind}`} className="flex items-baseline justify-between" style={{ gap: 12 }}>
              <span style={faint}>{shortDate(e.date)}</span>
              <span className="text-right" style={{ fontSize: 'var(--text-md)', color: 'var(--ink-2)', fontVariantNumeric: 'tabular-nums' }}>
                {e.kind === 'e1rm' && 'est. max '}{displayLb(e.valueKg)} lb{e.reps ? ` × ${e.reps}` : ''}
                <span style={faint}>{e.previousKg === null ? ' · first' : ` · from ${displayLb(e.previousKg)}`}</span>
              </span>
            </li>
          ))}
        </ul>
      </Fold>
    </div>
  )
}
