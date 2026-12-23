import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, getJson } from '../../api/client'
import type { WeatherShift, WeatherStatus } from '../../api/types'

// Matches com.ceramicerp.weather.WeatherController: /api/weather/...

export function useWeatherStatus(plantId?: number) {
  return useQuery({
    queryKey: ['weather-status', plantId],
    queryFn: () => getJson<WeatherStatus>('/weather/status', { plantId }),
    enabled: plantId !== undefined,
  })
}

export function useWeatherShifts(params: { plantId: number; from: string; to: string } | null) {
  return useQuery({
    queryKey: ['weather-shifts', params],
    queryFn: () => getJson<WeatherShift[]>('/weather/shifts', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

export function useCollectWeather() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (plantId: number) => (await api.post<WeatherStatus>('/weather/collect', null, { params: { plantId } })).data,
    onSuccess: () => {
      for (const key of ['weather-status', 'weather-shifts']) queryClient.invalidateQueries({ queryKey: [key] })
    },
  })
}
