import { useEffect, useState } from 'react'

/** Counts the seconds of a hold, and hands them over when it is stopped. */
export function HoldCounter({ onStop }: { onStop: (seconds: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (startedAt === null) return
    // Read off the clock, not the ticks: a phone that locks stops ticking.
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 200)
    // Keeps the screen on where the phone allows it. The count is right either way.
    const lock = navigator.wakeLock?.request('screen').catch(() => null)
    return () => {
      clearInterval(id)
      void lock?.then(l => l?.release())
    }
  }, [startedAt])

  const running = startedAt !== null
  const toggle = () => {
    if (startedAt === null) {
      setSeconds(0)
      setStartedAt(Date.now())
      return
    }
    onStop(Math.floor((Date.now() - startedAt) / 1000))
    setStartedAt(null)
  }

  return (
    <button
      onClick={toggle}
      className="w-full mt-2 py-3 rounded-[var(--r-control)] tabular-nums transition-opacity hover:opacity-70"
      style={{
        fontSize: running ? 'var(--text-2xl)' : 'var(--text-base)', fontWeight: running ? 700 : 500,
        border: `1px solid ${running ? 'var(--complete-border)' : 'var(--hairline)'}`,
        color: running ? 'var(--complete-text)' : 'var(--ink)',
      }}
    >
      {running ? `${seconds} sec · tap to stop` : 'Start counter'}
    </button>
  )
}
