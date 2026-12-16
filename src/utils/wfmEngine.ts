import {
  getDaysInMonth,
  getSlotForWeekAndDay,
  getCalendarSlotForDate,
  MONTH_NAMES_PT,
} from '../constants/brazilHolidays';
import {
  ABSENCE_TYPE_META,
  CONTRACT_TYPE_META,
  DAYS,
  LEGAL_STAGES,
  SCALE_MODELS,
  createEmptyMonthExtraDays,
  createEmptyWeek,
} from '../constants/wfmRules';
import type {
  BeforeAfterComparison,
  DailyCoverageItem,
  DayKey,
  DiagnosticAlert,
  Employee,
  EmployeeAbsence,
  EmployeeAuditRow,
  EmployeeVacationSummary,
  HolidayItem,
  HourlyChartPoint,
  OperationDay,
  RoleGapSummary,
  ScaleCalculationResult,
  ScaleModelId,
  ScaleRecord,
  ShiftCell,
  ShiftSwapRecord,
  VacationStatusLevel,
} from '../types/wfm';

export function timeToMinutes(hhmm: string): number {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const parts = hhmm.split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}

export function minutesToTime(totalMins: number): string {
  const norm = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(mins: number): string {
  const sign = mins < 0 ? '-' : '';
  const absMins = Math.abs(Math.round(mins));
  const h = Math.floor(absMins / 60);
  const m = absMins % 60;
  return `${sign}${h}h${String(m).padStart(2, '0')}`;
}

export function formatCurrency(val: number): string {
  return (Number(val) || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function getOperationWindowMinutes(op?: OperationDay): number {
  if (!op || !op.active) return 0;
  const s = timeToMinutes(op.open);
  let e = timeToMinutes(op.close);
  if (e <= s) e += 1440;
  return Math.max(0, e - s);
}

export function getConfiguredBreakMinutes(
  breakMinutesPref: string,
  scaleModel: ScaleModelId,
  grossShiftMins: number
): number {
  if (breakMinutesPref !== 'auto') {
    return parseInt(breakMinutesPref, 10) || 0;
  }
  if (scaleModel === '12x36') return 0;
  if (grossShiftMins <= 240) return 0;
  if (grossShiftMins <= 360) return 15;
  return 60;
}

export function analyzeShift(
  cell: ShiftCell | undefined,
  breakMinutesPref: string,
  scaleModel: ScaleModelId
): {
  workedMins: number;
  nightClockMins: number;
  nightReducedBonusMins: number;
} {
  if (!cell || !cell.working) {
    return { workedMins: 0, nightClockMins: 0, nightReducedBonusMins: 0 };
  }
  const s = timeToMinutes(cell.start);
  let e = timeToMinutes(cell.end);
  if (e <= s) e += 1440;
  const gross = e - s;
  const appliedBreak = getConfiguredBreakMinutes(breakMinutesPref, scaleModel, gross);
  const workedMins = Math.max(0, gross - appliedBreak);

  let nightMinsRaw = 0;
  for (let m = s; m < e; m++) {
    const mod = m % 1440;
    if (mod >= 1320 || mod < 300) {
      nightMinsRaw++;
    }
  }
  const nightRatio = gross > 0 ? workedMins / gross : 0;
  const nightClockMins = Math.round(nightMinsRaw * nightRatio);
  const nightReducedBonusMins = Math.round(nightClockMins * (60 / 52.5 - 1));

  return { workedMins, nightClockMins, nightReducedBonusMins };
}

export function getScaleCalendarPeriod(scale: ScaleRecord): {
  year: number;
  month: number;
  monthLabel: string;
  daysInMonth: number;
  extraDaysCount: number;
  holidayMap: Map<string, HolidayItem>;
  monthHolidays: HolidayItem[];
} {
  const year = scale.calendarYear ?? 2026;
  const month = scale.calendarMonth ?? 12;
  const daysInMonth = getDaysInMonth(year, month);
  const extraDaysCount = Math.max(0, daysInMonth - 28);
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
  const allHolidays = scale.holidays ?? [];
  const monthHolidays = allHolidays.filter((h) => h.date.startsWith(monthPrefix));
  const holidayMap = new Map<string, HolidayItem>();
  monthHolidays.forEach((h) => {
    holidayMap.set(h.date, h);
  });

  return {
    year,
    month,
    monthLabel: `${MONTH_NAMES_PT[Math.max(0, Math.min(11, month - 1))]} / ${year}`,
    daysInMonth,
    extraDaysCount,
    holidayMap,
    monthHolidays,
  };
}

export function getEmployeeAbsenceOnDate(
  scale: ScaleRecord,
  employeeId: string,
  dateIso: string
): EmployeeAbsence | undefined {
  const list = scale.absences ?? [];
  return list.find(
    (a) =>
      a.employeeId === employeeId &&
      dateIso >= a.startDate &&
      dateIso <= a.endDate
  );
}

function parseIsoDate(iso?: string): Date | null {
  if (!iso || typeof iso !== 'string') return null;
  const parts = iso.split('-').map((p) => parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [y, m, d] = parts;
  if (y < 1950 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return new Date(y, m - 1, d);
}

function toIsoDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addYearsSafe(dt: Date, years: number): Date {
  const targetYear = dt.getFullYear() + years;
  const targetMonth = dt.getMonth();
  const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  return new Date(targetYear, targetMonth, Math.min(dt.getDate(), lastDayOfMonth));
}

function addMonthsSafe(dt: Date, months: number): Date {
  const totalMonths = dt.getFullYear() * 12 + dt.getMonth() + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  return new Date(targetYear, targetMonth, Math.min(dt.getDate(), lastDayOfMonth));
}

function addDaysSafe(dt: Date, days: number): Date {
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + days);
}

function diffDaysDates(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86400000);
}

export function calculateEmployeeVacationSummary(
  scale: ScaleRecord,
  emp: Employee,
  empIdx: number
): EmployeeVacationSummary {
  const calInfo = getScaleCalendarPeriod(scale);
  const refDate = new Date(calInfo.year, calInfo.month - 1, calInfo.daysInMonth);
  const salary = Math.max(0, Number(emp.salary) || 0);
  const estimatedOneThirdBonus = salary / 3;
  const estimatedVacationPay30d = salary + estimatedOneThirdBonus;
  const estimatedAbono10d = (salary / 30) * 10 * (4 / 3);

  const scheduledDaysInScale = (scale.absences ?? [])
    .filter((ab) => ab.employeeId === emp.id && ab.type === 'vacation')
    .reduce((sum, ab) => {
      const s = parseIsoDate(ab.startDate);
      const e = parseIsoDate(ab.endDate);
      if (!s || !e || e < s) return sum;
      return sum + diffDaysDates(s, e) + 1;
    }, 0);

  const admDt = parseIsoDate(emp.admissionDate);
  if (!admDt) {
    return {
      empIdx,
      employeeId: emp.id,
      employeeName: emp.name,
      role: emp.role || 'Operacional',
      admissionDate: emp.admissionDate,
      salary,
      completedCycles: 0,
      accruedMonths: 0,
      entitledDaysTotal: 0,
      scheduledDaysInScale,
      remainingDays: 0,
      status: 'accruing',
      statusLabel: 'Sem data de admissão',
      estimatedVacationPay30d,
      estimatedOneThirdBonus,
      estimatedAbono10d,
    };
  }

  if (admDt > refDate) {
    return {
      empIdx,
      employeeId: emp.id,
      employeeName: emp.name,
      role: emp.role || 'Operacional',
      admissionDate: emp.admissionDate,
      salary,
      completedCycles: 0,
      accruedMonths: 0,
      entitledDaysTotal: 0,
      scheduledDaysInScale,
      remainingDays: 0,
      aquisitiveStartIso: toIsoDate(admDt),
      aquisitiveEndIso: toIsoDate(addDaysSafe(addYearsSafe(admDt, 1), -1)),
      concessiveEndIso: toIsoDate(addDaysSafe(addYearsSafe(admDt, 2), -1)),
      status: 'accruing',
      statusLabel: 'Admissão posterior à competência',
      estimatedVacationPay30d,
      estimatedOneThirdBonus,
      estimatedAbono10d,
    };
  }

  let completedCycles = refDate.getFullYear() - admDt.getFullYear();
  if (
    refDate.getMonth() < admDt.getMonth() ||
    (refDate.getMonth() === admDt.getMonth() &&
      refDate.getDate() < admDt.getDate())
  ) {
    completedCycles--;
  }
  completedCycles = Math.max(0, completedCycles);

  const latestAnniversary = addYearsSafe(admDt, completedCycles);
  let accruedMonths = 0;
  for (let m = 1; m <= 12; m++) {
    const nextMonthMark = addMonthsSafe(latestAnniversary, m);
    if (nextMonthMark <= refDate) {
      accruedMonths = m;
    } else {
      const prevMark = addMonthsSafe(latestAnniversary, m - 1);
      const daysDiff = diffDaysDates(prevMark, refDate);
      if (daysDiff >= 14) {
        accruedMonths = Math.min(12, accruedMonths + 1);
      }
      break;
    }
  }

  const coveredCycles = Math.floor(scheduledDaysInScale / 30);

  if (completedCycles === 0) {
    const aqEnd = addDaysSafe(addYearsSafe(admDt, 1), -1);
    const concEnd = addDaysSafe(addYearsSafe(admDt, 2), -1);
    const entitledDaysTotal = Math.min(30, Math.round(accruedMonths * 2.5 * 10) / 10);
    const remainingDays = Math.max(
      0,
      Math.round((entitledDaysTotal - scheduledDaysInScale) * 10) / 10
    );
    return {
      empIdx,
      employeeId: emp.id,
      employeeName: emp.name,
      role: emp.role || 'Operacional',
      admissionDate: emp.admissionDate,
      salary,
      completedCycles: 0,
      accruedMonths,
      entitledDaysTotal,
      scheduledDaysInScale,
      remainingDays,
      aquisitiveStartIso: toIsoDate(admDt),
      aquisitiveEndIso: toIsoDate(aqEnd),
      concessiveEndIso: toIsoDate(concEnd),
      daysUntilDoubleRisk: diffDaysDates(refDate, concEnd),
      status: 'accruing',
      statusLabel: `Em aquisição (${accruedMonths}/12 avos)`,
      estimatedVacationPay30d,
      estimatedOneThirdBonus,
      estimatedAbono10d,
    };
  }

  if (coveredCycles < completedCycles) {
    const openCycleIdx = coveredCycles;
    const aqStart = addYearsSafe(admDt, openCycleIdx);
    const aqEnd = addDaysSafe(addYearsSafe(admDt, openCycleIdx + 1), -1);
    const concEnd = addDaysSafe(addYearsSafe(admDt, openCycleIdx + 2), -1);
    const daysUntilDoubleRisk = diffDaysDates(refDate, concEnd);
    const partialUsed = scheduledDaysInScale % 30;
    const remainingDays = Math.max(0, 30 - partialUsed);

    let status: VacationStatusLevel = 'available';
    let statusLabel = `30d disponíveis (${completedCycles - coveredCycles} ciclo${completedCycles - coveredCycles > 1 ? 's' : ''})`;
    if (daysUntilDoubleRisk < 0) {
      status = 'overdue';
      statusLabel = `Vencida há ${Math.abs(daysUntilDoubleRisk)}d (Dobra Art. 137)`;
    } else if (daysUntilDoubleRisk <= 60) {
      status = 'due_soon';
      statusLabel = `Concessivo vence em ${daysUntilDoubleRisk}d`;
    }

    return {
      empIdx,
      employeeId: emp.id,
      employeeName: emp.name,
      role: emp.role || 'Operacional',
      admissionDate: emp.admissionDate,
      salary,
      completedCycles,
      accruedMonths,
      entitledDaysTotal: 30,
      scheduledDaysInScale,
      remainingDays,
      aquisitiveStartIso: toIsoDate(aqStart),
      aquisitiveEndIso: toIsoDate(aqEnd),
      concessiveEndIso: toIsoDate(concEnd),
      daysUntilDoubleRisk,
      status,
      statusLabel,
      estimatedVacationPay30d,
      estimatedOneThirdBonus,
      estimatedAbono10d,
    };
  }

  const aqStart = addYearsSafe(admDt, completedCycles);
  const aqEnd = addDaysSafe(addYearsSafe(admDt, completedCycles + 1), -1);
  const concEnd = addDaysSafe(addYearsSafe(admDt, completedCycles + 2), -1);

  return {
    empIdx,
    employeeId: emp.id,
    employeeName: emp.name,
    role: emp.role || 'Operacional',
    admissionDate: emp.admissionDate,
    salary,
    completedCycles,
    accruedMonths,
    entitledDaysTotal: 30,
    scheduledDaysInScale,
    remainingDays: 0,
    aquisitiveStartIso: toIsoDate(aqStart),
    aquisitiveEndIso: toIsoDate(aqEnd),
    concessiveEndIso: toIsoDate(concEnd),
    daysUntilDoubleRisk: diffDaysDates(refDate, concEnd),
    status: 'available',
    statusLabel: `Programada (${scheduledDaysInScale}d lançados)`,
    estimatedVacationPay30d,
    estimatedOneThirdBonus,
    estimatedAbono10d,
  };
}

export function calculateTeamVacations(
  scale: ScaleRecord
): EmployeeVacationSummary[] {
  return scale.employees.map((emp, idx) =>
    calculateEmployeeVacationSummary(scale, emp, idx)
  );
}

function getMinMonthlyRestForDays(
  modelId: ScaleModelId,
  daysInMonth: number
): number {
  const model = SCALE_MODELS[modelId] || SCALE_MODELS['5x2'];
  if (daysInMonth >= 30) return model.minMonthlyRest30d;
  if (modelId === '5x2') return 8;
  return Math.max(
    1,
    Math.floor((model.minMonthlyRest30d * daysInMonth) / 30)
  );
}

export function generateFullCycleEmployees(scale: ScaleRecord): Employee[] {
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const calInfo = getScaleCalendarPeriod(scale);
  const activeDayIndices = scale.operation
    .map((op, idx) => (op.active ? idx : -1))
    .filter((idx) => idx >= 0);
  const cycleLen = Math.max(1, model.cycleWork + model.cycleRest);
  const isContinuousPlant =
    model.id === '12x36' || model.id === '18x36' || model.id === '24x48';

  let baseDesiredWorkedMins = stage.dailyLimitMinutes;
  if (model.id === '12x36') baseDesiredWorkedMins = 720;
  else if (model.id === '18x36') baseDesiredWorkedMins = 1080;
  else if (model.id === '24x48') baseDesiredWorkedMins = 1440;
  else if (model.id === '5x1' || model.id === '6x1') {
    baseDesiredWorkedMins = Math.min(420, Math.floor(stage.weeklyLimitMinutes / 6));
  } else if (model.id === '6x2') baseDesiredWorkedMins = 360;
  else if (model.id === '4x3') baseDesiredWorkedMins = 480;
  else if (model.id === '4x2') baseDesiredWorkedMins = 480;

  const updatedEmployees: Employee[] = scale.employees.map((emp) => ({
    ...emp,
    weeks: [
      createEmptyWeek(),
      createEmptyWeek(),
      createEmptyWeek(),
      createEmptyWeek(),
    ],
    monthExtraDays: createEmptyMonthExtraDays(),
  }));

  if (activeDayIndices.length === 0) {
    return updatedEmployees;
  }

  // Precompute boolean work matrix [empIdx][dayIdx 0..27] aligned with real calendar days 1..28
  const daySlots28 = Array.from({ length: 28 }, (_, idx) =>
    getCalendarSlotForDate(calInfo.year, calInfo.month, idx + 1)
  );

  const workMatrix: boolean[][] = updatedEmployees.map((emp, empIdx) => {
    const flags = Array<boolean>(28).fill(false);
    const prefDow =
      emp.preferredRestDay && emp.preferredRestDay !== 'none'
        ? DAYS.findIndex((d) => d.key === emp.preferredRestDay)
        : -1;

    if (activeDayIndices.length === 7 || isContinuousPlant) {
      const staggerOffset =
        activeDayIndices.length <= model.cycleWork && !isContinuousPlant
          ? 0
          : isContinuousPlant
          ? empIdx % cycleLen
          : empIdx * 2;

      for (let dayIdx = 0; dayIdx < 28; dayIdx++) {
        const slot = daySlots28[dayIdx];
        const opDay = scale.operation[slot.dowIdx];
        if (!opDay || !opDay.active) continue;
        const phase = (dayIdx + staggerOffset) % cycleLen;
        if (phase < model.cycleWork) {
          flags[dayIdx] = true;
        }
      }

      // Apply preferred rest day if configured and compatible with open days
      if (!isContinuousPlant && prefDow >= 0 && prefDow < 6) {
        for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
          const wStart = weekIdx * 7;
          const prefIdx = daySlots28
            .slice(wStart, wStart + 7)
            .findIndex((s) => s.dowIdx === prefDow);
          if (prefIdx >= 0 && flags[wStart + prefIdx]) {
            flags[wStart + prefIdx] = false;
            for (let d = 0; d < 7; d++) {
              const candSlot = daySlots28[wStart + d];
              if (
                candSlot.dowIdx !== prefDow &&
                candSlot.dowIdx < 6 &&
                scale.operation[candSlot.dowIdx]?.active &&
                !flags[wStart + d]
              ) {
                flags[wStart + d] = true;
                break;
              }
            }
          }
        }
      }

      // Sunday rotation (preserving preferredRestDay)
      if (!isContinuousPlant && activeDayIndices.length === 7) {
        const sundayFreq = emp.art386
          ? 2
          : scale.activityType === 'commerce'
          ? 3
          : 4;
        for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
          const wStart = weekIdx * 7;
          const sunOffset = daySlots28
            .slice(wStart, wStart + 7)
            .findIndex((s) => s.dowIdx === 6);
          const mustRestSunday = (empIdx + weekIdx) % sundayFreq === 0;
          if (sunOffset >= 0 && mustRestSunday && flags[wStart + sunOffset]) {
            flags[wStart + sunOffset] = false;
            for (let d = 0; d < 7; d++) {
              const candSlot = daySlots28[wStart + d];
              if (
                candSlot.dowIdx < 6 &&
                candSlot.dowIdx !== prefDow &&
                !flags[wStart + d]
              ) {
                flags[wStart + d] = true;
                break;
              }
            }
          }
        }
      }
    } else if (activeDayIndices.length <= model.cycleWork) {
      for (let dayIdx = 0; dayIdx < 28; dayIdx++) {
        const slot = daySlots28[dayIdx];
        if (scale.operation[slot.dowIdx]?.active) {
          flags[dayIdx] = true;
        }
      }
    } else {
      const openCount = activeDayIndices.length;
      const restAmongOpen = Math.max(0, openCount - model.cycleWork);
      for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
        const wStart = weekIdx * 7;
        const restPositions = new Set<number>();
        if (prefDow >= 0) {
          const prefPos = activeDayIndices.indexOf(prefDow);
          if (prefPos >= 0) restPositions.add(prefPos);
        }
        let rOffset = 0;
        while (restPositions.size < restAmongOpen && rOffset < openCount * 2) {
          restPositions.add((empIdx + weekIdx + rOffset * 2) % openCount);
          rOffset++;
        }
        for (let d = 0; d < 7; d++) {
          const slot = daySlots28[wStart + d];
          const pos = activeDayIndices.indexOf(slot.dowIdx);
          if (pos >= 0 && !restPositions.has(pos)) {
            flags[wStart + d] = true;
          }
        }
      }
    }

    return flags;
  });

  for (let dayIdx = 0; dayIdx < 28; dayIdx++) {
    const slot = daySlots28[dayIdx];
    const weekIdx = slot.weekIdx;
    const dowIdx = slot.dowIdx;
    const dayKey = slot.dayKey;
    const opDay = scale.operation[dowIdx];

    if (!opDay || !opDay.active) continue;

    const openM = timeToMinutes(opDay.open);
    let closeM = timeToMinutes(opDay.close);
    if (closeM <= openM) closeM += 1440;
    const opSpan = closeM - openM;

    let assignedAutoToday = 0;

    updatedEmployees.forEach((emp, empIdx) => {
      if (!workMatrix[empIdx][dayIdx]) return;

      const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];
      const empDesiredMins = Math.min(baseDesiredWorkedMins, cMeta.maxDailyMins);
      const estGross =
        empDesiredMins +
        getConfiguredBreakMinutes(
          scale.breakMinutes,
          scale.scaleModel,
          empDesiredMins + 60
        );
      const effectiveBreak = getConfiguredBreakMinutes(
        scale.breakMinutes,
        scale.scaleModel,
        estGross
      );
      const totalPresence = empDesiredMins + effectiveBreak;

      if (emp.shiftMode === 'fixed' && emp.shiftStart && emp.shiftEnd) {
        emp.weeks[weekIdx][dayKey] = {
          working: true,
          start: emp.shiftStart,
          end: emp.shiftEnd,
        };
        return;
      }

      let shiftStart = openM;
      let shiftEnd = openM + totalPresence;
      if (opSpan > totalPresence && assignedAutoToday % 2 === 1) {
        shiftEnd = closeM;
        shiftStart = Math.max(openM, closeM - totalPresence);
      }

      // Enforce night restriction (22:00 cap) for intern/apprentice/restricted
      if (emp.restrictNightShift || !cMeta.allowNightShift) {
        if (shiftEnd > 22 * 60) {
          shiftEnd = Math.min(22 * 60, closeM);
          shiftStart = Math.max(openM, shiftEnd - totalPresence);
        }
      }

      if (dayIdx > 0) {
        const prevSlot = daySlots28[dayIdx - 1];
        const prevCell = emp.weeks[prevSlot.weekIdx]?.[prevSlot.dayKey];
        if (prevCell && prevCell.working) {
          const pStart = timeToMinutes(prevCell.start);
          let pEnd = timeToMinutes(prevCell.end);
          if (pEnd <= pStart) pEnd += 1440;
          const earliestNextStart = pEnd + 660 - 1440;
          if (shiftStart < earliestNextStart) {
            const adjustedStart = Math.min(
              closeM - Math.min(totalPresence, opSpan),
              earliestNextStart
            );
            if (adjustedStart > shiftStart) {
              shiftStart = adjustedStart;
              shiftEnd = shiftStart + totalPresence;
            }
          }
        }
      }

      emp.weeks[weekIdx][dayKey] = {
        working: true,
        start: minutesToTime(shiftStart),
        end: minutesToTime(shiftEnd),
      };
      assignedAutoToday++;
    });
  }

  // Generate Days 29, 30, 31 (Fechamento Mês Real) preserving minMonthlyRest & 11h interjornada
  const minRestMonth = getMinMonthlyRestForDays(
    model.id,
    calInfo.daysInMonth
  );

  updatedEmployees.forEach((emp, empIdx) => {
    const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];
    const empDesiredMins = Math.min(baseDesiredWorkedMins, cMeta.maxDailyMins);
    const extraPresence =
      empDesiredMins +
      getConfiguredBreakMinutes(
        scale.breakMinutes,
        scale.scaleModel,
        empDesiredMins + 60
      );

    let restIn28 = 0;
    for (let w = 0; w < 4; w++) {
      DAYS.forEach((d) => {
        if (!emp.weeks[w]?.[d.key]?.working) restIn28++;
      });
    }

    const extraCount = calInfo.extraDaysCount;
    const neededExtraRest = Math.max(
      0,
      Math.min(extraCount, minRestMonth - restIn28)
    );

    const extraCells: [ShiftCell, ShiftCell, ShiftCell] = [
      { working: false, start: '08:00', end: '17:24' },
      { working: false, start: '08:00', end: '17:24' },
      { working: false, start: '08:00', end: '17:24' },
    ];

    for (let offset = 0; offset < extraCount; offset++) {
      const dayNum = 29 + offset;
      const slot = getCalendarSlotForDate(calInfo.year, calInfo.month, dayNum);
      const opDay = scale.operation[slot.dowIdx];
      const openM = timeToMinutes(opDay?.open || '08:00');
      let closeM = timeToMinutes(opDay?.close || '20:00');
      if (closeM <= openM) closeM += 1440;
      const opSpan = closeM - openM;

      let sMin =
        emp.shiftMode === 'fixed' && emp.shiftStart
          ? timeToMinutes(emp.shiftStart)
          : openM;
      let eMin =
        emp.shiftMode === 'fixed' && emp.shiftEnd
          ? timeToMinutes(emp.shiftEnd)
          : opDay && opSpan > extraPresence && empIdx % 2 === 1
          ? Math.max(openM, closeM - extraPresence) + extraPresence
          : openM + extraPresence;
      if (eMin <= sMin) eMin += 1440;

      if (
        (emp.restrictNightShift || !cMeta.allowNightShift) &&
        emp.shiftMode !== 'fixed' &&
        eMin > 22 * 60
      ) {
        const cappedEnd = Math.min(22 * 60, closeM);
        eMin = cappedEnd;
        sMin = Math.max(openM, cappedEnd - extraPresence);
      }

      // Interjornada check vs previous real calendar day (Day 28, 29 or 30)
      if (emp.shiftMode !== 'fixed') {
        const prevCell =
          offset === 0
            ? (() => {
                const slot28 = daySlots28[27];
                return emp.weeks[slot28.weekIdx]?.[slot28.dayKey];
              })()
            : extraCells[offset - 1];
        if (prevCell?.working) {
          const pStart = timeToMinutes(prevCell.start);
          let pEnd = timeToMinutes(prevCell.end);
          if (pEnd <= pStart) pEnd += 1440;
          const earliestNextStart = pEnd + 660 - 1440;
          if (sMin < earliestNextStart) {
            const adj = Math.min(
              closeM - Math.min(extraPresence, opSpan),
              earliestNextStart
            );
            if (adj > sMin) {
              sMin = adj;
              eMin = sMin + extraPresence;
            }
          }
        }
      }

      const defaultStart = minutesToTime(sMin);
      const defaultEnd = minutesToTime(eMin);

      if (!opDay || !opDay.active) {
        extraCells[offset] = { working: false, start: defaultStart, end: defaultEnd };
        continue;
      }

      let worksToday = true;
      if (isContinuousPlant) {
        const stagger = empIdx % cycleLen;
        worksToday = (28 + offset + stagger) % cycleLen < model.cycleWork;
      } else if (neededExtraRest >= extraCount) {
        worksToday = false;
      } else if (neededExtraRest > 0) {
        const restOffsets = new Set<number>();
        for (let r = 0; r < neededExtraRest; r++) {
          restOffsets.add((empIdx + r) % extraCount);
        }
        worksToday = !restOffsets.has(offset);
      } else if (activeDayIndices.length === 7) {
        const stagger = empIdx * 2;
        worksToday = (28 + offset + stagger) % cycleLen < model.cycleWork;
      }

      extraCells[offset] = {
        working: worksToday,
        start: defaultStart,
        end: defaultEnd,
      };
    }

    emp.monthExtraDays = extraCells;
  });

  return updatedEmployees;
}

export function balanceSundaysForScale(scale: ScaleRecord): Employee[] | null {
  const sunOp = scale.operation[6];
  if (!sunOp || !sunOp.active) return null;

  const openM = timeToMinutes(sunOp.open);
  const workMins = LEGAL_STAGES[scale.legalStage].dailyLimitMinutes;
  const brk = getConfiguredBreakMinutes(
    scale.breakMinutes,
    scale.scaleModel,
    workMins + 60
  );

  return scale.employees.map((emp, idx) => {
    const freq = emp.art386 ? 2 : scale.activityType === 'commerce' ? 3 : 4;
    const defaultStart =
      emp.shiftMode === 'fixed' && emp.shiftStart
        ? emp.shiftStart
        : minutesToTime(openM);
    const defaultEnd =
      emp.shiftMode === 'fixed' && emp.shiftEnd
        ? emp.shiftEnd
        : minutesToTime(openM + workMins + brk);

    const newWeeks = emp.weeks.map((wk, w) => {
      const worksSunday = (idx + w) % freq !== 0;
      return {
        ...wk,
        sun: {
          ...wk.sun,
          working: worksSunday,
          start: worksSunday ? defaultStart : wk.sun.start,
          end: worksSunday ? defaultEnd : wk.sun.end,
        },
      };
    }) as Employee['weeks'];

    return { ...emp, weeks: newWeeks };
  });
}

function computeBeforeAfterComparison(
  scale: ScaleRecord,
  currentPayroll: number,
  currentBenefits: number,
  currentWorkedDaysTotal: number,
  vtDaily: number,
  vrDaily: number
): BeforeAfterComparison {
  const baselineModelId: ScaleModelId =
    scale.benefits?.baselineModel || '6x1';
  const baselineMeta = SCALE_MODELS[baselineModelId] || SCALE_MODELS['6x1'];
  const calInfo = getScaleCalendarPeriod(scale);

  // Estimate baseline payroll & worked days if team operated in baselineModel (e.g. 6x1 with 220h divisor)
  const totalSalaries = scale.employees.reduce(
    (sum, emp) => sum + Math.max(0, Number(emp.salary) || 0),
    0
  );
  const chargesFactor = 1 + Math.max(0, Number(scale.chargesPercent) || 0) / 100;

  // Baseline worked days per employee in the month
  const baselineCycleRatio =
    baselineMeta.cycleWork /
    Math.max(1, baselineMeta.cycleWork + baselineMeta.cycleRest);
  const baselineWorkedDaysPerEmp = Math.round(
    calInfo.daysInMonth * baselineCycleRatio
  );
  const baselineWorkedDaysTotal =
    scale.employees.length * baselineWorkedDaysPerEmp;

  // If baseline is 6x1 (44h/sem, 220h divisor), check if coverage requires additional OT or headcount
  const currentTotal = currentPayroll + currentBenefits;
  const baselinePayroll =
    totalSalaries * chargesFactor +
    (baselineModelId === '6x1' ? totalSalaries * 0.035 : 0);
  const baselineBenefits = baselineWorkedDaysTotal * (vtDaily + vrDaily);
  const baselineTotal = baselinePayroll + baselineBenefits;

  const vtVrSavings = baselineBenefits - currentBenefits;
  const netDelta = currentTotal - baselineTotal;
  const netDeltaPercent =
    baselineTotal > 0 ? Math.round((netDelta / baselineTotal) * 1000) / 10 : 0;

  return {
    baselineModel: baselineModelId,
    baselineLabel: `${baselineMeta.id} (${baselineMeta.tag})`,
    baselineWorkedDaysTotal,
    currentWorkedDaysTotal,
    baselinePayroll,
    baselineBenefits,
    baselineTotal,
    currentPayroll,
    currentBenefits,
    currentTotal,
    netDelta,
    netDeltaPercent,
    vtVrSavings,
  };
}

export function calculateScaleMetrics(scale: ScaleRecord): ScaleCalculationResult {
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const chargesPct = Math.max(0, Number(scale.chargesPercent) || 0);
  const chargesFactor = 1 + chargesPct / 100;
  const calInfo = getScaleCalendarPeriod(scale);

  const vtDaily = Math.max(0, Number(scale.benefits?.vtDaily ?? 11) || 0);
  const vrDaily = Math.max(0, Number(scale.benefits?.vrDaily ?? 32) || 0);
  const includeDsrReflex = scale.benefits?.includeDsrReflex !== false;

  let weeklyDemandMins = 0;
  scale.operation.forEach((op) => {
    if (op.active) {
      weeklyDemandMins += getOperationWindowMinutes(op) * op.minStaff;
    }
  });
  const totalCycleDemandMins = weeklyDemandMins * 4;

  let totalCycleCoveredMins = 0;
  let totalBaseSalaries = 0;
  let totalOvertimeCostCurrentDiv = 0;
  let totalOvertimeCost220Div = 0;
  let totalNightBonusCost = 0;
  let totalHolidayBonusCost = 0;
  let totalCycleNightClockMins = 0;
  let totalCycleNightBonusMins = 0;
  let totalWorkedDaysInMonthAll = 0;
  let totalAbsentDaysInMonth = 0;
  const absentEmployeesSet = new Set<string>();
  const compOffHolidaysSet = new Set<string>();

  const alerts: DiagnosticAlert[] = [];

  if (model.extinctRule) {
    alerts.push({
      id: 'model-extinct-6x1',
      severity: 'error',
      title: 'Escala 6x1 Extinta como Regra Geral (EC 141/2026)',
      detail:
        'O modelo 6x1 (apenas 1 folga/semana) não é mais admitido como regra geral. Migre para 5x2 ou verifique norma coletiva aplicável.',
    });
  } else if (model.requiresACT) {
    alerts.push({
      id: `model-act-${model.id}`,
      severity: 'info',
      title: `Requisito de Norma Coletiva / Exceção (${model.id})`,
      detail:
        'Verifique se há convenção, acordo coletivo (ACT/CCT) ou previsão legal específica para este regime.',
    });
  }

  const displayWeekIdx = Math.min(3, Math.max(0, scale.activeWeek));
  const dailyCoveredMinsActiveWeek = Array(7).fill(0);
  const dailyStaffWorkingActiveWeek = Array(7).fill(0);
  const employeeRows: EmployeeAuditRow[] = [];

  // Role coverage tracking for active week [dIdx 0..6]
  const roleReqs = (scale.roleRequirements ?? []).filter(
    (r) => r.role.trim() && r.minStaffPerDay > 0
  );
  const roleDayCounts: Record<string, number[]> = {};
  roleReqs.forEach((r) => {
    roleDayCounts[r.role.trim().toLowerCase()] = Array(7).fill(0);
  });

  const minMonthlyRestRequired = getMinMonthlyRestForDays(
    model.id,
    calInfo.daysInMonth
  );

  scale.employees.forEach((emp, empIdx) => {
    const empSalary = Math.max(0, Number(emp.salary) || 0);
    totalBaseSalaries += empSalary;

    const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];
    const hourlyRateCurrent = empSalary / stage.divisor;
    const hourlyRate220 = empSalary / 220;

    let empCycleWorkedMins = 0;
    let empCycleOvertimeMins = 0;
    let empCycleNightClockMins = 0;
    let empCycleNightBonusMins = 0;
    let sundaysWorkedInCycle = 0;
    let workedDaysIn28 = 0;
    let empAbsentDaysInMonth = 0;
    let empHolidaysWorked = 0;
    let contractOk = true;

    for (let w = 0; w < 4; w++) {
      let weekWorked = 0;
      let weekWorkDays = 0;

      DAYS.forEach((d, dIdx) => {
        const cell = emp.weeks[w]?.[d.key];
        const slot = getSlotForWeekAndDay(calInfo.year, calInfo.month, w, d.key);
        const absence = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
        const holiday = calInfo.holidayMap.get(slot.dateIso);

        if (cell && cell.working) {
          if (absence) {
            empAbsentDaysInMonth++;
            totalAbsentDaysInMonth++;
            absentEmployeesSet.add(emp.id);
            return; // Absent employee does not cover shift or incur VT/VR/HE
          }

          weekWorkDays++;
          workedDaysIn28++;
          if (d.key === 'sun') sundaysWorkedInCycle++;

          const shiftInfo = analyzeShift(
            cell,
            scale.breakMinutes,
            scale.scaleModel
          );
          weekWorked += shiftInfo.workedMins;
          empCycleNightClockMins += shiftInfo.nightClockMins;
          empCycleNightBonusMins += shiftInfo.nightReducedBonusMins;

          if (holiday) {
            empHolidaysWorked++;
            if (holiday.compensation === 'pay_100') {
              totalHolidayBonusCost +=
                (shiftInfo.workedMins / 60) * hourlyRateCurrent * 1.0;
            } else {
              compOffHolidaysSet.add(`${holiday.name} (${slot.dateBr})`);
            }
          }

          // Contract compliance checks
          if (
            (emp.contractType === 'intern' || emp.contractType === 'apprentice') &&
            shiftInfo.workedMins > cMeta.maxDailyMins
          ) {
            contractOk = false;
            alerts.push({
              id: `contract-daily-${emp.id}-${w}-${d.key}`,
              severity: 'error',
              title: `${emp.name} (${cMeta.shortLabel} — Sem. ${w + 1})`,
              detail: `Jornada de ${formatDuration(shiftInfo.workedMins)} em ${d.short} excede o teto legal de 6h00 (${cMeta.label}).`,
            });
          }

          if (
            (emp.restrictNightShift || !cMeta.allowNightShift) &&
            shiftInfo.nightClockMins > 0
          ) {
            contractOk = false;
            alerts.push({
              id: `contract-night-${emp.id}-${w}-${d.key}`,
              severity: 'error',
              title: `${emp.name} (Restrição Noturna)`,
              detail: `Escalado com ${formatDuration(shiftInfo.nightClockMins)} em horário noturno (22h–05h) na Sem. ${w + 1} (${d.short}), proibido para ${cMeta.shortLabel}/restrição cadastrada.`,
            });
          }

          if (w === displayWeekIdx) {
            dailyCoveredMinsActiveWeek[dIdx] += shiftInfo.workedMins;
            dailyStaffWorkingActiveWeek[dIdx]++;
            const empRoleKey = (emp.role || '').trim().toLowerCase();
            if (roleDayCounts[empRoleKey]) {
              roleDayCounts[empRoleKey][dIdx]++;
            }
          }
        }
      });

      empCycleWorkedMins += weekWorked;

      if (weekWorkDays > model.maxWorkDaysPerWeek) {
        alerts.push({
          id: `days-${emp.id}-${w}`,
          severity: 'warning',
          title: `${emp.name} (Sem. ${w + 1})`,
          detail: `Escalado em ${weekWorkDays} dias (acima do limite esperado de ${model.maxWorkDaysPerWeek} dias para o modelo ${model.id}).`,
        });
      }

      const effectiveWeeklyCap = Math.min(
        stage.weeklyLimitMinutes,
        cMeta.maxWeeklyMins
      );
      if (weekWorked > effectiveWeeklyCap) {
        const extra = weekWorked - effectiveWeeklyCap;
        if (!cMeta.allowOvertime) {
          contractOk = false;
          alerts.push({
            id: `contract-he-${emp.id}-${w}`,
            severity: 'error',
            title: `${emp.name} (${cMeta.shortLabel} — Sem. ${w + 1})`,
            detail: `Carga de ${formatDuration(weekWorked)} excede teto semanal de ${formatDuration(effectiveWeeklyCap)} (hora extra vedada para ${cMeta.shortLabel}).`,
          });
        } else {
          empCycleOvertimeMins += extra;
          alerts.push({
            id: `he-${emp.id}-${w}`,
            severity: 'warning',
            title: `${emp.name} (Sem. ${w + 1})`,
            detail: `Carga de ${formatDuration(weekWorked)} excede teto semanal em +${formatDuration(extra)} (Hora Extra 50%).`,
          });
        }
      }
    }

    totalCycleCoveredMins += empCycleWorkedMins;
    totalCycleNightClockMins += empCycleNightClockMins;
    totalCycleNightBonusMins += empCycleNightBonusMins;

    const maxSundaysAllowed = emp.art386
      ? 2
      : scale.activityType === 'commerce'
      ? 3
      : 2;
    const sundayRuleOk = sundaysWorkedInCycle <= maxSundaysAllowed;
    if (!sundayRuleOk) {
      alerts.push({
        id: `sun-${emp.id}`,
        severity: 'error',
        title: emp.name,
        detail: `Trabalhou ${sundaysWorkedInCycle} domingos no ciclo de 4 semanas (máximo permitido: ${maxSundaysAllowed}).`,
      });
    }

    const empHeHours = empCycleOvertimeMins / 60;
    totalOvertimeCostCurrentDiv += empHeHours * hourlyRateCurrent * 1.5;
    totalOvertimeCost220Div += empHeHours * hourlyRate220 * 1.5;

    const totalNightPayableHours =
      (empCycleNightClockMins + empCycleNightBonusMins) / 60;
    totalNightBonusCost += totalNightPayableHours * hourlyRateCurrent * 0.2;

    const extraDays = emp.monthExtraDays ?? createEmptyMonthExtraDays();
    let workedExtraDays = 0;
    for (let offset = 0; offset < calInfo.extraDaysCount; offset++) {
      const c = extraDays[offset];
      if (!c?.working) continue;
      const slot = getCalendarSlotForDate(
        calInfo.year,
        calInfo.month,
        29 + offset
      );
      const absExtra = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
      if (absExtra) {
        empAbsentDaysInMonth++;
        totalAbsentDaysInMonth++;
        absentEmployeesSet.add(emp.id);
        continue;
      }
      workedExtraDays++;
      const holExtra = calInfo.holidayMap.get(slot.dateIso);
      if (holExtra) {
        empHolidaysWorked++;
        const infoExtra = analyzeShift(c, scale.breakMinutes, scale.scaleModel);
        if (holExtra.compensation === 'pay_100') {
          totalHolidayBonusCost +=
            (infoExtra.workedMins / 60) * hourlyRateCurrent * 1.0;
        } else {
          compOffHolidaysSet.add(`${holExtra.name} (${slot.dateBr})`);
        }
      }
    }

    const workedDaysInMonth = workedDaysIn28 + workedExtraDays;
    totalWorkedDaysInMonthAll += workedDaysInMonth;

    // Interjornada (Art. 66 CLT: min 11h) across real calendar days 1..daysInMonth
    for (let dayNum = 1; dayNum < calInfo.daysInMonth; dayNum++) {
      const slotA = getCalendarSlotForDate(calInfo.year, calInfo.month, dayNum);
      const slotB = getCalendarSlotForDate(calInfo.year, calInfo.month, dayNum + 1);
      const cellA =
        dayNum <= 28
          ? emp.weeks[slotA.weekIdx]?.[slotA.dayKey]
          : extraDays[slotA.extraIdx ?? 0];
      const cellB =
        dayNum + 1 <= 28
          ? emp.weeks[slotB.weekIdx]?.[slotB.dayKey]
          : extraDays[slotB.extraIdx ?? 0];
      if (!cellA?.working || !cellB?.working) continue;
      if (getEmployeeAbsenceOnDate(scale, emp.id, slotA.dateIso)) continue;
      if (getEmployeeAbsenceOnDate(scale, emp.id, slotB.dateIso)) continue;

      const startCurr = timeToMinutes(cellA.start);
      const endCurr = timeToMinutes(cellA.end);
      const endAbs = endCurr <= startCurr ? endCurr + 1440 : endCurr;
      const startNextAbs = timeToMinutes(cellB.start) + 1440;
      const restMins = startNextAbs - endAbs;
      if (restMins < 660) {
        alerts.push({
          id: `inter-${emp.id}-${dayNum}`,
          severity: 'error',
          title: `${emp.name} (${slotA.dateBr} → ${slotB.dateBr})`,
          detail: `Interjornada de ${formatDuration(restMins)} entre ${DAYS[slotA.dowIdx].short} (${slotA.dateBr}) e ${DAYS[slotB.dowIdx].short} (${slotB.dateBr}) — mínimo CLT Art. 66: 11h00.`,
        });
      }
    }

    // Rest days in month = total calendar days - (worked days + absent days, or rest days unscheduled)
    const scheduledWorkedDays = workedDaysInMonth;
    const monthlyRestDays = Math.max(
      0,
      calInfo.daysInMonth - scheduledWorkedDays - empAbsentDaysInMonth
    );
    const monthlyRestOk =
      monthlyRestDays + empAbsentDaysInMonth >= minMonthlyRestRequired;

    if (!monthlyRestOk) {
      alerts.push({
        id: `rest30-${emp.id}`,
        severity: 'warning',
        title: `${emp.name} (${calInfo.monthLabel})`,
        detail: `Apenas ${monthlyRestDays} folga(s) em ${calInfo.daysInMonth} dias (modelo ${model.id} exige mínimo de ${minMonthlyRestRequired} folgas no mês).`,
      });
    }

    const activeWeekObj = emp.weeks[displayWeekIdx];
    let activeWeekMins = 0;
    let activeWeekWorkDays = 0;
    DAYS.forEach((d) => {
      const c = activeWeekObj?.[d.key];
      const slot = getSlotForWeekAndDay(
        calInfo.year,
        calInfo.month,
        displayWeekIdx,
        d.key
      );
      const absence = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
      if (c && c.working && !absence) {
        activeWeekWorkDays++;
        activeWeekMins += analyzeShift(
          c,
          scale.breakMinutes,
          scale.scaleModel
        ).workedMins;
      }
    });

    const weekOk =
      activeWeekWorkDays <= model.maxWorkDaysPerWeek &&
      activeWeekMins <= Math.min(stage.weeklyLimitMinutes, cMeta.maxWeeklyMins) &&
      !model.extinctRule &&
      contractOk;

    employeeRows.push({
      empIdx,
      activeWeekMins,
      activeWeekWorkDays,
      sundaysWorkedInCycle,
      maxSundaysAllowed,
      sundayRuleOk,
      monthlyRestDays,
      minMonthlyRestRequired,
      monthlyRestOk,
      weekOk,
      absentDaysInMonth: empAbsentDaysInMonth,
      workedDaysInMonth,
      holidaysWorked: empHolidaysWorked,
      contractOk,
    });
  });

  if (totalAbsentDaysInMonth > 0) {
    alerts.push({
      id: 'absences-relief-impact',
      severity: 'warning',
      title: `Ausências & Férias (${absentEmployeesSet.size} colab.)`,
      detail: `${totalAbsentDaysInMonth} dia(s) de ausência programada em ${calInfo.monthLabel} reduzem a cobertura efetiva. Considere cobrir com folguista ou remanejamento.`,
    });
  }

  if (compOffHolidaysSet.size > 0) {
    alerts.push({
      id: 'holidays-comp-off',
      severity: 'info',
      title: 'Feriado(s) com Folga Compensatória',
      detail: `${Array.from(compOffHolidaysSet).join(', ')}: equipe escalada sem adicional 100% exige concessão de folga compensatória equivalente.`,
    });
  }

  // CLT Vacation Concessive Risk Check (Art. 134 / 137 CLT)
  scale.employees.forEach((emp, empIdx) => {
    const vac = calculateEmployeeVacationSummary(scale, emp, empIdx);
    if (vac.status === 'overdue') {
      alerts.push({
        id: `vacation-overdue-${emp.id}`,
        severity: 'error',
        title: `Férias Vencidas — ${emp.name} (Art. 137 CLT)`,
        detail: `${vac.statusLabel}. Concessivo encerrou em ${vac.concessiveEndIso?.split('-').reverse().join('/')}.`,
      });
    } else if (vac.status === 'due_soon') {
      alerts.push({
        id: `vacation-soon-${emp.id}`,
        severity: 'warning',
        title: `Prazo Concessivo de Férias — ${emp.name}`,
        detail: `${vac.statusLabel}. Programe as férias antes de ${vac.concessiveEndIso?.split('-').reverse().join('/')}.`,
      });
    }
  });

  // Role Requirements evaluation on active open days
  const roleGaps: RoleGapSummary[] = roleReqs.map((req) => {
    const key = req.role.trim().toLowerCase();
    const counts = roleDayCounts[key] || Array(7).fill(0);
    let openDays = 0;
    let sumAvail = 0;
    let deficitDays = 0;

    DAYS.forEach((_, dIdx) => {
      if (scale.operation[dIdx]?.active) {
        openDays++;
        const avail = counts[dIdx] || 0;
        sumAvail += avail;
        if (avail < req.minStaffPerDay) {
          deficitDays++;
        }
      }
    });

    if (deficitDays > 0) {
      alerts.push({
        id: `role-gap-${key}`,
        severity: 'warning',
        title: `Cobertura por Cargo: ${req.role}`,
        detail: `Abaixo do mínimo de ${req.minStaffPerDay} pessoa(s)/dia em ${deficitDays} dia(s) da Semana ${displayWeekIdx + 1}.`,
      });
    }

    return {
      role: req.role,
      minRequired: req.minStaffPerDay,
      avgAvailable: openDays > 0 ? Math.round((sumAvail / openDays) * 10) / 10 : 0,
      deficitDays,
    };
  });

  const balanceMins = totalCycleCoveredMins - totalCycleDemandMins;
  const coveragePercent =
    totalCycleDemandMins > 0
      ? Math.round((totalCycleCoveredMins / totalCycleDemandMins) * 100)
      : 100;

  if (balanceMins < 0) {
    alerts.push({
      id: 'cycle-deficit',
      severity: 'warning',
      title: 'Déficit Operacional no Ciclo de 4 Semanas',
      detail: `Faltam ${formatDuration(Math.abs(balanceMins))} de cobertura para atingir 100% da demanda configurada.`,
    });
  }

  const avgWeeklyPerEmp = Math.max(60, stage.weeklyLimitMinutes);
  const monthlyCapPerEmp = avgWeeklyPerEmp * 4;
  const neededTotalHeadcount =
    totalCycleDemandMins > 0
      ? Math.ceil(totalCycleDemandMins / monthlyCapPerEmp)
      : 0;
  const diffHeadcount = neededTotalHeadcount - scale.employees.length;

  const variableExtrasSubtotal =
    totalOvertimeCostCurrentDiv + totalNightBonusCost + totalHolidayBonusCost;
  const totalDsrReflexCost = includeDsrReflex
    ? variableExtrasSubtotal * (1 / 6)
    : 0;

  const subtotalBeforeCharges =
    totalBaseSalaries + variableExtrasSubtotal + totalDsrReflexCost;
  const chargesCost = subtotalBeforeCharges * (chargesPct / 100);
  const grandTotalPayroll = subtotalBeforeCharges + chargesCost;

  const totalVtCost = totalWorkedDaysInMonthAll * vtDaily;
  const totalVrCost = totalWorkedDaysInMonthAll * vrDaily;
  const totalBenefitsCost = totalVtCost + totalVrCost;
  const grandTotalWithBenefits = grandTotalPayroll + totalBenefitsCost;

  const beforeAfterComparison = computeBeforeAfterComparison(
    scale,
    grandTotalPayroll,
    totalBenefitsCost,
    totalWorkedDaysInMonthAll,
    vtDaily,
    vrDaily
  );

  const dailyCoverage: DailyCoverageItem[] = DAYS.map((d, idx) => {
    const op = scale.operation[idx];
    const demandMinutes =
      op && op.active ? getOperationWindowMinutes(op) * op.minStaff : 0;
    const coveredMinutes = dailyCoveredMinsActiveWeek[idx];
    const diffMinutes = coveredMinutes - demandMinutes;
    const isOk = !op || !op.active || diffMinutes >= 0;

    return {
      day: d.key,
      shortLabel: d.short,
      demandMinutes,
      coveredMinutes,
      diffMinutes,
      staffWorking: dailyStaffWorkingActiveWeek[idx],
      isOk,
    };
  });

  const dIdx = Math.min(6, Math.max(0, scale.chartDayIdx));
  const dayObj = DAYS[dIdx];
  const chartOp = scale.operation[dIdx];
  const demandByHour = Array(24).fill(0);
  const staffByHour = Array(24).fill(0);

  if (chartOp && chartOp.active) {
    const openM = timeToMinutes(chartOp.open);
    let closeM = timeToMinutes(chartOp.close);
    if (closeM <= openM) closeM += 1440;
    for (let h = 0; h < 24; h++) {
      const midHour = h * 60 + 30;
      if (
        (midHour >= openM && midHour < closeM) ||
        (midHour + 1440 >= openM && midHour + 1440 < closeM)
      ) {
        demandByHour[h] = chartOp.minStaff;
      }
    }
  }

  const chartSlot = getSlotForWeekAndDay(
    calInfo.year,
    calInfo.month,
    displayWeekIdx,
    dayObj.key
  );

  scale.employees.forEach((emp) => {
    const cell = emp.weeks[displayWeekIdx]?.[dayObj.key];
    if (!cell || !cell.working) return;
    if (getEmployeeAbsenceOnDate(scale, emp.id, chartSlot.dateIso)) return;
    const s = timeToMinutes(cell.start);
    let e = timeToMinutes(cell.end);
    if (e <= s) e += 1440;
    const gross = e - s;
    const hasBreak = getConfiguredBreakMinutes(
      scale.breakMinutes,
      scale.scaleModel,
      gross
    );
    const midPoint = s + Math.floor(gross / 2);
    const breakStart = midPoint - Math.floor(hasBreak / 2);
    const breakEnd = breakStart + hasBreak;

    for (let h = 0; h < 24; h++) {
      const hStart = h * 60;
      const hEnd = hStart + 60;
      const overlapShift = Math.max(0, Math.min(e, hEnd) - Math.max(s, hStart));
      if (overlapShift >= 30) {
        const overlapBreak =
          hasBreak > 0
            ? Math.max(0, Math.min(breakEnd, hEnd) - Math.max(breakStart, hStart))
            : 0;
        if (overlapShift - overlapBreak >= 30) {
          staffByHour[h]++;
        }
      }
    }
  });

  let peakStaff = 0;
  let deficitHoursCount = 0;
  const hourlyCurve: HourlyChartPoint[] = Array.from({ length: 24 }, (_, h) => {
    const dem = demandByHour[h];
    const stf = staffByHour[h];
    if (stf > peakStaff) peakStaff = stf;
    if (dem > 0 && stf < dem) deficitHoursCount++;
    return {
      hour: h,
      demand: dem,
      staff: stf,
      isNight: h >= 22 || h < 5,
    };
  });

  return {
    weeklyDemandMins,
    totalCycleDemandMins,
    totalCycleCoveredMins,
    balanceMins,
    coveragePercent,
    neededTotalHeadcount,
    diffHeadcount,
    totalBaseSalaries,
    totalOvertimeCostCurrentDiv,
    totalOvertimeCost220Div,
    totalNightBonusCost,
    totalHolidayBonusCost,
    totalDsrReflexCost,
    chargesCost,
    grandTotalPayroll,
    totalVtCost,
    totalVrCost,
    totalBenefitsCost,
    grandTotalWithBenefits,
    totalCycleNightClockMins,
    totalCycleNightBonusMins,
    chargesPct,
    chargesFactor,
    daysInCalendarMonth: calInfo.daysInMonth,
    holidaysInMonthCount: calInfo.monthHolidays.length,
    totalAbsentDaysInMonth,
    absentEmployeesCount: absentEmployeesSet.size,
    roleGaps,
    beforeAfterComparison,
    alerts,
    employeeRows,
    dailyCoverage,
    hourlyCurve,
    peakStaff,
    deficitHoursCount,
  };
}

export interface ShiftSwapValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  summary: string;
}

function getEmployeeCellOnCalendarDay(
  emp: Employee,
  year: number,
  month: number,
  dayOfMonth: number
): ShiftCell | undefined {
  const slot = getCalendarSlotForDate(year, month, dayOfMonth);
  if (dayOfMonth <= 28) {
    return emp.weeks[slot.weekIdx]?.[slot.dayKey];
  }
  return (emp.monthExtraDays ?? createEmptyMonthExtraDays())[
    slot.extraIdx ?? 0
  ];
}

function checkInterjornadaAfterSwap(
  scale: ScaleRecord,
  emp: Employee,
  weekIdx: number,
  dayKey: DayKey,
  newCell: ShiftCell
): string | null {
  if (!newCell.working) return null;
  const calInfo = getScaleCalendarPeriod(scale);
  const currSlot = getSlotForWeekAndDay(calInfo.year, calInfo.month, weekIdx, dayKey);
  const dNum = currSlot.dayOfMonth;

  if (dNum > 1) {
    const prevSlot = getCalendarSlotForDate(calInfo.year, calInfo.month, dNum - 1);
    const prevCell = getEmployeeCellOnCalendarDay(
      emp,
      calInfo.year,
      calInfo.month,
      dNum - 1
    );
    const prevAbsent = getEmployeeAbsenceOnDate(scale, emp.id, prevSlot.dateIso);
    if (prevCell?.working && !prevAbsent) {
      const pStart = timeToMinutes(prevCell.start);
      let pEnd = timeToMinutes(prevCell.end);
      if (pEnd <= pStart) pEnd += 1440;
      const currStartAbs = timeToMinutes(newCell.start) + 1440;
      const gap = currStartAbs - pEnd;
      if (gap < 660) {
        return `${emp.name}: interjornada de ${formatDuration(gap)} após ${DAYS[prevSlot.dowIdx].short} ${prevSlot.dateBr} (mínimo CLT 11h00).`;
      }
    }
  }

  if (dNum < calInfo.daysInMonth) {
    const nextSlot = getCalendarSlotForDate(calInfo.year, calInfo.month, dNum + 1);
    const nextCell = getEmployeeCellOnCalendarDay(
      emp,
      calInfo.year,
      calInfo.month,
      dNum + 1
    );
    const nextAbsent = getEmployeeAbsenceOnDate(scale, emp.id, nextSlot.dateIso);
    if (nextCell?.working && !nextAbsent) {
      const cStart = timeToMinutes(newCell.start);
      let cEnd = timeToMinutes(newCell.end);
      if (cEnd <= cStart) cEnd += 1440;
      const nextStartAbs = timeToMinutes(nextCell.start) + 1440;
      const gap = nextStartAbs - cEnd;
      if (gap < 660) {
        return `${emp.name}: interjornada de ${formatDuration(gap)} antes de ${DAYS[nextSlot.dowIdx].short} ${nextSlot.dateBr} (mínimo CLT 11h00).`;
      }
    }
  }

  return null;
}

export function validateShiftSwap(
  scale: ScaleRecord,
  fromEmpIdx: number,
  toEmpIdx: number,
  weekIdx: number,
  dayKey: DayKey
): ShiftSwapValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (fromEmpIdx === toEmpIdx) {
    return {
      valid: false,
      errors: ['Selecione dois colaboradores diferentes para realizar a troca.'],
      warnings: [],
      summary: 'Troca inválida',
    };
  }

  const empA = scale.employees[fromEmpIdx];
  const empB = scale.employees[toEmpIdx];
  if (!empA || !empB) {
    return {
      valid: false,
      errors: ['Colaboradores não encontrados.'],
      warnings: [],
      summary: 'Troca inválida',
    };
  }

  const cellA = empA.weeks[weekIdx]?.[dayKey] ?? {
    working: false,
    start: '08:00',
    end: '17:24',
  };
  const cellB = empB.weeks[weekIdx]?.[dayKey] ?? {
    working: false,
    start: '08:00',
    end: '17:24',
  };

  if (
    cellA.working === cellB.working &&
    cellA.start === cellB.start &&
    cellA.end === cellB.end
  ) {
    return {
      valid: false,
      errors: ['Os dois colaboradores possuem exatamente o mesmo status/turno neste dia.'],
      warnings: [],
      summary: 'Nada a trocar',
    };
  }

  const calInfo = getScaleCalendarPeriod(scale);
  const slot = getSlotForWeekAndDay(calInfo.year, calInfo.month, weekIdx, dayKey);
  if (getEmployeeAbsenceOnDate(scale, empA.id, slot.dateIso)) {
    errors.push(`${empA.name} possui ausência registrada em ${slot.dateBr}.`);
  }
  if (getEmployeeAbsenceOnDate(scale, empB.id, slot.dateIso)) {
    errors.push(`${empB.name} possui ausência registrada em ${slot.dateBr}.`);
  }

  const dayIdx = DAYS.findIndex((d) => d.key === dayKey);
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];

  const pairs: Array<{ emp: Employee; incoming: ShiftCell; outgoing: ShiftCell }> = [
    { emp: empA, incoming: cellB, outgoing: cellA },
    { emp: empB, incoming: cellA, outgoing: cellB },
  ];

  pairs.forEach(({ emp, incoming }) => {
    const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];
    if (incoming.working) {
      const info = analyzeShift(incoming, scale.breakMinutes, scale.scaleModel);
      if (
        (emp.contractType === 'intern' || emp.contractType === 'apprentice') &&
        info.workedMins > cMeta.maxDailyMins
      ) {
        errors.push(
          `${emp.name} (${cMeta.shortLabel}): turno de ${formatDuration(info.workedMins)} excede teto de 6h00.`
        );
      }
      if (
        (emp.restrictNightShift || !cMeta.allowNightShift) &&
        info.nightClockMins > 0
      ) {
        errors.push(
          `${emp.name}: possui restrição a horário noturno (22h–05h).`
        );
      }
      const gapErr = checkInterjornadaAfterSwap(scale, emp, weekIdx, dayKey, incoming);
      if (gapErr) errors.push(gapErr);

      // Simulate weekly hours & days after swap
      let simWeekMins = info.workedMins;
      let simWeekDays = 1;
      DAYS.forEach((d) => {
        if (d.key === dayKey) return;
        const c = emp.weeks[weekIdx]?.[d.key];
        if (c?.working) {
          simWeekDays++;
          simWeekMins += analyzeShift(
            c,
            scale.breakMinutes,
            scale.scaleModel
          ).workedMins;
        }
      });

      const cap = Math.min(stage.weeklyLimitMinutes, cMeta.maxWeeklyMins);
      if (simWeekMins > cap) {
        const msg = `${emp.name}: carga semanal passará para ${formatDuration(simWeekMins)} (teto ${formatDuration(cap)}).`;
        if (!cMeta.allowOvertime) errors.push(msg);
        else warnings.push(msg);
      }
      if (simWeekDays > model.maxWorkDaysPerWeek) {
        warnings.push(
          `${emp.name}: ficará com ${simWeekDays} dias na semana (modelo ${model.id} prevê ${model.maxWorkDaysPerWeek}).`
        );
      }
    }
  });

  if (empA.role !== empB.role) {
    warnings.push(
      `Cargos distintos (${empA.role} ↔ ${empB.role}): confira se a cobertura por competência do setor permanece atendida.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary:
      errors.length === 0
        ? `Troca liberada em ${slot.dateBr} (${DAYS[dayIdx].short}): ${empA.name} ↔ ${empB.name}`
        : `Bloqueada por ${errors.length} impedimento(s) trabalhista(s)`,
  };
}

export function applyShiftSwap(
  scale: ScaleRecord,
  fromEmpIdx: number,
  toEmpIdx: number,
  weekIdx: number,
  dayKey: DayKey,
  reason: string
): ScaleRecord {
  const empA = scale.employees[fromEmpIdx];
  const empB = scale.employees[toEmpIdx];
  if (!empA || !empB) return scale;

  const cellA = { ...(empA.weeks[weekIdx]?.[dayKey] ?? { working: false, start: '08:00', end: '17:24' }) };
  const cellB = { ...(empB.weeks[weekIdx]?.[dayKey] ?? { working: false, start: '08:00', end: '17:24' }) };
  const calInfo = getScaleCalendarPeriod(scale);
  const slot = getSlotForWeekAndDay(calInfo.year, calInfo.month, weekIdx, dayKey);

  const nextEmployees = scale.employees.map((emp, idx) => {
    if (idx !== fromEmpIdx && idx !== toEmpIdx) return emp;
    const targetCell = idx === fromEmpIdx ? cellB : cellA;
    const newWeeks = emp.weeks.map((wk, w) =>
      w === weekIdx ? { ...wk, [dayKey]: targetCell } : wk
    ) as Employee['weeks'];
    return { ...emp, weeks: newWeeks };
  });

  const record: ShiftSwapRecord = {
    id: `swap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    weekIdx,
    dayKey,
    dateIso: slot.dateIso,
    fromEmployeeId: empA.id,
    toEmployeeId: empB.id,
    fromEmployeeName: empA.name,
    toEmployeeName: empB.name,
    reason: reason.trim() || 'Acordo entre colaboradores',
    createdAt: new Date().toISOString(),
  };

  return {
    ...scale,
    employees: nextEmployees,
    shiftSwaps: [record, ...(scale.shiftSwaps ?? [])],
  };
}

export function buildCsvExport(scale: ScaleRecord): string {
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const calInfo = getScaleCalendarPeriod(scale);
  const headers = [
    'Semana',
    'Competencia',
    'Modelo Escala',
    'Matricula',
    'Admissao',
    'Colaborador',
    'Cargo',
    'Contrato',
    'Salario Base (R$)',
    'Regra Art. 386 (1/2)',
    'Segunda',
    'Terca',
    'Quarta',
    'Quinta',
    'Sexta',
    'Sabado',
    'Domingo',
    'Total Horas Semana',
  ];

  const csvRows = [headers.join(';')];

  for (let w = 0; w < 4; w++) {
    scale.employees.forEach((emp) => {
      let weekMins = 0;
      const dayCols = DAYS.map((d) => {
        const c = emp.weeks[w]?.[d.key];
        const slot = getSlotForWeekAndDay(calInfo.year, calInfo.month, w, d.key);
        const abs = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
        if (abs) {
          return ABSENCE_TYPE_META[abs.type].shortLabel;
        }
        if (c && c.working) {
          weekMins += analyzeShift(
            c,
            scale.breakMinutes,
            scale.scaleModel
          ).workedMins;
          const hol = calInfo.holidayMap.get(slot.dateIso);
          return hol
            ? `${c.start} as ${c.end} (FERIADO)`
            : `${c.start} as ${c.end}`;
        }
        return 'FOLGA';
      });

      const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];
      const row = [
        `Semana ${w + 1}`,
        `"${calInfo.monthLabel}"`,
        `"${model.id}"`,
        `"${emp.employeeCode || '-'}"`,
        `"${emp.admissionDate || '-'}"`,
        `"${String(emp.name || '').replace(/"/g, '""')}"`,
        `"${String(emp.role || '').replace(/"/g, '""')}"`,
        `"${cMeta.shortLabel}"`,
        (Number(emp.salary) || 0).toFixed(2).replace('.', ','),
        emp.art386 ? 'Sim' : 'Nao',
        ...dayCols,
        formatDuration(weekMins),
      ];
      csvRows.push(row.join(';'));
    });
  }

  // Fechamento Mensal (Dias 29..31)
  scale.employees.forEach((emp) => {
    const extra = emp.monthExtraDays ?? createEmptyMonthExtraDays();
    const extraCols = [0, 1, 2].map((offset) => {
      if (offset >= calInfo.extraDaysCount) return '-';
      const slot = getCalendarSlotForDate(
        calInfo.year,
        calInfo.month,
        29 + offset
      );
      const abs = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
      if (abs) return ABSENCE_TYPE_META[abs.type].shortLabel;
      const cell = extra[offset];
      if (!cell?.working) return 'FOLGA';
      const hol = calInfo.holidayMap.get(slot.dateIso);
      return hol ? `${cell.start} as ${cell.end} (FERIADO)` : `${cell.start} as ${cell.end}`;
    });

    const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];
    csvRows.push(
      [
        `Dias 29-${calInfo.daysInMonth}`,
        `"${calInfo.monthLabel}"`,
        `"${model.id}"`,
        `"${emp.employeeCode || '-'}"`,
        `"${emp.admissionDate || '-'}"`,
        `"${String(emp.name || '').replace(/"/g, '""')}"`,
        `"${String(emp.role || '').replace(/"/g, '""')}"`,
        `"${cMeta.shortLabel}"`,
        (Number(emp.salary) || 0).toFixed(2).replace('.', ','),
        emp.art386 ? 'Sim' : 'Nao',
        extraCols[0],
        extraCols[1],
        extraCols[2],
        '-',
        '-',
        '-',
        '-',
        `${calInfo.daysInMonth}d`,
      ].join(';')
    );
  });

  return '\uFEFF' + csvRows.join('\n');
}

export function buildAuditReportText(
  scale: ScaleRecord,
  calc: ScaleCalculationResult
): string {
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const calInfo = getScaleCalendarPeriod(scale);
  const statusLabel =
    calc.alerts.length === 0 ? 'Conforme' : `${calc.alerts.length} Alerta(s)`;

  const lines = [
    'PARECER DE DIMENSIONAMENTO & AUDITORIA DE ESCALAS (EC 141/2026 & CLT)',
    `Competência: ${calInfo.monthLabel} (${calc.daysInCalendarMonth} dias, ${calc.holidaysInMonthCount} feriado(s))`,
    `Escala: ${scale.scaleName} | Empresa: ${scale.companyName || scale.scaleUnit || 'Geral'} | Modelo: ${model.label}`,
    `Enquadramento: ${stage.name} | Divisor: ${stage.divisor}h | Teto: ${formatDuration(stage.weeklyLimitMinutes)}/sem`,
    `Equipe: ${scale.employees.length} colab. | Folha C/ Encargos: ${formatCurrency(calc.grandTotalPayroll)} | Custo Total c/ VT+VR: ${formatCurrency(calc.grandTotalWithBenefits)}`,
    `Cobertura Ciclo 4 Semanas: ${formatDuration(calc.totalCycleCoveredMins)} de ${formatDuration(calc.totalCycleDemandMins)} demandadas | Status Jurídico: ${statusLabel}`,
    '====================================================================',
  ];

  if (calc.alerts.length === 0) {
    lines.push(
      `- Tudo em conformidade: A escala respeita o teto semanal (${formatDuration(stage.weeklyLimitMinutes)}), folgas, contratos, descanso interjornada de 11h e revezamento dominical.`
    );
  } else {
    calc.alerts.forEach((a) => {
      lines.push(`- ${a.title}: ${a.detail}`);
    });
  }

  return lines.join('\n');
}
