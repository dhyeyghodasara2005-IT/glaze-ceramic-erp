import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getJson, saveRecord } from '../../api/client'
import type { Company, CompanyRequest } from '../../api/types'

// React Query keeps server data in a cache keyed by these arrays.
// After a save we "invalidate" the key, and every list showing companies refreshes itself.
const KEY = ['companies']

export function useCompanies(enabled = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: () => getJson<Company[]>('/companies'),
    enabled,
  })
}

export function useSaveCompany() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (form: { id?: number; body: CompanyRequest }) => saveRecord<Company>('/companies', form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY })
      queryClient.invalidateQueries({ queryKey: ['plants'] }) // plant rows show the company name
    },
  })
}
