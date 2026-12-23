import type { LotSummary } from './press'
import type { DocStatus } from './store'

// ---- production: glaze & print, kiln (step 4c), polishing (step 4d) ----

export type LineStage = 'GLAZE' | 'KILN' | 'POLISH'

/** A lot's tiles stage by stage. waiting* can go negative when more was entered than came from the stage before. */
export interface LotFlow {
  glazeIn: number
  glazeRejects: number
  glazeOut: number
  kilnIn: number
  kilnRejects: number
  kilnOut: number
  polishIn: number
  polishRejects: number
  polishOut: number
  /** tiles into sorting = packed + broken */
  sorted: number
  broken: number
  /** pieces in boxes */
  packed: number
  boxes: number
  /** out of the glaze line, not yet in the kiln: on the line or in a compensator */
  waitingKiln: number
  /** fired, not yet polished: in the cooling area */
  waitingPolish: number
  waitingSort: number
  firedSqm?: number
  packedSqm?: number
  /** fired / glazed */
  yieldPct?: number
  /** packed / glazed */
  packedYieldPct?: number
}

export interface LineEntrySummary {
  id: number
  stage: LineStage
  entryNo?: string
  lotId: number
  lotNo: string
  designName: string
  prodDate: string
  shiftCode: string
  machineCode: string
  tilesIn: number
  rejects: number
  tilesOut: number
  gasScm?: number
  powerKwh?: number
  status: DocStatus
}

export interface LineEntry {
  id: number
  plantId: number
  plantCode: string
  stage: LineStage
  entryNo?: string
  lotId: number
  lotNo: string
  designName: string
  /** the printer the lot runs on */
  printerOfLot: string
  sqmPerTile?: number
  prodDate: string
  shiftId: number
  shiftCode: string
  shiftName: string
  machineId: number
  machineCode: string
  machineName: string
  printerId?: number
  printerCode?: string
  status: DocStatus
  tilesIn: number
  rejects: number
  tilesOut: number
  sqmOut?: number
  engobeGpt?: number
  glazeGpt?: number
  glazeDensity?: number
  inkLitres?: number
  maxTemp?: number
  cycleMin?: number
  gasScm?: number
  gasPerSqm?: number
  powerKwh?: number
  remarks?: string
  postedAt?: string
  postedBy?: string
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  createdAt: string
  createdBy: string
  version: number
}

export interface LineEntryRequest {
  plantId: number
  stage: LineStage
  lotId: number
  prodDate: string
  shiftId: number
  machineId: number
  tilesIn: number
  rejects?: number
  engobeGpt?: number
  glazeGpt?: number
  glazeDensity?: number
  inkLitres?: number
  maxTemp?: number
  cycleMin?: number
  gasScm?: number
  powerKwh?: number
  remarks?: string
}

export interface LineOverview {
  prodDate: string
  shiftId?: number
  shiftCode?: string
  shiftName?: string
  /** each digital printer and the design it runs (no lot = idle) */
  printers: { printerId: number; printerCode: string; printerName: string; lot?: LotSummary }[]
  lots: { lot: LotSummary; flow: LotFlow }[]
  /** pressGood - glazeIn = tiles still on the line or in compensators */
  today: { pressGood: number; glazeIn: number; glazeRejects: number; kilnIn: number; kilnRejects: number; firedSqm: number; gasScm: number; gasPerSqm?: number }
}
