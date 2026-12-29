import { useGoBack } from '@/hooks/useGoBack'
import { ArrowLeft, Printer } from 'lucide-react'
import { useProfileName } from '@/store/useProfileSettingsStore'
import { WorkoutProgress } from '@/components/modules/workout/progress/WorkoutProgress'

/** Long-form date for the printed masthead, e.g. '8 September 2026'. */
function printedOn(): string {
  return new Date().toLocaleDateString(undefined, {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

/** Deep-linkable Progress view — the same panel the Train tab renders. */
export default function Progress() {
  const goBack = useGoBack('/workout')
  const name = useProfileName()

  return (
    <div className="page-container wide space-y-4">
      <button
        onClick={goBack}
        className="print-hide flex items-center gap-1.5 text-[length:var(--text-md)] uppercase tracking-widest transition-opacity hover:opacity-70"
        style={{ color: 'var(--ink-dim)' }}
      >
        <ArrowLeft size={14} /> Back
      </button>

      <div className="flex items-end justify-between gap-3 pt-1">
        <div>
          <div className="text-[length:var(--text-sm)] uppercase tracking-widest" style={{ color: 'var(--ink-dim)' }}>
            {name}
          </div>
          <h1 style={{ fontSize: 'var(--text-6xl)', fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--ink)' }}>
            Progress
          </h1>
        </div>

        {/* The browser's own print dialog saves a PDF with selectable text, so
            this needs a print layout rather than a PDF library. */}
        <button
          onClick={() => window.print()}
          className="print-hide flex items-center gap-1.5 shrink-0 text-[length:var(--text-sm)] uppercase tracking-widest transition-opacity hover:opacity-70"
          style={{ color: 'var(--ink-dim)' }}
        >
          <Printer size={13} /> Print
        </button>
      </div>

      {/* A printed page arrives with no context of its own — whose numbers
          these are, and when they were true. */}
      <div className="print-only" style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
          obZen — training log
        </div>
        <div style={{ fontSize: 'var(--text-md)' }}>
          {name} · printed {printedOn()}
        </div>
      </div>

      <WorkoutProgress />
    </div>
  )
}
