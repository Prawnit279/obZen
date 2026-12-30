import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useProfileSettingsStore } from '@/store/useProfileSettingsStore'
import { dailyTipFor, guidanceFor } from '@/data/doshas'
import { todayISO } from '@/lib/utils'
import { DoshaGuideSheet } from './DoshaGuideSheet'

/**
 * One line of dosha guidance for today.
 *
 * Rotates by date rather than on render, so it is the same line all day — a tip
 * that changes every time the screen redraws is wallpaper, not advice. Another is
 * there for the asking, and the guide holds everything else.
 *
 * Framed as a suggestion throughout. This is a traditional system, and the card
 * says which type it is speaking to so the reader can weigh it rather than
 * receive it as a instruction from the app.
 */
export function DoshaTip() {
  const dosha = useProfileSettingsStore(s => s.dosha)
  const guidance = guidanceFor(dosha)
  const [skip, setSkip] = useState(0)
  const [guideOpen, setGuideOpen] = useState(false)
  const tip = dailyTipFor(dosha, todayISO(), skip)

  return (
    <>
      <Card label={`${guidance.dosha} today`}>
        <p aria-live="polite" style={{ fontSize: 'var(--text-lg)', lineHeight: 1.5, color: 'var(--ink-2)' }}>{tip}</p>
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-dim)' }}>
          {guidance.training.bestTime} suits {guidance.dosha} training best.
        </p>
        <div className="flex" style={{ gap: 10 }}>
          <Button fullWidth onClick={() => setSkip(n => n + 1)}>Another tip</Button>
          <Button fullWidth onClick={() => setGuideOpen(true)}>{guidance.dosha} guide</Button>
        </div>
      </Card>
      {guideOpen && <DoshaGuideSheet dosha={guidance.dosha} onClose={() => setGuideOpen(false)} />}
    </>
  )
}
