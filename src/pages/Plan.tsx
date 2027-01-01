import { useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { useBlockStore } from '@/store/useBlockStore'
import { useIntakeStore } from '@/store/useIntakeStore'
import { useCoach } from '@/hooks/useCoach'
import { todayISO } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CollapsibleCard } from '@/components/ui/CollapsibleCard'
import { Sheet } from '@/components/ui/Sheet'
import { CoachCard } from '@/components/modules/workout/progress/CoachCard'
import { BlockCard } from '@/components/modules/workout/progress/BlockCard'
import { ProgramMatch } from '@/components/modules/intake/ProgramMatchCard'

/**
 * What the training is meant to be, as opposed to what it has been.
 *
 * These cards lived in Progress, which was the wrong shelf for them: Progress
 * answers "how is it going" from what was logged, and a block answers "what do
 * I do this week" from what was chosen. Reading the week's prescription meant
 * opening a screen built to report the past, scrolling past the analysis to
 * reach the instruction.
 *
 * The prescription does read the log, for one thing only: how many times each
 * lift has actually been trained, which is what moves it along the wave. That
 * is not a report on how training went — it is the lifter's own position in
 * the programme, and reading it from the calendar instead meant a week away
 * from the gym silently advanced every lift. The top-set history stayed behind
 * in Progress, because how a prescription *went* is still a different question
 * from what it is.
 */
export default function Plan() {
  const { sessions, block, plan, next, tips, sore, setSore, acceptTrainingMax } = useCoach()
  const { end, countAnyway, setTrainingMax, addBbb, removeBbb } = useBlockStore()
  const { answers, soreLog } = useIntakeStore()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="page-container space-y-4">
      <div className="flex items-end justify-between pt-2">
        <div>
          <div
            className="uppercase text-[length:var(--text-sm)] tracking-widest"
            style={{ color: 'var(--ink-dim)' }}
          >
            This block
          </div>
          <h1 style={{ fontSize: 'var(--text-6xl)', fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--ink)' }}>
            Plan
          </h1>
        </div>
        {block && (
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Block options" aria-haspopup="dialog"
            className="flex items-center justify-center transition-opacity hover:opacity-70"
            style={{ width: 44, height: 44, color: 'var(--ink-dim)' }}
          >
            <MoreHorizontal size={20} aria-hidden />
          </button>
        )}
      </div>

      {block ? (
        <BlockCard
          block={block}
          todayISO={todayISO()}
          sore={sore}
          soreLog={soreLog}
          sessions={sessions ?? []}
          nextId={next?.exerciseId}
          onCountAnyway={countAnyway}
          onSetTrainingMax={setTrainingMax}
          onAddBbb={addBbb}
          onRemoveBbb={removeBbb}
        />
      ) : (
        // No block is a real state, not an empty one — the app trained fine
        // without a programme before and still does. So this says what a block
        // would add rather than reading as something missing.
        <Card label="No block running">
          <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
            Training is being logged, just not against a programme. Starting a
            block gives the week a prescription and the top sets something to be
            measured against.
          </p>
        </Card>
      )}

      <CoachCard tips={tips} sore={sore} onSoreChange={setSore} onSetTrainingMax={acceptTrainingMax} />

      <CollapsibleCard label={block ? 'Change program' : 'Choose a program'} summary={plan?.program.name}>
        <ProgramMatch answers={answers} />
      </CollapsibleCard>

      {menuOpen && (
        <Sheet title="Block options" onClose={() => setMenuOpen(false)}>
          <div className="flex flex-col" style={{ gap: 12, paddingBottom: 'var(--inset-bottom)' }}>
            <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
              Ending the block clears its training maxes and where each lift is in the cycle. Everything you logged stays.
            </p>
            <Button variant="danger" size="lg" fullWidth onClick={() => { end(); setMenuOpen(false) }}>End block</Button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
