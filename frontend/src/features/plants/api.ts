import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getJson, saveRecord } from '../../api/client'
import type { Plant, PlantRequest } from '../../api/types'

export function usePlants(companyId?: number, enabled = true) {
  return useQuery({
    queryKey: ['plants', { companyId }],
    queryFn: () => getJson<Plant[]>('/plants', { companyId }),
    enabled,
  })
}

export function useSavePlant() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (form: { id?: number; body: PlantRequest }) => saveRecord<Plant>('/plants', form),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['plants'] }),
  })
}
