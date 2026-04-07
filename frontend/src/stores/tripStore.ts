import { create } from 'zustand'
import type { TripInput, TravelStyle } from '@/types'

interface TripState {
  tripInput: TripInput
  isGenerating: boolean
  generationProgress: number
  setTripInput: (input: Partial<TripInput>) => void
  setDestination: (destination: string) => void
  setDates: (startDate: string, endDate: string) => void
  toggleTravelStyle: (style: TravelStyle) => void
  setBudgetLevel: (level: '经济' | '舒适' | '豪华') => void
  setNotes: (notes: string) => void
  setIsGenerating: (isGenerating: boolean) => void
  setGenerationProgress: (progress: number) => void
  resetTripInput: () => void
}

const initialTripInput: TripInput = {
  destination: '',
  start_date: '',
  end_date: '',
  travel_styles: [],
  budget_level: '舒适',
  notes: '',
}

export const useTripStore = create<TripState>((set) => ({
  tripInput: initialTripInput,
  isGenerating: false,
  generationProgress: 0,
  setTripInput: (input) =>
    set((state) => ({
      tripInput: { ...state.tripInput, ...input },
    })),
  setDestination: (destination) =>
    set((state) => ({
      tripInput: { ...state.tripInput, destination },
    })),
  setDates: (start_date, end_date) =>
    set((state) => ({
      tripInput: { ...state.tripInput, start_date, end_date },
    })),
  toggleTravelStyle: (style) =>
    set((state) => {
      const currentStyles = state.tripInput.travel_styles
      const newStyles = currentStyles.includes(style)
        ? currentStyles.filter((s) => s !== style)
        : [...currentStyles, style]
      return {
        tripInput: { ...state.tripInput, travel_styles: newStyles },
      }
    }),
  setBudgetLevel: (budget_level) =>
    set((state) => ({
      tripInput: { ...state.tripInput, budget_level },
    })),
  setNotes: (notes) =>
    set((state) => ({
      tripInput: { ...state.tripInput, notes },
    })),
  setIsGenerating: (isGenerating) => set({ isGenerating }),
  setGenerationProgress: (generationProgress) => set({ generationProgress }),
  resetTripInput: () => set({ tripInput: initialTripInput }),
}))
