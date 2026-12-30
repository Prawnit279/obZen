import { useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Dumbbell,
  TrendingUp,
  ClipboardList,
  MoreHorizontal,
} from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * One vocabulary, shared with the sidebar: a destination is called the same
 * thing whatever the screen width.
 */
const PRIMARY_NAV = [
  { path: '/', label: 'Home', icon: LayoutDashboard },
  { path: '/workout', label: 'Train', icon: Dumbbell },
  { path: '/plan', label: 'Plan', icon: ClipboardList },
  { path: '/workout/progress', label: 'Progress', icon: TrendingUp },
  { path: '/more', label: 'More', icon: MoreHorizontal },
]

export function BottomNav() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden"
      style={{
        background: 'var(--bg)',
        borderTop: '1px solid var(--hairline)',
        paddingBottom: 'var(--inset-bottom)',
      }}
      aria-label="Main navigation"
    >
      <div className="flex items-stretch">
        {PRIMARY_NAV.map(({ path, label, icon: Icon }) => {
          // Exact match for Home, and for Progress — it lives under /workout,
          // so a prefix test would light Train at the same time.
          const isActive = path === '/' || path === '/workout/progress'
            ? pathname === path
            : path === '/workout'
              ? pathname === '/workout'
              : pathname.startsWith(path)
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={cn(
                'flex-1 flex flex-col items-center justify-center gap-1 py-2.5 transition-colors min-w-0',
                isActive
                  ? 'text-[color:var(--violet-100)]'
                  : 'text-[color:var(--ink-faint)] hover:text-[color:var(--ink-dim)]'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={18} strokeWidth={isActive ? 2 : 1.5} />
              <span
                className="uppercase w-full text-center"
                style={{
                  // One rung below the rest of the app, and tracked tighter.
                  // The labels share the width of a phone, and "Progress" is
                  // eight characters: at the body size it
                  // ellipsed to "PROGR…", which is worse than being small.
                  fontSize: 'var(--text-xs)', letterSpacing: '0.01em',
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
