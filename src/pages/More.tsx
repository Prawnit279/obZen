import { useNavigate } from 'react-router-dom'
import { CalendarDays, PersonStanding, Flame, Star, FolderKanban, Users, Settings } from 'lucide-react'
import {
  SHOW_VEDIC, SHOW_YOGA, SHOW_PROJECTS, SHOW_MEETINGS, SHOW_AYURVEDA_LOG, SHOW_CALENDAR,
} from '@/config/features'

// `show` sits on the destination it governs, as in the two navs. A hidden
// route left listed here is a dead link, which is worse than a missing row.
const MORE_ITEMS = [
  { path: '/calendar', label: 'Calendar', sub: 'Month view, events, sessions', icon: CalendarDays, show: SHOW_CALENDAR },
  { path: '/yoga', label: 'Yoga', sub: '30-day progression + sequences', icon: PersonStanding, show: SHOW_YOGA },
  { path: '/ayurveda', label: 'Ayurveda', sub: 'Pitta routine, remedies', icon: Flame, show: SHOW_AYURVEDA_LOG },
  { path: '/vedic', label: 'Vedic Remedies', sub: 'Planetary practices', icon: Star, show: SHOW_VEDIC },
  { path: '/projects', label: 'Projects', sub: 'Kanban boards', icon: FolderKanban, show: SHOW_PROJECTS },
  { path: '/meetings', label: 'Meetings', sub: 'Notes + action items', icon: Users, show: SHOW_MEETINGS },
  { path: '/settings', label: 'Settings', sub: 'Data, export, profile', icon: Settings },
].filter(item => item.show !== false)

export default function More() {
  const navigate = useNavigate()

  return (
    <div className="page-container space-y-2">
      <div className="pt-2">
        <div
          className="uppercase"
          style={{ fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.12em', color: 'var(--ink-dim)' }}
        >
          All Modules
        </div>
        <h1 style={{ fontSize: 'var(--text-6xl)', fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--ink)' }}>
          More
        </h1>
      </div>

      {MORE_ITEMS.map(({ path, label, sub, icon: Icon }) => (
        <button
          key={path}
          onClick={() => navigate(path)}
          className="w-full flex items-center gap-4 text-left transition-colors"
          style={{
            padding: 16,
            borderRadius: 'var(--r-card)',
            border: '1px solid var(--hairline)',
            background: 'var(--card)',
          }}
        >
          <Icon size={18} style={{ color: 'var(--ink-faint)' }} className="shrink-0" strokeWidth={1.5} />
          <div>
            <div style={{ fontSize: 'var(--text-xl)', fontWeight: 500, color: 'var(--ink)' }}>{label}</div>
            <div style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>{sub}</div>
          </div>
        </button>
      ))}
    </div>
  )
}
