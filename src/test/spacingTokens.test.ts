import { describe, it, expect } from 'vitest'
import config from '../../tailwind.config.ts?raw'

// Vitest stubs CSS imports, so `?raw` on a stylesheet comes back empty and the
// file has to be read from disk. Done this way rather than importing `fs`
// because the project has no @types/node and this is not worth a dependency.
// @ts-expect-error - resolved at runtime; vitest runs in Node.
const { readFileSync } = await import('node:fs')
const css: string = readFileSync('src/styles/globals.css', 'utf8')

/**
 * The rhythm tokens are the layer a theme retunes to change the spacing of
 * the whole app. These guard the ways that breaks quietly.
 */
describe('rhythm tokens', () => {
  const defined = new Set([...css.matchAll(/--(space-[0-9-]+):/g)].map(m => m[1]))

  it('defines every rhythm token the Tailwind config points at', () => {
    // A `var(--space-9)` with no `--space-9` behind it does not fall back to
    // Tailwind's value — the declaration is dropped and the spacing vanishes.
    const referenced = [...config.matchAll(/var\(--(space-[0-9-]+)\)/g)].map(m => m[1])
    expect(referenced.length).toBeGreaterThan(0)
    expect([...new Set(referenced)].filter(t => !defined.has(t))).toEqual([])
  })

  it('routes padding, margin and gap through the tokens', () => {
    for (const utility of ['padding', 'margin', 'gap', 'space']) {
      expect(config, `${utility} should read from the rhythm tokens`)
        .toMatch(new RegExp(`${utility}:\\s*\\{[^}]*var\\(--space-`, 's'))
    }
  })

  it('leaves width and height off the rhythm scale', () => {
    // Tailwind's `spacing` drives w-/h- as well as padding. It may add steps
    // of its own, but it must not read the rhythm tokens: an icon at `w-4` is
    // 16px because that is its size, and a denser theme must not shrink it.
    const spacing = config.match(/\n\s*spacing:\s*\{[^}]*\}/s)?.[0] ?? ''
    expect(spacing).not.toMatch(/var\(--space-/)
  })

  it('keeps no literal spacing in the stylesheet', () => {
    const literals = css.split('\n')
      .map((line: string, i: number) => ({ line: line.trim(), n: i + 1 }))
      .filter((x: { line: string }) =>
        /^(padding|margin|gap|row-gap|column-gap)[a-z-]*:\s*[0-9.]+(px|rem)/.test(x.line))
    expect(literals).toEqual([])
  })
})
