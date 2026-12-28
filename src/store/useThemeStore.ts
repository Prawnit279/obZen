import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeId =
  | 'amethyst'
  | 'carbon' | 'ant' | 'shadcn' | 'fluent' | 'pie' | 'porsche'
  | 'material' | 'nvidia' | 'astro'
  | 'gradient-dark' | 'fitness'

/** The default, and where a theme that no longer exists lands. */
export const DEFAULT_THEME: ThemeId = 'amethyst'

/**
 * A usable theme id, whatever was stored.
 *
 * The choice is persisted, so removing a theme strands whoever had it: the id
 * matches no swatch, and the switcher shows nothing as active while the page
 * renders the base tokens. Anything unrecognised becomes the default instead.
 */
export function resolveThemeId(stored: string | undefined): ThemeId {
  return THEMES.find(t => t.id === stored)?.id ?? DEFAULT_THEME
}

export interface ThemeMeta {
  id: ThemeId
  name: string
  dot: string         // swatch fill color
  borderActive: string
  textActive: string
  /** Built from Freepik artwork, whose free licence asks for a visible credit. */
  freepik?: true
}

/**
 * Amethyst is the app's own look: the default, and so the tokens `:root`
 * declares. Every other theme restates colour, rhythm, radii and typeface in
 * `design-systems.css`, and how its charts are drawn in `config/chartStyles.ts`.
 * Most are readings of public design systems, taking the ratios and decisions
 * rather than anyone's assets; the last two come from Freepik chart boards.
 *
 * `name` is only a label, so it can change freely. `id` is what a device has
 * stored, so renaming one drops whoever chose it back to the default.
 */
export const THEMES: ThemeMeta[] = [
  { id: 'amethyst', name: 'Amethyst', dot: '#0A0611', borderActive: '#A945D4', textActive: '#E6C4F4' },
  { id: 'carbon', name: 'Carbon', dot: '#161616', borderActive: '#0F62FE', textActive: '#D0E2FF' },
  { id: 'ant',    name: 'Ant', dot: '#141414', borderActive: '#1677FF', textActive: '#BAE0FF' },
  { id: 'shadcn', name: 'Shadcn', dot: '#09090B', borderActive: '#E4E4E7', textActive: '#FAFAFA' },
  { id: 'fluent',   name: 'Fluent', dot: '#292929', borderActive: '#479EF5', textActive: '#CFE4FA' },
  { id: 'pie',      name: 'PIE', dot: '#1C1A17', borderActive: '#F36805', textActive: '#FDDFC3' },
  { id: 'porsche',  name: 'Porsche', dot: '#010205', borderActive: '#FAFBFF', textActive: '#FAFBFF' },
  { id: 'material', name: 'Material', dot: '#211F26', borderActive: '#D0BCFF', textActive: '#EADDFF' },
  { id: 'nvidia',   name: 'NVIDIA', dot: '#000000', borderActive: '#7EB600', textActive: '#EDFBDE' },
  { id: 'astro',    name: 'Astro', dot: '#1B2D3E', borderActive: '#4DACFF', textActive: '#92CBFF' },
  { id: 'gradient-dark', name: 'Gradient Dark', dot: '#2A1445', borderActive: '#00AFB9', textActive: '#C9F2E6', freepik: true },
  { id: 'fitness',  name: 'Fitness', dot: '#1F172B', borderActive: '#FF5F52', textActive: '#F2E055', freepik: true },
]

interface ThemeState {
  activeTheme: ThemeId
  setTheme: (id: ThemeId) => void
}

const STORAGE_KEY = 'obzen-theme-v2'

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      activeTheme: DEFAULT_THEME,
      setTheme: (id) => {
        document.documentElement.setAttribute('data-theme', id)
        set({ activeTheme: id })
      },
    }),
    {
      name: STORAGE_KEY,
      // Raise this whenever a theme is removed: `migrate` only runs on a change.
      version: 3,
      /**
       * Retired themes land on a survivor. Without this the store rehydrates an
       * id nothing matches — no swatch reads as active, while the page renders
       * whatever `:root` gives it. `applyStoredTheme` resolves the same way, so
       * the DOM and the store cannot disagree about which theme is on.
       */
      migrate: (persisted) => {
        const state = persisted as Partial<ThemeState> | undefined
        return { ...state, activeTheme: resolveThemeId(state?.activeTheme) } as ThemeState
      },
    }
  )
)

// Apply stored theme immediately (called in main.tsx before first render)
export function applyStoredTheme() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as { state?: { activeTheme?: string } }
    document.documentElement.setAttribute('data-theme', resolveThemeId(parsed?.state?.activeTheme))
  } catch {
    // ignore
  }
}
