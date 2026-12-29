import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Dumbbell,
  TrendingUp,
  Music2,
  CalendarDays,
  ClipboardList,
  ListChecks,
  UtensilsCrossed,
  FolderKanban,
  Users,
  Flame,
  Star,
  PersonStanding,
  Settings,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  SHOW_NUTRITION, SHOW_VEDIC, SHOW_YOGA, SHOW_DRUMS,
  SHOW_PROJECTS, SHOW_MEETINGS, SHOW_AYURVEDA_LOG, SHOW_CALENDAR,
} from '@/config/features'

// `show` sits on the destination it governs. A filter listing every hidden
// path separately grew a clause per module and had to be read against the
// list above to say what was actually on screen.
const NAV_ITEMS = [
  { path: '/', label: 'Home', icon: LayoutDashboard },
  { path: '/workout', label: 'Train', icon: Dumbbell },
  { path: '/plan', label: 'Plan', icon: ClipboardList },
  { path: '/workout/progress', label: 'Progress', icon: TrendingUp },
  { path: '/drum', label: 'Drums', icon: Music2, show: SHOW_DRUMS },
  { path: '/calendar', label: 'Calendar', icon: CalendarDays, show: SHOW_CALENDAR },
  { path: '/nutrition', label: 'Food', icon: UtensilsCrossed, show: SHOW_NUTRITION },
  { path: '/yoga', label: 'Yoga', icon: PersonStanding, show: SHOW_YOGA },
  { path: '/ayurveda', label: 'Ayurveda', icon: Flame, show: SHOW_AYURVEDA_LOG },
  { path: '/projects', label: 'Projects', icon: FolderKanban, show: SHOW_PROJECTS },
  { path: '/meetings', label: 'Meetings', icon: Users, show: SHOW_MEETINGS },
  { path: '/vedic', label: 'Vedic', icon: Star, show: SHOW_VEDIC },
  { path: '/intake', label: 'Questionnaire', icon: ListChecks },
  { path: '/settings', label: 'Settings', icon: Settings },
].filter(item => item.show !== false)

export function Sidebar() {
  return (
    <aside
      className="hidden md:flex flex-col w-52 min-h-screen shrink-0"
      style={{ background: 'var(--surface)', borderRight: '1px solid var(--hairline)' }}
    >
      <div className="px-4 py-5" style={{ borderBottom: '1px solid var(--hairline)' }}>
        <span
          className="uppercase"
          style={{ fontSize: 'var(--text-base)', fontWeight: 700, letterSpacing: '0.2em', color: 'var(--ink)' }}
        >
          Obzen
        </span>
        {/* The app has two profiles; this used to read "Pronit's OS". */}
        <div
          className="uppercase"
          style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.08em', color: 'var(--ink-faint)', marginTop: 2 }}
        >
          Training log
        </div>
      </div>
      <nav className="flex flex-col flex-1 py-2" aria-label="Main navigation">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            // Train must not stay lit while Progress is open; Progress is
            // nested under /workout, so both need an exact match.
            end={path === '/' || path === '/workout'}
            className={({ isActive }) => cn(
              'flex items-center gap-3 px-4 py-2.5 text-[length:var(--text-sm)] uppercase tracking-widest transition-colors border-l',
              isActive
                ? 'text-[color:var(--ink)] bg-white/[0.05] border-l-[color:var(--violet-400)]'
                : 'text-[color:var(--ink-faint)] hover:text-[color:var(--ink-2)] hover:bg-white/[0.03] border-l-transparent'
            )}
          >
            <Icon size={14} strokeWidth={1.5} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="px-4 py-3" style={{ borderTop: '1px solid var(--hairline)' }}>
        <div
          className="uppercase"
          style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.08em', color: 'var(--ink-dim)' }}
        >
          {__BUILD_ID__}
        </div>
      </div>
    </aside>
  )
}
