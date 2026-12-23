import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api, cancelRecord, getJson, saveRecord } from '../../api/client'
import type {
  DesignOption, DocStatus, Lot, LotOpenRequest, LotStatus, LotSummary, PageResponse, PressEntry, PressEntryRequest,
  PressEntrySummary, PressOverview, SiloStatus,
} from '../../api/types'
import { useProdMutation } from './api'

// Step 4b: /api/production/lots, /press-entries, /silos, /press/overview

export function useDesignOptions() {
  return useQuery({
    queryKey: ['prod-lookup', 'designs'],
    queryFn: () => getJson<DesignOption[]>('/production/lookups/designs'),
    staleTime: 60_000,
  })
}

export function usePressOverview(plantId?: number) {
  return useQuery({
    queryKey: ['press-overview', plantId],
    queryFn: () => getJson<PressOverview>('/production/press/overview', { plantId }),
    enabled: plantId !== undefined,
    refetchInterval: 60_000,
  })
}

export function useSilos(plantId?: number) {
  return useQuery({
    queryKey: ['silos', plantId],
    queryFn: () => getJson<SiloStatus[]>('/production/silos', { plantId }),
    enabled: plantId !== undefined,
  })
}

export const useMarkSiloEmpty = () =>
  useProdMutation('silo', async (siloId: number) => {
    await api.post(`/production/silos/${siloId}/empty`)
  })

// ---- design lots ----

export interface LotSearch {
  plantId: number
  status?: LotStatus
  from?: string
  to?: string
  search?: string
  page: number
  size: number
}

export function useLots(params: LotSearch | null) {
  return useQuery({
    queryKey: ['lots', params],
    queryFn: () => getJson<PageResponse<LotSummary>>('/production/lots', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

/** Lots a press entry can be made for (running, or closed in the last few days). */
export function useSelectableLots(plantId?: number) {
  return useQuery({
    queryKey: ['selectable-lots', plantId],
    queryFn: () => getJson<LotSummary[]>('/production/lots/selectable', { plantId }),
    enabled: plantId !== undefined,
  })
}

export function useLot(id?: number) {
  return useQuery({
    queryKey: ['lot', id],
    queryFn: () => getJson<Lot>(`/production/lots/${id}`),
    enabled: id !== undefined,
  })
}

export const useOpenLot = () =>
  useProdMutation('lot', async (body: LotOpenRequest) => (await api.post<Lot>('/production/lots', body)).data)

export const useCloseLot = () =>
  useProdMutation('lot', async (id: number) => (await api.post<Lot>(`/production/lots/${id}/close`)).data)

export const useCancelLot = () =>
  useProdMutation('lot', (cancelled: { id: number; reason: string }) =>
    cancelRecord<Lot>('/production/lots', cancelled))

// ---- press entries ----

export interface EntrySearch {
  plantId: number
  status?: DocStatus
  from?: string
  to?: string
  search?: string
  page: number
  size: number
}

export function usePressEntries(params: EntrySearch | null) {
  return useQuery({
    queryKey: ['press-entries', params],
    queryFn: () => getJson<PageResponse<PressEntrySummary>>('/production/press-entries', params),
    enabled: params !== null,
    placeholderData: keepPreviousData,
  })
}

export function usePressEntry(id?: number) {
  return useQuery({
    queryKey: ['press-entry', id],
    queryFn: () => getJson<PressEntry>(`/production/press-entries/${id}`),
    enabled: id !== undefined,
  })
}

export const useSaveEntry = () =>
  useProdMutation('press-entry', (form: { id?: number; body: PressEntryRequest }) =>
    saveRecord<PressEntry>('/production/press-entries', form))

export const usePostEntry = () =>
  useProdMutation('press-entry', async (id: number) => (await api.post<PressEntry>(`/production/press-entries/${id}/post`)).data)

export const useCancelEntry = () =>
  useProdMutation('press-entry', (cancelled: { id: number; reason: string }) =>
    cancelRecord<PressEntry>('/production/press-entries', cancelled))

export const useDeleteEntry = () =>
  useProdMutation('press-entry', async (id: number) => {
    await api.delete(`/production/press-entries/${id}`)
  })
