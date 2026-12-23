import type { MachineType } from './masters'

// ---- maintenance: the breakdown log (step 8a, must match maintenance/*.java) ----

export const BREAKDOWN_STATUSES = ['OPEN', 'CLOSED', 'CANCELLED'] as const
export type BreakdownStatus = (typeof BREAKDOWN_STATUSES)[number]
export const BREAKDOWN_CATEGORIES = ['MECHANICAL', 'ELECTRICAL', 'HYDRAULIC', 'PNEUMATIC', 'CONTROLS', 'POWER_CUT', 'UTILITY',
  'PROCESS', 'OTHER'] as const
export type BreakdownCategory = (typeof BREAKDOWN_CATEGORIES)[number]

export interface MachineRef {
  id: number
  code: string
  name: string
  type: MachineType
}

export interface BreakdownSummary {
  id: number
  breakdownNo: string
  machine: MachineRef
  stoppedAt: string
  symptom: string
  status: BreakdownStatus
  restartedAt?: string
  /** minutes so far while open */
  downtimeMinutes: number
  category?: BreakdownCategory
  failedPart?: string
  reportedBy?: string
}

export interface Breakdown extends BreakdownSummary {
  plantId: number
  plantCode: string
  cause?: string
  actionTaken?: string
  fixedBy?: string
  spares: { lineNo: number; materialId: number; materialCode: string; materialName: string; unit: string; locationId: number;
    locationCode: string; quantity: number; value?: number }[]
  issueDocumentId?: number
  issueDocumentNo?: string
  spareCost?: number
  reportedAt: string
  closedAt?: string
  closedBy?: string
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  version: number
}

export interface BreakdownReportRequest {
  plantId: number
  machineId: number
  stoppedAt: string
  symptom: string
}

export interface BreakdownCloseRequest {
  restartedAt: string
  category: BreakdownCategory
  failedPart?: string
  cause?: string
  actionTaken: string
  fixedBy?: string
  spares: { materialId: number; locationId: number; quantity: number }[]
}

export interface SpareOption {
  id: number
  code: string
  name: string
  unit: string
  decimals: number
  /** in the store's "Spares & consumables" group */
  spare: boolean
}

export interface DowntimeResponse {
  from: string
  to: string
  periodMinutes: number
  breakdowns: number
  downtimeMinutes: number
  machines: { machine: MachineRef; breakdowns: number; downtimeMinutes: number; mttrMinutes?: number; mtbfHours?: number;
    availabilityPct?: number; downNow: boolean }[]
  categories: { category: BreakdownCategory; breakdowns: number; minutes: number }[]
  downNow: { id: number; breakdownNo: string; machine: MachineRef; stoppedAt: string; minutes: number; symptom: string }[]
}

// ---- maintenance: preventive jobs (step 8b) ----

export const PM_KINDS = ['LUBRICATION', 'INSPECTION', 'CLEANING', 'ADJUSTMENT', 'REPLACEMENT', 'CALIBRATION', 'OTHER'] as const
export type PmKind = (typeof PM_KINDS)[number]
export type DueStatus = 'OVERDUE' | 'TODAY' | 'WEEK' | 'LATER'

export interface PmTaskSummary {
  id: number
  machine: MachineRef
  title: string
  kind: PmKind
  everyDays: number
  needsStop: boolean
  nextDue: string
  lastDone?: string
  active: boolean
  due: DueStatus
  daysOverdue: number
}

export interface SpareUsed {
  lineNo: number
  materialId: number
  materialCode: string
  materialName: string
  unit: string
  locationId: number
  locationCode: string
  quantity: number
  value?: number
}

export interface PmJob {
  id: number
  jobNo: string
  doneOn: string
  wasDue: string
  daysLate: number
  doneBy?: string
  minutes?: number
  stopMinutes?: number
  findings?: string
  status: 'DONE' | 'CANCELLED'
  spares: SpareUsed[]
  spareCost?: number
  issueDocumentId?: number
  issueDocumentNo?: string
  createdBy?: string
  createdAt: string
  cancelledAt?: string
  cancelledBy?: string
  cancelReason?: string
  /** the newest record of its job: only this one can be cancelled */
  latest: boolean
}

export interface PmTask extends PmTaskSummary {
  plantId: number
  plantCode: string
  instructions?: string
  history: PmJob[]
  createdBy?: string
  version: number
}

export interface PmTaskRequest {
  plantId: number
  machineIds: number[]
  title: string
  kind: PmKind
  everyDays: number
  instructions?: string
  needsStop?: boolean
  nextDue: string
  active?: boolean
}

export interface PmDoneRequest {
  doneOn: string
  doneBy?: string
  minutes?: number
  stopMinutes?: number
  findings?: string
  spares: { materialId: number; locationId: number; quantity: number }[]
}

export interface PmOverview {
  activeJobs: number
  overdue: number
  dueToday: number
  dueWeek: number
  doneLast30: number
  onTimeLast30: number
  onTimePct?: number
  oldest?: PmTaskSummary
}
