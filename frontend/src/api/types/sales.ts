import type { PillarKind, PillarZone } from './finishedGoods'
import type { PartyType } from './parties'

// ---- sales orders (step 6b, must match sales/*.java) ----

export type SalesOrderType = 'SALE' | 'JOBWORK'
export const SALES_ORDER_STATUSES = ['DRAFT', 'CONFIRMED', 'DISPATCHED', 'CANCELLED'] as const
export type SalesOrderStatus = (typeof SALES_ORDER_STATUSES)[number]
/** Who each kind of order is billed to (SalesOrderType.partyType()). */
export const BILLED_TO: Record<SalesOrderType, PartyType> = { SALE: 'DEALER', JOBWORK: 'JOBWORK' }

export interface SalesOption {
  id: number
  code: string
  name: string
  /** design: its size code; transporter: city */
  extra?: string
}

export interface SalesDesign {
  id: number
  code: string
  name: string
  sizeCode: string
  sqmPerBox?: number
  boxWeightKg?: number
}

export interface SalesParty {
  id: number
  code: string
  name: string
  city?: string
  state?: string
  gstin?: string
  creditLimit?: number
  creditDays?: number
  active: boolean
}

export type MatchHow = 'REMEMBERED' | 'GUESSED' | 'SEVERAL' | 'NONE'

export interface ProductMatch {
  description: string
  how: MatchHow
  design?: SalesOption
  grade?: SalesOption
  /** SEVERAL: the designs that fit equally well */
  candidates?: SalesOption[]
}

export interface SalesOrderSummary {
  id: number
  slipNo: string
  slipDate: string
  orderRef?: string
  orderType: SalesOrderType
  status: SalesOrderStatus
  partyId: number
  partyCode: string
  partyName: string
  partyCity?: string
  lines: number
  boxes: number
  /** every line has its design and grade */
  matched: boolean
  plannedBoxes: number
  loadedBoxes: number
  truckNo?: string
  dispatchNo?: string
  createdBy?: string
}

export interface SalesOrderLine {
  id: number
  lineNo: number
  description: string
  design?: SalesOption
  grade?: SalesOption
  boxes: number
  mrpBox?: number
  mrpPiece?: number
  batchRef?: string
  sqm?: number
  weightKg?: number
  /** boxes of this design + grade in the plant (any batch); missing while unmatched, dispatched or cancelled */
  inStock?: number
  /** of those, boxes kept for other confirmed orders */
  keptElsewhere?: number
  shortBy?: number
  /** boxes in this line's loading plan (missing while a draft) */
  planned?: number
  /** boxes ticked as loaded (missing until something is ticked) */
  loaded?: number
  /** this description is already remembered as exactly this design + grade */
  remembered: boolean
}

export interface SalesOrderTotals {
  boxes: number
  sqm?: number
  weightKg?: number
  boxesDiff?: number
  weightDiffKg?: number
  weightOk?: boolean
  unmatchedLines: number
  shortLines: number
  plannedBoxes: number
  loadedBoxes: number
  /** loading plan rows not ticked yet */
  picksToTick: number
}

/** Why the loading plan took boxes from a stock row (LoadingPlanner). */
export type PickReason = 'ONLY_STOCK' | 'IN_FRONT' | 'CLEARS_PILLAR' | 'WHOLE_STOCK' | 'OLDEST' | 'MOST_BOXES' | 'NEAREST' | 'ADDED'

/** One row of the loading plan, in walk order. */
export interface SalesPick {
  id: number
  lineId: number
  lineNo: number
  stockId: number
  godownCode: string
  pillarCode: string
  zone: PillarZone
  walkOrder?: number
  pillarKind: PillarKind
  designName: string
  gradeName: string
  batchCode: string
  shade: string
  caliber: string
  plannedBoxes: number
  /** what the loader ticked; missing until ticked */
  loadedBoxes?: number
  reason: PickReason
  boxesPerPallet?: number
  boxesThere: number
  /** fewer boxes there now than the confirmed orders keep: plan again */
  tooFew: boolean
  loadedAt?: string
  loadedBy?: string
}

/** A stock row the loader may take a line's boxes from instead. */
export interface PickOption {
  stockId: number
  godownCode: string
  pillarCode: string
  zone: PillarZone
  walkOrder?: number
  batchCode: string
  shade: string
  caliber: string
  boxes: number
  free: number
}

export interface SalesOrder {
  id: number
  plantId: number
  plantCode: string
  slipNo: string
  slipDate: string
  orderRef?: string
  orderDate?: string
  orderType: SalesOrderType
  status: SalesOrderStatus
  source: 'TYPED' | 'PDF'
  party: SalesParty
  transporter?: SalesOption
  truckNo?: string
  driverName?: string
  driverMobile?: string
  lrNo?: string
  slipBoxes?: number
  slipWeightKg?: number
  remarks?: string
  lines: SalesOrderLine[]
  picks: SalesPick[]
  totals: SalesOrderTotals
  confirmedAt?: string
  confirmedBy?: string
  plannedAt?: string
  dispatchNo?: string
  dispatchDate?: string
  dispatchedAt?: string
  dispatchedBy?: string
  undoneAt?: string
  undoneBy?: string
  undoReason?: string
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  createdAt: string
  createdBy?: string
  version: number
}

export interface SalesLineRequest {
  description: string
  designId?: number
  gradeId?: number
  boxes: number
  mrpBox?: number
  mrpPiece?: number
  batchRef?: string
}

export interface SalesOrderRequest {
  plantId: number
  slipNo: string
  slipDate: string
  orderRef?: string
  orderDate?: string
  orderType: SalesOrderType
  partyId: number
  transporterId?: number
  slipBoxes?: number
  slipWeightKg?: number
  remarks?: string
  lines: SalesLineRequest[]
}

export interface TruckRequest {
  truckNo?: string
  driverName?: string
  driverMobile?: string
  lrNo?: string
}
