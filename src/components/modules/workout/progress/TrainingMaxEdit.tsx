import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'

interface Props {
  name: string
  /** Null for a lift the block has no training max for yet. */
  currentLb: number | null
  onSave: (lb: number) => void
  /** What the number looks like until it is tapped. */
  children: ReactNode
}

/** A lift's training max, editable in place. */
export function TrainingMaxEdit({ name, currentLb, onSave, children }: Props) {
  const [draft, setDraft] = useState<string | null>(null)

  if (draft === null) {
    return (
      <button
        onClick={() => setDraft(currentLb === null ? '' : String(currentLb))}
        aria-label={currentLb === null
          ? `Set training max for ${name}`
          : `Change training max for ${name}, ${currentLb} lb`}
        style={{
          flexShrink: 0, padding: '6px 0', margin: '-6px 0',
          fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', fontVariantNumeric: 'tabular-nums',
          textDecoration: 'underline dotted', textUnderlineOffset: 3,
        }}
      >
        {children}
      </button>
    )
  }

  const lb = Number(draft)
  const isValid = Number.isFinite(lb) && lb > 0

  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        if (!isValid) return
        onSave(lb)
        setDraft(null)
      }}
      style={{ flexBasis: '100%' }}
    >
      <div className="flex items-center" style={{ gap: 8 }}>
        <input
          type="number" inputMode="decimal" step="any" min={0} autoFocus
          aria-label={`Training max for ${name}, in pounds`}
          className="input" style={{ maxWidth: 110 }}
          value={draft} onChange={e => setDraft(e.target.value)}
        />
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>lb</span>
        <Button type="submit" size="sm" disabled={!isValid}>Save</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
      </div>
      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', marginTop: 4 }}>
        {currentLb === null
          ? 'Sessions since the block began are read against it.'
          : 'Used from your next session. It is worked out again when the cycle ends.'}
      </p>
    </form>
  )
}
