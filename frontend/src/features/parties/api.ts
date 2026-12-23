import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, getJson, saveRecord } from '../../api/client'
import type { PageResponse, Party, PartyRequest, PartyType } from '../../api/types'

// Matches PartyController.java: /api/parties?type=DEALER&search=...&stateCode=...&page=0&size=20

export interface PartySearch {
  type: PartyType
  search?: string
  stateCode?: string
  active?: boolean
  page: number
  size: number
}

export function useParties(params: PartySearch) {
  return useQuery({
    queryKey: ['parties', params],
    queryFn: () => getJson<PageResponse<Party>>('/parties', params),
    placeholderData: keepPreviousData,
  })
}

export const fetchParty = async (id: number) => (await api.get<Party>(`/parties/${id}`)).data

export function useSaveParty() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (form: { id?: number; body: PartyRequest }) => saveRecord<Party>('/parties', form),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['parties'] }),
  })
}
