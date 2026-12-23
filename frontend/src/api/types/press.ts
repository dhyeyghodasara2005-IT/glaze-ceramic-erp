import type { LotCheck, PackEntrySummary, PackedBatch } from './finishing'
import type { LineEntrySummary, LotFlow } from './line'
import type { DocStatus } from './store'

// ---- production: press & dryer, design lots, silos (step 4b) ----

export type LotStatus = 'OPEN' | 'CLOSED' | 'CANCELLED'
export const LOT_STATUSES: LotStatus[] = ['OPEN', 'CLOSED', 'CANCELLED']

export interface DesignOption {
  id: number
  code: string
  name: string
  sizeCode: string
  finishName: string
  /** 600 x 1200 -> 0.72 */
  sqmPerTile?: number
}

export interface LotSummary {
  id: number
  lotNo: string
  designId: number
  designCode: string
  designName: string
  sizeCode: string
  finishName: string
  sqmPerTile?: number
  /** from the size master: 2 for 600 x 1200 */
  pcsPerBox?: number
  /** the digital printer the design runs on */
  printerId: number
  printerCode: string
  status: LotStatus
  openedDate: string
  openedShiftCode: string
  openedAt: string
  closedAt?: string
  /** tiles in at the glaze line so far */
  glazed: number
  glazedSqm?: number
}

export interface PressEntrySummary {
  id: number
  entryNo?: string
  prodDate: string
  shiftCode: string
  pressCode: string
  siloCode: string
  pressedCount: number
  pressRejects: number
  dryerRejects: number
  goodCount: number
  powderTon: number
  status: DocStatus
}

export interface Lot {
  id: number
  plantId: number
  plantCode: string
  lotNo: string
  designId: number
  designCode: string
  designName: string
  sizeCode: string
  finishName: string
  sqmPerTile?: number
  printerId: number
  printerCode: string
  printerName: string
  status: LotStatus
  openedDate: string
  openedShiftCode: string
  remarks?: string
  openedAt: string
  openedBy: string
  closedAt?: string
  closedBy?: string
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  version: number
  /** what the presses did in this lot's shifts, on its line (green tiles have no design: the shift is the link) */
  pressWork: {
    entries: number
    pressed: number
    pressRejects: number
    dryerRejects: number
    good: number
    lossPct?: number
    powderTon: number
    untracedTon: number
  }
  /** glazed -> fired -> polished -> packed, with tiles waiting between stages */
  flow: LotFlow
  /** the press entries of this lot's shifts */
  entries: PressEntrySummary[]
  glazeEntries: LineEntrySummary[]
  kilnEntries: LineEntrySummary[]
  checks: LotCheck[]
  polishEntries: LineEntrySummary[]
  packEntries: PackEntrySummary[]
  /** boxes per grade + shade + caliber, best grade first */
  packed: PackedBatch[]
  /** what the cooling area expected against what sorting found */
  quality: { topGradeName?: string; expectedTopPct?: number; actualTopPct?: number }
  trace: { runId: number; runNo: string; siloCode: string; prodDate: string; tonnes: number; batches: { id: number; batchNo: string }[] }[]
}

export interface LotOpenRequest {
  plantId: number
  designId: number
  printerId: number
  openedDate: string
  shiftId: number
  remarks?: string
  closeCurrent: boolean
}

export interface PressEntry {
  id: number
  plantId: number
  plantCode: string
  entryNo?: string
  prodDate: string
  shiftId: number
  shiftCode: string
  shiftName: string
  pressId: number
  pressCode: string
  pressName: string
  dryerId?: number
  dryerCode?: string
  siloId: number
  siloCode: string
  siloName: string
  status: DocStatus
  pressedCount: number
  pressRejects: number
  dryerRejects: number
  goodCount: number
  greenWeightKg?: number
  powderTon: number
  untracedTon: number
  pressure?: number
  cyclesPerMin?: number
  thicknessMm?: number
  dryerTemp?: number
  dryerMoisture?: number
  remarks?: string
  postedAt?: string
  postedBy?: string
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  createdAt: string
  createdBy: string
  version: number
  powders: { runId: number; runNo: string; tonnes: number }[]
}

export interface PressEntryRequest {
  plantId: number
  pressId: number
  prodDate: string
  shiftId: number
  dryerId?: number
  siloId: number
  pressedCount: number
  pressRejects?: number
  dryerRejects?: number
  greenWeightKg?: number
  /** leave empty: tiles pressed x green weight */
  powderTon?: number
  pressure?: number
  cyclesPerMin?: number
  thicknessMm?: number
  dryerTemp?: number
  dryerMoisture?: number
  remarks?: string
}

export interface SiloStatus {
  siloId: number
  code: string
  name: string
  tonnes: number
  /** when the oldest powder in it was made */
  oldestAt?: string
  runs: { runId: number; runNo: string; prodDate: string; madeAt: string; powderLeft: number; powderMoisture?: number }[]
}

export interface PressOverview {
  prodDate: string
  shiftId?: number
  shiftCode?: string
  shiftName?: string
  /** each press and what it pressed today; no design here, it goes on at the printer */
  lines: { pressId: number; pressCode: string; pressName: string; entries: number; pressed: number; good: number }[]
  today: { entries: number; pressed: number; rejects: number; good: number }
  silos: SiloStatus[]
}
