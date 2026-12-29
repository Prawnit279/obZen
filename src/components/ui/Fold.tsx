import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

interface Props {
  title: ReactNode
  /** The answer in a few words, so opening is a choice. */
  summary?: ReactNode
  /** Controlled when given, for lists that keep one row open at a time. */
  open?: boolean
  onToggle?: () => void
  defaultOpen?: boolean
  /** Keep the body on the page while closed, so the Print button still gets it. */
  printable?: boolean
  /** Vertical and side padding, for a row that reaches the edges of its card. */
  padY?: number
  padX?: number
  children: ReactNode
}

/** The app's one fold: a row that opens in place. */
export function Fold({
  title, summary, open: controlled, onToggle, defaultOpen = false, printable, padY = 10, padX = 0, children,
}: Props) {
  const bodyId = useId()
  const [own, setOwn] = useState(defaultOpen)
  const open = controlled ?? own

  return (
    <>
      <button
        onClick={onToggle ?? (() => setOwn(o => !o))}
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex items-center justify-between w-full text-left transition-opacity hover:opacity-80"
        style={{ padding: `${padY}px ${padX}px`, gap: 12, minHeight: 44 }}
      >
        <span style={{ flex: 1, minWidth: 0 }}>{title}</span>
        <span className="flex items-center shrink-0" style={{ gap: 10 }}>
          {summary && (
            <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-faint)', fontVariantNumeric: 'tabular-nums' }}>
              {summary}
            </span>
          )}
          <ChevronDown
            size={15}
            aria-hidden
            style={{
              color: 'var(--ink-dim)',
              transform: open ? 'rotate(180deg)' : 'none',
              transition: 'transform var(--t-fast) var(--ease-out)',
            }}
          />
        </span>
      </button>

      <div
        id={bodyId}
        data-open={open}
        className="fold-body flex flex-col"
        style={{ padding: `0 ${padX}px ${padY}px`, gap: 13 }}
      >
        {(open || printable) && children}
      </div>
    </>
  )
}
