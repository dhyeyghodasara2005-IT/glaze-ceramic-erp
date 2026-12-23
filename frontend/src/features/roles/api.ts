import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, getJson, saveRecord } from '../../api/client'
import type { PermissionInfo, Role, RoleRequest } from '../../api/types'

const KEY = ['roles']

export function useRoles(enabled = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: () => getJson<Role[]>('/roles'),
    enabled,
  })
}

export function usePermissions(enabled = true) {
  return useQuery({
    queryKey: ['permissions'],
    queryFn: () => getJson<PermissionInfo[]>('/permissions'),
    staleTime: Infinity, // the list only changes when the backend is updated
    enabled,
  })
}

export function useSaveRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (form: { id?: number; body: RoleRequest }) => saveRecord<Role>('/roles', form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useDeleteRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => api.delete(`/roles/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
