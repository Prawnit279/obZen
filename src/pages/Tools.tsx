import { useGoBack } from '@/hooks/useGoBack'
import { ArrowLeft } from 'lucide-react'
import { StrengthTools } from '@/components/modules/workout/tools/StrengthTools'

/** Deep-linkable Tools view — the same panel the Train tab renders. */
export default function Tools() {
  const goBack = useGoBack('/workout')

  return (
    <div className="page-container space-y-4">
      <button
        onClick={goBack}
        className="flex items-center gap-1.5 text-[length:var(--text-md)] uppercase tracking-widest transition-opacity hover:opacity-70"
        style={{ color: 'var(--ink-dim)' }}
      >
        <ArrowLeft size={14} /> Back
      </button>

      <div className="pt-1">
        <div className="text-[length:var(--text-sm)] uppercase tracking-widest" style={{ color: 'var(--ink-dim)' }}>Lab</div>
        <h1 style={{ fontSize: 'var(--text-6xl)', fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--ink)' }}>Tools</h1>
      </div>

      <StrengthTools />
    </div>
  )
}
