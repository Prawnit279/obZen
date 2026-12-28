import type { ThemeId } from '@/store/useThemeStore'

/**
 * How a theme draws its charts.
 *
 * Colour comes from the stylesheet; this is the part CSS cannot reach — whether
 * a line has points, whether a bar is one shape or a stack of blocks. The same
 * numbers go in whatever the theme, so a style may change how a mark looks and
 * never where it sits.
 */
export interface LineStyle {
  width: number
  glow?: boolean
  /** Wide translucent stroke behind the line. */
  halo?: boolean
  /** Area under the line: opacity at the top, and at the baseline. */
  fill?: [top: number, bottom: number]
  points?: 'dot' | 'hollow' | 'square'
  /** Vertical rules as well as horizontal ones. */
  grid?: boolean
}

export interface BarStyle {
  /** Share of the column the bar takes, 0–1. */
  width: number
  fill: 'gradient' | 'solid' | 'heat' | 'outline'
  /** Paint the empty part of the column. */
  track?: boolean
  /** Cut the bar into stacked blocks. */
  blocks?: boolean
  glow?: boolean
}

export type GaugeStyle =
  | { shape: 'arc'; sweep: 180 | 270 | 360; width: number; round?: boolean; needle?: boolean; ticks?: boolean }
  | { shape: 'bar'; blocks?: boolean }

export interface ChartStyle {
  line: LineStyle
  bar: BarStyle
  gauge: GaugeStyle
}

/** Amethyst's, and any theme's that does not say otherwise. */
export const DEFAULT_CHART_STYLE: ChartStyle = {
  line: { width: 2, glow: true },
  bar: { width: 1, fill: 'gradient', glow: true },
  gauge: { shape: 'arc', sweep: 360, width: 7, round: true },
}

const CHART_STYLES: Partial<Record<ThemeId, ChartStyle>> = {
  carbon: {
    line: { width: 2, points: 'hollow' },
    bar: { width: 0.9, fill: 'solid' },
    gauge: { shape: 'bar' },
  },
  ant: {
    line: { width: 2, fill: [0.16, 0] },
    bar: { width: 0.7, fill: 'solid' },
    gauge: { shape: 'arc', sweep: 360, width: 8, round: true },
  },
  shadcn: {
    line: { width: 2, fill: [0.2, 0.2] },
    bar: { width: 1, fill: 'solid' },
    gauge: { shape: 'bar' },
  },
  fluent: {
    line: { width: 2.5, points: 'dot' },
    bar: { width: 0.55, fill: 'solid' },
    gauge: { shape: 'arc', sweep: 180, width: 12 },
  },
  pie: {
    line: { width: 3, fill: [0.12, 0.12] },
    bar: { width: 0.8, fill: 'solid', track: true },
    gauge: { shape: 'arc', sweep: 360, width: 14, round: true },
  },
  porsche: {
    line: { width: 1.25 },
    bar: { width: 0.22, fill: 'gradient' },
    gauge: { shape: 'arc', sweep: 270, width: 4, needle: true, ticks: true },
  },
  material: {
    line: { width: 2.5, halo: true },
    bar: { width: 0.9, fill: 'solid', track: true },
    gauge: { shape: 'arc', sweep: 270, width: 12, round: true },
  },
  nvidia: {
    line: { width: 2, points: 'square', fill: [0.28, 0] },
    bar: { width: 0.85, fill: 'solid', blocks: true },
    gauge: { shape: 'bar', blocks: true },
  },
  astro: {
    line: { width: 1.5, grid: true, points: 'hollow' },
    bar: { width: 0.85, fill: 'outline' },
    gauge: { shape: 'arc', sweep: 180, width: 9, ticks: true },
  },
  'gradient-dark': {
    line: { width: 2, glow: true, points: 'dot', fill: [0.62, 0] },
    bar: { width: 0.45, fill: 'gradient', track: true },
    gauge: { shape: 'arc', sweep: 180, width: 9, round: true, needle: true },
  },
  fitness: {
    line: { width: 2, fill: [0.85, 0.04] },
    bar: { width: 0.75, fill: 'heat', blocks: true },
    gauge: { shape: 'arc', sweep: 360, width: 15 },
  },
}

export function chartStyleFor(id: ThemeId): ChartStyle {
  return CHART_STYLES[id] ?? DEFAULT_CHART_STYLE
}
