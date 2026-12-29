import { WEEK_COMPLETE_DAYS, type Adherence, type WeekState } from '@/lib/progressTrends'

/** Indexed by `Date.getDay`, so Sunday first whatever day the week starts on. */
const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/** Each cell states its own meaning; colour alone never carries it. */
const DAY_FILL: Record<string, string> = {
  trained: 'var(--violet-400)',
  rest:    'var(--chart-track)',
  future:  'transparent',
}

/** The rail down the left of each row, saying how the week landed. */
const WEEK_MARK: Record<WeekState, { fill: string; label: string }> = {
  complete:     { fill: 'var(--violet-400)',        label: 'complete' },
  incomplete:   { fill: 'var(--border-strong)',   label: 'short' },
  'in-progress': { fill: 'var(--hairline-soft)',    label: 'this week' },
}

/**
 * Training weeks, eight at a glance.
 *
 * No day is ever marked missed. Which days someone trains moves around, so the
 * week is the unit that gets judged, and it is judged only on how many days it
 * held. The current week is left alone until it is over.
 */
export function TrainingWeeks({ data }: { data: Adherence }) {
  const rate = data.finishedWeeks > 0
    ? Math.round((data.completeWeeks / data.finishedWeeks) * 100)
    : null

  return (
    <>
      <h4 style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)', paddingTop: 12, borderTop: '1px solid var(--hairline-soft)' }}>
        Training weeks
      </h4>
      <div className="flex items-baseline" style={{ gap: 8 }}>
        <span
          style={{
            fontSize: 'var(--text-5xl)', fontWeight: 700, letterSpacing: '-0.02em',
            color: 'var(--ink)', fontVariantNumeric: 'tabular-nums',
          }}
        >
          {rate === null ? '—' : `${rate}%`}
        </span>
        <span style={{ fontSize: 'var(--text-base)', color: 'var(--ink-dim)' }}>
          {rate === null
            ? 'no finished weeks yet'
            : `${data.completeWeeks} of ${data.finishedWeeks} weeks hit ${WEEK_COMPLETE_DAYS}+ days`}
        </span>
      </div>

      <div className="flex flex-col" style={{ gap: 3 }}>
        <div className="flex items-center" style={{ gap: 3 }}>
          <span style={{ width: 22 }} />
          {data.weeks[0]?.days.map(({ weekday }) => (
            <span
              key={weekday}
              className="flex-1 text-center uppercase"
              style={{ fontSize: 'var(--text-xs)', fontWeight: 500, letterSpacing: '0.06em', color: 'var(--ink-faint)' }}
            >
              {WEEKDAY_INITIALS[weekday]}
            </span>
          ))}
        </div>

        {data.weeks.map(week => (
          <div key={week.startISO} className="flex items-center" style={{ gap: 3 }}>
            <span
              className="text-right"
              title={`Week of ${week.startISO} — ${week.trained} ${week.trained === 1 ? 'day' : 'days'}, ${WEEK_MARK[week.state].label}`}
              style={{
                width: 22, paddingRight: 4,
                fontSize: 'var(--text-xs)', fontVariantNumeric: 'tabular-nums',
                color: week.state === 'complete' ? 'var(--violet-400)' : 'var(--ink-faint)',
                fontWeight: week.state === 'complete' ? 600 : 400,
              }}
            >
              {week.state === 'in-progress' && week.trained === 0 ? '·' : week.trained}
            </span>
            {week.days.map(day => (
              <span
                key={day.date}
                title={`${day.date} — ${day.state}`}
                aria-label={`${day.date}, ${day.state}`}
                className="flex-1"
                style={{
                  height: 14,
                  borderRadius: 4,
                  background: DAY_FILL[day.state],
                  border: day.state === 'future' ? '1px solid var(--hairline-soft)' : 'none',
                  boxShadow: week.state === 'complete' && day.state === 'trained'
                    ? '0 0 0 1px var(--violet-400)' : 'none',
                }}
              />
            ))}
          </div>
        ))}
      </div>

      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
        A week counts once it holds {WEEK_COMPLETE_DAYS} training days. Which days
        they are is up to you, and the current week is left open until it ends.
      </p>
    </>
  )
}
