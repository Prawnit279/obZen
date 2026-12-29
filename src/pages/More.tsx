import {
  CalendarDays, ClipboardList, PersonStanding, Flame, Star, FolderKanban, Users, Settings,
} from 'lucide-react'
import {
  SHOW_VEDIC, SHOW_YOGA, SHOW_PROJECTS, SHOW_MEETINGS, SHOW_AYURVEDA_LOG, SHOW_CALENDAR,
} from '@/config/features'
import { RowLink } from '@/components/ui/RowLink'
import { useIntakeStore } from '@/store/useIntakeStore'
import { answeredCount } from '@/lib/intake'
import { INTAKE_QUESTIONS } from '@/data/intake-questions'

// `show` sits on the destination it governs, as in the two navs. A hidden
// route left listed here is a dead link, which is worse than a missing row.
const GROUPS = [
  { name: 'Training', items: [
    { path: '/intake', label: 'Questionnaire', sub: '', icon: ClipboardList, show: true },
    { path: '/yoga', label: 'Yoga', sub: '30-day progression and sequences', icon: PersonStanding, show: SHOW_YOGA },
  ] },
  { name: 'Wellness', items: [
    { path: '/ayurveda', label: 'Ayurveda', sub: 'Pitta routine, remedies', icon: Flame, show: SHOW_AYURVEDA_LOG },
    { path: '/vedic', label: 'Vedic remedies', sub: 'Planetary practices', icon: Star, show: SHOW_VEDIC },
  ] },
  { name: 'Life', items: [
    { path: '/calendar', label: 'Calendar', sub: 'Month view, events, sessions', icon: CalendarDays, show: SHOW_CALENDAR },
    { path: '/projects', label: 'Projects', sub: 'Kanban boards', icon: FolderKanban, show: SHOW_PROJECTS },
    { path: '/meetings', label: 'Meetings', sub: 'Notes and action items', icon: Users, show: SHOW_MEETINGS },
  ] },
  { name: 'App', items: [
    { path: '/settings', label: 'Settings', sub: 'Data, export, profile', icon: Settings, show: true },
  ] },
]
  .map(g => ({ ...g, items: g.items.filter(item => item.show) }))
  .filter(g => g.items.length > 0)

/** How far through the questionnaire you are, in one line. */
function intakeProgress(answered: number): string {
  const total = INTAKE_QUESTIONS.length
  if (answered === 0) return `${total} questions about your training`
  return answered < total ? `${answered} of ${total} answered` : 'All answered'
}

export default function More() {
  const answered = answeredCount(useIntakeStore(st => st.answers))

  return (
    <div className="page-container space-y-4">
      <h1 className="pt-2" style={{ fontSize: 'var(--text-6xl)', fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--ink)' }}>
        More
      </h1>

      {GROUPS.map(group => (
        <section key={group.name} aria-label={group.name} className="space-y-2">
          <h2
            className="uppercase"
            style={{ fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.12em', color: 'var(--ink-dim)' }}
          >
            {group.name}
          </h2>
          {group.items.map(({ path, label, sub, icon }) => (
            <RowLink
              key={path} to={path} icon={icon} title={label}
              sub={path === '/intake' ? intakeProgress(answered) : sub}
            />
          ))}
        </section>
      ))}
    </div>
  )
}
