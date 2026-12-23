// ---- product masters (must match master/dto/*.java) ----

export interface TileSize {
  id: number
  code: string
  name: string
  lengthMm: number
  widthMm: number
  thicknessMm: number
  pcsPerBox: number
  /** calculated by the server: length x width x pcs */
  sqmPerBox: number
  boxWeightKg?: number
  boxesPerPallet?: number
  active: boolean
  version: number
}

export type TileSizeRequest = Omit<TileSize, 'id' | 'version' | 'sqmPerBox'>

export interface Finish {
  id: number
  code: string
  name: string
  active: boolean
  version: number
}

export type FinishRequest = Omit<Finish, 'id' | 'version'>

export interface ProductCategory {
  id: number
  code: string
  name: string
  hsnCode?: string
  gstRate: number
  active: boolean
  version: number
}

export type ProductCategoryRequest = Omit<ProductCategory, 'id' | 'version'>

export interface Grade {
  id: number
  code: string
  name: string
  sortOrder: number
  sellable: boolean
  active: boolean
  version: number
}

export type GradeRequest = Omit<Grade, 'id' | 'version'>

export interface Design {
  id: number
  code: string
  name: string
  categoryId: number
  categoryCode: string
  categoryName: string
  sizeId: number
  sizeCode: string
  sizeName: string
  sqmPerBox: number
  finishId: number
  finishCode: string
  finishName: string
  faces: number
  /** "2026-10-22" */
  launchDate?: string
  description?: string
  active: boolean
  version: number
}

export interface DesignRequest {
  code: string
  name: string
  categoryId: number
  sizeId: number
  finishId: number
  faces: number
  launchDate?: string
  description?: string
  active?: boolean
}

// ---- store & plant masters ----

export interface UnitOfMeasure {
  id: number
  code: string
  name: string
  /** decimal places allowed: BOX 0, KG 3 */
  decimals: number
  active: boolean
  version: number
}

export type UnitOfMeasureRequest = Omit<UnitOfMeasure, 'id' | 'version'>

export interface MaterialGroup {
  id: number
  code: string
  name: string
  active: boolean
  version: number
}

export type MaterialGroupRequest = Omit<MaterialGroup, 'id' | 'version'>

export interface Material {
  id: number
  code: string
  name: string
  groupId: number
  groupCode: string
  groupName: string
  unitId: number
  unitCode: string
  unitDecimals: number
  hsnCode?: string
  gstRate?: number
  reorderLevel?: number
  description?: string
  active: boolean
  version: number
}

export interface MaterialRequest {
  code: string
  name: string
  groupId: number
  unitId: number
  hsnCode?: string
  gstRate?: number
  reorderLevel?: number
  description?: string
  active?: boolean
}

/** Must match MachineType.java (process order). */
export const MACHINE_TYPES = [
  'BALL_MILL',
  'SLIP_TANK',
  'SPRAY_DRYER',
  'SILO',
  'PRESS',
  'DRYER',
  'GLAZE_LINE',
  'DIGITAL_PRINTER',
  'COMPENSATOR',
  'KILN',
  'POLISHING_LINE',
  'SORTING_LINE',
  'PACKING_LINE',
  'UTILITY',
  'OTHER',
] as const
export type MachineType = (typeof MACHINE_TYPES)[number]

export interface Machine {
  id: number
  plantId: number
  plantCode: string
  plantName: string
  code: string
  name: string
  type: MachineType
  capacity?: number
  capacityUnit?: string
  make?: string
  model?: string
  /** "2026-10-22" */
  installedOn?: string
  active: boolean
  /** The machine that took this one's place, when it was replaced. */
  replacedById?: number
  replacedByCode?: string
  version: number
}

/** One arrow of a plant's layout: fromMachineId feeds into toMachineId. Must match MachineLinkResponse.java. */
export interface MachineLink {
  id: number
  fromMachineId: number
  toMachineId: number
}

/** The new machine that takes an old one's place (same plant and type). Must match MachineReplaceRequest.java. */
export interface MachineReplaceRequest {
  code: string
  name: string
  capacity?: number
  capacityUnit?: string
  make?: string
  model?: string
  installedOn?: string
}

export interface MachineRequest {
  plantId: number
  code: string
  name: string
  type: MachineType
  capacity?: number
  capacityUnit?: string
  make?: string
  model?: string
  installedOn?: string
  active?: boolean
}

// ---- shifts & body recipes (masters, step 4a) ----

export interface Shift {
  id: number
  code: string
  name: string
  /** "08:00:00" */
  startTime: string
  endTime: string
  crossesMidnight: boolean
  sortOrder: number
  active: boolean
  version: number
}

export interface ShiftRequest {
  code: string
  name: string
  startTime: string
  endTime: string
  sortOrder: number
  active?: boolean
}

export interface BodyRecipeLine {
  id: number
  lineNo: number
  materialId: number
  materialCode: string
  materialName: string
  unitCode: string
  unitDecimals: number
  /** in the material's own unit, per tonne of dry charge */
  qtyPerTon: number
}

export interface BodyRecipe {
  id: number
  code: string
  name: string
  description?: string
  active: boolean
  version: number
  lines: BodyRecipeLine[]
}

export interface BodyRecipeRequest {
  code: string
  name: string
  description?: string
  active?: boolean
  lines: { materialId: number; qtyPerTon: number }[]
}
