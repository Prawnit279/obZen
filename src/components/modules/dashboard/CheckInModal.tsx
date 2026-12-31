import { useState } from 'react'
import type { CheckIn } from '@/db/dexie'
import { saveCheckIn } from '@/lib/checkin'
import { todayISO } from '@/lib/utils'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { useProfileStore } from '@/store/useProfileStore'
import { useProgressStore } from '@/store/useProgressStore'
import { parseLbToKg, WEIGH_IN_LB } from '@/lib/bodyweight'
import { kgToLb } from '@/lib/progress'

interface Props {
  open: boolean
  existing?: CheckIn
  onClose: () => void
  onSaved: (checkIn: CheckIn) => void
}

type Soreness = 'none' | 'mild' | 'moderate' | 'high'

export function CheckInModal({ open, existing, onClose, onSaved }: Props) {
  const [mood, setMood] = useState<1|2|3|4|5>(existing?.mood ?? 3)
  const [energy, setEnergy] = useState<1|2|3|4|5>(existing?.energy ?? 3)
  // Left empty until tapped: an average nobody gave would read as a real answer.
  const [sleep, setSleep] = useState<CheckIn['sleep']>(existing?.sleep)
  const [soreness, setSoreness] = useState<Soreness>(existing?.soreness ?? 'none')
  const [forearmFatigue, setForearmFatigue] = useState(existing?.forearmFatigue ?? false)
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [saving, setSaving] = useState(false)

  // Weight lives with the bodyweight log, not on the check-in row, so the
  // Progress trend and this field can never disagree about what you weighed.
  const activeId = useProfileStore(s => s.activeId)
  const logBodyweight = useProgressStore(s => s.logBodyweight)
  const todays = useProgressStore(s => s.bodyweight[activeId]?.find(e => e.date === todayISO()))
  const [weight, setWeight] = useState(todays ? String(Math.round(kgToLb(todays.kg) * 10) / 10) : '')
  const [weightError, setWeightError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const handleSave = async () => {
    // An unreadable weight stops the save rather than being dropped quietly —
    // otherwise the check-in would close looking saved while the weigh-in was lost.
    const typed = weight.trim()
    const kg = typed === '' ? null : parseLbToKg(typed)
    if (typed !== '' && kg === null) {
      setWeightError(`Enter a weight between ${WEIGH_IN_LB.min} and ${WEIGH_IN_LB.max} lb, or leave it blank.`)
      return
    }
    setSaving(true)
    setSaveError(null)
    const data: Omit<CheckIn, 'id'> = {
      date: todayISO(),
      mood,
      energy,
      sleep,
      soreness,
      forearmFatigue,
      notes: notes || undefined,
    }

    // Two writes to two stores with no shared transaction, so they are reported
    // separately. Left unguarded, a failure here left the button on "Saving…"
    // for good with nothing said, and the weight could vanish while the
    // check-in saved.
    try {
      await saveCheckIn(data)
    } catch {
      setSaveError('Could not save your check-in. Nothing was recorded — try again.')
      setSaving(false)
      return
    }

    if (kg !== null) {
      try {
        logBodyweight(activeId, todayISO(), kg)
      } catch {
        setSaveError('Check-in saved, but the weight could not be stored. You can log it from Progress.')
        setSaving(false)
        return
      }
    }

    onSaved(data as CheckIn)
    setSaving(false)
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Daily Check-in">
      <div className="space-y-6">

        {/* Mood */}
        <div>
          <div className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-muted mb-3">
            Mood <span className="text-noir-dim">— how do you feel mentally?</span>
          </div>
          <RatingRow value={mood} onChange={v => setMood(v as 1|2|3|4|5)} labels={['Low', '', 'Neutral', '', 'High']} />
        </div>

        {/* Energy */}
        <div>
          <div className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-muted mb-3">
            Energy <span className="text-noir-dim">— physical readiness</span>
          </div>
          <RatingRow value={energy} onChange={v => setEnergy(v as 1|2|3|4|5)} labels={['Drained', '', 'OK', '', 'Fired up']} />
        </div>

        {/* Sleep */}
        <div role="group" aria-label="Sleep">
          <div className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-muted mb-3">
            Sleep <span className="text-noir-dim">— last night, optional</span>
          </div>
          <RatingRow value={sleep} onChange={v => setSleep(v === sleep ? undefined : v as CheckIn['sleep'])} labels={['Poor', '', 'OK', '', 'Great']} />
        </div>

        {/* Soreness */}
        <div>
          <div className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-muted mb-3">Soreness</div>
          <div className="grid grid-cols-4 gap-1.5">
            {(['none', 'mild', 'moderate', 'high'] as Soreness[]).map(level => (
              <button
                key={level}
                onClick={() => setSoreness(level)}
                className={cn(
                  'py-2 border rounded-[2px] text-[length:var(--text-xs)] uppercase tracking-widest transition-colors',
                  soreness === level
                    ? level === 'high'
                      ? 'border-noir-red text-noir-red bg-noir-red/5'
                      : 'border-noir-accent text-noir-white bg-noir-elevated'
                    : 'border-noir-border text-noir-dim hover:border-noir-strong'
                )}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Forearm fatigue */}
        <div>
          <div className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-muted mb-2">
            Forearm / Wrist Fatigue
            <span className="text-noir-dim ml-1">— grip feeling worn?</span>
          </div>
          <div className="flex gap-2">
            {[false, true].map(val => (
              <button
                key={String(val)}
                onClick={() => setForearmFatigue(val)}
                className={cn(
                  'flex-1 py-2 border rounded-[2px] text-[length:var(--text-sm)] uppercase tracking-widest transition-colors',
                  forearmFatigue === val
                    ? val
                      ? 'border-yellow-700 text-yellow-600 bg-yellow-900/10'
                      : 'border-noir-accent text-noir-white bg-noir-elevated'
                    : 'border-noir-border text-noir-dim hover:border-noir-strong'
                )}
              >
                {val ? 'Yes — flagged' : 'No'}
              </button>
            ))}
          </div>
        </div>

        {/* Weight */}
        <div>
          <div className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-muted mb-2">
            Weight <span className="text-noir-dim">— optional, lb</span>
          </div>
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={weight}
            onChange={e => { setWeight(e.target.value); setWeightError(null) }}
            placeholder="This morning's weight"
            aria-label="This morning's bodyweight in pounds"
            aria-invalid={weightError !== null}
            aria-describedby={weightError ? 'checkin-weight-error' : undefined}
            className="w-full bg-noir-bg border border-noir-border rounded-[2px] px-3 py-2 text-[length:var(--text-base)] text-noir-accent placeholder:text-noir-dim focus:outline-none focus:border-noir-strong"
          />
          {weightError && (
            <p id="checkin-weight-error" role="alert" className="text-[length:var(--text-sm)] mt-1.5" style={{ color: 'var(--red)' }}>
              {weightError}
            </p>
          )}
        </div>

        {/* Notes */}
        <div>
          <div className="text-[length:var(--text-xs)] uppercase tracking-widest text-noir-muted mb-2">Notes (optional)</div>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Anything to note..."
            rows={2}
            className="w-full bg-noir-bg border border-noir-border rounded-[2px] px-3 py-2 text-[length:var(--text-md)] text-noir-accent placeholder:text-noir-dim focus:outline-none focus:border-noir-strong resize-none"
          />
        </div>

        <div className="space-y-2">
          {saveError && (
            <p role="alert" className="text-[length:var(--text-md)]" style={{ color: 'var(--red)' }}>{saveError}</p>
          )}
          <Button variant="primary" fullWidth onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save Check-in'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

interface RatingRowProps {
  value: number | undefined
  onChange: (v: number) => void
  labels: string[]
}

function RatingRow({ value, onChange, labels }: RatingRowProps) {
  return (
    <div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map(n => (
          <button
            key={n}
            onClick={() => onChange(n)}
            aria-pressed={value === n}
            className={cn(
              'flex-1 py-3 border rounded-[2px] text-[length:var(--text-lg)] transition-colors',
              value === n
                ? 'border-noir-accent bg-noir-elevated text-noir-white'
                : 'border-noir-border text-noir-dim hover:border-noir-strong hover:text-noir-muted'
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-[length:var(--text-2xs)] uppercase tracking-widest text-noir-dim">{labels[0]}</span>
        <span className="text-[length:var(--text-2xs)] uppercase tracking-widest text-noir-dim">{labels[4]}</span>
      </div>
    </div>
  )
}
