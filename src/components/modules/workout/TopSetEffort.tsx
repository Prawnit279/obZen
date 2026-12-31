import type { LoggedSet } from '@/db/dexie'

const LEVELS = [6, 7, 8, 9, 10]

/** One optional tap: how hard the top set was. Tapping the same number takes it back. */
export function TopSetEffort({ set, weightLb, onChange }: {
  set: LoggedSet
  /** The whole load, bar included. */
  weightLb: number
  onChange: (set: LoggedSet) => void
}) {
  const rate = (level: number) => {
    const { effort, ...rest } = set
    onChange(effort === level ? rest : { ...rest, effort: level })
  }
  return (
    <div role="group" aria-label={`Effort on ${weightLb} lb × ${set.reps}`} style={{ marginTop: 10 }}>
      <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', marginBottom: 4 }}>
        How hard was {weightLb} lb × {set.reps}? Optional. 10 is nothing left, 9 is one more rep.
      </div>
      <div className="flex gap-1.5">
        {LEVELS.map(level => {
          const isOn = set.effort === level
          return (
            <button
              key={level}
              onClick={() => rate(level)}
              aria-pressed={isOn}
              className="flex-1 rounded-[var(--r-control)] tabular-nums transition-opacity hover:opacity-70"
              style={{
                minHeight: 44, fontSize: 'var(--text-base)',
                border: `1px solid ${isOn ? 'var(--complete-border)' : 'var(--hairline)'}`,
                color: isOn ? 'var(--complete-text)' : 'var(--ink-dim)',
              }}
            >
              {level}
            </button>
          )
        })}
      </div>
    </div>
  )
}
