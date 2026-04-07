import { apiClient } from './client'
import type { ApiResponse, Review, PaginatedResponse } from '@/types'

export interface CreateReviewData {
  attraction_id: string
  rating: number
  content: string
  visit_date?: string
  tips?: string
  photos?: string[]
}

export const reviewsApi = {
  getAttractionReviews: async (attractionId: string, params?: {
    page?: number
    pageSize?: number
  }): Promise<PaginatedResponse<Review>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResponse<Review>>>(
      `/reviews/attraction/${attractionId}`,
      { params }
    )
    return response.data.data
  },

  createReview: async (data: CreateReviewData): Promise<Review> => {
    const response = await apiClient.post<ApiResponse<Review>>('/reviews', data)
    return response.data.data
  },

  updateReview: async (id: string, data: Partial<CreateReviewData>): Promise<Review> => {
    const response = await apiClient.patch<ApiResponse<Review>>(`/reviews/${id}`, data)
    return response.data.data
  },

  deleteReview: async (id: string): Promise<void> => {
    await apiClient.delete(`/reviews/${id}`)
  },

  likeReview: async (id: string): Promise<void> => {
    await apiClient.post(`/reviews/${id}/like`)
  },

  getMyReviews: async (params?: {
    page?: number
    pageSize?: number
  }): Promise<PaginatedResponse<Review>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResponse<Review>>>(
      '/reviews/my',
      { params }
    )
    return response.data.data
  },
}
