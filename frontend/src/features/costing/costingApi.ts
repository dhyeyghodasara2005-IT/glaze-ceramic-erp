import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, getJson } from '../../api/client'
import type {
  CostRate, CostRateRequest, CostSheet, CostTrend, DesignCosts, MonthlyCostRequest, MonthlyCostRow,
} from '../../api/types'

// Step 9b: /api/costing - the month's cost per m², fuel rates and monthly costs

/** month as 2026-10 */
export function useCostSheet(params: { plantId: number; month: string } | null) {
  return useQuery({
    queryKey: ['cost-sheet', params],
    queryFn: () => getJson<CostSheet>('/costing/sheet', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

/** The same month, shared out per design. */
export function useDesignCosts(params: { plantId: number; month: string } | null) {
  return useQuery({
    queryKey: ['design-costs', params],
    queryFn: () => getJson<DesignCosts>('/costing/designs', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

export function useCostTrend(plantId?: number) {
  return useQuery({
    queryKey: ['cost-trend', plantId],
    queryFn: () => getJson<CostTrend[]>('/costing/trend', { plantId, months: 6 }),
    enabled: plantId !== undefined,
  })
}

export function useCostRates(plantId?: number) {
  return useQuery({
    queryKey: ['cost-rates', plantId],
    queryFn: () => getJson<CostRate[]>('/costing/rates', { plantId }),
    enabled: plantId !== undefined,
  })
}

function useRefreshCosts() {
  const queryClient = useQueryClient()
  return () => {
    for (const key of ['cost-rates', 'cost-sheet', 'cost-trend', 'monthly-costs', 'design-costs']) queryClient.invalidateQueries({ queryKey: [key] })
  }
}

export function useSaveCostRate() {
  const refresh = useRefreshCosts()
  return useMutation({
    mutationFn: async ({ id, body }: { id?: number; body: CostRateRequest }) =>
      (id ? await api.put<CostRate>(`/costing/rates/${id}`, body) : await api.post<CostRate>('/costing/rates', body)).data,
    onSuccess: refresh,
  })
}

export function useDeleteCostRate() {
  const refresh = useRefreshCosts()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/costing/rates/${id}`)
    },
    onSuccess: refresh,
  })
}

export function useMonthlyCosts(params: { plantId: number; month: string } | null) {
  return useQuery({
    queryKey: ['monthly-costs', params],
    queryFn: () => getJson<MonthlyCostRow[]>('/costing/monthly', params),
    enabled: params !== null,
  })
}

export function useSaveMonthlyCosts() {
  const refresh = useRefreshCosts()
  return useMutation({
    mutationFn: async (body: MonthlyCostRequest) => (await api.put<MonthlyCostRow[]>('/costing/monthly', body)).data,
    onSuccess: refresh,
  })
}
