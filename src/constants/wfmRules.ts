import type {
  AbsenceType,
  ContractType,
  DayKey,
  Employee,
  LegalStageId,
  OperationDay,
  ScaleModelId,
  ScaleRecord,
  ShiftCell,
  WeekSchedule,
} from '../types/wfm';
import { getBrazilianNationalHolidays } from './brazilHolidays';

export interface LegalStageMeta {
  id: LegalStageId;
  shortLabel: string;
  name: string;
  weeklyLimitMinutes: number;
  dailyLimitMinutes: number;
  divisor: number;
  summaryText: string;
  metaText: string;
}

export const LEGAL_STAGES: Record<LegalStageId, LegalStageMeta> = {
  stage1_standard: {
    id: 'stage1_standard',
    shortLabel: 'Etapa 1 — Padrão',
    name: 'Etapa 1 — Padrão (16/12/2026 a 15/12/2027)',
    weeklyLimitMinutes: 42 * 60,
    dailyLimitMinutes: 8 * 60 + 24,
    divisor: 210,
    metaText: '42h/sem · Div 210h',
    summaryText:
      'Etapa 1 (Transição): Limite de 42h semanais, até 8h24 diárias sem adicional de hora extra (conforme liminar do STF na ausência de ACT/CCT), 2 folgas remuneradas/semana e divisor salarial reduzido de 220h para 210h.',
  },
  stage1_conservative: {
    id: 'stage1_conservative',
    shortLabel: 'Etapa 1 — Conservador',
    name: 'Etapa 1 — Regime Conservador (40h)',
    weeklyLimitMinutes: 40 * 60,
    dailyLimitMinutes: 8 * 60,
    divisor: 210,
    metaText: '40h/sem · Div 210h',
    summaryText:
      'Etapa 1 (Conservador): Adoção antecipada de 40h semanais (5 dias de 8h00) para eliminar risco jurídico de extrapolação da 8ª hora diária, mantendo o divisor legal vigente de 210h.',
  },
  stage2: {
    id: 'stage2',
    shortLabel: 'Etapa 2 — Definitiva',
    name: 'Etapa 2 — Regra Definitiva (A partir de 16/12/2027)',
    weeklyLimitMinutes: 40 * 60,
    dailyLimitMinutes: 8 * 60,
    divisor: 200,
    metaText: '40h/sem · Div 200h',
    summaryText:
      'Etapa 2 (Definitiva): Teto geral de 40h semanais (5 dias de 8h00), sem redução salarial, 2 folgas remuneradas/semana e divisor salarial reduzido para 200h.',
  },
};

export interface ScaleModelMeta {
  id: ScaleModelId;
  label: string;
  badge: string;
  tag: string;
  cycleWork: number;
  cycleRest: number;
  maxWorkDaysPerWeek: number;
  minMonthlyRest30d: number;
  extinctRule: boolean;
  requiresACT: boolean;
  helper: string;
  ruleText: string;
}

export const SCALE_MODELS: Record<ScaleModelId, ScaleModelMeta> = {
  '5x2': {
    id: '5x2',
    label: '5x2 — 5 dias trabalho + 2 folgas (Nova Regra Geral)',
    badge: 'Escala 5x2 · Regra Geral',
    tag: 'Padrão Vigente',
    cycleWork: 5,
    cycleRest: 2,
    maxWorkDaysPerWeek: 5,
    minMonthlyRest30d: 9,
    extinctRule: false,
    requiresACT: false,
    helper:
      '5 dias de trabalho + 2 dias de folga na semana (totalizando 9 folgas no mês de 30 dias). Padrão geral da EC 141/2026.',
    ruleText:
      'Modelo 5x2: Extingue a 6x1 como regra geral e assegura 2 DSRs/semana (9 folgas no mês de 30 dias) respeitando o teto semanal (42h até dez/2027; 40h após dez/2027).',
  },
  '4x3': {
    id: '4x3',
    label: '4x3 — 4 dias trabalho + 3 folgas (32h ou 40h c/ ACT)',
    badge: 'Escala 4x3 · 3 Folgas',
    tag: 'Flexível / ACT',
    cycleWork: 4,
    cycleRest: 3,
    maxWorkDaysPerWeek: 4,
    minMonthlyRest30d: 13,
    extinctRule: false,
    requiresACT: true,
    helper:
      '4 dias de trabalho + 3 folgas. Em geral 32h/sem (8h/dia) ou até 40h com jornadas de 10h mediante acordo/convenção coletiva.',
    ruleText:
      'Modelo 4x3: Amplia o descanso semanal para 3 dias; jornadas de até 10h para atingir 40h exigem previsão em norma coletiva.',
  },
  '4x2': {
    id: '4x2',
    label: '4x2 — 4 dias trabalho + 2 folgas (Rodízio Contínuo)',
    badge: 'Escala 4x2 · Rodízio',
    tag: 'Turno Contínuo',
    cycleWork: 4,
    cycleRest: 2,
    maxWorkDaysPerWeek: 5,
    minMonthlyRest30d: 10,
    extinctRule: false,
    requiresACT: false,
    helper:
      'Ciclo contínuo de 4 dias de trabalho por 2 dias de descanso, comum em operações ininterruptas.',
    ruleText:
      'Modelo 4x2: Ciclo contínuo de 6 dias (4x2); audite o teto semanal de horas e o revezamento dominical ao longo das 4 semanas.',
  },
  '5x1': {
    id: '5x1',
    label: '5x1 — 5 dias trabalho + 1 folga (Exige ACT/CCT & 2 DSR/sem)',
    badge: 'Escala 5x1 · Requer ACT/CCT',
    tag: 'Requer ACT/CCT',
    cycleWork: 5,
    cycleRest: 1,
    maxWorkDaysPerWeek: 6,
    minMonthlyRest30d: 5,
    extinctRule: false,
    requiresACT: true,
    helper:
      '5 dias seguidos de trabalho + 1 folga no ciclo. Exige adequação via convenção/acordo coletivo para 2 folgas semanais e teto de horas.',
    ruleText:
      'Modelo 5x1: Em ciclo contínuo de 6 dias, pode ultrapassar 5 dias trabalhados na semana solar; requer norma coletiva e controle de DSR/teto.',
  },
  '6x2': {
    id: '6x2',
    label: '6x2 — 6 dias trabalho + 2 folgas (Rodízio c/ ACT/CCT)',
    badge: 'Escala 6x2 · Requer ACT/CCT',
    tag: 'Requer ACT/CCT',
    cycleWork: 6,
    cycleRest: 2,
    maxWorkDaysPerWeek: 6,
    minMonthlyRest30d: 7,
    extinctRule: false,
    requiresACT: true,
    helper:
      '6 dias de trabalho seguidos de 2 folgas em rodízio contínuo; exige adequação coletiva e respeito ao teto semanal de horas.',
    ruleText:
      'Modelo 6x2: Ciclo de 8 dias (6x2); exige atenção especial para não exceder o limite semanal (42h/40h) e garantir folgas regulares.',
  },
  '12x36': {
    id: '12x36',
    label: '12x36 — 12h trabalho + 36h descanso (Art. 59-A CLT)',
    badge: 'Escala 12x36 · Art. 59-A CLT',
    tag: 'Exceção Art. 59-A',
    cycleWork: 1,
    cycleRest: 1,
    maxWorkDaysPerWeek: 4,
    minMonthlyRest30d: 15,
    extinctRule: false,
    requiresACT: true,
    helper:
      '12h seguidas de trabalho + 36h de descanso. Exceção especial (Art. 59-A CLT) sujeita a norma coletiva; ideal para 24x7 com 4 equipes.',
    ruleText:
      'Modelo 12x36: Plantão de 12h por 36h de descanso (Art. 59-A CLT); em operação 24x7 requer 4 equipes para cobertura contínua.',
  },
  '18x36': {
    id: '18x36',
    label: '18x36 — 18h plantão + 36h folga (Norma Coletiva/Especial)',
    badge: 'Escala 18x36 · Regime Especial',
    tag: 'Norma Coletiva',
    cycleWork: 1,
    cycleRest: 2,
    maxWorkDaysPerWeek: 3,
    minMonthlyRest30d: 20,
    extinctRule: false,
    requiresACT: true,
    helper:
      '18h de plantão + 36h de folga. Restrita a categorias específicas com previsão legal ou convenção/acordo coletivo.',
    ruleText:
      'Modelo 18x36: Regime de plantão de 18h por 36h de folga; exige previsão legal ou norma coletiva e rigor com descanso e adicional noturno.',
  },
  '24x48': {
    id: '24x48',
    label: '24x48 — 24h plantão + 48h folga (Previsão Legal/Sindical)',
    badge: 'Escala 24x48 · Regime Especial',
    tag: 'Previsão Legal/ACT',
    cycleWork: 1,
    cycleRest: 2,
    maxWorkDaysPerWeek: 3,
    minMonthlyRest30d: 20,
    extinctRule: false,
    requiresACT: true,
    helper:
      '24h de plantão + 48h de folga (3 equipes no 24x7). Aplicável apenas onde houver previsão legal ou sindical específica.',
    ruleText:
      'Modelo 24x48: Plantão de 24h por 48h de folga (3 equipes cobrem o 24x7); restrito a categorias com previsão legal ou coletiva.',
  },
  '6x1': {
    id: '6x1',
    label: '6x1 — 6 dias trabalho + 1 folga (EXTINTA como regra geral)',
    badge: 'Escala 6x1 · EXTINTA (Regra Geral)',
    tag: 'Extinta Regra Geral',
    cycleWork: 6,
    cycleRest: 1,
    maxWorkDaysPerWeek: 6,
    minMonthlyRest30d: 4,
    extinctRule: true,
    requiresACT: false,
    helper:
      'Antigo padrão de 44h/semana (6 dias de trabalho + 1 folga). Extinta como regra geral pela EC 141/2026 — exibida apenas para auditoria/migração.',
    ruleText:
      'Alerta — Escala 6x1 Extinta como Regra Geral: Com a EC 141/2026, o modelo de apenas 1 folga semanal deixa de ser permitido como regra geral.',
  },
};

export interface DayMeta {
  key: DayKey;
  label: string;
  short: string;
}

export const DAYS: DayMeta[] = [
  { key: 'mon', label: 'Segunda-feira', short: 'Seg' },
  { key: 'tue', label: 'Terça-feira', short: 'Ter' },
  { key: 'wed', label: 'Quarta-feira', short: 'Qua' },
  { key: 'thu', label: 'Quinta-feira', short: 'Qui' },
  { key: 'fri', label: 'Sexta-feira', short: 'Sex' },
  { key: 'sat', label: 'Sábado', short: 'Sáb' },
  { key: 'sun', label: 'Domingo', short: 'Dom' },
];

export const DEFAULT_OPERATION: OperationDay[] = [
  { day: 'mon', active: true, open: '08:00', close: '20:00', minStaff: 2 },
  { day: 'tue', active: true, open: '08:00', close: '20:00', minStaff: 2 },
  { day: 'wed', active: true, open: '08:00', close: '20:00', minStaff: 2 },
  { day: 'thu', active: true, open: '08:00', close: '20:00', minStaff: 2 },
  { day: 'fri', active: true, open: '08:00', close: '20:00', minStaff: 2 },
  { day: 'sat', active: true, open: '09:00', close: '18:00', minStaff: 2 },
  { day: 'sun', active: true, open: '09:00', close: '16:00', minStaff: 1 },
];

export const CONTRACT_TYPE_META: Record<
  ContractType,
  {
    id: ContractType;
    label: string;
    shortLabel: string;
    maxDailyMins: number;
    maxWeeklyMins: number;
    allowNightShift: boolean;
    allowOvertime: boolean;
    chargesPercentHint: number;
  }
> = {
  clt: {
    id: 'clt',
    label: 'CLT Padrão (Integral)',
    shortLabel: 'CLT',
    maxDailyMins: 600,
    maxWeeklyMins: 2640,
    allowNightShift: true,
    allowOvertime: true,
    chargesPercentHint: 68,
  },
  intern: {
    id: 'intern',
    label: 'Estagiário (Lei 11.788 · Máx. 6h/dia e 30h/sem)',
    shortLabel: 'Estágio',
    maxDailyMins: 360,
    maxWeeklyMins: 1800,
    allowNightShift: false,
    allowOvertime: false,
    chargesPercentHint: 12,
  },
  apprentice: {
    id: 'apprentice',
    label: 'Jovem Aprendiz (Art. 429 CLT · Máx. 6h/dia, s/ HE ou noturno)',
    shortLabel: 'Aprendiz',
    maxDailyMins: 360,
    maxWeeklyMins: 1800,
    allowNightShift: false,
    allowOvertime: false,
    chargesPercentHint: 28,
  },
  part_time: {
    id: 'part_time',
    label: 'Tempo Parcial (Art. 58-A CLT · Até 30h/sem ou 26h+6h HE)',
    shortLabel: 'Parcial',
    maxDailyMins: 480,
    maxWeeklyMins: 1800,
    allowNightShift: true,
    allowOvertime: true,
    chargesPercentHint: 68,
  },
};

export const ABSENCE_TYPE_META: Record<
  AbsenceType,
  { id: AbsenceType; label: string; shortLabel: string }
> = {
  vacation: {
    id: 'vacation',
    label: 'Férias Programadas',
    shortLabel: 'FÉRIAS',
  },
  medical: {
    id: 'medical',
    label: 'Atestado Médico / Afastamento',
    shortLabel: 'ATESTADO',
  },
  bank_hours: {
    id: 'bank_hours',
    label: 'Folga Banco de Horas',
    shortLabel: 'BANCO H.',
  },
  license: {
    id: 'license',
    label: 'Licença Remunerada / Outra',
    shortLabel: 'LICENÇA',
  },
};

export function createEmptyWeek(): WeekSchedule {
  return {
    mon: { working: false, start: '08:00', end: '17:24' },
    tue: { working: false, start: '08:00', end: '17:24' },
    wed: { working: false, start: '08:00', end: '17:24' },
    thu: { working: false, start: '08:00', end: '17:24' },
    fri: { working: false, start: '08:00', end: '17:24' },
    sat: { working: false, start: '09:00', end: '15:00' },
    sun: { working: false, start: '09:00', end: '15:00' },
  };
}

export function createEmptyMonthExtraDays(): [ShiftCell, ShiftCell, ShiftCell] {
  return [
    { working: false, start: '08:00', end: '17:24' },
    { working: false, start: '08:00', end: '17:24' },
    { working: false, start: '08:00', end: '17:24' },
  ];
}

export function createEmployeeObject(
  index: number,
  salary: number,
  role = 'Operacional'
): Employee {
  return {
    id: `emp_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    name: `Colaborador ${index + 1}`,
    role,
    salary,
    art386: false,
    employeeCode: `MAT-${String(index + 1).padStart(3, '0')}`,
    admissionDate: '2025-03-01',
    contractType: 'clt',
    preferredRestDay: 'none',
    restrictNightShift: false,
    weeks: [
      createEmptyWeek(),
      createEmptyWeek(),
      createEmptyWeek(),
      createEmptyWeek(),
    ],
    monthExtraDays: createEmptyMonthExtraDays(),
  };
}

export function getPresetOperation(
  presetType: 'regime_8x5' | 'regime_24x7' | 'mon_sat' | 'mon_sun' | 'night_ops'
): OperationDay[] {
  switch (presetType) {
    case 'regime_8x5':
      return [
        { day: 'mon', active: true, open: '09:00', close: '18:00', minStaff: 2 },
        { day: 'tue', active: true, open: '09:00', close: '18:00', minStaff: 2 },
        { day: 'wed', active: true, open: '09:00', close: '18:00', minStaff: 2 },
        { day: 'thu', active: true, open: '09:00', close: '18:00', minStaff: 2 },
        { day: 'fri', active: true, open: '09:00', close: '18:00', minStaff: 2 },
        { day: 'sat', active: false, open: '09:00', close: '13:00', minStaff: 1 },
        { day: 'sun', active: false, open: '09:00', close: '13:00', minStaff: 1 },
      ];
    case 'regime_24x7':
      return DAYS.map((d) => ({
        day: d.key,
        active: true,
        open: '00:00',
        close: '00:00',
        minStaff: 2,
      }));
    case 'mon_sat':
      return [
        { day: 'mon', active: true, open: '08:30', close: '18:30', minStaff: 2 },
        { day: 'tue', active: true, open: '08:30', close: '18:30', minStaff: 2 },
        { day: 'wed', active: true, open: '08:30', close: '18:30', minStaff: 2 },
        { day: 'thu', active: true, open: '08:30', close: '18:30', minStaff: 2 },
        { day: 'fri', active: true, open: '08:30', close: '18:30', minStaff: 2 },
        { day: 'sat', active: true, open: '09:00', close: '18:00', minStaff: 2 },
        { day: 'sun', active: false, open: '09:00', close: '15:00', minStaff: 1 },
      ];
    case 'night_ops':
      return [
        { day: 'mon', active: true, open: '18:00', close: '03:00', minStaff: 2 },
        { day: 'tue', active: true, open: '18:00', close: '03:00', minStaff: 2 },
        { day: 'wed', active: true, open: '18:00', close: '03:00', minStaff: 2 },
        { day: 'thu', active: true, open: '18:00', close: '03:00', minStaff: 2 },
        { day: 'fri', active: true, open: '18:00', close: '03:00', minStaff: 2 },
        { day: 'sat', active: true, open: '18:00', close: '03:00', minStaff: 2 },
        { day: 'sun', active: false, open: '18:00', close: '02:00', minStaff: 1 },
      ];
    case 'mon_sun':
    default:
      return [
        { day: 'mon', active: true, open: '08:00', close: '20:00', minStaff: 2 },
        { day: 'tue', active: true, open: '08:00', close: '20:00', minStaff: 2 },
        { day: 'wed', active: true, open: '08:00', close: '20:00', minStaff: 2 },
        { day: 'thu', active: true, open: '08:00', close: '20:00', minStaff: 2 },
        { day: 'fri', active: true, open: '08:00', close: '20:00', minStaff: 2 },
        { day: 'sat', active: true, open: '09:00', close: '20:00', minStaff: 2 },
        { day: 'sun', active: true, open: '09:00', close: '18:00', minStaff: 2 },
      ];
  }
}

export function createDefaultScaleRecord(overrides?: Partial<ScaleRecord>): ScaleRecord {
  const now = new Date().toISOString();
  const calYear = overrides?.calendarYear ?? 2026;
  const calMonth = overrides?.calendarMonth ?? 12;
  const baseSalary = overrides?.defaultSalary ?? 2200;
  const count = overrides?.employees?.length ?? 4;
  const employees =
    overrides?.employees ??
    Array.from({ length: count }, (_, idx) =>
      createEmployeeObject(idx, baseSalary, 'Operacional')
    );

  return {
    id: overrides?.id ?? `scale_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    companyName: overrides?.companyName ?? 'Empresa Matriz',
    companyCnpj: overrides?.companyCnpj,
    scaleName: overrides?.scaleName ?? 'Escala Principal 5x2',
    scaleUnit: overrides?.scaleUnit ?? 'Unidade / Loja Matriz',
    scaleNotes: overrides?.scaleNotes ?? '',
    createdAt: overrides?.createdAt ?? now,
    updatedAt: overrides?.updatedAt ?? now,
    darkMode: overrides?.darkMode ?? false,
    activeWeek: overrides?.activeWeek ?? 0,
    chartDayIdx: overrides?.chartDayIdx ?? 0,
    scaleModel: overrides?.scaleModel ?? '5x2',
    legalStage: overrides?.legalStage ?? 'stage1_standard',
    activityType: overrides?.activityType ?? 'commerce',
    breakMinutes: overrides?.breakMinutes ?? 'auto',
    defaultSalary: baseSalary,
    chargesPercent: overrides?.chargesPercent ?? 68,
    calendarYear: calYear,
    calendarMonth: calMonth,
    holidays: overrides?.holidays ?? getBrazilianNationalHolidays(calYear),
    absences: overrides?.absences ?? [],
    roleRequirements: overrides?.roleRequirements ?? [],
    benefits: overrides?.benefits ?? {
      vtDaily: 11,
      vrDaily: 32,
      baselineModel: '6x1',
      includeDsrReflex: true,
    },
    shiftSwaps: overrides?.shiftSwaps ?? [],
    operation: overrides?.operation
      ? overrides.operation.map((o) => ({ ...o }))
      : DEFAULT_OPERATION.map((o) => ({ ...o })),
    employees,
  };
}
