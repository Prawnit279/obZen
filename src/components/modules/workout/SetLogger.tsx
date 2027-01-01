import { useState, useRef } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import type { Circuit, LoggedSet } from '@/db/dexie'
import { cn } from '@/lib/utils'
import { setUnitsFor } from '@/lib/setUnits'
import { barWeightLbFor } from '@/lib/barWeight'
import { roundLabels } from '@/lib/circuits'
import { BBB_REPS, BBB_SETS } from '@/lib/bbb'
import type { BbbDay, BbbWork } from '@/lib/bbb'
import type { LiftPrescription } from '@/lib/block'
import { isRealSet, loadedWeightLb, topSet } from '@/lib/progress'
import { COMPETITION_LIFT_IDS } from '@/data/obzen-program'
import { warmupSets } from '@/lib/strengthTools'
import { HoldCounter } from './HoldCounter'
import { TopSetEffort } from './TopSetEffort'
import { SetTable, TemplateNote } from './progress/LiftSets'
import type { SetUnits } from '@/lib/setUnits'

const MAX_SETS = 10

interface SetRowProps {
  set: LoggedSet
  /** What to call this row. "Set 3" normally, "Round 3" inside a circuit. */
  label: string
  /** What this movement's two numbers mean — reps or seconds, load or assistance. */
  units: SetUnits
  onSave: (set: LoggedSet) => void
  onDelete: () => void
  saved: boolean
  /** The set to do now. */
  isNext?: boolean
  /** Reps asked for, where the count itself is the lifter's to fill in: "3+". */
  repsHint?: string
}

/** The optional markers a set can carry. */
type SetFlag = 'isAmrap' | 'isSupplemental'

/**
 * Carry a flag onto a set, leaving the key off entirely when it is not set —
 * every stored row and every backup would otherwise gain a `false` that says
 * nothing.
 */
function withFlag(base: LoggedSet, flag: SetFlag, on: boolean): LoggedSet {
  if (on) return { ...base, [flag]: true }
  const next = { ...base }
  delete next[flag]
  return next
}

function SetRow({ set, label, units, onSave, onDelete, saved, isNext, repsHint }: SetRowProps) {
  const [weight, setWeight] = useState(set.weight > 0 || set.isSupplemental ? String(set.weight) : '')
  const [reps, setReps] = useState(set.reps > 0 ? String(set.reps) : '')
  const [unit, setUnit] = useState<'lbs' | 'kg'>(set.unit)
  const [isAmrap, setIsAmrap] = useState(set.isAmrap === true)
  const [isSupplemental, setIsSupplemental] = useState(set.isSupplemental === true)
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [showDelete, setShowDelete] = useState(false)

  const handleSave = () => {
    // A hold usually adds no weight, so a blank there means none.
    const w = weight === '' && units.isDuration ? 0 : parseFloat(weight)
    const r = parseInt(reps, 10)
    if (isNaN(w) || isNaN(r) || r <= 0) return
    const saved: LoggedSet = { ...set, weight: w, reps: r, unit, timestamp: new Date().toISOString() }
    onSave(withFlag(withFlag(saved, 'isAmrap', isAmrap), 'isSupplemental', isSupplemental))
  }

  const handlePressStart = () => {
    pressTimer.current = setTimeout(() => setShowDelete(true), 600)
  }
  const handlePressEnd = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current)
  }

  return (
    <>
    <div
      className="flex items-center gap-1 sm:gap-2 py-1.5 px-1 rounded-[var(--r-control)] transition-colors"
      aria-current={isNext ? 'step' : undefined}
      style={{
        background: saved ? 'var(--complete-bg)' : isNext ? 'rgb(var(--accent-rgb) / 0.14)' : 'var(--card)',
        boxShadow: isNext ? 'inset 0 0 0 1px rgb(var(--accent-soft-rgb) / 0.45)' : undefined,
      }}
      onPointerDown={handlePressStart}
      onPointerUp={handlePressEnd}
      onPointerLeave={handlePressEnd}
    >
      {/* Set number */}
      <span
        className="uppercase shrink-0 w-9 whitespace-nowrap"
        style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.04em', color: 'var(--ink-faint)' }}
      >
        {label}
      </span>

      {/* Weight input */}
      <input
        type="number"
        inputMode="decimal"
        value={weight}
        onChange={e => setWeight(e.target.value)}
        aria-label={`${units.weightAria}, ${label.toLowerCase()}`}
        placeholder="—"
        className="w-16 min-w-0 text-center rounded-[var(--r-control)] border text-[length:var(--text-base)] bg-transparent focus:outline-none transition-colors"
        style={{
          color: 'var(--ink)',
          borderColor: 'var(--hairline)',
          padding: '2px 4px',
        }}
      />

      {/* Unit toggle */}
      <button
        onClick={() => setUnit(u => u === 'lbs' ? 'kg' : 'lbs')}
        className="uppercase shrink-0 w-7"
        style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.06em', color: 'var(--ink-faint)' }}
        aria-label={`Unit: ${unit}. Tap to switch.`}
      >
        {unit}
      </button>

      {/* Reps input */}
      <input
        type="number"
        inputMode="numeric"
        value={reps}
        onChange={e => setReps(e.target.value)}
        aria-label={`${units.countAria}, ${label.toLowerCase()}`}
        placeholder={repsHint ?? '—'}
        className="w-12 min-w-0 text-center rounded-[var(--r-control)] border text-[length:var(--text-base)] bg-transparent focus:outline-none transition-colors"
        style={{
          color: 'var(--ink)',
          borderColor: 'var(--hairline)',
          padding: '2px 4px',
        }}
      />

      {/* The count label doubles as the AMRAP toggle: 5/3/1 writes an
          as-many-reps-as-possible set as '5+', so the '+' is the notation
          itself rather than another control competing for width. A timed hold
          has no rep ceiling to probe, so it stays a plain label. */}
      {units.isDuration ? (
        <span className="shrink-0" style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
          {units.countLabel}
        </span>
      ) : (
        <button
          onClick={() => setIsAmrap(v => !v)}
          aria-pressed={isAmrap}
          aria-label={`Mark ${label.toLowerCase()} as AMRAP — as many reps as possible`}
          className="shrink-0 transition-colors"
          style={{ fontSize: 'var(--text-sm)', color: isAmrap ? 'var(--complete-text)' : 'var(--ink-faint)' }}
        >
          {units.countLabel}{isAmrap ? '+' : ''}
        </button>
      )}

      {/* Assistance volume — the five-by-ten sort — kept apart from the main
          working sets. It has to be recorded here because nothing downstream
          can tell the two apart: they share an exercise entry, and a
          supplemental set at half the training max weighs the same as a
          warm-up. Off by default, so a set nobody marks counts as main work. */}
      <button
        onClick={() => setIsSupplemental(v => !v)}
        aria-pressed={isSupplemental}
        aria-label={`Mark ${label.toLowerCase()} as supplemental volume`}
        className="shrink-0 transition-colors"
        style={{
          fontSize: 'var(--text-sm)',
          color: isSupplemental ? 'var(--complete-text)' : 'var(--ink-faint)',
        }}
      >
        supp
      </button>

      {/* Save or delete */}
      {showDelete ? (
        <button
          onClick={() => { onDelete(); setShowDelete(false) }}
          className="ml-auto shrink-0 p-1 rounded-[var(--r-control)] transition-colors"
          style={{ color: 'var(--skip-text)' }}
          aria-label="Delete set"
        >
          <Trash2 size={14} />
        </button>
      ) : (
        <button
          onClick={handleSave}
          className={cn(
            'ml-auto shrink-0 p-1 rounded-[var(--r-control)] transition-colors',
            saved ? 'opacity-40' : 'hover:opacity-70'
          )}
          style={{ color: saved ? 'var(--complete-text)' : 'var(--ink-dim)' }}
          aria-label={saved ? 'Set saved' : 'Save set'}
        >
          {saved ? <Check size={14} /> : <Plus size={14} />}
        </button>
      )}
    </div>
    {units.isDuration && isNext && <HoldCounter onStop={s => setReps(String(s))} />}
    </>
  )
}

// ---------------------------------------------------------------------------

/** Boring But Big's sets, added by hand or part of the programme. */
export type BbbSets = BbbDay | BbbWork

/** '5+' and '3–5' are for the lifter to fill in. */
const isOpenCount = (reps: string) => !/^\d+$/.test(reps)

/** How many of the logged sets were the plan's work sets, rather than its warm-up. */
function workSetsDone(plan: LiftPrescription, sets: LoggedSet[], warmupTopLb: number): number {
  return sets.filter(s => {
    if (!isRealSet(s) || s.isSupplemental) return false
    const lb = loadedWeightLb(plan.exerciseId, s)
    return lb > warmupTopLb || lb >= plan.sets[0].weight
  }).length
}

interface Props {
  exerciseId: string
  sets: LoggedSet[]
  /**
   * The circuit this exercise sits in, when it sits in one.
   *
   * A set inside a circuit is a time through it, so the rows are rounds — and
   * the circuit declares how many, which is how many rows to offer before
   * anything is logged. Absent for an ordinary exercise, which keeps its sets.
   */
  circuit?: Circuit | null
  /** Boring But Big added to this day: its unlogged sets are offered filled in. */
  bbb?: BbbSets | null
  /** What the running plan asks of this lift today: its unlogged sets are offered filled in. */
  plan?: LiftPrescription
  onAddSet: (set: LoggedSet) => void
  onUpdateSet: (index: number, set: LoggedSet) => void
  onRemoveSet: (index: number) => void
}

export function SetLogger({ exerciseId, sets, circuit, bbb, plan, onAddSet, onUpdateSet, onRemoveSet }: Props) {
  // A plank logs seconds and an assisted pull-up logs assistance; the inputs
  // say so, because `lib/progress.ts` reads them that way.
  const units = setUnitsFor(exerciseId)
  // Weight is logged as plates, so the header has to say so — otherwise the
  // totals shown everywhere else look 45 lb heavier than what was typed, with
  // nothing on this screen explaining why.
  const barLb = barWeightLbFor(exerciseId)

  const handleSave = (index: number, set: LoggedSet) => {
    if (index < sets.length) {
      onUpdateSet(index, set)
    } else {
      onAddSet(set)
    }
  }

  // Assistance has its own five sets, so it does not use up the main work's rows.
  const supplementalDone = sets.filter(s => s.isSupplemental).length
  const canAddRow = sets.length - supplementalDone < MAX_SETS

  const handleAddRow = () => {
    if (!canAddRow) return
    const newSet: LoggedSet = {
      setNumber: sets.length + 1,
      weight: 0,
      reps: 0,
      unit: sets.length > 0 ? sets[sets.length - 1].unit : 'lbs',
      timestamp: '',
    }
    onAddSet(newSet)
  }

  const blank = (n: number): LoggedSet => ({
    setNumber: n, weight: 0, reps: 0, unit: 'lbs', timestamp: '',
  })
  // A circuit says how many times through, so that many rows are offered from
  // the start — otherwise every round after the first is a tap on "add set"
  // for something the circuit already declared. An ordinary exercise still
  // opens on one row, because nothing has said how many it wants.
  // The plan does say, so its own sets take the blank row's place below.
  const wave = circuit ? undefined : plan
  const rows = sets.length > 0 || wave
    ? sets
    : Array.from({ length: circuit ? circuit.rounds : 1 }, (_, i) => blank(i + 1))

  // A deload is already as light as its warm-up.
  const warmup = wave && !wave.isDeload && !wave.session ? warmupSets(wave.trainingMaxLb, barLb) : []
  // A template has no warm-up weights to tell a lighter set by, so only its own weight counts.
  const warmupTopLb = wave?.session ? Infinity : warmup[warmup.length - 1]?.weight ?? 0
  const workDone = wave ? workSetsDone(wave, sets, warmupTopLb) : 0
  const work = (wave?.sets ?? []).slice(workDone).map((w, i) => ({
    ask: w,
    set: {
      ...blank(sets.length + i + 1),
      weight: Math.max(0, w.weight - barLb),
      // The last set's count is the one the plan reads, so it is never guessed.
      ...(w.isAmrap ? { isAmrap: true } : {}),
      ...(isOpenCount(w.reps) ? {} : { reps: Number(w.reps) }),
    } as LoggedSet,
  }))

  const planned: LoggedSet[] = bbb
    ? Array.from({ length: Math.max(0, (bbb.sets ?? BBB_SETS) - supplementalDone) }, (_, i) => ({
        ...blank(sets.length + i + 1),
        weight: Math.max(0, bbb.weightLb - barLb),
        reps: BBB_REPS,
        isSupplemental: true,
      }))
    : []

  // The first set not yet saved, or the first assistance set once those are done.
  const nextRow = rows.findIndex(s => !s.timestamp)

  // Asked once the sets are done: before that, the heaviest so far is only a warm-up.
  const top = COMPETITION_LIFT_IDS.includes(exerciseId) && nextRow === -1 && work.length === 0
    ? topSet({ sets })
    : undefined

  // Rows are rounds inside a circuit and sets outside one.
  const labels = circuit
    ? roundLabels(rows.length)
    : rows.map(r => `Set ${r.setNumber}`)

  return (
    <div
      className="pt-2"
      style={{ borderTop: '1px solid var(--hairline)' }}
    >
      <div
        className="uppercase"
        style={{
          fontSize: 'var(--text-sm)', fontWeight: 500, letterSpacing: '0.12em',
          color: 'var(--ink-dim)', marginBottom: 8,
        }}
      >
        Log Today
        {/* Named, because a row called "Round 3" with nothing explaining why
            reads as a mislabelled set. */}
        {circuit && (
          <span style={{ color: 'var(--ink-faint)' }}>
            {' '}· {circuit.name}, {circuit.rounds} rounds
          </span>
        )}
        {units.isDuration && <span style={{ color: 'var(--ink-dim)' }}> · hold in seconds</span>}
        {units.isAssistance && <span style={{ color: 'var(--ink-dim)' }}> · assistance weight</span>}
        {barLb > 0 && (
          <span style={{ color: 'var(--ink-dim)' }}> · plates only, {barLb} lb bar added</span>
        )}
        {/* The AMRAP toggle needs saying because it is disguised as a label —
            the count doubles as the control. "supp" is a control on its face,
            so it rides along in the same clause rather than earning another. */}
        {!units.isDuration ? (
          <span style={{ color: 'var(--ink-faint)' }}>
            {' '}· tap “{units.countLabel}” for an AMRAP, “supp” for assistance
          </span>
        ) : (
          <span style={{ color: 'var(--ink-faint)' }}> · tap “supp” for assistance</span>
        )}
      </div>

      {warmup.length > 0 && workDone === 0 && (
        <div style={{ marginBottom: 10 }}>
          <SetTable label="Warm-up" exerciseId={exerciseId} rows={warmup} />
        </div>
      )}

      {wave?.session && workDone === 0 && (
        <div style={{ marginBottom: 10 }}><TemplateNote session={wave.session} /></div>
      )}

      <div className="space-y-1">
        {rows.map((s, i) => (
          <SetRow
            // Kind first: the first set logged may be assistance, which must not
            // inherit the blank main row's typed values.
            key={`${s.isSupplemental ? 'supp' : 'set'}-${i}`}
            set={s}
            label={labels[i]}
            units={units}
            saved={!!s.timestamp}
            isNext={i === nextRow}
            onSave={updated => handleSave(i, updated)}
            onDelete={() => onRemoveSet(i)}
          />
        ))}
      </div>

      {wave && work.length > 0 && (
        <div role="group" aria-label="Work sets" style={{ marginTop: rows.length > 0 ? 10 : 0 }}>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)', marginBottom: 4 }}>
            {wave.isTest ? 'Training max test' : `${wave.isDeload ? 'Deload' : `Week ${wave.week}`} work sets`} · {[...new Set(work.map(w => w.ask.weight))].join(', ')} lb
            {barLb > 0 && ' with the bar'}
          </div>
          <div className="space-y-1">
            {work.map((w, i) => (
              <SetRow
                key={`${workDone + i}-${w.ask.weight}`}
                set={w.set}
                label={`Set ${w.set.setNumber}`}
                units={units}
                saved={false}
                isNext={nextRow === -1 && i === 0}
                repsHint={isOpenCount(w.ask.reps) ? w.ask.reps : undefined}
                onSave={onAddSet}
                onDelete={() => {}}
              />
            ))}
          </div>
        </div>
      )}

      {top && (
        <TopSetEffort
          set={top} weightLb={loadedWeightLb(exerciseId, top)}
          onChange={s => onUpdateSet(sets.indexOf(top), s)}
        />
      )}

      {canAddRow && (
        <button
          onClick={handleAddRow}
          className="mt-2 flex items-center gap-1.5 text-[length:var(--text-sm)] uppercase tracking-widest transition-opacity hover:opacity-70"
          style={{ color: nextRow === -1 && planned.length === 0 && work.length === 0 ? 'var(--violet-100)' : 'var(--ink-faint)' }}
        >
          <Plus size={12} />
          Add Set
        </button>
      )}

      {bbb && planned.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div
            className="uppercase"
            style={{ fontSize: 'var(--text-sm)', letterSpacing: '0.12em', color: 'var(--ink-faint)', marginBottom: 4 }}
          >
            Boring But Big · {bbb.pct}%
          </div>
          <div className="space-y-1">
            {planned.map((s, i) => (
              <SetRow
                key={`${supplementalDone + i}`}
                set={s}
                label={`BBB ${supplementalDone + i + 1}`}
                units={units}
                saved={false}
                isNext={nextRow === -1 && work.length === 0 && i === 0}
                onSave={onAddSet}
                onDelete={() => {}}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
