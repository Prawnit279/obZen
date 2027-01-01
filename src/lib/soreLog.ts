/**
 * When each area was sore. The questionnaire only says what is sore now, and a
 * lift's training max is worked out again from the whole log every time, so
 * without the dates clearing an area would hand back every increase it held.
 */
import type { IntakeAnswers } from '@/lib/intake'
import { SORE_AREAS, soreAreas, soreFor } from '@/lib/coach'
import type { SoreArea } from '@/lib/coach'

export interface SoreSpan {
  area: SoreArea
  from: string
  /** The day it was cleared, or null while it is still sore. */
  to: string | null
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function isSoreSpan(raw: unknown): raw is SoreSpan {
  const s = raw as SoreSpan | null
  return s != null
    && SORE_AREAS.some(a => a.id === s.area)
    && ISO_DATE.test(String(s.from))
    && (s.to === null || ISO_DATE.test(String(s.to)))
}

/** The log brought up to date with what is marked sore now. */
export function trackSore(log: SoreSpan[], answers: IntakeAnswers, todayISO: string): SoreSpan[] {
  const now = soreAreas(answers)
  const closed = log.map(s => s.to === null && !now.includes(s.area) ? { ...s, to: todayISO } : s)
  const started = now.filter(area => !closed.some(s => s.area === area && s.to === null))
  return [...closed, ...started.map(area => ({ area, from: todayISO, to: null }))]
    // Marked and cleared the same day is a slip of the thumb.
    .filter(s => s.from !== s.to)
}

/** Whether something this lift loads was sore on a date. */
export function wasSore(exerciseId: string, log: SoreSpan[], dateISO: string): boolean {
  const then = log.filter(s => s.from <= dateISO && (s.to === null || dateISO < s.to)).map(s => s.area)
  return soreFor(exerciseId, then).length > 0
}
