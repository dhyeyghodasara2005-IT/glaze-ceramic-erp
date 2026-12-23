// ---- auth ----

export type Language = 'en' | 'gu' | 'hi'

export interface PlantRef {
  id: number
  code: string
  name: string
}

export interface RoleRef {
  id: number
  name: string
}

export interface CurrentUser {
  id: number
  username: string
  fullName: string
  preferredLanguage: Language
  mustChangePassword: boolean
  allPlantsAccess: boolean
  roles: string[]
  permissions: Permission[]
  plants: PlantRef[]
}

export interface LoginResponse {
  token: string
  expiresAt: string
  user: CurrentUser
}

// ---- permissions (must match Permission.java) ----

export type Permission =
  | 'DASHBOARD_VIEW'
  | 'COMPANY_VIEW'
  | 'COMPANY_MANAGE'
  | 'PLANT_VIEW'
  | 'PLANT_MANAGE'
  | 'USER_VIEW'
  | 'USER_MANAGE'
  | 'ROLE_VIEW'
  | 'ROLE_MANAGE'
  | 'MASTER_VIEW'
  | 'MASTER_MANAGE'
  | 'PARTY_VIEW'
  | 'PARTY_MANAGE'
  | 'STORE_VIEW'
  | 'STORE_ENTRY'
  | 'STORE_CANCEL'
  | 'PRODUCTION_VIEW'
  | 'BODY_PREP_ENTRY'
  | 'PRESS_ENTRY'
  | 'GLAZE_ENTRY'
  | 'KILN_ENTRY'
  | 'QUALITY_CHECK'
  | 'POLISH_ENTRY'
  | 'PACKING_ENTRY'
  | 'PRODUCTION_CANCEL'
  | 'FG_VIEW'
  | 'FG_ENTRY'
  | 'FG_CANCEL'
  | 'SALES_VIEW'
  | 'SALES_ENTRY'
  | 'SALES_CANCEL'
  | 'LOADING_ENTRY'
  | 'MAINTENANCE_VIEW'
  | 'BREAKDOWN_REPORT'
  | 'MAINTENANCE_ENTRY'
  | 'MAINTENANCE_CANCEL'
  | 'ENERGY_VIEW'
  | 'METER_ENTRY'
  | 'LAB_VIEW'
  | 'LAB_ENTRY'
  | 'LABOUR_VIEW'
  | 'LABOUR_MANAGE'
  | 'ATTENDANCE_ENTRY'
  | 'COST_VIEW'
  | 'COST_MANAGE'

export interface PermissionInfo {
  code: Permission
  group: string
  description: string
}
