import { describe, it, expect } from 'vitest'
import { THEMES, DEFAULT_THEME, resolveThemeId } from '@/store/useThemeStore'

// Vitest stubs CSS imports, so the stylesheet has to be read from disk. See
// src/test/spacingTokens.test.ts for why this is not an `fs` import.
// @ts-expect-error - resolved at runtime; vitest runs in Node.
const { readFileSync } = await import('node:fs')
const css: string = readFileSync('src/styles/globals.css', 'utf8')

/** Every declaration inside `[data-theme="<id>"] { ... }`. */
const blockFor = (id: string): string | undefined =>
  css.match(new RegExp(`\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`, 's'))?.[1]

describe('themes', () => {
  it('offers each id once, and each ground in both modes', () => {
    const ids = THEMES.map(t => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(THEMES.some(t => t.mode === 'dark')).toBe(true)
    expect(THEMES.some(t => t.mode === 'light')).toBe(true)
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

  it('moves a retired theme to a survivor rather than dropping it', () => {
    // Violet was the default, so this is the migration most devices take. A
    // stored id that resolves to nothing shows no swatch as active while the
    // page renders the base tokens — the store and the DOM disagreeing.
    expect(resolveThemeId('noircut')).toBe('amethyst')
    expect(resolveThemeId('void')).toBe('amethyst')
    expect(resolveThemeId('crimson')).toBe('raspberry')
    expect(resolveThemeId('steel')).toBe('cobalt')
  })

  it('lands every retirement on a theme that still exists', () => {
    for (const retired of ['noircut', 'void', 'crimson', 'steel']) {
      const resolved = resolveThemeId(retired)
      expect(THEMES.some(t => t.id === resolved), `${retired} → ${resolved}`).toBe(true)
    }
  })

  it('falls back for an id it has never heard of, or none at all', () => {
    expect(resolveThemeId('not-a-theme')).toBe(DEFAULT_THEME)
    expect(resolveThemeId(undefined)).toBe(DEFAULT_THEME)
    expect(resolveThemeId('')).toBe(DEFAULT_THEME)
  })

  it('no longer offers the retired four', () => {
    const ids = THEMES.map(t => t.id) as string[]
    for (const gone of ['noircut', 'crimson', 'void', 'steel']) {
      expect(ids).not.toContain(gone)
    }
  })
})
