import { useThemeStore, THEMES } from '@/store/useThemeStore'
import type { ThemeId, ThemeMeta } from '@/store/useThemeStore'
import { cn } from '@/lib/utils'

interface SwatchProps {
  theme: ThemeMeta
  isActive: boolean
  onSelect: (id: ThemeId) => void
}

function Swatch({ theme, isActive, onSelect }: SwatchProps) {
  return (
    <button
      onClick={() => onSelect(theme.id)}
      className={cn('flex flex-col items-center gap-1.5 transition-opacity', !isActive && 'hover:opacity-70')}
      aria-label={`Switch to ${theme.name} theme`}
      aria-pressed={isActive}
    >
      {/* Swatch circle — the ground it paints, ringed and dotted in its accent */}
      <div
        className="flex items-center justify-center"
        style={{
          width: 34,
          height: 34,
          borderRadius: 'var(--r-pill)',
          background: theme.dot,
          border: `1px solid ${theme.borderActive}`,
          boxShadow: isActive
            ? `0 0 0 2px var(--bg), 0 0 0 3px ${theme.textActive}`
            : 'none',
        }}
      >
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: 'var(--r-pill)',
            background: theme.borderActive,
            opacity: isActive ? 1 : 0.5,
          }}
        />
      </div>

      <span
        className="uppercase"
        style={{
          fontSize: 'var(--text-sm)', letterSpacing: '0.08em',
          color: isActive ? 'var(--ink)' : 'var(--ink-faint)',
        }}
      >
        {theme.name}
      </span>
    </button>
  )
}

export function ThemeSwitcher() {
  const { activeTheme, setTheme } = useThemeStore()

  return (
    /* No heading here — every caller already labels the section, and two
       "Appearance" headings stacked was the result. */
    <div className="space-y-4">
      {/* A grid rather than a wrapping row: the labels are different widths, so
          wrapping would break each line in a different place. */}
      <div className="grid grid-cols-3 gap-x-2 gap-y-4 justify-items-center">
        {THEMES.map(theme => (
          <Swatch
            key={theme.id}
            theme={theme}
            isActive={activeTheme === theme.id}
            onSelect={setTheme}
          />
        ))}
      </div>
      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)' }}>
        {THEMES.filter(t => t.freepik).map(t => t.name).join(' and ')} charts:{' '}
        <a href="https://www.freepik.com" target="_blank" rel="noopener noreferrer" className="underline">
          Designed by Freepik
        </a>
      </p>
    </div>
  )
}
