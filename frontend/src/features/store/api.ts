import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, cancelRecord, getJson, saveRecord } from '../../api/client'
import type {
  DocStatus, DocumentLot, LedgerRow, MaterialLotDetail, MaterialLotRow, PageResponse, StockRow, StoreDocType,
  StoreDocument, StoreDocumentRequest, StoreDocumentSummary, StoreLocation, StoreLocationRequest, StoreOption,
} from '../../api/types'

// Matches the controllers in com.ceramicerp.store:
//   /api/store/locations   /api/store/documents   /api/store/stock   /api/store/lookups

// ---- godowns ----

export function useGodowns(plantId?: number) {
  return useQuery({
    queryKey: ['godowns', plantId],
    queryFn: () => getJson<StoreLocation[]>('/store/locations', { plantId }),
    enabled: plantId !== undefined,
  })
}

export function useSaveGodown() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (form: { id?: number; body: StoreLocationRequest }) => saveRecord<StoreLocation>('/store/locations', form),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['godowns'] }),
  })
}

// ---- dropdowns (only need STORE_VIEW) ----

const LOOKUP_STALE = 60_000

export function useStoreMaterials() {
  return useQuery({
    queryKey: ['store-lookup', 'materials'],
    queryFn: () => getJson<StoreOption[]>('/store/lookups/materials'),
    staleTime: LOOKUP_STALE,
  })
}

export function useStoreSuppliers(enabled = true) {
  return useQuery({
    queryKey: ['store-lookup', 'suppliers'],
    queryFn: () => getJson<StoreOption[]>('/store/lookups/suppliers'),
    staleTime: LOOKUP_STALE,
    enabled,
  })
}

export function useStoreMachines(plantId?: number, enabled = true) {
  return useQuery({
    queryKey: ['store-lookup', 'machines', plantId],
    queryFn: () => getJson<StoreOption[]>('/store/lookups/machines', { plantId }),
    staleTime: LOOKUP_STALE,
    enabled: enabled && plantId !== undefined,
  })
}

// ---- stock ----

export function useStock(plantId?: number) {
  return useQuery({
    queryKey: ['stock', plantId],
    queryFn: () => getJson<StockRow[]>('/store/stock', { plantId }),
    enabled: plantId !== undefined,
  })
}

export interface LedgerSearch {
  plantId: number
  materialId: number
  locationId?: number
  page: number
  size: number
}

export function useLedger(params: LedgerSearch | null) {
  return useQuery({
    queryKey: ['ledger', params],
    queryFn: () => getJson<PageResponse<LedgerRow>>('/store/stock/ledger', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

// ---- lots (step 10a) ----

export interface MaterialLotSearch {
  plantId: number
  materialId?: number
  locationId?: number
  /** true = some left, false = used up, none = every lot */
  open?: boolean
  search?: string
  page: number
  size: number
}

export function useMaterialLots(params: MaterialLotSearch | null) {
  return useQuery({
    queryKey: ['material-lots', params],
    queryFn: () => getJson<PageResponse<MaterialLotRow>>('/store/lots', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

export function useMaterialLot(id?: number) {
  return useQuery({
    queryKey: ['material-lot', id],
    queryFn: () => getJson<MaterialLotDetail>(`/store/lots/${id}`),
    enabled: id !== undefined,
  })
}

export function useDocumentLots(documentId?: number) {
  return useQuery({
    queryKey: ['document-lots', documentId],
    queryFn: () => getJson<DocumentLot[]>(`/store/lots/of-document/${documentId}`),
    enabled: documentId !== undefined,
  })
}

// ---- documents ----

export interface DocumentSearch {
  plantId: number
  type: StoreDocType
  status?: DocStatus
  from?: string
  to?: string
  search?: string
  page: number
  size: number
}

export function useStoreDocuments(params: DocumentSearch | null) {
  return useQuery({
    queryKey: ['store-docs', params],
    queryFn: () => getJson<PageResponse<StoreDocumentSummary>>('/store/documents', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

export function useStoreDocument(id?: number) {
  return useQuery({
    queryKey: ['store-doc', id],
    queryFn: () => getJson<StoreDocument>(`/store/documents/${id}`),
    enabled: id !== undefined,
  })
}

/**
 * Every change to a document can change stock, lists and ledgers, so all of them are refreshed.
 * The changed document itself is put straight into the cache (no extra request).
 */
function useDocumentMutation<V, R extends StoreDocument | void>(fn: (vars: V) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (doc: R) => {
      if (doc) queryClient.setQueryData(['store-doc', doc.id], doc)
      for (const key of ['store-docs', 'stock', 'ledger', 'material-lots', 'material-lot', 'document-lots']) queryClient.invalidateQueries({ queryKey: [key] })
    },
  })
}

export const useSaveDocument = () =>
  useDocumentMutation((form: { id?: number; body: StoreDocumentRequest }) =>
    saveRecord<StoreDocument>('/store/documents', form))

export const usePostDocument = () =>
  useDocumentMutation(async (id: number) => (await api.post<StoreDocument>(`/store/documents/${id}/post`)).data)

export const useCancelDocument = () =>
  useDocumentMutation((cancelled: { id: number; reason: string }) =>
    cancelRecord<StoreDocument>('/store/documents', cancelled))

export const useDeleteDocument = () =>
  useDocumentMutation(async (id: number) => {
    await api.delete(`/store/documents/${id}`)
  })
