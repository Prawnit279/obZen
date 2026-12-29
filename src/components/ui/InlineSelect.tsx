import { ChevronDown } from 'lucide-react'
import type { SegmentedOption } from './SegmentedPill'

interface Props<T extends string | number> {
  /** Accessible name; the chosen option is all that shows. */
  label: string
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Show the choice as the card's own heading. */
  large?: boolean
}

/**
 * A small dropdown for a card's title line, for choices that do not earn a switch.
 *
 * The phone's own picker, laid invisibly over the text: iOS zooms the page into
 * any field set smaller than 16px, and this one keeps its size out of sight.
 */
export function InlineSelect<T extends string | number>({ label, options, value, onChange, large }: Props<T>) {
  return (
    <span
      className="relative inline-flex items-center has-[:focus-visible]:outline has-[:focus-visible]:outline-2"
      style={{
        gap: 4, minWidth: 0, minHeight: 32, borderRadius: 'var(--r-control)', outlineColor: 'var(--violet-100)',
        ...(large
          ? { fontSize: 'var(--text-4xl)', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--ink)' }
          : { fontSize: 'var(--text-md)', color: 'var(--ink-2)' }),
      }}
    >
      <span aria-hidden className="truncate">{options.find(o => o.value === value)?.label}</span>
      <ChevronDown size={large ? 18 : 12} aria-hidden className="shrink-0" style={{ color: 'var(--ink-faint)' }} />
      <select
        aria-label={label}
        value={value}
        onChange={e => {
          const next = options.find(o => String(o.value) === e.target.value)
          if (next) onChange(next.value)
        }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        style={{ fontSize: 16 }}
      >
        {options.map(o => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
      </select>
    </span>
  )
}
