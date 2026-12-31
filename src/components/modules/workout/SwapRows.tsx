import { useState } from 'react'
import { Repeat } from 'lucide-react'
import { toExerciseId } from '@/data/obzen-program'

interface Props {
  names: string[]
  loggedSetCount: number
  presentExerciseIds: string[]
  onSwap?: (toName: string) => void
}

/** Exercises to swap to, each asking first if logged sets would be lost. */
export function SwapRows({ names, loggedSetCount, presentExerciseIds, onSwap }: Props) {
  // Swapping replaces the slot outright, so anything already logged is lost.
  // Mirrors the confirm the remove button has used all along.
  const [pendingSwap, setPendingSwap] = useState<string | null>(null)

  const requestSwap = (swapName: string) => {
    if (loggedSetCount > 0) {
      setPendingSwap(swapName)
      return
    }
    onSwap?.(swapName)
  }

  return (
    <div className="space-y-1.5">
      {names.map(swapName => {
        const alreadyOnDay = presentExerciseIds.includes(toExerciseId(swapName))
        const confirming = pendingSwap === swapName

        if (confirming) {
          return (
            <div
              key={swapName}
              className="rounded-[var(--r-control)] p-3 space-y-2"
              style={{ border: '1px solid var(--skip-border)', background: 'rgba(127,29,29,0.08)' }}
            >
              <p className="text-[length:var(--text-base)]" style={{ color: 'var(--ink)' }}>
                Swap to {swapName}?
                <span style={{ color: 'var(--skip-text)' }}>
                  {' '}Your {loggedSetCount} logged{' '}
                  {loggedSetCount === 1 ? 'set' : 'sets'} will be lost.
                </span>
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPendingSwap(null)}
                  className="flex-1 py-2 rounded-[var(--r-control)] text-[length:var(--text-md)] uppercase tracking-widest"
                  style={{ border: '1px solid var(--hairline)', color: 'var(--ink-dim)' }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => { setPendingSwap(null); onSwap?.(swapName) }}
                  className="flex-1 py-2 rounded-[var(--r-control)] text-[length:var(--text-md)] uppercase tracking-widest"
                  style={{ border: '1px solid var(--skip-border)', color: 'var(--skip-text)' }}
                >
                  Swap
                </button>
              </div>
            </div>
          )
        }

        return (
          <button
            key={swapName}
            onClick={() => requestSwap(swapName)}
            disabled={!onSwap || alreadyOnDay}
            title={alreadyOnDay ? `${swapName} is already on this day` : undefined}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-[var(--r-control)] text-left transition-opacity hover:opacity-75 disabled:opacity-60"
            style={{ background: 'var(--elevated)', border: '1px solid var(--hairline)' }}
          >
            <span className="text-[length:var(--text-lg)]" style={{ color: 'var(--ink)' }}>{swapName}</span>
            {alreadyOnDay ? (
              <span className="text-[length:var(--text-xs)] uppercase tracking-widest" style={{ color: 'var(--ink-faint)' }}>
                already added
              </span>
            ) : onSwap ? (
              <Repeat size={14} style={{ color: 'var(--ink-faint)' }} />
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
