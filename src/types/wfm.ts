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

export type ContractType = 'clt' | 'intern' | 'apprentice' | 'part_time';

export type AbsenceType = 'vacation' | 'medical' | 'bank_hours' | 'license';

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
  | 'hr'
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
  employeeCode?: string;
  admissionDate?: string;
  contractType?: ContractType;
  costCenter?: string;
  preferredRestDay?: DayKey | 'none';
  restrictNightShift?: boolean;
  shiftMode?: 'auto' | 'fixed';
  shiftStart?: string;
  shiftEnd?: string;
  shiftLabel?: string;
  weeks: [WeekSchedule, WeekSchedule, WeekSchedule, WeekSchedule];
  monthExtraDays?: [ShiftCell, ShiftCell, ShiftCell?];
}

export interface HolidayItem {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  scope: 'national' | 'regional';
  compensation: 'pay_100' | 'comp_off';
}

export interface EmployeeAbsence {
  id: string;
  employeeId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  type: AbsenceType;
  notes?: string;
}

export interface RoleRequirement {
  id: string;
  role: string;
  minStaffPerDay: number;
}

export interface BenefitsConfig {
  vtDaily: number;
  vrDaily: number;
  baselineModel: ScaleModelId;
  includeDsrReflex?: boolean;
}

export interface ShiftSwapRecord {
  id: string;
  weekIdx: number;
  dayKey: DayKey;
  dateIso?: string;
  fromEmployeeId: string;
  toEmployeeId: string;
  fromEmployeeName: string;
  toEmployeeName: string;
  reason: string;
  createdAt: string;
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
  companyCnpj?: string;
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
  calendarYear?: number;
  calendarMonth?: number; // 1..12
  holidays?: HolidayItem[];
  absences?: EmployeeAbsence[];
  roleRequirements?: RoleRequirement[];
  benefits?: BenefitsConfig;
  shiftSwaps?: ShiftSwapRecord[];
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
  absentDaysInMonth: number;
  workedDaysInMonth: number;
  holidaysWorked: number;
  contractOk: boolean;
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

export interface RoleGapSummary {
  role: string;
  minRequired: number;
  avgAvailable: number;
  deficitDays: number;
}

export type VacationStatusLevel = 'overdue' | 'due_soon' | 'available' | 'accruing';

export interface EmployeeVacationSummary {
  empIdx: number;
  employeeId: string;
  employeeName: string;
  role: string;
  admissionDate?: string;
  salary: number;
  completedCycles: number;
  accruedMonths: number;
  entitledDaysTotal: number;
  scheduledDaysInScale: number;
  remainingDays: number;
  aquisitiveStartIso?: string;
  aquisitiveEndIso?: string;
  concessiveEndIso?: string;
  daysUntilDoubleRisk?: number;
  status: VacationStatusLevel;
  statusLabel: string;
  estimatedVacationPay30d: number;
  estimatedOneThirdBonus: number;
  estimatedAbono10d: number;
}

export interface BeforeAfterComparison {
  baselineModel: ScaleModelId;
  baselineLabel: string;
  baselineWorkedDaysTotal: number;
  currentWorkedDaysTotal: number;
  baselinePayroll: number;
  baselineBenefits: number;
  baselineTotal: number;
  currentPayroll: number;
  currentBenefits: number;
  currentTotal: number;
  netDelta: number;
  netDeltaPercent: number;
  vtVrSavings: number;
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
  totalHolidayBonusCost: number;
  totalDsrReflexCost: number;
  chargesCost: number;
  grandTotalPayroll: number;
  totalVtCost: number;
  totalVrCost: number;
  totalBenefitsCost: number;
  grandTotalWithBenefits: number;
  totalCycleNightClockMins: number;
  totalCycleNightBonusMins: number;
  chargesPct: number;
  chargesFactor: number;
  daysInCalendarMonth: number;
  holidaysInMonthCount: number;
  totalAbsentDaysInMonth: number;
  absentEmployeesCount: number;
  roleGaps: RoleGapSummary[];
  beforeAfterComparison: BeforeAfterComparison;
  alerts: DiagnosticAlert[];
  employeeRows: EmployeeAuditRow[];
  dailyCoverage: DailyCoverageItem[];
  hourlyCurve: HourlyChartPoint[];
  peakStaff: number;
  deficitHoursCount: number;
}
