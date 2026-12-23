import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, cancelRecord, getJson, saveRecord } from '../../api/client'
import type {
  DocStatus, FgDocType, FgDocument, FgDocumentRequest, FgDocumentSummary, FgGodown, FgGodownRequest, FgLedger,
  FgOption, FgStockRow, GodownMap, PageResponse, PillarKind, PillarOption, PillarZone,
} from '../../api/types'

// Step 5: /api/fg - finished-goods godowns, pillars, stock and the warehouse's documents

export function useFgGodowns(plantId?: number) {
  return useQuery({
    queryKey: ['fg-godowns', plantId],
    queryFn: () => getJson<FgGodown[]>('/fg/godowns', { plantId }),
    enabled: plantId !== undefined,
  })
}

export function useGodownMap(godownId?: number) {
  return useQuery({
    queryKey: ['godown-map', godownId],
    queryFn: () => getJson<GodownMap>(`/fg/godowns/${godownId}/map`),
    enabled: godownId !== undefined,
    refetchInterval: 60_000,
  })
}

export interface FgStockSearch {
  plantId: number
  godownId?: number
  gradeId?: number
  search?: string
}

export function useFgStock(params: FgStockSearch | null) {
  return useQuery({
    queryKey: ['fg-stock', params],
    queryFn: () => getJson<FgStockRow[]>('/fg/stock', params),
    enabled: params !== null,
  })
}

export function useFgLedger(stockId?: number) {
  return useQuery({
    queryKey: ['fg-ledger', stockId],
    queryFn: () => getJson<FgLedger>(`/fg/stock/${stockId}`),
    enabled: stockId !== undefined,
  })
}

/** Any change to godowns or pillars: refresh every finished-goods view (and the pack entry's pillar list). */
function useFgMutation<V, R>(fn: (vars: V) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of ['fg-godowns', 'godown-map', 'fg-stock', 'pillar-options']) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
    },
  })
}

export const useSaveFgGodown = () =>
  useFgMutation((form: { id?: number; body: FgGodownRequest }) =>
    saveRecord<FgGodown>('/fg/godowns', form))

export const useAddPillars = () =>
  useFgMutation(async ({ godownId, body }: { godownId: number; body: { prefix: string; from: number; to: number; capacityPallets?: number } }) =>
    (await api.post<GodownMap>(`/fg/godowns/${godownId}/pillars`, body)).data,
  )

export const useUpdatePillar = () =>
  useFgMutation(async ({ id, body }: {
    id: number
    body: { capacityPallets?: number; active: boolean; zone?: PillarZone; walkOrder?: number; kind?: PillarKind }
  }) => (await api.put<GodownMap>(`/fg/pillars/${id}`, body)).data)

/** Zone, walk order and kind for a run of pillars at once (step 6a). */
export const useSetLayout = () =>
  useFgMutation(async ({ godownId, body }: {
    godownId: number
    body: { prefix: string; from: number; to: number; zone?: PillarZone; kind?: PillarKind; firstWalkOrder?: number; step?: number }
  }) => (await api.put<GodownMap>(`/fg/godowns/${godownId}/layout`, body)).data)

/** Ids of the designs the warehouse marked as best sellers. */
export function useFastMovers(enabled = true) {
  return useQuery({
    queryKey: ['fast-movers'],
    queryFn: () => getJson<number[]>('/fg/designs/fast-movers'),
    enabled,
  })
}

export function useSetFastMover() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ designId, fastMover }: { designId: number; fastMover: boolean }) =>
      (await api.put<number[]>(`/fg/designs/${designId}/fast-mover`, { fastMover })).data,
    onSuccess: (ids) => queryClient.setQueryData(['fast-movers'], ids),
  })
}

// ---- step 5b: the warehouse's documents and their dropdowns ----

export function useFgDesigns(enabled = true) {
  return useQuery({
    queryKey: ['fg-designs'],
    queryFn: () => getJson<FgOption[]>('/fg/lookups/designs'),
    enabled,
    staleTime: 5 * 60_000,
  })
}

export function useFgGrades(enabled = true) {
  return useQuery({
    queryKey: ['fg-grades'],
    queryFn: () => getJson<FgOption[]>('/fg/lookups/grades'),
    enabled,
    staleTime: 5 * 60_000,
  })
}

export function useFgPillars(plantId?: number) {
  return useQuery({
    queryKey: ['pillar-options', 'fg', plantId],
    queryFn: () => getJson<PillarOption[]>('/fg/lookups/pillars', { plantId }),
    enabled: plantId !== undefined,
  })
}

export interface FgDocSearch {
  plantId: number
  type: FgDocType
  status?: DocStatus
  from?: string
  to?: string
  search?: string
  page: number
  size: number
}

export function useFgDocuments(params: FgDocSearch | null) {
  return useQuery({
    queryKey: ['fg-documents', params],
    queryFn: () => getJson<PageResponse<FgDocumentSummary>>('/fg/documents', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

export function useFgDocument(id?: number) {
  return useQuery({
    queryKey: ['fg-document', id],
    queryFn: () => getJson<FgDocument>(`/fg/documents/${id}`),
    enabled: id !== undefined,
  })
}

/** Saving, posting or cancelling a document changes stock: refresh every finished-goods view. */
function useFgDocMutation<V, R extends { id: number } | void>(fn: (vars: V) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (saved: R) => {
      if (saved) queryClient.setQueryData(['fg-document', saved.id], saved)
      for (const key of ['fg-documents', 'fg-stock', 'fg-ledger', 'godown-map', 'fg-godowns', 'pillar-options']) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
    },
  })
}

export const useSaveFgDocument = () =>
  useFgDocMutation((form: { id?: number; body: FgDocumentRequest }) =>
    saveRecord<FgDocument>('/fg/documents', form))

export const usePostFgDocument = () =>
  useFgDocMutation(async (id: number) => (await api.post<FgDocument>(`/fg/documents/${id}/post`)).data)

export const useCancelFgDocument = () =>
  useFgDocMutation((cancelled: { id: number; reason: string }) =>
    cancelRecord<FgDocument>('/fg/documents', cancelled))

export const useDeleteFgDocument = () =>
  useFgDocMutation(async (id: number) => {
    await api.delete(`/fg/documents/${id}`)
  })
