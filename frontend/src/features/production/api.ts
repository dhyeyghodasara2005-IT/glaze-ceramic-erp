import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, cancelRecord, getJson, saveRecord } from '../../api/client'
import type {
  AvailableStock, BodyBatch, BodyBatchRequest, BodyBatchStatus, BodyBatchSummary, BodyPrepOverview, BodyRecipe,
  ChargeWeights, CurrentShift, DischargeRequest, DocStatus, MachineLink, MachineOption, MaterialReach, PageResponse,
  Shift, SprayRun, SprayRunRequest, SprayRunSummary, StoreOption, TraceTruck,
} from '../../api/types'

// Matches com.ceramicerp.production: /api/production/...
// The lookups only need PRODUCTION_VIEW, so a supervisor needs no master or store rights.

const LOOKUP_STALE = 60_000

export function useCurrentShift() {
  return useQuery({
    queryKey: ['prod-lookup', 'current-shift'],
    queryFn: () => getJson<CurrentShift>('/production/lookups/current-shift'),
    staleTime: 5 * 60_000,
  })
}

export function useProdShifts() {
  return useQuery({
    queryKey: ['prod-lookup', 'shifts'],
    queryFn: () => getJson<Shift[]>('/production/lookups/shifts'),
    staleTime: LOOKUP_STALE,
  })
}

export function useProdRecipes() {
  return useQuery({
    queryKey: ['prod-lookup', 'recipes'],
    queryFn: () => getJson<BodyRecipe[]>('/production/lookups/recipes'),
    staleTime: LOOKUP_STALE,
  })
}

export function useProdMachines(plantId?: number) {
  return useQuery({
    queryKey: ['prod-lookup', 'machines', plantId],
    queryFn: () => getJson<MachineOption[]>('/production/lookups/machines', { plantId }),
    staleTime: LOOKUP_STALE,
    enabled: plantId !== undefined,
  })
}

/** The plant's layout ("feeds into" arrows), to fill in the obvious machine on an entry. */
export function useProdMachineLinks(plantId?: number) {
  return useQuery({
    queryKey: ['prod-lookup', 'machine-links', plantId],
    queryFn: () => getJson<MachineLink[]>('/production/lookups/machine-links', { plantId }),
    staleTime: LOOKUP_STALE,
    enabled: plantId !== undefined,
  })
}

export function useProdMaterials() {
  return useQuery({
    queryKey: ['prod-lookup', 'materials'],
    queryFn: () => getJson<StoreOption[]>('/production/lookups/materials'),
    staleTime: LOOKUP_STALE,
  })
}

export function useProdGodowns(plantId?: number) {
  return useQuery({
    queryKey: ['prod-lookup', 'godowns', plantId],
    queryFn: () => getJson<StoreOption[]>('/production/lookups/godowns', { plantId }),
    staleTime: LOOKUP_STALE,
    enabled: plantId !== undefined,
  })
}

/** Stock quantities per material and godown (no values). Refreshed after every charge. */
export function useProdStock(plantId?: number) {
  return useQuery({
    queryKey: ['prod-stock', plantId],
    queryFn: () => getJson<AvailableStock[]>('/production/lookups/stock', { plantId }),
    enabled: plantId !== undefined,
  })
}

export function useBodyOverview(plantId?: number) {
  return useQuery({
    queryKey: ['body-overview', plantId],
    queryFn: () => getJson<BodyPrepOverview>('/production/body/overview', { plantId }),
    enabled: plantId !== undefined,
    refetchInterval: 60_000, // the supervisor's screen stays current without touching it
  })
}

// ---- body batches ----

export interface BatchSearch {
  plantId: number
  status?: BodyBatchStatus
  from?: string
  to?: string
  search?: string
  page: number
  size: number
}

export function useBodyBatches(params: BatchSearch | null) {
  return useQuery({
    queryKey: ['body-batches', params],
    queryFn: () => getJson<PageResponse<BodyBatchSummary>>('/production/body-batches', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

export function useBodyBatch(id?: number) {
  return useQuery({
    queryKey: ['body-batch', id],
    queryFn: () => getJson<BodyBatch>(`/production/body-batches/${id}`),
    enabled: id !== undefined,
  })
}

/** After any production change: refresh lists, the hub, stock quantities and the store's views. */
const AFFECTED = [
  'body-batches', 'spray-runs', 'body-overview', 'prod-stock', 'available-batches', 'stock', 'store-docs', 'ledger',
  'lots', 'selectable-lots', 'press-entries', 'press-overview', 'silos', 'line-entries', 'line-overview',
  'finishing-overview', 'pack-entries', 'pack-codes', 'lot-checks',
  // posting a pack entry puts boxes into finished-goods stock
  'pillar-options', 'fg-stock', 'fg-godowns', 'godown-map', 'fg-ledger', 'put-away',
]

export function useProdMutation<V, R extends { id: number } | void>(cacheKey: string, fn: (vars: V) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (saved: R) => {
      if (saved) queryClient.setQueryData([cacheKey, saved.id], saved)
      for (const key of AFFECTED) queryClient.invalidateQueries({ queryKey: [key] })
      // Records point at each other (batch <-> run <-> press entry <-> lot): refresh the single-record views too.
      for (const key of ['body-batch', 'spray-run', 'lot', 'press-entry', 'line-entry', 'pack-entry', 'lot-check']) {
        if (key !== cacheKey) queryClient.invalidateQueries({ queryKey: [key] })
      }
    },
  })
}

export const useSaveBatch = () =>
  useProdMutation('body-batch', (form: { id?: number; body: BodyBatchRequest }) =>
    saveRecord<BodyBatch>('/production/body-batches', form))

/** Works out the weights to load; saves nothing, so it needs no refresh. */
export const useChargeWeights = () =>
  useMutation({
    mutationFn: async (body: { plantId: number; lines: { materialId: number; locationId: number; dryQuantity: number }[] }) =>
      (await api.post<ChargeWeights>('/production/body-batches/wet-weights', body)).data,
  })

export const useChargeBatch = () =>
  useProdMutation('body-batch', async (id: number) => (await api.post<BodyBatch>(`/production/body-batches/${id}/charge`)).data)

export const useDischargeBatch = () =>
  useProdMutation('body-batch', async ({ id, body }: { id: number; body: DischargeRequest }) =>
    (await api.post<BodyBatch>(`/production/body-batches/${id}/discharge`, body)).data,
  )

export const useCancelBatch = () =>
  useProdMutation('body-batch', (cancelled: { id: number; reason: string }) =>
    cancelRecord<BodyBatch>('/production/body-batches', cancelled))

export const useDeleteBatch = () =>
  useProdMutation('body-batch', async (id: number) => {
    await api.delete(`/production/body-batches/${id}`)
  })

// ---- spray dryer runs ----

export interface RunSearch {
  plantId: number
  status?: DocStatus
  from?: string
  to?: string
  search?: string
  page: number
  size: number
}

export function useSprayRuns(params: RunSearch | null) {
  return useQuery({
    queryKey: ['spray-runs', params],
    queryFn: () => getJson<PageResponse<SprayRunSummary>>('/production/spray-runs', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

export function useSprayRun(id?: number) {
  return useQuery({
    queryKey: ['spray-run', id],
    queryFn: () => getJson<SprayRun>(`/production/spray-runs/${id}`),
    enabled: id !== undefined,
  })
}

export function useAvailableBatches(plantId?: number) {
  return useQuery({
    queryKey: ['available-batches', plantId],
    queryFn: async () =>
      (await api.get<BodyBatchSummary[]>('/production/spray-runs/available-batches', { params: { plantId } })).data,
    enabled: plantId !== undefined,
  })
}

export const useSaveRun = () =>
  useProdMutation('spray-run', (form: { id?: number; body: SprayRunRequest }) =>
    saveRecord<SprayRun>('/production/spray-runs', form))

export const usePostRun = () =>
  useProdMutation('spray-run', async (id: number) => (await api.post<SprayRun>(`/production/spray-runs/${id}/post`)).data)

export const useCancelRun = () =>
  useProdMutation('spray-run', (cancelled: { id: number; reason: string }) =>
    cancelRecord<SprayRun>('/production/spray-runs', cancelled))

export const useDeleteRun = () =>
  useProdMutation('spray-run', async (id: number) => {
    await api.delete(`/production/spray-runs/${id}`)
  })

// ---- raw material trace (step 10a) ----

/** The trucks behind a mill charge or a design lot. */
export function useTrucks(kind: 'body-batches' | 'lots', id?: number) {
  return useQuery({
    queryKey: ['trace-trucks', kind, id],
    queryFn: () => getJson<TraceTruck[]>(`/production/trace/${kind}/${id}`),
    enabled: id !== undefined,
  })
}

/** The mill charges and design lots one truck went into. */
export function useMaterialReach(lotId?: number, enabled = true) {
  return useQuery({
    queryKey: ['trace-reach', lotId],
    queryFn: () => getJson<MaterialReach>(`/production/trace/material-lots/${lotId}`),
    enabled: lotId !== undefined && enabled,
  })
}
