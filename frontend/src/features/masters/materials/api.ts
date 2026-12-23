import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, getJson, saveRecord } from '../../../api/client'
import type { Material, MaterialRequest, PageResponse } from '../../../api/types'

// Matches MaterialController.java: /api/masters/materials (paged + filterable)

export interface MaterialSearch {
  search?: string
  groupId?: number
  active?: boolean
  page: number
  size: number
}

export function useMaterials(params: MaterialSearch) {
  return useQuery({
    queryKey: ['masters', 'materials', params],
    queryFn: () => getJson<PageResponse<Material>>('/masters/materials', params),
    placeholderData: keepPreviousData,
  })
}

export const fetchMaterial = async (id: number) => (await api.get<Material>(`/masters/materials/${id}`)).data

export function useSaveMaterial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (form: { id?: number; body: MaterialRequest }) => saveRecord<Material>('/masters/materials', form),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['masters', 'materials'] }),
  })
}
