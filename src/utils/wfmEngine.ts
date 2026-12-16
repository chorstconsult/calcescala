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
  HolidayItem,
  HourlyChartPoint,
  OperationDay,
  RoleGapSummary,
  ScaleCalculationResult,
  ScaleModelId,
  ScaleRecord,
  ShiftCell,
  ShiftSwapRecord,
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

  // Precompute boolean work matrix [empIdx][absDay 0..27]
  const workMatrix: boolean[][] = updatedEmployees.map((emp, empIdx) => {
    const flags = Array<boolean>(28).fill(false);

    if (activeDayIndices.length === 7 || isContinuousPlant) {
      const staggerOffset =
        activeDayIndices.length <= model.cycleWork && !isContinuousPlant
          ? 0
          : isContinuousPlant
          ? empIdx % cycleLen
          : empIdx * 2;

      for (let absDay = 0; absDay < 28; absDay++) {
        const dowIdx = absDay % 7;
        const opDay = scale.operation[dowIdx];
        if (!opDay || !opDay.active) continue;
        const phase = (absDay + staggerOffset) % cycleLen;
        if (phase < model.cycleWork) {
          flags[absDay] = true;
        }
      }

      // Apply preferred rest day if configured and compatible with open days
      if (
        !isContinuousPlant &&
        emp.preferredRestDay &&
        emp.preferredRestDay !== 'none'
      ) {
        const prefDow = DAYS.findIndex((d) => d.key === emp.preferredRestDay);
        if (prefDow >= 0 && prefDow < 6) {
          for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
            const prefAbs = weekIdx * 7 + prefDow;
            if (flags[prefAbs]) {
              flags[prefAbs] = false;
              for (let d = 0; d < 6; d++) {
                if (d !== prefDow && !flags[weekIdx * 7 + d]) {
                  flags[weekIdx * 7 + d] = true;
                  break;
                }
              }
            }
          }
        }
      }

      // Sunday rotation
      if (!isContinuousPlant && activeDayIndices.length === 7) {
        const sundayFreq = emp.art386
          ? 2
          : scale.activityType === 'commerce'
          ? 3
          : 4;
        for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
          const sunAbs = weekIdx * 7 + 6;
          const mustRestSunday = (empIdx + weekIdx) % sundayFreq === 0;
          if (mustRestSunday && flags[sunAbs]) {
            flags[sunAbs] = false;
            const weekStart = weekIdx * 7;
            for (let d = 0; d < 6; d++) {
              if (!flags[weekStart + d]) {
                flags[weekStart + d] = true;
                break;
              }
            }
          }
        }
      }
    } else if (activeDayIndices.length <= model.cycleWork) {
      for (let absDay = 0; absDay < 28; absDay++) {
        const dowIdx = absDay % 7;
        if (scale.operation[dowIdx]?.active) {
          flags[absDay] = true;
        }
      }
    } else {
      const openCount = activeDayIndices.length;
      const restAmongOpen = Math.max(0, openCount - model.cycleWork);
      for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
        const restPositions = new Set<number>();
        if (emp.preferredRestDay && emp.preferredRestDay !== 'none') {
          const prefDow = DAYS.findIndex((d) => d.key === emp.preferredRestDay);
          const prefPos = activeDayIndices.indexOf(prefDow);
          if (prefPos >= 0) restPositions.add(prefPos);
        }
        let rOffset = 0;
        while (restPositions.size < restAmongOpen && rOffset < openCount * 2) {
          restPositions.add((empIdx + weekIdx + rOffset * 2) % openCount);
          rOffset++;
        }
        activeDayIndices.forEach((dowIdx, pos) => {
          if (!restPositions.has(pos)) {
            flags[weekIdx * 7 + dowIdx] = true;
          }
        });
      }
    }

    return flags;
  });

  for (let absDay = 0; absDay < 28; absDay++) {
    const weekIdx = Math.floor(absDay / 7);
    const dowIdx = absDay % 7;
    const dayKey = DAYS[dowIdx].key;
    const opDay = scale.operation[dowIdx];

    if (!opDay || !opDay.active) continue;

    const openM = timeToMinutes(opDay.open);
    let closeM = timeToMinutes(opDay.close);
    if (closeM <= openM) closeM += 1440;
    const opSpan = closeM - openM;

    let assignedAutoToday = 0;

    updatedEmployees.forEach((emp, empIdx) => {
      if (!workMatrix[empIdx][absDay]) return;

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

      if (absDay > 0) {
        const prevAbs = absDay - 1;
        const prevWeek = Math.floor(prevAbs / 7);
        const prevDow = prevAbs % 7;
        const prevCell = emp.weeks[prevWeek]?.[DAYS[prevDow].key];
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

  // Generate Days 29, 30, 31 (Fechamento Mês Real) preserving minMonthlyRest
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

    const extraCells: [ShiftCell, ShiftCell, ShiftCell] = [0, 1, 2].map(
      (offset) => {
        if (offset >= extraCount) {
          return { working: false, start: '08:00', end: '17:24' };
        }
        const dayNum = 29 + offset;
        const slot = getCalendarSlotForDate(calInfo.year, calInfo.month, dayNum);
        const opDay = scale.operation[slot.dowIdx];
        const openM = timeToMinutes(opDay?.open || '08:00');
        let closeM = timeToMinutes(opDay?.close || '20:00');
        if (closeM <= openM) closeM += 1440;

        let defaultStart =
          emp.shiftMode === 'fixed' && emp.shiftStart
            ? emp.shiftStart
            : minutesToTime(openM);
        let defaultEnd =
          emp.shiftMode === 'fixed' && emp.shiftEnd
            ? emp.shiftEnd
            : minutesToTime(
                opDay && closeM - openM > extraPresence && empIdx % 2 === 1
                  ? Math.max(openM, closeM - extraPresence) + extraPresence
                  : openM + extraPresence
              );

        if (
          (emp.restrictNightShift || !cMeta.allowNightShift) &&
          emp.shiftMode !== 'fixed' &&
          timeToMinutes(defaultEnd) > 22 * 60
        ) {
          const cappedEnd = Math.min(22 * 60, closeM);
          defaultEnd = minutesToTime(cappedEnd);
          defaultStart = minutesToTime(Math.max(openM, cappedEnd - extraPresence));
        }

        if (!opDay || !opDay.active) {
          return { working: false, start: defaultStart, end: defaultEnd };
        }

        let worksToday = true;
        if (isContinuousPlant) {
          const stagger = empIdx % cycleLen;
          worksToday = (28 + offset + stagger) % cycleLen < model.cycleWork;
        } else if (neededExtraRest >= extraCount) {
          worksToday = false;
        } else if (neededExtraRest > 0) {
          // Distribute needed extra rest days across extra slots
          const restOffsets = new Set<number>();
          for (let r = 0; r < neededExtraRest; r++) {
            restOffsets.add((empIdx + r) % extraCount);
          }
          worksToday = !restOffsets.has(offset);
        } else if (activeDayIndices.length === 7) {
          const stagger = empIdx * 2;
          worksToday = (28 + offset + stagger) % cycleLen < model.cycleWork;
        }

        return {
          working: worksToday,
          start: defaultStart,
          end: defaultEnd,
        };
      }
    ) as [ShiftCell, ShiftCell, ShiftCell];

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

          const nextDIdx = (dIdx + 1) % 7;
          const nextW = nextDIdx === 0 ? w + 1 : w;
          if (nextW < 4) {
            const nextCell = emp.weeks[nextW]?.[DAYS[nextDIdx].key];
            const nextSlot = getSlotForWeekAndDay(
              calInfo.year,
              calInfo.month,
              nextW,
              DAYS[nextDIdx].key
            );
            const nextAbsence = getEmployeeAbsenceOnDate(
              scale,
              emp.id,
              nextSlot.dateIso
            );
            if (nextCell && nextCell.working && !nextAbsence) {
              const endCurr = timeToMinutes(cell.end);
              const startCurr = timeToMinutes(cell.start);
              const endAbs = endCurr <= startCurr ? endCurr + 1440 : endCurr;
              const startNextAbs = timeToMinutes(nextCell.start) + 1440;
              const restMins = startNextAbs - endAbs;
              if (restMins < 660) {
                alerts.push({
                  id: `inter-${emp.id}-${w}-${d.key}`,
                  severity: 'error',
                  title: `${emp.name} (Sem. ${w + 1})`,
                  detail: `Interjornada de ${formatDuration(restMins)} entre ${d.short} e ${DAYS[nextDIdx].short} (mínimo CLT Art. 66: 11h00).`,
                });
              }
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

function checkInterjornadaAfterSwap(
  emp: Employee,
  weekIdx: number,
  dayIdx: number,
  newCell: ShiftCell
): string | null {
  if (!newCell.working) return null;

  // Check gap from previous day
  const prevDIdx = (dayIdx + 6) % 7;
  const prevW = dayIdx === 0 ? weekIdx - 1 : weekIdx;
  if (prevW >= 0) {
    const prevCell = emp.weeks[prevW]?.[DAYS[prevDIdx].key];
    if (prevCell?.working) {
      const pStart = timeToMinutes(prevCell.start);
      let pEnd = timeToMinutes(prevCell.end);
      if (pEnd <= pStart) pEnd += 1440;
      const currStartAbs = timeToMinutes(newCell.start) + 1440;
      const gap = currStartAbs - pEnd;
      if (gap < 660) {
        return `${emp.name}: interjornada de ${formatDuration(gap)} após ${DAYS[prevDIdx].short} (mínimo CLT 11h00).`;
      }
    }
  }

  // Check gap to next day
  const nextDIdx = (dayIdx + 1) % 7;
  const nextW = dayIdx === 6 ? weekIdx + 1 : weekIdx;
  if (nextW < 4) {
    const nextCell = emp.weeks[nextW]?.[DAYS[nextDIdx].key];
    if (nextCell?.working) {
      const cStart = timeToMinutes(newCell.start);
      let cEnd = timeToMinutes(newCell.end);
      if (cEnd <= cStart) cEnd += 1440;
      const nextStartAbs = timeToMinutes(nextCell.start) + 1440;
      const gap = nextStartAbs - cEnd;
      if (gap < 660) {
        return `${emp.name}: interjornada de ${formatDuration(gap)} antes de ${DAYS[nextDIdx].short} (mínimo CLT 11h00).`;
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
      const gapErr = checkInterjornadaAfterSwap(emp, weekIdx, dayIdx, incoming);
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
      return cell?.working ? `${cell.start} as ${cell.end}` : 'FOLGA';
    });

    const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];
    csvRows.push(
      [
        `Dias 29-${calInfo.daysInMonth}`,
        `"${calInfo.monthLabel}"`,
        `"${model.id}"`,
        `"${emp.employeeCode || '-'}"`,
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
