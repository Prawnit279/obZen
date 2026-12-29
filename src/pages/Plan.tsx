import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ClipboardList, ChevronRight } from 'lucide-react'
import { db } from '@/db/dexie'
import type { WorkoutDaySession } from '@/db/dexie'
import { belongsToProfile } from '@/lib/workoutSession'
import { useProfileStore } from '@/store/useProfileStore'
import { useBlockStore } from '@/store/useBlockStore'
import { useIntakeStore } from '@/store/useIntakeStore'
import { answeredCount } from '@/lib/intake'
import { INTAKE_QUESTIONS } from '@/data/intake-questions'
import { todayISO } from '@/lib/utils'
import { Card } from '@/components/ui/Card'
import { coachTips, soreAreas } from '@/lib/coach'
import { weekPrescription } from '@/lib/block'
import { CoachCard } from '@/components/modules/workout/progress/CoachCard'
import { BlockCard } from '@/components/modules/workout/progress/BlockCard'
import { ProgramMatchCard } from '@/components/modules/intake/ProgramMatchCard'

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
  const navigate = useNavigate()
  const block = useBlockStore(st => st.block)
  const endBlock = useBlockStore(st => st.end)
  const countAnyway = useBlockStore(st => st.countAnyway)
  const setTrainingMax = useBlockStore(st => st.setTrainingMax)
  const addBbb = useBlockStore(st => st.addBbb)
  const removeBbb = useBlockStore(st => st.removeBbb)
  const answers = useIntakeStore(st => st.answers)
  const setAnswer = useIntakeStore(st => st.setAnswer)
  const activeId = useProfileStore(st => st.activeId)

  // Only the block's own span is read: `liftProgress` discards anything older,
  // and `date` is indexed, so the whole history never has to be deserialized to
  // count four lifts' sessions. No block, no query — nothing would read it.
  //
  // Undefined on the first render, before Dexie answers. An empty log is the
  // honest stand-in: every lift reads as being on its first session, which is
  // what an empty log actually means.
  const sessions = useLiveQuery<WorkoutDaySession[]>(
    () => block
      ? db.workoutDaySessions.where('date').aboveOrEqual(block.startedOn).toArray()
      : Promise.resolve([]),
    [block?.startedOn]
  )
  const mine = (sessions ?? []).filter(s => belongsToProfile(s, activeId))

  const sore = soreAreas(answers)
  const today = todayISO()

  const answered = answeredCount(answers)
  const total = INTAKE_QUESTIONS.length

  return (
    <div className="page-container space-y-4">
      <div className="pt-2">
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

      {block ? (
        <BlockCard
          block={block}
          todayISO={today}
          sore={sore}
          sessions={mine}
          onCountAnyway={countAnyway}
          onSetTrainingMax={setTrainingMax}
          onAddBbb={addBbb}
          onRemoveBbb={removeBbb}
          onEnd={endBlock}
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

      {block && (
        <CoachCard
          tips={coachTips({
            block, sessions: mine, sore, todayISO: today,
            prescription: weekPrescription(block, today, mine),
          })}
          sore={sore}
          onSoreChange={values => setAnswer('injuries', { ...answers.injuries, kind: 'multi', values })}
          onSetTrainingMax={e => setTrainingMax(e.exerciseId, e.lb, e.after)}
        />
      )}

      {/* The recommendation, and the way to start or switch a block. Absent
          until the questionnaire has been started, since it has nothing to go
          on before that. */}
      {answered > 0 && <ProgramMatchCard answers={answers} />}

      <button
        onClick={() => navigate('/intake')}
        className="w-full text-left transition-opacity hover:opacity-80"
      >
        <Card>
          <div className="flex items-center" style={{ gap: 12 }}>
            <ClipboardList size={18} style={{ flexShrink: 0, color: 'var(--accent)' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 'var(--text-xl)', fontWeight: 500, color: 'var(--ink)' }}>
                Questionnaire
              </div>
              <div style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
                {answered === 0
                  ? `${total} questions — what you are training for, and what you have to train with`
                  : answered < total
                    ? `${answered} of ${total} answered`
                    : 'All answered — revisit when things change'}
              </div>
            </div>
            <ChevronRight size={16} style={{ flexShrink: 0, color: 'var(--ink-faint)' }} />
          </div>
        </Card>
      </button>
    </div>
  )
}
