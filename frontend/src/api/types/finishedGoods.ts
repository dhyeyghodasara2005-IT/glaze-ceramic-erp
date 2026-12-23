import type { DocStatus } from './store'

// ---- finished goods (step 5) ----

export interface FgGodown {
  id: number
  plantId: number
  code: string
  name: string
  active: boolean
  pillars: number
  boxes: number
  version: number
}

export interface FgGodownRequest {
  plantId: number
  code: string
  name: string
  active?: boolean
}

/** Boxes of one batch + grade + shade + caliber at one pillar. */
export interface FgStockRow {
  id: number
  godownId: number
  godownCode: string
  pillarId: number
  pillarCode: string
  designId: number
  designCode: string
  designName: string
  sizeCode: string
  lotId?: number
  batchCode: string
  gradeId: number
  gradeCode: string
  gradeName: string
  gradeSortOrder: number
  shade: string
  caliber: string
  boxes: number
  sqm?: number
  /** whole pallets (rounded up); missing when the size has no boxes per pallet */
  pallets?: number
}

export interface FgMove {
  id: number
  moveDate: string
  boxes: number
  balanceBoxes: number
  source: FgSource
  sourceId: number
  sourceNo: string
  reversal: boolean
  createdAt: string
  createdBy: string
}

export interface FgLedger {
  stock: FgStockRow
  moves: FgMove[]
}

/** How near a pillar is to the loading point (step 6a). */
export type PillarZone = 'FAST' | 'NORMAL' | 'SLOW'
export const PILLAR_ZONES: PillarZone[] = ['FAST', 'NORMAL', 'SLOW']
/** STORAGE = one kind of box, REMAINDER = small leftovers, STAGING = a truck's lane at the loading point. */
export type PillarKind = 'STORAGE' | 'REMAINDER' | 'STAGING'
export const PILLAR_KINDS: PillarKind[] = ['STORAGE', 'REMAINDER', 'STAGING']

export interface GodownMapPillar {
  id: number
  code: string
  zone: PillarZone
  /** distance from the loading point in pillars (1 = next to it) */
  walkOrder?: number
  kind: PillarKind
  capacityPallets?: number
  active: boolean
  boxes: number
  pallets: number
  palletsUnknown: boolean
  stock: FgStockRow[]
}

export interface GodownMap {
  godown: FgGodown
  pillars: GodownMapPillar[]
}

/** A pillar for the pack entry's dropdown, with how full it is. */
export interface PillarOption {
  id: number
  code: string
  godownId: number
  godownCode: string
  zone: PillarZone
  walkOrder?: number
  kind: PillarKind
  capacityPallets?: number
  boxes: number
  pallets: number
  palletsUnknown: boolean
  mainDesign?: string
  mainShade?: string
  /** what stands there now (to warn before mixing boxes) */
  stock: FgStockRow[]
}

/** A suggested pillar for new pallets, best first (step 6a). */
export interface PutAwaySuggestion {
  pillarId: number
  code: string
  godownCode: string
  zone: PillarZone
  walkOrder?: number
  reason: 'SAME_BOX' | 'REMAINDER' | 'NEXT_TO_DESIGN' | 'EMPTY_IN_ZONE' | 'EMPTY_ELSEWHERE'
  /** pallets that still fit; missing when unknown */
  freePallets?: number
}

/** What moved finished-goods boxes (the ledger's "document"). */
export type FgSource = 'PACK' | 'OPENING' | 'BREAKAGE' | 'REGRADE' | 'DISPATCH'

// ---- finished goods: the warehouse's documents (step 5b) ----

export type FgDocType = 'OPENING' | 'BREAKAGE' | 'REGRADE'
export type BreakageReason = 'HANDLING' | 'LOADING' | 'STORAGE' | 'OTHER'
export const BREAKAGE_REASONS: BreakageReason[] = ['HANDLING', 'LOADING', 'STORAGE', 'OTHER']

export interface FgDocumentLine {
  id: number
  lineNo: number
  fromStockId?: number
  /** the stock row the boxes were taken from, as it is now */
  from?: FgStockRow
  pillarId?: number
  pillarCode?: string
  godownCode?: string
  designId?: number
  designName?: string
  batchCode?: string
  gradeId?: number
  gradeName?: string
  shade?: string
  caliber?: string
  boxes: number
  sqm?: number
  reason?: BreakageReason
  remarks?: string
}

export interface FgDocument {
  id: number
  plantId: number
  plantCode: string
  docType: FgDocType
  docNo?: string
  docDate: string
  status: DocStatus
  remarks?: string
  lines: FgDocumentLine[]
  boxes: number
  postedAt?: string
  postedBy?: string
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  createdAt: string
  createdBy: string
  version: number
}

export interface FgDocumentRequest {
  plantId: number
  docType: FgDocType
  docDate: string
  remarks?: string
  lines: {
    fromStockId?: number
    pillarId?: number
    designId?: number
    batchCode?: string
    gradeId?: number
    shade?: string
    caliber?: string
    boxes: number
    reason?: BreakageReason
    remarks?: string
  }[]
}

export interface FgDocumentSummary {
  id: number
  docType: FgDocType
  docNo?: string
  docDate: string
  status: DocStatus
  lines: number
  boxes: number
  remarks?: string
  createdBy: string
}

/** A design or grade for the warehouse's dropdowns. extra = size code for designs. */
export interface FgOption {
  id: number
  code: string
  name: string
  extra?: string
}
