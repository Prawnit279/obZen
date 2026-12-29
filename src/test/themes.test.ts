import { describe, it, expect } from 'vitest'
import { THEMES, DEFAULT_THEME, resolveThemeId, useThemeStore } from '@/store/useThemeStore'

// Vitest stubs CSS imports, so the stylesheet has to be read from disk. See
// src/test/spacingTokens.test.ts for why this is not an `fs` import.
// @ts-expect-error - resolved at runtime; vitest runs in Node.
const { readFileSync } = await import('node:fs')
const globals: string = readFileSync('src/styles/globals.css', 'utf8')
const css: string = globals + readFileSync('src/styles/design-systems.css', 'utf8')

/** Every declaration inside `[data-theme="<id>"] { ... }`. */
const blockFor = (id: string): string | undefined =>
  css.match(new RegExp(`\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`, 's'))?.[1]

/** Every theme there has ever been and no longer is. */
const REMOVED = [
  'ant', 'shadcn', 'fluent',
  'noircut', 'void', 'crimson', 'steel',
  'cobalt', 'raspberry', 'lagoon', 'ember', 'light',
  'amethyst-light', 'cobalt-light', 'raspberry-light', 'lagoon-light',
]

describe('themes', () => {
  it('offers each id and each name once', () => {
    expect(new Set(THEMES.map(t => t.id)).size).toBe(THEMES.length)
    expect(new Set(THEMES.map(t => t.name)).size).toBe(THEMES.length)
  })

  it('gives every registered theme somewhere to read its tokens from', () => {
    // A theme in the list with no block in the stylesheet is not an error
    // anywhere — it just silently renders as the default, and the switcher
    // shows it as active while nothing changes.
    // Amethyst is the exception and has to be: it is the default, so its
    // ramp is the one `:root` declares rather than overrides.
    const undeclared = THEMES
      .filter(t => t.id !== DEFAULT_THEME && !blockFor(t.id))
      .map(t => t.id)
    expect(undeclared).toEqual([])
  })

  it('gives every theme that sets its own ramp all three accent channels', () => {
    // Tinted surfaces read the channels, not the ramp. A theme that sets one
    // and not the other looks right until the first translucent fill, which
    // comes out the default violet.
    const missing = THEMES
      .map(t => ({ id: t.id, block: blockFor(t.id) ?? '' }))
      .filter(t => t.block.includes('--violet-400'))
      .filter(t => !['--accent-rgb:', '--accent-soft-rgb:', '--accent-deep-rgb:']
        .every(channel => t.block.includes(channel)))
      .map(t => t.id)
    expect(missing).toEqual([])
  })

  it('keeps text readable in every theme', () => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5]
        .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    const low: string[] = []
    for (const { id } of THEMES.filter(t => t.id !== DEFAULT_THEME)) {
      const block = blockFor(id)!
      const token = (name: string) => block.match(new RegExp(`--${name}: ([^;]+);`))![1]
      const check = (fg: string, bg: string, min: number) => {
        // A gradient has to pass at every stop, not on average.
        for (const stop of token(bg).match(/#[0-9A-F]{6}/gi)!) {
          const ratio = contrast(token(fg), stop)
          if (ratio < min) low.push(`${id}: ${fg} on ${bg} ${ratio.toFixed(2)}`)
        }
      }
      check('ink-dim', 'card', 4.5)
      check('ink-faint', 'card', 4.5)
      check('ink-faint', 'bg', 4.5)
      check('on-accent', 'violet-400', 4.5)
      check('on-accent', 'violet-900', 4.5)
      check('on-primary', 'primary-fill', 4.5)
      check('chart-from', 'card', 3)
    }
    expect(low).toEqual([])
  })

  it('puts every chart colour back to ink on paper', () => {
    // A theme's chart colours are picked for a dark card. Any the print block
    // forgets would print pale marks on white.
    const print = globals.slice(globals.indexOf('@media print'))
    for (const token of ['chart-from', 'chart-to', 'chart-track', 'chart-surface', 'lift-squat',
      'lift-bench', 'lift-deadlift', 'lift-row', 'lift-core', 'series-6', 'on-accent', 'violet-900']) {
      expect(print, token).toContain(`--${token}:`)
    }
  })

  it('defaults to a theme that exists', () => {
    // The default is also where every retired theme lands, so it failing this
    // would strand everyone at once.
    expect(THEMES.some(t => t.id === DEFAULT_THEME)).toBe(true)
  })

  it('keeps a current choice', () => {
    for (const theme of THEMES) {
      expect(resolveThemeId(theme.id)).toBe(theme.id)
    }
  })

  it('lands every removed theme on Amethyst, with its swatch active', async () => {
    // A stored id that resolves to nothing shows no swatch as active while the
    // page renders the base tokens — the store and the DOM disagreeing.
    for (const gone of REMOVED) {
      expect(resolveThemeId(gone)).toBe('amethyst')
      localStorage.setItem('obzen-theme-v2', JSON.stringify({ state: { activeTheme: gone }, version: 3 }))
      await useThemeStore.persist.rehydrate()
      expect(useThemeStore.getState().activeTheme, gone).toBe('amethyst')
    }
  })

  it('keeps a surviving choice through the same upgrade', async () => {
    localStorage.setItem('obzen-theme-v2', JSON.stringify({ state: { activeTheme: 'carbon' }, version: 3 }))
    await useThemeStore.persist.rehydrate()
    expect(useThemeStore.getState().activeTheme).toBe('carbon')
  })

  it('falls back for an id it has never heard of, or none at all', () => {
    expect(resolveThemeId('not-a-theme')).toBe(DEFAULT_THEME)
    expect(resolveThemeId(undefined)).toBe(DEFAULT_THEME)
    expect(resolveThemeId('')).toBe(DEFAULT_THEME)
  })

  it('no longer offers or styles a removed theme', () => {
    const ids = THEMES.map(t => t.id) as string[]
    for (const gone of REMOVED) {
      expect(ids).not.toContain(gone)
      expect(css).not.toContain(`[data-theme="${gone}"]`)
    }
  })
})
