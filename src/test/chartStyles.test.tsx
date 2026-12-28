/**
 * Each theme draws its charts its own way. What these hold down is the part
 * that must not vary with it: the same numbers land in the same places, and no
 * trend is ever drawn as straight segments.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, act } from '@testing-library/react'
import { BarChart, LineChart, spreadLabels } from '@/components/modules/workout/progress/Charts'
import { WeekGauge } from '@/components/modules/workout/progress/WeekGauge'
import { ThemeSwitcher } from '@/components/ui/ThemeSwitcher'
import { chartStyleFor, DEFAULT_CHART_STYLE } from '@/config/chartStyles'
import { DEFAULT_THEME, THEMES, useThemeStore } from '@/store/useThemeStore'

const wear = (id: (typeof THEMES)[number]['id']) => act(() => useThemeStore.setState({ activeTheme: id }))

afterEach(() => {
  cleanup()
  wear(DEFAULT_THEME)
})

const RESTYLES = THEMES.filter(t => t.id !== DEFAULT_THEME).map(t => t.id)
const ALL = THEMES.map(t => t.id)

const squat = {
  label: 'Barbell Squat',
  points: [
    { date: '2026-05-01', value: 225 }, { date: '2026-05-08', value: 235 },
    { date: '2026-06-05', value: 230 }, { date: '2026-06-12', value: 250 },
  ],
}
const bench = {
  label: 'Bench Press',
  points: [{ date: '2026-05-01', value: 150 }, { date: '2026-05-08', value: 155 }, { date: '2026-06-12', value: 165 }],
}

const noNaN = (container: HTMLElement) => {
  for (const el of container.querySelectorAll('svg *')) {
    for (const a of Array.from(el.attributes)) expect(a.value).not.toMatch(/NaN|Infinity|undefined/)
  }
}

describe('chart styles', () => {
  it('gives every theme but the default charts of its own', () => {
    const drawn = [DEFAULT_CHART_STYLE, ...RESTYLES.map(chartStyleFor)].map(s => JSON.stringify(s))
    expect(new Set(drawn).size).toBe(RESTYLES.length + 1)
  })

  it.each(ALL)('%s curves every trend and moves no point', id => {
    const lines = () => {
      const { container, unmount } = render(<LineChart series={[squat, bench]} />)
      noNaN(container)
      const ds = [...container.querySelectorAll('path[stroke]')].map(p => p.getAttribute('d')!)
      unmount()
      return [...new Set(ds)]
    }
    const reference = lines()
    wear(id)
    const themed = lines()

    expect(themed).toEqual(reference)
    expect(themed).toHaveLength(2)
    for (const d of themed) {
      expect(d).toContain('C')
      expect(d).not.toContain('L')
    }
  })

  it('spaces sessions by date only when asked', () => {
    const gaps = (byTime: boolean) => {
      const { container, unmount } = render(<LineChart series={[squat, bench]} byTime={byTime} />)
      const xs = container.querySelector('path[stroke]')!.getAttribute('d')!
        .split(/[MC]/).filter(Boolean).map(seg => Number(seg.trim().split(/[\s,]+/).slice(-2)[0]))
      unmount()
      return xs.slice(1).map((x, i) => x - xs[i])
    }
    const [a, b] = gaps(false)
    expect(b / a).toBeCloseTo(1, 1)
    // Seven days, then twenty-eight.
    const [c, d] = gaps(true)
    expect(d / c).toBeCloseTo(4, 1)
  })

  it.each(ALL)('%s keeps bar heights in proportion', id => {
    wear(id)
    const { container } = render(
      <BarChart data={[{ label: 'W1', value: 100 }, { label: 'W2', value: 80 }, { label: 'W3', value: 40 }, { label: 'W4', value: 0 }]} unit="lb" />
    )
    const heights = [...container.querySelectorAll<HTMLElement>('[data-bar]')].map(b => parseFloat(b.style.height))
    // The empty week draws a neutral rule, not a small bar.
    expect(heights).toHaveLength(3)
    expect(heights[1] / heights[0]).toBeCloseTo(0.8, 2)
    expect(heights[2] / heights[0]).toBeCloseTo(0.4, 2)
  })
})

describe('spreadLabels', () => {
  it('leaves labels that already fit where they are', () => {
    expect(spreadLabels([20, 60, 100], 20, 0, 140)).toEqual([20, 60, 100])
  })

  it('separates labels that collide, keeping their order and staying in bounds', () => {
    for (const ys of [[130, 128, 126], [5, 6, 7], [70, 70, 70]]) {
      const out = spreadLabels(ys, 20, 10, 130)
      const sorted = [...out].sort((a, b) => a - b)
      expect(sorted[0]).toBeGreaterThanOrEqual(10)
      expect(sorted[2]).toBeLessThanOrEqual(130)
      expect(sorted[1] - sorted[0]).toBeGreaterThanOrEqual(20)
      expect(sorted[2] - sorted[1]).toBeGreaterThanOrEqual(20)
    }
    const [low, , high] = spreadLabels([130, 128, 126], 20, 10, 130)
    expect(low).toBeGreaterThan(high)
  })
})

describe('WeekGauge', () => {
  it.each(ALL)('%s draws none, some, all and more than all', id => {
    wear(id)
    for (const trained of [0, 1, 3, 5]) {
      const { container, unmount } = render(<WeekGauge trained={trained} target={3} />)
      noNaN(container)
      expect(screen.getByRole('img', { name: `${trained} of 3 training days this week` })).toBeInTheDocument()
      unmount()
    }
  })

  it('says how many days are left, without calling an unfinished week a miss', () => {
    const { rerender } = render(<WeekGauge trained={0} target={3} />)
    expect(screen.getByText('3 more days and this week counts.')).toBeInTheDocument()
    rerender(<WeekGauge trained={2} target={3} />)
    expect(screen.getByText('1 more day and this week counts.')).toBeInTheDocument()
    rerender(<WeekGauge trained={3} target={3} />)
    expect(screen.getByText('This week counts.')).toBeInTheDocument()
    rerender(<WeekGauge trained={5} target={3} />)
    expect(screen.getByText('This week counts, with 2 extra.')).toBeInTheDocument()
  })

  it('stops the dial at full however many days are trained', () => {
    // An open dial: a closed ring cannot overshoot, so it would pass regardless.
    wear('porsche')
    const dial = (trained: number) => {
      const { container, unmount } = render(<WeekGauge trained={trained} target={3} />)
      const d = container.querySelector('[data-gauge-value]')?.getAttribute('d')
      unmount()
      return d
    }
    expect(dial(5)).toBe(dial(3))
    expect(dial(2)).not.toBe(dial(3))
    expect(dial(0)).toBeUndefined()
  })
})

describe('ThemeSwitcher', () => {
  it('offers every theme, and credits the artwork two of them came from', () => {
    render(<ThemeSwitcher />)
    for (const t of THEMES) {
      expect(screen.getByRole('button', { name: `Switch to ${t.name} theme` })).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: /designed by freepik/i })).toHaveAttribute('href', 'https://www.freepik.com')
  })
})
