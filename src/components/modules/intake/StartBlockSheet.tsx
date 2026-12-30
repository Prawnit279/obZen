import { useState } from 'react'
import { programById } from '@/data/programs'
import type { Program, ProgramTemplate, TemplateSession } from '@/data/programs'
import { nameAreas, soreAreas, soreFor } from '@/lib/coach'
import { roundTo5, trainingMax } from '@/lib/strengthTools'
import { todayISO } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { InlineSelect } from '@/components/ui/InlineSelect'
import { Sheet } from '@/components/ui/Sheet'
import { useBlockStore } from '@/store/useBlockStore'
import { useIntakeStore } from '@/store/useIntakeStore'
import { useBarbellMaxes, useSeedTrainingMaxes } from './useSeedTrainingMaxes'

const text = { fontSize: 'var(--text-md)', color: 'var(--ink-dim)' }

const asked = (s: TemplateSession) =>
  `${s.sets}${s.maxSets ? `–${s.maxSets}` : ''} × ${s.reps} at ${s.percentOfMax}%`

/** '3 × 5 at 70%', or each session in turn when the week changes them. */
const weekLine = (week: TemplateSession[]) => [...new Set(week.map(asked))].join(', then ')

const range = ([min, max]: [number, number]) => (min === max ? `${min}` : `${min} to ${max}`)

/** The last step before a block starts: what it replaces, and a template's choices. */
export function StartBlockSheet({ program, onClose }: { program: Program; onClose: () => void }) {
  const running = useBlockStore(st => st.block)
  const startBlock = useBlockStore(st => st.start)
  const seedTrainingMaxes = useSeedTrainingMaxes()

  const start = (templateId: string | null, trainingMaxLb: Record<string, number>) => {
    startBlock({ programId: program.id, templateId, startedOn: todayISO(), trainingMaxLb })
    onClose()
  }

  return (
    <Sheet title={`Start ${program.name}`} onClose={onClose}>
      <div className="flex flex-col" style={{ gap: 16, paddingBottom: 'var(--inset-bottom)' }}>
        {running && (
          <p style={text}>
            This replaces your {programById(running.programId)?.name ?? 'current'} block and clears its maxes and
            where each lift is in the cycle. Everything you logged stays.
          </p>
        )}
        {program.templates
          ? <TemplateForm templates={program.templates} onStart={start} />
          : <Button variant="primary" size="lg" fullWidth onClick={() => start(null, seedTrainingMaxes())}>Start this block</Button>}
      </div>
    </Sheet>
  )
}

/** Which template, which lifts, and the max each one works from. */
function TemplateForm({ templates, onStart }: {
  templates: ProgramTemplate[]
  onStart: (templateId: string, maxLb: Record<string, number>) => void
}) {
  const lifts = useBarbellMaxes()
  const sore = soreAreas(useIntakeStore(st => st.answers))
  const [templateId, setTemplateId] = useState(templates[0].id)
  const [pickedIds, setPickedIds] = useState<string[] | null>(null)
  const [typed, setTyped] = useState<Record<string, string>>({})

  const template = templates.find(t => t.id === templateId)!
  const [min, max] = template.liftCount ?? [1, lifts.length]
  const picked = pickedIds ?? lifts.slice(0, Math.min(max, 3)).map(l => l.id)

  const maxFor = (id: string, e1rmLb: number) =>
    typed[id] ?? String(template.worksFrom === 'training max' ? trainingMax(e1rmLb) : roundTo5(e1rmLb))
  const chosen = lifts.filter(l => picked.includes(l.id)).map(l => ({ ...l, lb: Number(maxFor(l.id, l.e1rmLb)) }))
  const soreHere = sore.filter(area => chosen.some(l => soreFor(l.id, [area]).length > 0))

  const problem =
    chosen.length < min ? `Pick ${min - chosen.length} more ${min - chosen.length === 1 ? 'lift' : 'lifts'}.`
      : chosen.length > max ? `Pick ${max} at most.`
        : chosen.some(l => !(l.lb > 0)) ? 'Every lift needs a max.' : null

  return (
    <>
      <div>
        <InlineSelect
          label="Template" large value={templateId}
          options={templates.map(t => ({ value: t.id, label: t.name }))}
          // The number a lift works from differs between templates, so typed ones go too.
          onChange={id => { setTemplateId(id); setPickedIds(null); setTyped({}) }}
        />
        <p style={text}>{template.blurb}</p>
        <p style={{ ...text, color: 'var(--ink-2)', marginTop: 6 }}>
          {template.daysPerWeek} days a week · {range([min, max])} lifts · {template.weeks?.length} weeks
        </p>
      </div>

      <ol aria-label="Week by week" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {template.weeks?.map((week, i) => (
          <li
            key={i} className="flex justify-between"
            style={{ ...text, gap: 12, padding: '6px 0', borderTop: '1px solid var(--hairline-soft)' }}
          >
            <span>Week {i + 1}</span>
            <span className="text-right" style={{ color: 'var(--ink-2)' }}>{weekLine(week)}</span>
          </li>
        ))}
      </ol>
      <p style={text}>Percentages are of your {template.worksFrom}. {template.progression}</p>

      <fieldset>
        <legend style={{ fontSize: 'var(--text-lg)', color: 'var(--ink)' }}>Lifts</legend>
        <p style={{ ...text, color: 'var(--ink-faint)' }}>
          Barbell lifts you have logged. Each {template.worksFrom} is worked out from your log, in pounds with the bar.
        </p>
        {lifts.map(l => {
          const isPicked = picked.includes(l.id)
          return (
            <div
              key={l.id} className="flex items-center justify-between"
              style={{ gap: 12, minHeight: 52, borderBottom: '1px solid var(--hairline-soft)' }}
            >
              <label className="flex items-center" style={{ gap: 10, flex: 1, minHeight: 44, color: 'var(--ink-2)' }}>
                <input
                  type="checkbox" checked={isPicked}
                  style={{ width: 18, height: 18, accentColor: 'var(--violet-400)' }}
                  onChange={() => setPickedIds(isPicked ? picked.filter(id => id !== l.id) : [...picked, l.id])}
                />
                {l.name}
              </label>
              {isPicked && (
                <input
                  type="number" inputMode="decimal" min={0} step="any" className="input" style={{ maxWidth: 96 }}
                  aria-label={`${l.name} ${template.worksFrom}, in pounds`}
                  value={maxFor(l.id, l.e1rmLb)}
                  onChange={e => setTyped({ ...typed, [l.id]: e.target.value })}
                />
              )}
            </div>
          )
        })}
      </fieldset>

      {soreHere.length > 0 && (
        <p style={{ ...text, color: 'var(--ink-2)' }}>
          You marked your {nameAreas(soreHere)} as sore, and this template climbs to 90% or more. See a doctor or
          physio before starting, or leave out the lifts that load it.
        </p>
      )}
      {problem && <p role="status" style={text}>{problem}</p>}
      <Button
        variant="primary" size="lg" fullWidth disabled={problem !== null}
        onClick={() => onStart(templateId, Object.fromEntries(chosen.map(l => [l.id, l.lb])))}
      >
        Start {template.name}
      </Button>
    </>
  )
}
