export interface MockTripRecord {
  trip: any
  attractions: any[]
  transports: any[]
  weatherForecasts: any[]
}

export const mockTripStore = new Map<string, MockTripRecord>()
