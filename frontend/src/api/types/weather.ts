// ---- weather (step 10c, must match weather/dto) ----

export interface WeatherStatus {
  enabled: boolean
  hasLocation: boolean
  stale: boolean
  latestHour?: string
  temperatureC?: number
  humidityPct?: number
  rainMm?: number
}

export interface WeatherShift {
  prodDate: string
  shiftId: number
  shiftCode: string
  shiftName: string
  hours: number
  temperatureAvg: number
  temperatureMin: number
  temperatureMax: number
  humidityAvg: number
  rainMm: number
}
