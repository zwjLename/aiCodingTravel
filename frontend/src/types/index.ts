// User Types
export interface User {
  id: string
  email: string
  nickname?: string
  avatarUrl?: string
  avatar_url?: string
  created_at?: string
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData extends LoginCredentials {
  nickname: string
}

export interface AuthResponse {
  user: User
  token: string
}

// Trip Types
export type TravelStyle =
  | '冷门小众'
  | 'citywalk'
  | '特种兵打卡'
  | '美食探索'
  | '文化历史'
  | '自然风光'
  | '亲子游'
  | '情侣浪漫'
  | '摄影打卡'
  | '休闲度假'

export interface TripInput {
  destination: string
  start_date: string
  end_date: string
  travel_styles: TravelStyle[]
  budget_level?: '经济' | '舒适' | '豪华'
  notes?: string
}

export interface Trip {
  id: string
  user_id: string
  destination: string
  destination_location: string
  start_date: string
  end_date: string
  travel_styles: TravelStyle[]
  budget_level: string
  total_days: number
  status: 'draft' | 'generating' | 'completed' | 'archived'
  created_at: string
  updated_at: string
}

// Attraction Types
export interface Attraction {
  id: string
  name: string
  location: string
  address?: string
  category: string
  description: string
  recommended_duration: number
  best_visit_time: string
  ticket_price?: string
  open_hours?: string
  rating: number
  review_count: number
  image_url?: string
  longitude?: number
  latitude?: number
}

export interface TripAttraction {
  id: string
  trip_id: string
  attraction_id: string
  day_number: number
  order_index: number
  date?: string
  start_time?: string
  end_time?: string
  planned_duration: number
  recommendation_reason: string
  status?: string
  attraction: Attraction
}

// Transport Types
export type TransportType = '步行' | '公交' | '地铁' | '出租车' | '共享单车' | '自驾'

export interface Transport {
  id: string
  trip_id: string
  from_attraction_id: string
  to_attraction_id: string
  transport_type: TransportType
  transport_name?: string
  duration: number
  distance: number
  cost?: number
  route_info?: string
  route_details?: {
    path?: Array<[number, number]>
    points?: Array<[number, number]>
    transportName?: string
    lineNames?: string[]
    isEstimated?: boolean
    steps?: Array<{
      instruction: string
      distance: number
      duration: number
      transportType?: string
      lineName?: string
      stations?: string[]
      path?: Array<[number, number]>
    }>
  }
  recommendation_reason?: string
  from_attraction: Attraction
  to_attraction: Attraction
}

// Review Types
export interface Review {
  id: string
  user_id: string
  attraction_id: string
  rating: number
  content: string
  visit_date?: string
  tips?: string
  photos?: string[]
  likes_count: number
  created_at: string
  user?: User
}

// Weather Types
export interface WeatherCache {
  id: string
  location: string
  location_id: string
  forecast_date: string
  weather_data: WeatherData
  created_at: string
  updated_at: string
}

export interface WeatherData {
  tempMax: number
  tempMin: number
  textDay: string
  textNight: string
  humidity: number
  windScale: string
  precip: number
  uvIndex: number
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean
  data: T
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

// Generated Itinerary Types
export interface GeneratedItinerary {
  trip: Trip
  attractions: TripAttraction[]
  transports: Transport[]
  weatherForecasts: WeatherCache[]
}
