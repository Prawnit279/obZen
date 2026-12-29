import { ChevronRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

interface Props {
  to: string
  icon: LucideIcon
  title: string
  /** One line. Anything longer is cut off, so every row stays the same height. */
  sub: string
}

/** The app's one row that leads to another screen. */
export function RowLink({ to, icon: Icon, title, sub }: Props) {
  return (
    <Link
      to={to}
      className="w-full flex items-center transition-opacity hover:opacity-80"
      style={{
        gap: 14, padding: '12px 18px', minHeight: 64,
        border: '1px solid var(--hairline)', borderRadius: 'var(--r-card)', background: 'var(--card)',
      }}
    >
      <Icon size={18} strokeWidth={1.5} aria-hidden className="shrink-0" style={{ color: 'var(--ink-faint)' }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="block truncate" style={{ fontSize: 'var(--text-xl)', fontWeight: 500, color: 'var(--ink)' }}>
          {title}
        </span>
        <span className="block truncate" style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>{sub}</span>
      </span>
      <ChevronRight size={16} aria-hidden className="shrink-0" style={{ color: 'var(--ink-faint)' }} />
    </Link>
  )
}
