import {
  DAYS,
  LEGAL_STAGES,
  SCALE_MODELS,
  createEmptyMonthExtraDays,
  createEmptyWeek,
} from '../constants/wfmRules';
import type {
  DailyCoverageItem,
  DiagnosticAlert,
  Employee,
  EmployeeAuditRow,
  HourlyChartPoint,
  OperationDay,
  ScaleCalculationResult,
  ScaleModelId,
  ScaleRecord,
  ShiftCell,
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

export function generateFullCycleEmployees(scale: ScaleRecord): Employee[] {
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const activeDayIndices = scale.operation
    .map((op, idx) => (op.active ? idx : -1))
    .filter((idx) => idx >= 0);
  const cycleLen = Math.max(1, model.cycleWork + model.cycleRest);
  const isContinuousPlant =
    model.id === '12x36' || model.id === '18x36' || model.id === '24x48';

  let desiredWorkedMins = stage.dailyLimitMinutes;
  if (model.id === '12x36') desiredWorkedMins = 720;
  else if (model.id === '18x36') desiredWorkedMins = 1080;
  else if (model.id === '24x48') desiredWorkedMins = 1440;
  else if (model.id === '5x1' || model.id === '6x1') {
    desiredWorkedMins = Math.min(420, Math.floor(stage.weeklyLimitMinutes / 6));
  } else if (model.id === '6x2') desiredWorkedMins = 360;
  else if (model.id === '4x3') desiredWorkedMins = 480;
  else if (model.id === '4x2') desiredWorkedMins = 480;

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
      // Continuous 7-day / plant cycle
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

      // Apply Sunday rotation without dropping weekly workday count when 7 days are open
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
            // Reassign that workday to a rest day earlier in the same week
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
      // Operation runs <= cycleWork days (e.g., 8x5 Mon-Fri under 5x2): work all open days
      for (let absDay = 0; absDay < 28; absDay++) {
        const dowIdx = absDay % 7;
        if (scale.operation[dowIdx]?.active) {
          flags[absDay] = true;
        }
      }
    } else {
      // Operation runs more days than cycleWork (e.g., Mon-Sat = 6 days under 5x2 or 4x3)
      // Rotate rest days evenly among the open days each week
      const openCount = activeDayIndices.length;
      const restAmongOpen = Math.max(0, openCount - model.cycleWork);
      for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
        const restPositions = new Set<number>();
        for (let r = 0; r < restAmongOpen; r++) {
          restPositions.add((empIdx + weekIdx + r * 2) % openCount);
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

    const estGross =
      desiredWorkedMins +
      getConfiguredBreakMinutes(
        scale.breakMinutes,
        scale.scaleModel,
        desiredWorkedMins + 60
      );
    const effectiveBreak = getConfiguredBreakMinutes(
      scale.breakMinutes,
      scale.scaleModel,
      estGross
    );
    const totalPresence = desiredWorkedMins + effectiveBreak;

    let assignedAutoToday = 0;

    updatedEmployees.forEach((emp, empIdx) => {
      if (!workMatrix[empIdx][absDay]) return;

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

  // Generate Days 29 and 30 (Fechamento Mês 30 dias) ensuring 9 folgas in 5x2
  const extraPresence =
    desiredWorkedMins +
    getConfiguredBreakMinutes(
      scale.breakMinutes,
      scale.scaleModel,
      desiredWorkedMins + 60
    );

  updatedEmployees.forEach((emp, empIdx) => {
    let restIn28 = 0;
    for (let w = 0; w < 4; w++) {
      DAYS.forEach((d) => {
        if (!emp.weeks[w]?.[d.key]?.working) restIn28++;
      });
    }

    const neededExtraRest = Math.max(
      0,
      Math.min(2, model.minMonthlyRest30d - restIn28)
    );

    const extraCells = [0, 1].map((offset) => {
      const absDay = 28 + offset;
      const dowIdx = absDay % 7;
      const opDay = scale.operation[dowIdx];
      const openM = timeToMinutes(opDay?.open || '08:00');
      let closeM = timeToMinutes(opDay?.close || '20:00');
      if (closeM <= openM) closeM += 1440;

      const defaultStart =
        emp.shiftMode === 'fixed' && emp.shiftStart
          ? emp.shiftStart
          : minutesToTime(openM);
      const defaultEnd =
        emp.shiftMode === 'fixed' && emp.shiftEnd
          ? emp.shiftEnd
          : minutesToTime(
              opDay && closeM - openM > extraPresence && empIdx % 2 === 1
                ? Math.max(openM, closeM - extraPresence) + extraPresence
                : openM + extraPresence
            );

      if (!opDay || !opDay.active) {
        return { working: false, start: defaultStart, end: defaultEnd };
      }

      let worksToday = true;
      if (isContinuousPlant) {
        const stagger = empIdx % cycleLen;
        worksToday = (absDay + stagger) % cycleLen < model.cycleWork;
      } else if (neededExtraRest >= 2) {
        worksToday = false;
      } else if (neededExtraRest === 1) {
        // Alternate Day 29 vs Day 30 rest so operation stays staffed both days
        const restDayOffset = empIdx % 2 === 0 ? 1 : 0;
        worksToday = offset !== restDayOffset;
      } else if (activeDayIndices.length === 7) {
        const stagger = empIdx * 2;
        worksToday = (absDay + stagger) % cycleLen < model.cycleWork;
      }

      return {
        working: worksToday,
        start: defaultStart,
        end: defaultEnd,
      };
    }) as [Employee['weeks'][0]['mon'], Employee['weeks'][0]['mon']];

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

export function calculateScaleMetrics(scale: ScaleRecord): ScaleCalculationResult {
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const chargesPct = Math.max(0, Number(scale.chargesPercent) || 0);
  const chargesFactor = 1 + chargesPct / 100;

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
  let totalCycleNightClockMins = 0;
  let totalCycleNightBonusMins = 0;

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

  scale.employees.forEach((emp, empIdx) => {
    const empSalary = Math.max(0, Number(emp.salary) || 0);
    totalBaseSalaries += empSalary;

    const hourlyRateCurrent = empSalary / stage.divisor;
    const hourlyRate220 = empSalary / 220;

    let empCycleWorkedMins = 0;
    let empCycleOvertimeMins = 0;
    let empCycleNightClockMins = 0;
    let empCycleNightBonusMins = 0;
    let sundaysWorkedInCycle = 0;
    let workedDaysIn28 = 0;

    for (let w = 0; w < 4; w++) {
      let weekWorked = 0;
      let weekWorkDays = 0;

      DAYS.forEach((d, dIdx) => {
        const cell = emp.weeks[w]?.[d.key];
        if (cell && cell.working) {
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

          if (w === displayWeekIdx) {
            dailyCoveredMinsActiveWeek[dIdx] += shiftInfo.workedMins;
            dailyStaffWorkingActiveWeek[dIdx]++;
          }

          const nextDIdx = (dIdx + 1) % 7;
          const nextW = nextDIdx === 0 ? w + 1 : w;
          if (nextW < 4) {
            const nextCell = emp.weeks[nextW]?.[DAYS[nextDIdx].key];
            if (nextCell && nextCell.working) {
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

      if (weekWorked > stage.weeklyLimitMinutes) {
        const extra = weekWorked - stage.weeklyLimitMinutes;
        empCycleOvertimeMins += extra;
        alerts.push({
          id: `he-${emp.id}-${w}`,
          severity: 'warning',
          title: `${emp.name} (Sem. ${w + 1})`,
          detail: `Carga de ${formatDuration(weekWorked)} excede teto semanal em +${formatDuration(extra)} (Hora Extra 50%).`,
        });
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

    const extraDays = emp.monthExtraDays ?? [
      { working: empIdx % 2 === 0, start: '08:00', end: '17:24' },
      { working: empIdx % 2 !== 0, start: '08:00', end: '17:24' },
    ];
    const workedExtraDays = extraDays.filter((c) => c?.working).length;
    const monthlyRestDays = 30 - (workedDaysIn28 + workedExtraDays);
    const minMonthlyRestRequired = model.minMonthlyRest30d;
    const monthlyRestOk = monthlyRestDays >= minMonthlyRestRequired;

    if (!monthlyRestOk) {
      alerts.push({
        id: `rest30-${emp.id}`,
        severity: 'warning',
        title: `${emp.name} (Mês 30d)`,
        detail: `Apenas ${monthlyRestDays} folga(s) no mês de 30 dias (modelo ${model.id} exige mínimo de ${minMonthlyRestRequired} folgas mensais).`,
      });
    }

    const activeWeekObj = emp.weeks[displayWeekIdx];
    let activeWeekMins = 0;
    let activeWeekWorkDays = 0;
    DAYS.forEach((d) => {
      const c = activeWeekObj?.[d.key];
      if (c && c.working) {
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
      activeWeekMins <= stage.weeklyLimitMinutes &&
      !model.extinctRule;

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
    });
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

  const subtotalBeforeCharges =
    totalBaseSalaries + totalOvertimeCostCurrentDiv + totalNightBonusCost;
  const chargesCost = subtotalBeforeCharges * (chargesPct / 100);
  const grandTotalPayroll = subtotalBeforeCharges + chargesCost;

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

  scale.employees.forEach((emp) => {
    const cell = emp.weeks[displayWeekIdx]?.[dayObj.key];
    if (!cell || !cell.working) return;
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
    chargesCost,
    grandTotalPayroll,
    totalCycleNightClockMins,
    totalCycleNightBonusMins,
    chargesPct,
    chargesFactor,
    alerts,
    employeeRows,
    dailyCoverage,
    hourlyCurve,
    peakStaff,
    deficitHoursCount,
  };
}

export function buildCsvExport(scale: ScaleRecord): string {
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const headers = [
    'Semana',
    'Modelo Escala',
    'Colaborador',
    'Cargo',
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
        if (c && c.working) {
          weekMins += analyzeShift(
            c,
            scale.breakMinutes,
            scale.scaleModel
          ).workedMins;
          return `${c.start} as ${c.end}`;
        }
        return 'FOLGA';
      });

      const row = [
        `Semana ${w + 1}`,
        `"${model.id}"`,
        `"${String(emp.name || '').replace(/"/g, '""')}"`,
        `"${String(emp.role || '').replace(/"/g, '""')}"`,
        (Number(emp.salary) || 0).toFixed(2).replace('.', ','),
        emp.art386 ? 'Sim' : 'Nao',
        ...dayCols,
        formatDuration(weekMins),
      ];
      csvRows.push(row.join(';'));
    });
  }

  // Fechamento Mensal (Dias 29 e 30)
  scale.employees.forEach((emp, empIdx) => {
    const extra = emp.monthExtraDays ?? [
      { working: empIdx % 2 === 0, start: '08:00', end: '17:24' },
      { working: empIdx % 2 !== 0, start: '08:00', end: '17:24' },
    ];
    let rest30 = 0;
    for (let w = 0; w < 4; w++) {
      DAYS.forEach((d) => {
        if (!emp.weeks[w]?.[d.key]?.working) rest30++;
      });
    }
    extra.forEach((c) => {
      if (!c?.working) rest30++;
    });

    const d29 = extra[0]?.working ? `${extra[0].start} as ${extra[0].end}` : 'FOLGA';
    const d30 = extra[1]?.working ? `${extra[1].start} as ${extra[1].end}` : 'FOLGA';

    csvRows.push(
      [
        'Dias 29-30 (Mes 30d)',
        `"${model.id}"`,
        `"${String(emp.name || '').replace(/"/g, '""')}"`,
        `"${String(emp.role || '').replace(/"/g, '""')}"`,
        (Number(emp.salary) || 0).toFixed(2).replace('.', ','),
        emp.art386 ? 'Sim' : 'Nao',
        d29,
        d30,
        '-',
        '-',
        '-',
        '-',
        '-',
        `${rest30} folgas/30d`,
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
  const statusLabel =
    calc.alerts.length === 0 ? 'Conforme' : `${calc.alerts.length} Alerta(s)`;

  const lines = [
    'PARECER DE DIMENSIONAMENTO & AUDITORIA DE ESCALAS (EC 141/2026 & CLT)',
    `Escala: ${scale.scaleName} | Setor/Unidade: ${scale.scaleUnit || 'Geral'} | Modelo: ${model.label}`,
    `Enquadramento: ${stage.name} | Divisor: ${stage.divisor}h | Teto: ${formatDuration(stage.weeklyLimitMinutes)}/sem`,
    `Equipe: ${scale.employees.length} colaborador(es) | Folha Total Mensal (c/ encargos): ${formatCurrency(calc.grandTotalPayroll)}`,
    `Cobertura Ciclo 4 Semanas: ${formatDuration(calc.totalCycleCoveredMins)} de ${formatDuration(calc.totalCycleDemandMins)} demandadas | Status Jurídico: ${statusLabel}`,
    '====================================================================',
  ];

  if (calc.alerts.length === 0) {
    lines.push(
      `- Tudo em conformidade: A escala respeita o teto semanal (${formatDuration(stage.weeklyLimitMinutes)}), folgas, descanso interjornada de 11h e revezamento dominical.`
    );
  } else {
    calc.alerts.forEach((a) => {
      lines.push(`- ${a.title}: ${a.detail}`);
    });
  }

  return lines.join('\n');
}
