import type { Dosha } from '@/data/doshas'
import { PITTA_DINACHARYA } from '@/data/ayurveda'
import { HERB_WARNING, PITTA_HERBS, PITTA_RUNS_HIGH, PITTA_SUPPLEMENTS, PITTA_TIPS } from '@/data/pitta-guide'
import type { GuideGroup } from '@/data/pitta-guide'
import { DoshaGuidanceCard } from '@/components/modules/ayurveda/DoshaGuidanceCard'
import { CollapsibleCard } from '@/components/ui/CollapsibleCard'
import { Sheet } from '@/components/ui/Sheet'

/** Left out of the routine: a supplement, listed with its caution instead, and oil that goes in the nose. */
const NOT_SHOWN = ['triphala', 'nasya']

const practices = (list: { id: string; label: string }[]) =>
  list.filter(p => !NOT_SHOWN.includes(p.id)).map(p => p.label)

const ROUTINE: GuideGroup[] = [
  { topic: 'Morning', lines: practices(PITTA_DINACHARYA.morningPractices) },
  { topic: 'Evening', lines: practices(PITTA_DINACHARYA.eveningPractices) },
]

const SECTIONS: { label: string; groups: GuideGroup[]; warning?: string }[] = [
  { label: 'Tips', groups: PITTA_TIPS },
  { label: 'Daily routine', groups: ROUTINE },
  { label: 'Remedies', groups: PITTA_RUNS_HIGH },
  { label: 'Herbs', groups: PITTA_HERBS },
  { label: 'Supplements', groups: PITTA_SUPPLEMENTS, warning: HERB_WARNING },
]

/** Everything the app holds on a dosha, read-only. Only Pitta has more than its profile. */
export function DoshaGuideSheet({ dosha, onClose }: { dosha: Dosha; onClose: () => void }) {
  return (
    <Sheet title={`${dosha} guide`} fullScreen onClose={onClose}>
      <div className="flex flex-col" style={{ gap: 12 }}>
        {dosha === 'Pitta' && SECTIONS.map(({ label, groups, warning }, i) => (
          <CollapsibleCard key={label} label={label} defaultOpen={i === 0}>
            {warning && (
              <p style={{ fontSize: 'var(--text-base)', lineHeight: 1.45, color: 'var(--ink-2)' }}>{warning}</p>
            )}
            {groups.map(g => (
              <section key={g.topic} aria-label={g.topic}>
                <h4 style={{ fontSize: 'var(--text-lg)', fontWeight: 600, color: 'var(--ink)', marginBottom: 4 }}>{g.topic}</h4>
                <ul className="flex flex-col" style={{ gap: 6 }}>
                  {g.lines.map(line => (
                    <li key={line} style={{ fontSize: 'var(--text-base)', lineHeight: 1.45, color: 'var(--ink-dim)' }}>{line}</li>
                  ))}
                </ul>
              </section>
            ))}
          </CollapsibleCard>
        ))}
        <DoshaGuidanceCard />
      </div>
    </Sheet>
  )
}
