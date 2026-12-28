import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { todayISO } from '@/lib/utils'

export type CalendarView = 'month' | 'week' | 'day'

export type CalendarState = {
  view: CalendarView
  selectedDate: string
  setView: (v: CalendarView) => void
  setSelectedDate: (d: string) => void
}

export const useCalendarStore = create<CalendarState>()(
  persist(
    (set) => ({
      view: 'month',
      selectedDate: todayISO(),
      setView: (view) => set({ view }),
      setSelectedDate: (selectedDate) => set({ selectedDate }),
    }),
    { name: 'obzen-calendar' }
  )
)
