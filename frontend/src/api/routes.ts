import { apiClient } from './client'

export interface PlannedRouteStep {
  instruction: string
  distance: number
  duration: number
  transportType?: string
  lineName?: string
  stations?: string[]
  path?: number[][]
}

export interface PlannedRouteDetail {
  distance: number
  duration: number
  cost: number
  transportType: string
  transportName?: string
  lineNames?: string[]
  path?: {
    points?: number[][]
  }
  isEstimated: boolean
  steps: PlannedRouteStep[]
}

export interface PlanRouteParams {
  fromLat: number
  fromLng: number
  toLat: number
  toLng: number
  mode: 'walk' | 'riding' | 'transfer' | 'subway' | 'bus' | 'taxi' | 'drive'
  city?: string
}

export const routesApi = {
  planRoute: async (params: PlanRouteParams): Promise<PlannedRouteDetail> => {
    const response = await apiClient.get<{ success: boolean; data: PlannedRouteDetail }>('/routes/plan', {
      params,
    })

    return response.data.data
  },
}
