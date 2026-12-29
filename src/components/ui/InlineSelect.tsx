import { ChevronDown } from 'lucide-react'
import type { SegmentedOption } from './SegmentedPill'

interface Props<T extends string | number> {
  /** Accessible name; the chosen option is all that shows. */
  label: string
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
}

/** A small dropdown for a card's title line, for choices that do not earn a switch. */
export function InlineSelect<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <span className="relative inline-flex items-center" style={{ minWidth: 0 }}>
      <select
        aria-label={label}
        value={value}
        onChange={e => {
          const next = options.find(o => String(o.value) === e.target.value)
          if (next) onChange(next.value)
        }}
        className="appearance-none bg-transparent cursor-pointer"
        style={{
          padding: '7px 20px 7px 6px', border: 'none', maxWidth: '100%', textOverflow: 'ellipsis',
          fontSize: 'var(--text-md)', color: 'var(--ink-2)', borderRadius: 'var(--r-control)',
        }}
      >
        {options.map(o => (
          <option key={String(o.value)} value={o.value} style={{ background: 'var(--elevated)', color: 'var(--ink)' }}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={12} aria-hidden
        className="absolute pointer-events-none" style={{ right: 4, color: 'var(--ink-faint)' }}
      />
    </span>
  )
}
