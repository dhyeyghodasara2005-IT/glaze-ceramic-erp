import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getJson, saveRecord } from '../../../api/client'
import type { Design, DesignRequest, PageResponse } from '../../../api/types'

// Matches DesignController.java: /api/masters/designs (paged + filterable)

export interface DesignSearch {
  search?: string
  categoryId?: number
  sizeId?: number
  finishId?: number
  active?: boolean
  page: number // 0-based, like Spring
  size: number
}

export function useDesigns(params: DesignSearch) {
  return useQuery({
    queryKey: ['masters', 'designs', params],
    queryFn: () => getJson<PageResponse<Design>>('/masters/designs', params),
    placeholderData: keepPreviousData, // keep the old page visible while the next loads
  })
}

export function useSaveDesign() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (form: { id?: number; body: DesignRequest }) => saveRecord<Design>('/masters/designs', form),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['masters', 'designs'] }),
  })
}
