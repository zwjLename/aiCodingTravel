import { apiClient } from './client'
import type { ApiResponse, Attraction, PaginatedResponse } from '@/types'

export const attractionsApi = {
  searchAttractions: async (params: {
    keyword: string
    city?: string
    category?: string
    page?: number
    pageSize?: number
  }): Promise<PaginatedResponse<Attraction>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResponse<Attraction>>>(
      '/attractions/search',
      { params }
    )
    return response.data.data
  },

  getAttractionById: async (id: string): Promise<Attraction> => {
    const response = await apiClient.get<ApiResponse<Attraction>>(`/attractions/${id}`)
    return response.data.data
  },

  getNearbyAttractions: async (params: {
    lat: number
    lng: number
    radius?: number
    limit?: number
  }): Promise<Attraction[]> => {
    const response = await apiClient.get<ApiResponse<Attraction[]>>('/attractions/nearby', {
      params,
    })
    return response.data.data
  },

  getPopularAttractions: async (city: string, limit?: number): Promise<Attraction[]> => {
    const response = await apiClient.get<ApiResponse<Attraction[]>>('/attractions/popular', {
      params: { city, limit },
    })
    return response.data.data
  },
}
