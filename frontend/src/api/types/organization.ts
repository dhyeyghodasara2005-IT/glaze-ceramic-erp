// ---- organization ----

export interface Company {
  id: number
  code: string
  name: string
  legalName?: string
  gstin?: string
  pan?: string
  addressLine?: string
  city?: string
  state?: string
  pincode?: string
  phone?: string
  email?: string
  active: boolean
  version: number
}

export type CompanyRequest = Omit<Company, 'id' | 'version'>

export interface Plant {
  id: number
  companyId: number
  companyCode: string
  companyName: string
  code: string
  name: string
  gstin?: string
  addressLine?: string
  city?: string
  state?: string
  pincode?: string
  capacitySqmPerDay?: number
  latitude?: number
  longitude?: number
  active: boolean
  version: number
}

export type PlantRequest = Omit<Plant, 'id' | 'version' | 'companyCode' | 'companyName'>
