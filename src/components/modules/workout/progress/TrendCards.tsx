import { kgToLb } from '@/lib/progress'
import type { LiftSignal } from '@/lib/progressTrends'


/**
 * Rate of change per key lift, under the trend chart.
 *
 * A chart shows the shape; this says how fast. A lift with one session has no
 * direction yet and says so rather than showing a zero, which would read as
 * "not moving" instead of "not enough data".
 */
export function TrendRates({ signals }: { signals: LiftSignal[] }) {
  if (signals.length === 0) return null
  return (
    <div className="flex flex-col" style={{ gap: 6 }}>
      {signals.map(sig => {
        const rate = sig.trend ? kgToLb(sig.trend.slopeKgPerWeek) : null
        const rising = (rate ?? 0) > 0.05
        const falling = (rate ?? 0) < -0.05
        return (
          <div key={sig.exerciseId} className="flex items-baseline justify-between" style={{ gap: 12 }}>
            <span style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>{sig.name}</span>
            {rate === null ? (
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)' }}>not enough sessions</span>
            ) : (
              <span
                style={{
                  fontSize: 'var(--text-base)', fontWeight: 700, fontVariantNumeric: 'tabular-nums',
                  color: rising ? 'var(--ok)' : falling ? 'var(--red)' : 'var(--ink-faint)',
                }}
              >
                {rate > 0 ? '+' : ''}{Math.round(rate * 10) / 10} lb/week
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
