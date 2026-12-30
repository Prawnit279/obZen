import { useState } from 'react'
import type { ReactNode } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface Props {
  name: string
  /** Null for a lift the block has no training max for yet. */
  currentLb: number | null
  onSave: (lb: number) => void
  /** What the number is called, in lower case. */
  label?: string
  /** When it is worked out again. */
  note?: string
  /** What the number looks like until it is tapped. */
  children: ReactNode
}

/** A lift's training max, editable in place. */
export function TrainingMaxEdit({
  name, currentLb, onSave, children, label = 'training max',
  note = 'It is worked out again when the cycle ends.',
}: Props) {
  const [draft, setDraft] = useState<string | null>(null)

  if (draft === null) {
    return (
      <button
        onClick={() => setDraft(currentLb === null ? '' : String(currentLb))}
        aria-label={currentLb === null
          ? `Set ${label} for ${name}`
          : `Change ${label} for ${name}, ${currentLb} lb`}
        className="flex items-center self-start transition-opacity hover:opacity-70"
        style={{
          flexShrink: 0, gap: 8, minHeight: 44,
          fontSize: 'var(--text-md)', color: 'var(--ink-dim)', fontVariantNumeric: 'tabular-nums',
        }}
      >
        <span>{children}</span>
        <Pencil size={13} aria-hidden style={{ color: 'var(--ink-faint)' }} />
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
          aria-label={`${label[0].toUpperCase()}${label.slice(1)} for ${name}, in pounds`}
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
          : `Used from your next session. ${note}`}
      </p>
    </form>
  )
}
