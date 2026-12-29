import { useId } from 'react'

export function NumberField({
  label, value, onChange, placeholder, suffix,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  suffix?: string
}) {
  // Without an id pairing the two, the visible label is decoration: assistive
  // tech announces an unnamed number box, and tapping the label does nothing.
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="text-[length:var(--text-sm)] uppercase tracking-widest block mb-1" style={{ color: 'var(--ink-dim)' }}>{label}</label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-[var(--r-control)] px-3 py-2 text-[length:var(--text-xl)] bg-transparent"
          style={{ border: '1px solid var(--hairline)', color: 'var(--ink)' }}
        />
        {suffix && <span className="text-[length:var(--text-md)] shrink-0" style={{ color: 'var(--ink-dim)' }}>{suffix}</span>}
      </div>
    </div>
  )
}

/** Tells the user what still needs filling in, instead of rendering nothing. */
export function AwaitingInput({ need }: { need: string }) {
  return (
    <p className="text-[length:var(--text-base)]" style={{ color: 'var(--ink-faint)' }}>
      Enter {need} to see results.
    </p>
  )
}
