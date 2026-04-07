import { apiClient } from './client'
import type { ApiResponse, Trip, TripInput, GeneratedItinerary, PaginatedResponse } from '@/types'

function normalizeGeneratedItinerary(data: any): GeneratedItinerary {
  if (data?.trip && Array.isArray(data?.attractions) && Array.isArray(data?.transports)) {
    return {
      trip: data.trip,
      attractions: data.attractions,
      transports: data.transports,
      weatherForecasts: data.weatherForecasts || [],
    }
  }

  return {
    trip: data,
    attractions: [],
    transports: [],
    weatherForecasts: [],
  }
}

export const tripsApi = {
  createTrip: async (data: TripInput): Promise<Trip> => {
    const payload = {
      destination: data.destination,
      destinationCode: data.destination,
      startDate: data.start_date,
      endDate: data.end_date,
      travelStyles: data.travel_styles,
      travelerCount: 1,
    }
    const response = await apiClient.post<ApiResponse<Trip>>('/trips/generate', payload)
    return response.data.data
  },

  generateItinerary: async (tripId: string): Promise<GeneratedItinerary> => {
    const response = await apiClient.post<ApiResponse<any>>(`/trips/${tripId}/generate`)
    return normalizeGeneratedItinerary(response.data.data)
  },

  getMyTrips: async (params?: {
    page?: number
    pageSize?: number
    status?: string
  }): Promise<PaginatedResponse<Trip>> => {
    const response = await apiClient.get<
      ApiResponse<{
        items: Trip[]
        total: number
        page: number
        limit: number
      }>
    >('/trips', {
      params: {
        page: params?.page,
        limit: params?.pageSize,
        status: params?.status,
      },
    })
    const { items, total, page, limit } = response.data.data

    return {
      data: items,
      total,
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit),
    }
  },

  getTripById: async (id: string): Promise<GeneratedItinerary> => {
    const response = await apiClient.get<ApiResponse<any>>(`/trips/${id}`)
    return normalizeGeneratedItinerary(response.data.data)
  },

  updateTrip: async (id: string, data: Partial<TripInput>): Promise<Trip> => {
    const response = await apiClient.put<ApiResponse<Trip>>(`/trips/${id}`, data)
    return response.data.data
  },

  deleteTrip: async (id: string): Promise<void> => {
    await apiClient.delete(`/trips/${id}`)
  },

  regenerateDay: async (tripId: string, dayNumber: number): Promise<GeneratedItinerary> => {
    const response = await apiClient.post<ApiResponse<any>>(
      `/trips/${tripId}/regenerate-day`,
      { dayNumber }
    )
    return normalizeGeneratedItinerary(response.data.data)
  },
}
