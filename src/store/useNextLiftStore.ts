import { create } from 'zustand'

interface NextLiftState {
  picked: { date: string; exerciseId: string } | null
  pick: (date: string, exerciseId: string) => void
}

/** The lift picked for today, shared by Home and Plan. Kept only while the app is open. */
export const useNextLiftStore = create<NextLiftState>()(set => ({
  picked: null,
  pick: (date, exerciseId) => set({ picked: { date, exerciseId } }),
}))
