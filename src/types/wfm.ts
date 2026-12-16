export type ScaleModelId =
  | '5x2'
  | '4x3'
  | '4x2'
  | '5x1'
  | '6x2'
  | '12x36'
  | '18x36'
  | '24x48'
  | '6x1';

export type LegalStageId =
  | 'stage1_standard'
  | 'stage1_conservative'
  | 'stage2';

export type ActivityType = 'commerce' | 'general';

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type OperationPresetId =
  | 'regime_8x5'
  | 'regime_24x7'
  | 'mon_sat'
  | 'mon_sun'
  | 'night_ops'
  | 'blank'
  | 'duplicate';

export type WorkspaceTab =
  | 'home'
  | 'overview'
  | 'team'
  | 'matrix'
  | 'generated'
  | 'analytics'
  | 'docs'
  | 'database';

export interface ShiftCell {
  working: boolean;
  start: string;
  end: string;
}

export type WeekSchedule = Record<DayKey, ShiftCell>;

export interface Employee {
  id: string;
  name: string;
  role: string;
  salary: number;
  art386: boolean;
  shiftMode?: 'auto' | 'fixed';
  shiftStart?: string;
  shiftEnd?: string;
  shiftLabel?: string;
  weeks: [WeekSchedule, WeekSchedule, WeekSchedule, WeekSchedule];
  monthExtraDays?: [ShiftCell, ShiftCell];
}

export interface ShiftBatchGroup {
  id: string;
  label: string;
  count: number;
  role: string;
  salary: number;
  start: string;
  end: string;
  art386: boolean;
}

export interface OperationDay {
  day: DayKey;
  active: boolean;
  open: string;
  close: string;
  minStaff: number;
}

export interface ScaleRecord {
  id: string;
  companyName?: string;
  scaleName: string;
  scaleUnit: string;
  scaleNotes: string;
  updatedAt: string;
  createdAt?: string;
  darkMode: boolean;
  activeWeek: number;
  chartDayIdx: number;
  scaleModel: ScaleModelId;
  legalStage: LegalStageId;
  activityType: ActivityType;
  breakMinutes: string;
  defaultSalary: number;
  chargesPercent: number;
  operation: OperationDay[];
  employees: Employee[];
}

export interface AuditSnapshot {
  id: string;
  scaleId: string;
  scaleName: string;
  scaleUnit: string;
  scaleModel: ScaleModelId;
  legalStage: LegalStageId;
  createdAt: string;
  employeeCount: number;
  demandMinutes: number;
  coveredMinutes: number;
  coveragePercent: number;
  totalPayroll: number;
  alertsCount: number;
  alertsSummary: string[];
  snapshotData: ScaleRecord;
}

export interface GeneratedScaleEntry {
  id: string;
  scaleId: string;
  scaleName: string;
  scaleUnit: string;
  scaleModel: ScaleModelId;
  legalStage: LegalStageId;
  generatedAt: string;
  employeeCount: number;
  shiftsSummary: string;
  demandMinutes: number;
  coveredMinutes: number;
  coveragePercent: number;
  totalPayroll: number;
  alertsCount: number;
  scaleData: ScaleRecord;
}

export interface DiagnosticAlert {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
}

export interface EmployeeAuditRow {
  empIdx: number;
  activeWeekMins: number;
  activeWeekWorkDays: number;
  sundaysWorkedInCycle: number;
  maxSundaysAllowed: number;
  sundayRuleOk: boolean;
  monthlyRestDays: number;
  minMonthlyRestRequired: number;
  monthlyRestOk: boolean;
  weekOk: boolean;
}

export interface HourlyChartPoint {
  hour: number;
  demand: number;
  staff: number;
  isNight: boolean;
}

export interface DailyCoverageItem {
  day: DayKey;
  shortLabel: string;
  demandMinutes: number;
  coveredMinutes: number;
  diffMinutes: number;
  staffWorking: number;
  isOk: boolean;
}

export interface ScaleCalculationResult {
  weeklyDemandMins: number;
  totalCycleDemandMins: number;
  totalCycleCoveredMins: number;
  balanceMins: number;
  coveragePercent: number;
  neededTotalHeadcount: number;
  diffHeadcount: number;
  totalBaseSalaries: number;
  totalOvertimeCostCurrentDiv: number;
  totalOvertimeCost220Div: number;
  totalNightBonusCost: number;
  chargesCost: number;
  grandTotalPayroll: number;
  totalCycleNightClockMins: number;
  totalCycleNightBonusMins: number;
  chargesPct: number;
  chargesFactor: number;
  alerts: DiagnosticAlert[];
  employeeRows: EmployeeAuditRow[];
  dailyCoverage: DailyCoverageItem[];
  hourlyCurve: HourlyChartPoint[];
  peakStaff: number;
  deficitHoursCount: number;
}
