import type { Language, Permission, PlantRef, RoleRef } from './auth'

// ---- roles & users ----

export interface Role {
  id: number
  name: string
  description?: string
  systemRole: boolean
  permissions: Permission[]
  userCount: number
  version: number
}

export interface RoleRequest {
  name: string
  description?: string
  permissions: Permission[]
}

export interface User {
  id: number
  username: string
  fullName: string
  phone?: string
  email?: string
  active: boolean
  mustChangePassword: boolean
  allPlantsAccess: boolean
  preferredLanguage: Language
  lastLoginAt?: string
  roles: RoleRef[]
  plants: PlantRef[]
  version: number
}

export interface UserUpdateRequest {
  fullName: string
  phone?: string
  email?: string
  roleIds: number[]
  plantIds: number[]
  allPlantsAccess: boolean
  preferredLanguage: Language
}

export interface UserCreateRequest extends UserUpdateRequest {
  username: string
  password: string
}
