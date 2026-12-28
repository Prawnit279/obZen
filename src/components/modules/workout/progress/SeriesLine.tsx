import type { LineStyle } from '@/config/chartStyles'

export type Pt = [x: number, y: number]

/** Closer together than this, a marker per session is a smear, not a reading. */
const MIN_POINT_SPACING = 9

interface Shared {
  /** Unique within the page: gradients and filters are looked up globally. */
  id: string
  d: string
  color: string
  style: LineStyle
}

/**
 * The area under a line.
 *
 * Painted over a surface-coloured copy of itself, so where two lifts overlap
 * the nearer one covers the further rather than mixing into a third colour that
 * belongs to neither.
 */
export function SeriesFill({ id, d, pts, color, fill, baseline }: {
  id: string
  d: string
  pts: Pt[]
  color: string
  fill: [number, number]
  baseline: number
}) {
  if (pts.length < 2) return null
  const area = `${d} L${pts[pts.length - 1][0].toFixed(1)},${baseline} L${pts[0][0].toFixed(1)},${baseline} Z`
  const top = Math.min(...pts.map(p => p[1]))
  return (
    <g>
      <defs>
        {/* In user space: a flat line has no bounding-box height to scale to. */}
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={top} y2={baseline}>
          <stop offset="0%" style={{ stopColor: color, stopOpacity: fill[0] }} />
          <stop offset="100%" style={{ stopColor: color, stopOpacity: fill[1] }} />
        </linearGradient>
      </defs>
      <path d={area} fill="var(--chart-surface)" />
      <path d={area} fill={`url(#${id})`} />
    </g>
  )
}

/** The line itself, with whatever markers the theme gives it. */
export function SeriesLine({ id, d, pts, color, style }: Shared & { pts: Pt[] }) {
  const span = pts.length > 1 ? pts[pts.length - 1][0] - pts[0][0] : 0
  const showPoints = style.points && pts.length > 1 && span / (pts.length - 1) >= MIN_POINT_SPACING

  return (
    <g>
      {style.glow && (
        <defs>
          {/* User space again. Sized by bounding box, a filter on a perfectly
              level line has zero height and the line disappears with it. */}
          <filter id={id} filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="180">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
      )}
      {pts.length > 1 && style.halo && (
        <path d={d} fill="none" stroke={color} strokeWidth={style.width * 4} strokeOpacity="0.2" strokeLinecap="round" />
      )}
      {pts.length > 1 && (
        <path
          d={d} fill="none" stroke={color} strokeWidth={style.width}
          strokeLinecap="round" strokeLinejoin="round"
          filter={style.glow ? `url(#${id})` : undefined}
        />
      )}
      {showPoints && pts.slice(0, -1).map(([x, y], i) => (
        style.points === 'square'
          ? <rect key={i} x={x - 2.5} y={y - 2.5} width="5" height="5" fill={color} />
          : <circle
              key={i} cx={x} cy={y} r="2.8"
              fill={style.points === 'hollow' ? 'var(--chart-surface)' : color}
              stroke={color} strokeWidth="1.4"
            />
      ))}
    </g>
  )
}
