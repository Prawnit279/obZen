import type { ReactNode } from 'react'
import { Fold } from './Fold'

interface CollapsibleCardProps {
  label: string
  /** Shown on the header while closed — the answer, so opening is a choice. */
  summary?: ReactNode
  /** Open on first render. Settings that are read more often than they are set. */
  defaultOpen?: boolean
  /** Keep the body on the page while closed, so the Print button still gets it. */
  printable?: boolean
  children: ReactNode
}

/**
 * A Card whose body folds away.
 *
 * The header carries a summary so a closed section still answers its own
 * question: Appearance says which theme is on, Storage says how much is used.
 * A closed section that tells you nothing just costs a tap.
 *
 * Geometry matches `Card` rather than importing it — the header has to be the
 * button, so the padding lives on the two halves instead of the container.
 */
export function CollapsibleCard({ label, children, ...fold }: CollapsibleCardProps) {
  return (
    <section
      className="flex flex-col"
      style={{ border: '1px solid var(--hairline)', borderRadius: 'var(--r-card)', background: 'var(--card)' }}
    >
      <Fold
        {...fold}
        padY={16}
        padX={18}
        title={
          <h3
            className="uppercase"
            style={{ fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.12em', color: 'var(--ink-dim)' }}
          >
            {label}
          </h3>
        }
      >
        {children}
      </Fold>
    </section>
  )
}
