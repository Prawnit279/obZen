import { useId } from 'react'
import { chartStyleFor } from '@/config/chartStyles'
import type { GaugeStyle } from '@/config/chartStyles'
import { useThemeStore } from '@/store/useThemeStore'

const SIZE = 120
const C = SIZE / 2
const R = 44

/** A point on the dial. Angles run clockwise from twelve o'clock. */
function polar(r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180
  return [C + r * Math.cos(a), C + r * Math.sin(a)]
}

function arcPath(from: number, sweep: number): string {
  // A full circle's ends coincide and the arc command draws nothing.
  const s = Math.min(sweep, 359.99)
  const [x1, y1] = polar(R, from)
  const [x2, y2] = polar(R, from + s)
  return `M${x1.toFixed(2)},${y1.toFixed(2)} A${R},${R} 0 ${s > 180 ? 1 : 0} 1 ${x2.toFixed(2)},${y2.toFixed(2)}`
}

function Arc({ gauge, share, target, gradientId }: {
  gauge: Extract<GaugeStyle, { shape: 'arc' }>
  share: number
  target: number
  gradientId: string
}) {
  const from = gauge.sweep === 360 ? 0 : -gauge.sweep / 2
  const cap = gauge.round ? 'round' : 'butt'
  const at = from + gauge.sweep * share
  return (
    <>
      <path d={arcPath(from, gauge.sweep)} fill="none" stroke="var(--chart-track)" strokeWidth={gauge.width} strokeLinecap={cap} />
      {share > 0 && (
        <path
          data-gauge-value
          d={arcPath(from, gauge.sweep * share)} fill="none"
          stroke={`url(#${gradientId})`} strokeWidth={gauge.width} strokeLinecap={cap}
        />
      )}
      {/* One tick per training day, so the dial can be counted. */}
      {gauge.ticks && Array.from({ length: target + 1 }, (_, i) => {
        const deg = from + (gauge.sweep * i) / target
        const [x1, y1] = polar(R + gauge.width / 2 + 3, deg)
        const [x2, y2] = polar(R + gauge.width / 2 + 8, deg)
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink-faint)" strokeWidth="1.5" />
      })}
      {gauge.needle && (
        <>
          <polygon
            points={[polar(R - 11, at), polar(4, at + 90), polar(4, at - 90)].map(p => p.map(n => n.toFixed(2)).join(',')).join(' ')}
            fill="var(--ink)"
          />
          <circle cx={C} cy={C} r="5" fill="var(--ink)" />
        </>
      )}
    </>
  )
}

function Bar({ gauge, share, trained, target }: {
  gauge: Extract<GaugeStyle, { shape: 'bar' }>
  share: number
  trained: number
  target: number
}) {
  if (gauge.blocks) {
    return (
      <div className="flex" style={{ gap: 3 }}>
        {Array.from({ length: target }, (_, i) => (
          <span
            key={i} className="flex-1"
            style={{ height: 14, borderRadius: 'var(--r-bar)', background: i < trained ? 'var(--chart-from)' : 'var(--chart-track)' }}
          />
        ))}
      </div>
    )
  }
  return (
    <div style={{ height: 10, borderRadius: 'var(--r-pill)', background: 'var(--chart-track)', overflow: 'hidden' }}>
      <div style={{ width: `${share * 100}%`, height: '100%', borderRadius: 'var(--r-pill)', background: 'var(--chart-from)' }} />
    </div>
  )
}

interface Props {
  /** Days trained so far this week. */
  trained: number
  /** Days that make a week count. */
  target: number
}

/** This week against the number of days that make a week count. */
export function WeekGauge({ trained, target }: Props) {
  const gradientId = `gauge${useId().replace(/:/g, '')}`
  const { gauge } = chartStyleFor(useThemeStore(s => s.activeTheme))
  const share = Math.min(1, trained / target)
  const left = target - trained

  const note = left > 0
    ? `${left} more ${left === 1 ? 'day' : 'days'} and this week counts.`
    : left === 0 ? 'This week counts.' : `This week counts, with ${-left} extra.`
  const count = <>{trained}<span style={{ color: 'var(--ink-dim)' }}>/{target}</span></>
  const figure = { fontSize: 'var(--text-6xl)', fontWeight: 700, color: 'var(--ink)', lineHeight: 1.1 } as const

  return (
    <>
      <h4 style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>This week</h4>
      <div
        role="img"
        aria-label={`${trained} of ${target} training days this week`}
      >
        {gauge.shape === 'bar' ? (
          <div className="flex flex-col" style={{ gap: 10 }}>
            <span style={figure}>{count}</span>
            <Bar gauge={gauge} share={share} trained={trained} target={target} />
          </div>
        ) : (
          <div className="flex flex-col items-center">
            {/* A half dial leaves its lower half empty, so crop to the hub. */}
            <div className="relative" style={{ width: 150 }}>
              <svg viewBox={`6 6 ${SIZE - 12} ${gauge.sweep === 180 ? 64 : SIZE - 12}`} className="w-full block" aria-hidden="true">
                <defs>
                  <linearGradient id={gradientId}>
                    <stop offset="0%" style={{ stopColor: 'var(--chart-to)' }} />
                    <stop offset="100%" style={{ stopColor: 'var(--chart-from)' }} />
                  </linearGradient>
                </defs>
                <Arc gauge={gauge} share={share} target={target} gradientId={gradientId} />
              </svg>
              {!gauge.needle && (
                <span
                  className="absolute inset-x-0 text-center"
                  style={{ ...figure, ...(gauge.sweep === 180 ? { bottom: 0 } : { top: '50%', transform: 'translateY(-50%)' }) }}
                >
                  {count}
                </span>
              )}
            </div>
            {/* The needle's hub is where the figure would sit. */}
            {gauge.needle && <span style={figure}>{count}</span>}
          </div>
        )}
      </div>
      <p style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>{note}</p>
    </>
  )
}
