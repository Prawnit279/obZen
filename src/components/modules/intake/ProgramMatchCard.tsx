import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, AlertCircle, Lock } from 'lucide-react'
import { recommendProgram } from '@/lib/programs'
import type { ProgramMatch } from '@/lib/programs'
import type { IntakeAnswers } from '@/lib/intake'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useBlockStore } from '@/store/useBlockStore'
import type { Program } from '@/data/programs'
import { StartBlockSheet } from './StartBlockSheet'
import { useSeedTrainingMaxes } from './useSeedTrainingMaxes'
import { todayISO } from '@/lib/utils'

interface Props {
  answers: IntakeAnswers
}

/**
 * What the answers point at.
 *
 * Shows its reasoning rather than just a name, because the reasoning is what
 * makes the recommendation checkable — a programme title on its own asks to be
 * taken on trust. What is missing is named too: a shortlist drawn from three
 * answers is a different thing from one drawn from seven, and the reader is
 * the only one who can decide whether that is good enough.
 */
export function ProgramMatch({ answers }: Props) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { matches, missing, undecidable } = recommendProgram(answers)

  if (undecidable) {
    return (
      <>
        <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>
          Nothing that decides this has been answered yet, so there is no
          recommendation to make. Answering the goal, experience and schedule
          questions is enough to produce one.
        </p>
        {pathname !== '/intake' && <Button fullWidth onClick={() => navigate('/intake')}>Open the questionnaire</Button>}
      </>
    )
  }

  const [best, ...rest] = matches
  const usableRest = rest.filter(m => m.program.status === 'available')
  const blocked = matches.filter(m => m.program.status === 'needs-source')

  return (
    <>
      <Recommendation match={best} lead />

      {best.program.status === 'available' && <StartProgram program={best.program} lead />}

      {missing.length > 0 && (
        <p
          className="flex items-start"
          style={{ gap: 8, fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', marginTop: 12 }}
        >
          <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Based on {best.reasons.length + best.against.length} of
            {' '}{best.reasons.length + best.against.length + missing.length} questions.{' '}
            <button
              onClick={() => navigate('/intake')}
              style={{ color: 'var(--ink-dim)', textDecoration: 'underline' }}
            >
              {missing.length} still unanswered
            </button>
            {' '}— answering them may change this.
          </span>
        </p>
      )}

      {usableRest.length > 0 && (
        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--hairline-soft)' }}>
          <div
            className="uppercase"
            style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.12em', color: 'var(--ink-faint)', marginBottom: 10 }}
          >
            Also fits
          </div>
          {usableRest.map(m => (
            <div key={m.program.id} style={{ marginBottom: 18 }}>
              <Recommendation match={m} />
              <StartProgram program={m.program} />
            </div>
          ))}
        </div>
      )}

      {blocked.length > 0 && (
        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--hairline-soft)' }}>
          <div
            className="uppercase flex items-center"
            style={{ gap: 6, fontSize: 'var(--text-sm)', letterSpacing: '0.12em', color: 'var(--ink-faint)', marginBottom: 8 }}
          >
            <Lock size={12} /> Not ready yet
          </div>
          {blocked.map(m => (
            <div key={m.program.id} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 'var(--text-lg)', color: 'var(--ink-2)' }}>
                {m.program.name}
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
                  {' '}· {m.program.source}
                </span>
              </div>
              {/* Says what it is waiting for, so it is obvious this is a gap
                  rather than a programme that does not exist. */}
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', marginTop: 2 }}>
                Needs {m.program.needs}
              </p>
              {m.program.templates && (
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-ghost)', marginTop: 4 }}>
                  {m.program.templates.length} templates ready to fill:{' '}
                  {m.program.templates.map(t => t.name).join(', ')}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

/**
 * Starts a programme. Straight away when there is nothing to choose or replace,
 * else through a sheet that says what goes and asks which template and lifts.
 */
function StartProgram({ program, lead }: { program: Program; lead?: boolean }) {
  const running = useBlockStore(st => st.block)
  const startBlock = useBlockStore(st => st.start)
  const seedTrainingMaxes = useSeedTrainingMaxes()
  const [open, setOpen] = useState(false)

  if (running?.programId === program.id && !program.templates) {
    return <p style={{ fontSize: 'var(--text-md)', color: 'var(--ok)', marginTop: 12 }}>Running since {running.startedOn}.</p>
  }

  return (
    <>
      <Button
        variant={lead ? 'primary' : 'default'} fullWidth style={{ marginTop: 14 }}
        onClick={() => {
          if (running || program.templates) return setOpen(true)
          // Seeded from what is on record rather than invented. A lift with nothing
          // logged gets no entry, and the tip on Home is what names it.
          startBlock({ programId: program.id, templateId: null, startedOn: todayISO(), trainingMaxLb: seedTrainingMaxes() })
        }}
      >
        {program.templates ? 'Choose a template' : running ? 'Switch to this block' : 'Start this block'}
      </Button>
      {open && <StartBlockSheet program={program} onClose={() => setOpen(false)} />}
    </>
  )
}

/** The same, as a card of its own under the questions. */
export function ProgramMatchCard({ answers }: Props) {
  return <Card label="Your programme"><ProgramMatch answers={answers} /></Card>
}

function Recommendation({ match, lead }: { match: ProgramMatch; lead?: boolean }) {
  const { program, reasons, against } = match
  return (
    <div style={{ marginBottom: lead ? 0 : 12 }}>
      <div className="flex items-baseline" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span
          style={{
            fontSize: lead ? 'var(--text-3xl)' : 'var(--text-lg)',
            fontWeight: lead ? 700 : 500,
            letterSpacing: lead ? '-0.02em' : undefined,
            color: 'var(--ink)',
          }}
        >
          {program.name}
        </span>
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>{program.source}</span>
      </div>

      {lead && (
        <p style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)', marginTop: 6 }}>
          {program.blurb}
        </p>
      )}

      <ul style={{ marginTop: 8 }}>
        {reasons.map(r => (
          <li key={r} className="flex items-start" style={{ gap: 7, marginBottom: 3 }}>
            <Check size={13} style={{ color: 'var(--ok)', flexShrink: 0, marginTop: 3 }} />
            <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }}>{r}</span>
          </li>
        ))}
        {/* Shown, not hidden — a recommendation that only lists what suits is
            an advert. */}
        {against.map(a => (
          <li key={a} className="flex items-start" style={{ gap: 7, marginBottom: 3 }}>
            <span style={{ color: 'var(--ink-ghost)', flexShrink: 0, fontSize: 'var(--text-md)' }}>—</span>
            <span style={{ fontSize: 'var(--text-md)', color: 'var(--ink-faint)' }}>{a}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
