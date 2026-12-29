import { strengthStandard, displayLb } from '@/lib/progress'
import type { SbdTotal } from '@/lib/progress'
import { liftBalance } from '@/lib/progressTrends'
import { CollapsibleCard } from '@/components/ui/CollapsibleCard'
import { LiftBalance } from './BalanceCard'
import { liftHue } from './Charts'

interface Props {
  /** Always the with-bar total: the bands are set against real lifted load. */
  total: SbdTotal
  bodyweightKg: number
  sex: 'male' | 'female'
}

/** Where each lift sits against reference bands, and against the other lifts. */
export function StrengthStandards({ total, bodyweightKg, sex }: Props) {
  const balance = liftBalance(total.lifts)
  const rows = [
    ...total.lifts.map(l => ({ key: l.exerciseId, name: l.name, value: l.e1rm })),
    { key: 'total', name: 'Total', value: total.totalKg },
  ].flatMap(r => {
    const std = strengthStandard(r.key, r.value, bodyweightKg, sex)
    return std ? [{ ...r, std }] : []
  })

  return (
    <CollapsibleCard label="Strength standards (est.)" printable summary={rows.find(r => r.key === 'total')?.std.band}>
      {rows.map(({ key, name, std }, i) => (
        <div key={key} className="flex flex-col" style={{ gap: 6 }}>
          <div className="flex items-baseline justify-between" style={{ fontSize: 'var(--text-base)' }}>
            <span style={{ color: 'var(--ink-2)' }}>{name}</span>
            <span style={{ color: 'var(--ink-dim)', fontVariantNumeric: 'tabular-nums' }}>
              {std.band} · {Math.round(std.ratio * 100) / 100}×BW
            </span>
          </div>
          <div style={{ height: 6, borderRadius: 'var(--r-bar)', background: 'var(--chart-track)', overflow: 'hidden' }}>
            <div
              style={{
                // Each row against its own Elite threshold, so a full bar means
                // Elite for that lift.
                width: `${Math.min(100, (std.ratio / std.eliteRatio) * 100)}%`, height: '100%',
                borderRadius: 'var(--r-bar)',
                // The total is a sum, not a lift, so it borrows no lift's hue.
                background: key === 'total' ? 'var(--violet-200)' : liftHue(name, i),
              }}
            />
          </div>
          {std.toNextKg !== null && std.nextBand && (
            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
              {displayLb(std.toNextKg)} lb to {std.nextBand}
            </div>
          )}
        </div>
      ))}
      <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-faint)' }}>
        Bands and the DOTS score are reference estimates — worth checking against a
        source you trust before treating them as authoritative.
      </p>

      {balance.lifts.length > 0 && <LiftBalance report={balance} />}
    </CollapsibleCard>
  )
}
