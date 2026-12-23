import type { LotFlow } from './line'
import type { LotSummary } from './press'
import type { DocStatus } from './store'

// ---- production: quality check, sorting & packing, finishing (step 4d) ----

export type CheckVerdict = 'GOOD' | 'WATCH' | 'PROBLEM'
export const CHECK_VERDICTS: CheckVerdict[] = ['GOOD', 'WATCH', 'PROBLEM']

/** A quality check in the cooling area. Final when saved (POSTED), or CANCELLED. */
export interface LotCheck {
  id: number
  plantId: number
  plantCode: string
  checkNo: string
  lotId: number
  lotNo: string
  designName: string
  printerCode: string
  checkDate: string
  shiftId: number
  shiftCode: string
  status: DocStatus
  samples: number
  /** + convex, - concave */
  centreBendMm?: number
  edgeBendMm?: number
  warpageMm?: number
  lengthMm?: number
  widthMm?: number
  thicknessMm?: number
  verdict: CheckVerdict
  expectedTopPct?: number
  remarks?: string
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  createdAt: string
  createdBy: string
  version: number
}

export interface LotCheckRequest {
  plantId: number
  lotId: number
  checkDate: string
  shiftId: number
  samples: number
  centreBendMm?: number
  edgeBendMm?: number
  warpageMm?: number
  lengthMm?: number
  widthMm?: number
  thicknessMm?: number
  verdict: CheckVerdict
  expectedTopPct?: number
  remarks?: string
}

export interface GradeOption {
  id: number
  code: string
  name: string
  sortOrder: number
}

export interface PackLine {
  id: number
  lineNo: number
  gradeId: number
  gradeCode: string
  gradeName: string
  shade: string
  caliber: string
  boxes: number
  pieces: number
  sqm?: number
  pillarId?: number
  pillarCode?: string
  godownCode?: string
}

export interface PackEntry {
  id: number
  plantId: number
  plantCode: string
  entryNo?: string
  lotId: number
  lotNo: string
  designName: string
  sizeCode: string
  printerCode: string
  pcsPerBox?: number
  sqmPerTile?: number
  prodDate: string
  shiftId: number
  shiftCode: string
  shiftName: string
  machineId: number
  machineCode: string
  machineName: string
  status: DocStatus
  tilesSorted: number
  piecesPacked: number
  boxes: number
  broken: number
  packedSqm?: number
  brokenPct?: number
  lines: PackLine[]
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

export interface PackEntryRequest {
  plantId: number
  lotId: number
  prodDate: string
  shiftId: number
  machineId: number
  lines: { gradeId: number; shade: string; caliber: string; boxes: number; pillarId: number }[]
  broken?: number
  remarks?: string
}

export interface PackEntrySummary {
  id: number
  entryNo?: string
  lotId: number
  lotNo: string
  designName: string
  prodDate: string
  shiftCode: string
  machineCode: string
  tilesSorted: number
  boxes: number
  broken: number
  packedSqm?: number
  status: DocStatus
}

/** Boxes of one grade + shade + caliber in a lot. */
export interface PackedBatch {
  gradeId: number
  gradeCode: string
  gradeName: string
  gradeSortOrder: number
  shade: string
  caliber: string
  boxes: number
  pieces: number
}

export interface GradeCount {
  gradeId: number
  code: string
  name: string
  sortOrder: number
  boxes: number
  pieces: number
}

export interface PackCodes {
  shades: string[]
  calibers: string[]
}

export interface FinishingOverview {
  prodDate: string
  shiftId?: number
  shiftCode?: string
  shiftName?: string
  topGradeName?: string
  lots: {
    lot: LotSummary
    flow: LotFlow
    lastCheck?: { id: number; checkNo: string; checkDate: string; verdict: CheckVerdict; expectedTopPct?: number }
    topPct?: number
  }[]
  today: {
    polishIn: number
    polishRejects: number
    powerKwh: number
    sorted: number
    broken: number
    boxes: number
    packedSqm: number
    topPct?: number
    checks: number
    grades: GradeCount[]
  }
}
