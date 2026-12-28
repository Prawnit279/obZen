import { useEffect, useId, useRef, useState } from 'react'
import { chartStyleFor } from '@/config/chartStyles'
import type { BarStyle, ChartStyle } from '@/config/chartStyles'
import { useThemeStore } from '@/store/useThemeStore'
import { SeriesFill, SeriesLine } from './SeriesLine'
import type { Pt } from './SeriesLine'

/**
 * SVG chart primitives for the Progress view.
 *
 * Three forms, chosen by what the data is rather than by caller preference: one
 * series gets an area, several lifts share one axis, and totals over time get
 * bars. How each is drawn — glow, points, blocks — belongs to the theme and
 * comes from `chartStyles.ts`; where each mark sits never does.
 *
 * A lift keeps one hue everywhere it appears, and is named at the end of its
 * line, so nothing is distinguished by colour alone.
 */

const W = 300
const H = 140
const ML = 30
const MR = 8
const MT = 10
const MB = 22

const GRID = 'var(--hairline-soft)'
const TICK = 'var(--ink-faint)'

/**
 * Fixed hue per movement pattern, so a lift does not change colour when another
 * one joins the chart. Matched on the movement's name; anything unrecognised
 * falls back to cycling the same five.
 */
const LIFT_HUES: [RegExp, string][] = [
  [/squat|leg press|lunge|step.?up|hack/, 'var(--lift-squat)'],
  [/deadlift|rdl|good morning|hip thrust|glute|leg curl/, 'var(--lift-deadlift)'],
  [/bench|press|dip|push.?up|chest|fly/, 'var(--lift-bench)'],
  [/row|pull|lat |curl|face pull|raise|shrug/, 'var(--lift-row)'],
  [/plank|crunch|ab |dead bug|hollow|pallof|carry|twist|knee raise/, 'var(--lift-core)'],
]
const HUE_CYCLE = [
  'var(--lift-squat)', 'var(--lift-bench)', 'var(--lift-deadlift)',
  'var(--lift-row)', 'var(--lift-core)',
]

export function liftHue(name: string, fallbackIndex = 0): string {
  const k = name.toLowerCase()
  for (const [pattern, hue] of LIFT_HUES) if (pattern.test(k)) return hue
  return HUE_CYCLE[fallbackIndex % HUE_CYCLE.length]
}

/** 'Barbell Squat' → 'Squat': short enough to sit at the end of a line. */
export function shortLiftName(name: string): string {
  return name.replace(/^Barbell\s+/i, '').split(' ')[0]
}

/**
 * Moves labels apart until none overlap, keeping their order and staying as
 * near their lines as the room allows.
 */
export function spreadLabels(ys: number[], gap: number, min: number, max: number): number[] {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b])
  const placed: number[] = []
  order.forEach((_, k) => {
    const want = Math.max(min, ys[order[k]])
    placed.push(k === 0 ? want : Math.max(want, placed[k - 1] + gap))
  })
  // Anything pushed past the floor pushes back up through its neighbours.
  for (let k = placed.length - 1; k >= 0; k--) {
    const ceiling = k === placed.length - 1 ? max : placed[k + 1] - gap
    placed[k] = Math.min(placed[k], ceiling)
  }
  const out: number[] = []
  order.forEach((i, k) => { out[i] = placed[k] })
  return out
}

/** The active theme's way of drawing charts. */
export function useChartStyle(): ChartStyle {
  return chartStyleFor(useThemeStore(s => s.activeTheme))
}

/** `useId` with the colons taken out, which `url(#…)` cannot carry. */
function useSvgId(): string {
  return useId().replace(/:/g, '')
}

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000

/**
 * Where each date sits. By session, every column is the same width; by time, a
 * fortnight off is drawn as a fortnight.
 */
function dateScale(dates: string[], left: number, right: number, byTime: boolean): (i: number) => number {
  if (dates.length === 1) return () => left
  const first = dayNumber(dates[0])
  const span = dayNumber(dates[dates.length - 1]) - first
  return i => left + (byTime ? (dayNumber(dates[i]) - first) / span : i / (dates.length - 1)) * (right - left)
}

export function ChartEmpty({ text }: { text: string }) {
  return (
    <div className="py-8 text-center" style={{ fontSize: 'var(--text-base)', color: 'var(--ink-faint)' }}>
      {text}
    </div>
  )
}

/**
 * Gridlines at numbers a person would actually say.
 *
 * The old version returned the padded minimum, the midpoint and the padded
 * maximum, which on a real range gave 212 / 324 / 436 — three values nobody
 * thinks in, so a point could only be read by doing arithmetic against them.
 * These land on a 1, 2 or 5 step scaled to the range, so the lines fall on 200,
 * 250, 300 and a reader can place anything between them by eye.
 */
export function niceTicks(min: number, max: number, target = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return Number.isFinite(min) ? [min] : []
  }

  const magnitude = 10 ** Math.floor(Math.log10((max - min) / target))
  // 1, 2 and 5 are the steps that read as round at any magnitude, and the
  // neighbouring decades are included so a short range is not forced onto a
  // step too coarse to put more than two lines on the chart.
  //
  // 2.5 is deliberately absent: it is round to look at but its decimals do not
  // survive the magnitude-based rounding below, and a 0-to-10 axis came out as
  // 0, 3, 5, 8, 10.
  const steps = [...new Set(
    [1, 2, 5, 10].flatMap(m => [m * magnitude / 10, m * magnitude, m * magnitude * 10])
  )].sort((a, b) => a - b)

  const build = (step: number): number[] => {
    // Enough decimals to express the step exactly and no more: 3 × 0.2 is
    // 0.6000000000000001 in binary floating point, which would become a label.
    const decimals = Math.max(0, -Math.floor(Math.log10(step)))
    const out: number[] = []
    for (let t = Math.ceil(min / step) * step; t <= max + step * 1e-9; t += step) {
      out.push(Number(t.toFixed(decimals)))
      if (out.length > 40) break          // a step far too small for the range
    }
    return out
  }

  // Pick the step that lands nearest the number of gridlines asked for, with a
  // strong preference for at least three — two lines on a chart is barely a
  // scale, which is what rounding the step alone kept producing.
  let best: number[] | null = null
  let bestScore = Infinity
  for (const step of steps) {
    const ticks = build(step)
    if (ticks.length < 2) continue
    const score = Math.abs(ticks.length - target) + (ticks.length < 3 ? 10 : 0)
    if (score < bestScore) { bestScore = score; best = ticks }
  }
  return best ?? [min]
}

function fmt(n: number): string {
  if (Math.abs(n) >= 1000) return `${Math.round(n / 100) / 10}k`
  return Math.abs(n) >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10)
}

/**
 * Monotone cubic (Fritsch–Carlson) through the points, as béziers.
 *
 * Catmull–Rom was here first and overshot: its control points reach past the
 * values either side of a turn, so a squat that went 235 → 215 → 240 was drawn
 * dipping below 215 and cresting above 240. On a lane normalised to its own
 * range that invented visible troughs which never happened.
 *
 * This interpolation cannot do that. Tangents are flattened to zero at every
 * local extreme, so the curve stays within the data it was given — the line is
 * still smooth, but every bend in it corresponds to a session.
 */
export function monotoneCubic(pts: [number, number][]): string {
  // Points sharing an x would divide by a zero-length run; the first wins.
  const p = pts.filter((pt, i) => i === 0 || pt[0] !== pts[i - 1][0])

  if (p.length === 0) return ''
  const at = (i: number) => `${p[i][0].toFixed(1)},${p[i][1].toFixed(1)}`
  if (p.length === 1) return `M${at(0)}`

  const n = p.length
  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = p[i + 1][0] - p[i][0]
    slope[i] = (p[i + 1][1] - p[i][1]) / dx[i]
  }

  // Tangent at each point: zero wherever the direction turns, so the curve
  // cannot overshoot; the weighted harmonic mean of the neighbours otherwise.
  // Two points alone have no neighbours to bend towards, so they ease out of
  // one and into the other rather than being ruled straight across.
  const t: number[] = [n === 2 ? 0 : slope[0]]
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      t[i] = 0
    } else {
      const w1 = 2 * dx[i] + dx[i - 1]
      const w2 = dx[i] + 2 * dx[i - 1]
      t[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i])
    }
  }
  t[n - 1] = n === 2 ? 0 : slope[n - 2]

  let d = `M${at(0)}`
  for (let i = 0; i < n - 1; i++) {
    const c1y = p[i][1] + (t[i] * dx[i]) / 3
    const c2y = p[i + 1][1] - (t[i + 1] * dx[i]) / 3
    d += ` C${(p[i][0] + dx[i] / 3).toFixed(1)},${c1y.toFixed(1)}`
       + ` ${(p[i + 1][0] - dx[i] / 3).toFixed(1)},${c2y.toFixed(1)}`
       + ` ${at(i + 1)}`
  }
  return d
}

// ── Line chart ───────────────────────────────────────────────────────────────

export interface LineSeries {
  label: string
  points: { date: string; value: number }[]
}

interface LineChartProps {
  series: LineSeries[]
  /** Optional horizontal goal line, e.g. 0 kg assistance. */
  goal?: { value: number; label: string }
  yLabel?: string
  /** Space sessions by date rather than evenly. */
  byTime?: boolean
}

/** Picks the form the data calls for: one series reads as an area, several as lanes. */
export function LineChart({ series, goal, yLabel, byTime = false }: LineChartProps) {
  const withData = series.filter(s => s.points.length > 0)
  if (withData.length === 0) return <ChartEmpty text="No data logged yet." />
  return withData.length === 1
    ? <AreaChart series={withData[0]} goal={goal} yLabel={yLabel} byTime={byTime} />
    : <MultiLineChart series={withData} yLabel={yLabel} byTime={byTime} />
}

// ── Area chart — one series, the form that carries a screen ──────────────────

function AreaChart({
  series, goal, yLabel, byTime,
}: { series: LineSeries; goal?: LineChartProps['goal']; yLabel?: string; byTime: boolean }) {
  const id = useSvgId()
  const style = useChartStyle().line
  const values = series.points.map(p => p.value)
  if (goal) values.push(goal.value)
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const pad = rawMax === rawMin ? Math.max(1, rawMax * 0.1) : (rawMax - rawMin) * 0.15
  const min = Math.max(0, rawMin - pad)
  const max = rawMax + pad

  const n = series.points.length
  const dates = series.points.map(p => p.date)
  const x = dateScale(dates, ML, W - MR, byTime)
  const y = (v: number) => MT + (1 - (v - min) / (max - min)) * (H - MT - MB)

  const pts = series.points.map((p, i): Pt => [x(i), y(p.value)])
  const line = monotoneCubic(pts)
  const baseline = MT + (H - MT - MB)
  const last = pts[pts.length - 1]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={yLabel ?? series.label}>
      {/* One series always gets its area: it is the form, whatever the theme. */}
      <SeriesFill id={`${id}f`} d={line} pts={pts} color="var(--chart-from)" fill={style.fill ?? [0.36, 0]} baseline={baseline} />

      {niceTicks(min, max).map(t => (
        <g key={t}>
          <line x1={ML} y1={y(t)} x2={W - MR} y2={y(t)} stroke={GRID} strokeWidth="0.5" />
          <text x={ML - 4} y={y(t) + 3} textAnchor="end" style={{ fontSize: 'var(--text-lg)' }} fill={TICK}>{fmt(t)}</text>
        </g>
      ))}

      {goal && (
        <g>
          <line
            x1={ML} y1={y(goal.value)} x2={W - MR} y2={y(goal.value)}
            stroke="var(--ok)" strokeWidth="1" strokeDasharray="3 2"
          />
          <text x={W - MR} y={y(goal.value) - 4} textAnchor="end" style={{ fontSize: 'var(--text-lg)' }} fill="var(--ok)">
            {goal.label}
          </text>
        </g>
      )}

      <SeriesLine id={`${id}l`} d={line} pts={pts} color="var(--chart-from)" style={style} />
      {/* The live value — where the eye should land. */}
      <circle cx={last[0]} cy={last[1]} r="4" fill="var(--chart-surface)" stroke="var(--chart-from)" strokeWidth="2.25" />

      <text x={ML} y={H - 6} style={{ fontSize: 'var(--text-lg)' }} fill={TICK}>{dates[0]?.slice(5)}</text>
      {n > 1 && (
        <text x={W - MR} y={H - 6} textAnchor="end" style={{ fontSize: 'var(--text-lg)' }} fill={TICK}>
          {dates[n - 1].slice(5)}
        </text>
      )}
    </svg>
  )
}

// ── Multi-line chart — several lifts on one axis ─────────────────────────────

/**
 * Every lift on one shared axis, each named at the end of its line.
 *
 * This replaced a per-lift lane chart. Lanes let a light movement and a heavy
 * one both fill their own strip, which reads well until you try to compare
 * them — the shapes are drawn to different scales, so a lift that gained ten
 * pounds looks exactly like one that gained a hundred.
 *
 * One axis costs something and it is worth being honest about it: lifts far
 * apart in absolute weight sit far apart vertically, so a light movement's
 * progress is compressed. What you get back is that every line is directly
 * comparable and the y-axis means one thing, which is what a reader assumes a
 * chart does anyway.
 */
function MultiLineChart({ series, yLabel, byTime }: { series: LineSeries[]; yLabel?: string; byTime: boolean }) {
  const id = useSvgId()
  const style = useChartStyle().line
  // Which session is being read, if any. Null means "show me the latest",
  // which is the question the chart answers when nobody has asked another.
  const [picked, setPicked] = useState<number | null>(null)

  const height = 168
  const legendGap = 26              // room under the plot for dates
  const plotBottom = height - legendGap
  // The right margin holds each lift's name and current value, so a line is
  // read where it ends rather than matched back to a key.
  const valueGutter = 52

  const dates = [...new Set(series.flatMap(s => s.points.map(p => p.date)))].sort()
  const values = series.flatMap(s => s.points.map(p => p.value))

  // Pad the range so the top and bottom lines are not drawn on the frame.
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const pad = rawMax === rawMin ? Math.max(1, rawMax * 0.1) : (rawMax - rawMin) * 0.12
  const min = Math.max(0, rawMin - pad)
  const max = rawMax + pad

  const plotRight = W - valueGutter
  const xAt = dateScale(dates, ML, plotRight, byTime)
  const x = (date: string) => xAt(dates.indexOf(date))
  const y = (v: number) => MT + (1 - (v - min) / (max - min)) * (plotBottom - MT)

  const lines = series.map((s, i) => {
    const pts = s.points.map((p): Pt => [x(p.date), y(p.value)])
    const vals = s.points.map(p => p.value)
    return {
      label: s.label,
      hue: liftHue(s.label, i),
      pts,
      d: monotoneCubic(pts),
      peak: Math.max(...vals),
      end: pts[pts.length - 1],
      latest: vals[vals.length - 1],
      /** The value on the session being read, if this lift was trained then. */
      at: (i: number) => s.points.find(p => p.date === dates[i])?.value ?? null,
      delta: s.points.length > 1 ? vals[vals.length - 1] - vals[0] : null,
    }
  })
  const labelYs = spreadLabels(lines.map(l => l.end[1]), 25, MT + 8, plotBottom - 12)

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={yLabel ?? 'Estimated 1RM per lift'}>
        {/* Heaviest first, so a lighter lift's area lies in front of it. */}
        {style.fill && [...lines].sort((a, b) => b.peak - a.peak).map((l, i) => (
          <SeriesFill
            key={l.label} id={`${id}f${i}`} d={l.d} pts={l.pts}
            color={l.hue} fill={style.fill!} baseline={plotBottom}
          />
        ))}

        {style.grid && [0.2, 0.4, 0.6, 0.8].map(t => {
          const gx = ML + t * (plotRight - ML)
          return <line key={t} x1={gx} y1={MT} x2={gx} y2={plotBottom} stroke="var(--border-strong)" strokeWidth="0.5" />
        })}

        {/* Shared gridlines — one scale, so these mean the same for every lift. */}
        {niceTicks(min, max).map(t => (
          <g key={t}>
            <line x1={ML} y1={y(t)} x2={plotRight} y2={y(t)} stroke={GRID} strokeWidth="0.5" />
            <text x={ML - 4} y={y(t) + 3} textAnchor="end" style={{ fontSize: 'var(--text-base)' }} fill={TICK}>{fmt(t)}</text>
          </g>
        ))}

        {/* The session being read, marked down the whole plot so every lift's
            value at that date can be found at a glance. */}
        {picked !== null && (
          <line
            x1={xAt(picked)} y1={MT} x2={xAt(picked)} y2={plotBottom}
            stroke="var(--ink-faint)" strokeWidth="0.75" strokeDasharray="2 2"
          />
        )}

        {lines.map((l, i) => {
          const readAt = picked === null ? null : l.at(picked)
          return (
          <g key={l.label}>
            {/* A lift with one session has no line to draw, only a point. */}
            <SeriesLine id={`${id}l${i}`} d={l.d} pts={l.pts} color={l.hue} style={style} />
            <circle cx={l.end[0]} cy={l.end[1]} r="3.4" fill={l.hue} stroke="var(--chart-surface)" strokeWidth="1.4" />
            {/* Named in ink, not in the lift's hue: the dot carries the colour
                and the words have to be readable. */}
            <text x={plotRight + 7} y={labelYs[i] - 1} fill="var(--ink-dim)" style={{ fontSize: 'var(--text-2xs)' }}>
              {shortLiftName(l.label)}
            </text>
            <text x={plotRight + 7} y={labelYs[i] + 11} fill="var(--ink)" style={{ fontSize: 'var(--text-sm)', fontWeight: 700 }}>
              {fmt(l.latest)}
            </text>
            {readAt !== null && (
              <circle cx={xAt(picked!)} cy={y(readAt)} r="3.4" fill={l.hue}
                      stroke="var(--chart-surface)" strokeWidth="1.2" />
            )}
          </g>
        )})}

        {/* One tap target per session, the full height of the plot — a data
            point is a few pixels across and a finger is not. */}
        {dates.map((date, i) => {
          // Each session owns the ground halfway to its neighbours.
          const from = i === 0 ? ML : (xAt(i - 1) + xAt(i)) / 2
          const to = i === dates.length - 1 ? plotRight : (xAt(i) + xAt(i + 1)) / 2
          return (
            <rect
              key={date}
              x={from} y={MT}
              width={to - from} height={plotBottom - MT}
              fill="transparent" style={{ cursor: 'pointer' }}
              onClick={() => setPicked(picked === i ? null : i)}
            />
          )
        })}

        <text x={ML} y={height - 8} style={{ fontSize: 'var(--text-base)' }} fill={TICK}>{dates[0]?.slice(5)}</text>
        {dates.length > 1 && (
          <text x={plotRight} y={height - 8} textAnchor="end" style={{ fontSize: 'var(--text-base)' }} fill={TICK}>
            {dates[dates.length - 1].slice(5)}
          </text>
        )}
      </svg>

      {/* Key and readout in one. Each swatch sits beside its lift's name and value;
          and when a session is being read it shows that day's
          numbers rather than the latest, so there is one place to look. */}
      <div style={{ marginTop: 8 }}>
        <div
          className="flex items-baseline justify-between"
          style={{ marginBottom: 6, minHeight: 18 }}
        >
          <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
            {picked === null ? 'Latest' : dates[picked]}
          </span>
          {picked !== null && (
            <button
              onClick={() => setPicked(null)}
              style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)' }}
            >
              Back to latest
            </button>
          )}
        </div>

        <div className="flex flex-wrap" style={{ gap: '6px 14px' }}>
          {lines.map(l => {
            const readAt = picked === null ? l.latest : l.at(picked)
            return (
              <span key={l.label} className="flex items-baseline" style={{ gap: 6 }}>
                <svg width="16" height="6" aria-hidden="true" style={{ alignSelf: 'center' }}>
                  <line x1="0" y1="3" x2="16" y2="3" stroke={l.hue} strokeWidth="2.5" strokeLinecap="round" />
                </svg>
                <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>{l.label}</span>
                <span
                  style={{
                    fontSize: 'var(--text-md)', fontWeight: 700,
                    color: readAt === null ? 'var(--ink-dim)' : 'var(--ink)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {/* Not trained that day is a real answer, and a different one
                      from a weight of zero. */}
                  {readAt === null ? 'not trained' : fmt(readAt)}
                </span>
                {picked === null && (
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
                    {l.delta === null
                      ? 'one session'
                      : `${l.delta > 0 ? '+' : ''}${fmt(l.delta)}`}
                  </span>
                )}
              </span>
            )
          })}
        </div>

        {dates.length > 1 && (
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)', marginTop: 6 }}>
            Tap the chart to read a session.
          </p>
        )}
      </div>
    </div>
  )
}

// ── Bar chart ────────────────────────────────────────────────────────────────

export interface BarDatum {
  label: string
  value: number
}

interface BarChartProps {
  data: BarDatum[]
  unit?: string
  /**
   * Told which bar is lit, when a caller needs to show more about that period
   * than a bar can hold. Optional, and the chart keeps owning the selection
   * either way — this reports, it does not control.
   */
  onSelect?: (index: number) => void
}

const BAR_FILL: Record<BarStyle['fill'], string> = {
  gradient: 'linear-gradient(180deg, var(--chart-from), var(--chart-to))',
  solid: 'var(--chart-from)',
  heat: 'linear-gradient(0deg, var(--chart-from), var(--chart-to))',
  outline: 'color-mix(in srgb, var(--chart-from) 22%, transparent)',
}

/** 6px blocks with a 2px gap, cut from the floor up. */
const BLOCK_MASK = 'repeating-linear-gradient(0deg, #000 0 6px, transparent 6px 8px)'

/** One bar, `pct` of its column tall. Unlit bars are the same bar, quieter. */
function Bar({ style, pct, on }: { style: BarStyle; pct: number; on: boolean }) {
  return (
    <span
      data-bar
      className="absolute bottom-0"
      style={{
        left: 0, right: 0, minHeight: 3, height: `${pct}%`,
        borderRadius: style.blocks ? 0 : 'var(--r-bar)',
        background: BAR_FILL[style.fill],
        // Heat is read against the whole column: a short bar stays at the cool
        // end instead of squeezing the full ramp into itself.
        ...(style.fill === 'heat' ? { backgroundSize: `100% ${10000 / pct}%`, backgroundPosition: 'bottom' } : {}),
        ...(style.blocks ? { maskImage: BLOCK_MASK, WebkitMaskImage: BLOCK_MASK } : {}),
        boxShadow: style.fill === 'outline'
          ? 'inset 0 0 0 1px var(--chart-from)'
          : style.glow && on ? '0 0 16px rgb(var(--accent-soft-rgb) / 0.44)' : 'none',
        opacity: on ? 1 : 0.45,
        transition: 'opacity var(--t-fast) ease',
      }}
    />
  )
}

/** Narrowest a bar can get before its week label stops being readable. */
const BAR_MIN_WIDTH = 26

export function BarChart({ data, unit = '', onSelect }: BarChartProps) {
  const style = useChartStyle().bar
  const [selected, setSelected] = useState<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  // Open on the most recent week, not the oldest. The readout below already
  // falls back to the latest period with data, so starting at the far left
  // showed one week while naming another.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [data.length])

  if (data.length === 0) return <ChartEmpty text="No volume logged yet." />

  const max = Math.max(...data.map(d => d.value), 1)
  // Nothing selected falls back to the most recent period that has data.
  const lastWithValue = data.reduce((acc, d, i) => (d.value > 0 ? i : acc), -1)
  const lit = selected ?? lastWithValue
  const pill = lit >= 0 ? data[lit] : null

  return (
    <div style={{ position: 'relative' }}>
      {/* The readout lives in a fixed slot. Anchoring it to the bar would push
          it out of the card as soon as a bar is tall, since the bar's own
          height scales with the value. */}
      <div
        style={{
          position: 'absolute', top: 0, left: 0, zIndex: 2, pointerEvents: 'none',
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '4px 9px', borderRadius: 'var(--r-pill)',
          background: 'var(--elevated)', border: '1px solid var(--border-strong)',
          opacity: pill ? 1 : 0,
          transition: 'opacity var(--t-fast) ease',
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: 2, background: 'var(--chart-from)' }} />
        <span
          style={{
            fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--ink)',
            whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
          }}
        >
          {pill ? `${pill.label} · ${fmt(pill.value)}${unit ? ` ${unit}` : ''}` : ''}
        </span>
      </div>

      {/* A long range scrolls rather than widening the page. Without this the
          bars are flex-1 but still cannot shrink past their own label, since a
          flex item's min-width defaults to auto — so a year of weeks pushed the
          whole layout sideways instead of overflowing this one row. */}
      <div
        data-bar-scroller
        ref={scroller}
        style={{
          overflowX: 'auto', overflowY: 'hidden',
          WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none',
        }}
      >
        <div
          data-bar-row
          className="flex items-end"
          // The padding clears the readout, which would otherwise cover the first bar.
          style={{ gap: 7, height: 134, paddingTop: 36, minWidth: '100%' }}
        >
        {data.map((d, i) => {
          const on = i === lit && d.value > 0
          const pct = Math.max(3, Math.round((d.value / max) * 100))
          return (
            <button
              // Keyed by position, not by label. Labels are week numbers, and
              // a range longer than a year contains two "W23" — React treats
              // duplicate keys as undefined behaviour and warns on every
              // render. The series is positional and never reordered, so the
              // index is the stable identity here.
              key={i}
              onClick={() => {
                // Tapping the lit bar clears the selection, which falls back
                // to the latest period with data — so the caller is told that
                // index rather than "nothing", and never has to render a
                // readout with no period behind it.
                //
                // Except when there is no such period: `lastWithValue` is -1
                // on all-zero data, and reporting that had callers index their
                // own list with -1 and render `undefined`. Falling back to the
                // bar actually tapped keeps the report a real index — the
                // period is empty, which is a fine thing to show, rather than
                // absent, which is not.
                const next = selected === i ? null : i
                setSelected(next)
                const reported = next ?? lastWithValue
                onSelect?.(reported >= 0 ? reported : i)
              }}
              aria-pressed={on}
              aria-label={`${d.label}: ${fmt(d.value)}${unit ? ` ${unit}` : ''}`}
              className="flex flex-col items-center justify-end"
              style={{
                gap: 8, height: '100%', border: 'none', background: 'transparent',
                cursor: 'pointer', padding: 0,
                // Grow to share a short range, never shrink below the width a
                // week label needs to stay legible.
                flex: `1 0 ${BAR_MIN_WIDTH}px`, minWidth: BAR_MIN_WIDTH,
              }}
            >
              {/* The column the bar is measured against. It takes the room left
                  above the label; sized against the whole button instead, any
                  bar past two-thirds was squashed to one height. */}
              <span
                className="relative flex-1"
                style={{
                  width: `${style.width * 100}%`, minHeight: 0,
                  borderRadius: 'var(--r-bar)',
                  background: style.track ? 'var(--chart-track)' : 'transparent',
                }}
              >
                {d.value > 0
                  ? <Bar style={style} pct={pct} on={on} />
                  // An empty period is neutral, never a faint accent — absence
                  // should not read as a small amount of something.
                  : <span
                      className="absolute inset-x-0 bottom-0"
                      style={{ height: 3, borderRadius: 'var(--r-bar)', background: 'var(--ink-ghost)' }}
                    />}
              </span>
              <span
                className="uppercase"
                style={{
                  fontSize: 'var(--text-xs)', fontWeight: 500, letterSpacing: '0.06em',
                  color: on ? 'var(--ink)' : 'var(--ink-faint)',
                }}
              >
                {d.label}
              </span>
            </button>
          )
        })}
        </div>
      </div>
    </div>
  )
}
