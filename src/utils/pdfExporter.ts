import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatDateBr,
  getCalendarSlotForDate,
  getSlotForWeekAndDay,
} from '../constants/brazilHolidays';
import {
  ABSENCE_TYPE_META,
  CONTRACT_TYPE_META,
  DAYS,
  LEGAL_STAGES,
  SCALE_MODELS,
  createEmptyMonthExtraDays,
} from '../constants/wfmRules';
import type { ScaleCalculationResult, ScaleRecord } from '../types/wfm';
import {
  analyzeShift,
  calculateScaleMetrics,
  formatCurrency,
  formatDuration,
  getEmployeeAbsenceOnDate,
  getOperationWindowMinutes,
  getScaleCalendarPeriod,
} from './wfmEngine';

function getLastY(doc: jsPDF, fallbackY: number): number {
  const internal = doc as unknown as {
    lastAutoTable?: { finalY?: number };
  };
  return internal.lastAutoTable?.finalY ?? fallbackY;
}

function sanitizeFileName(raw: string): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase() || 'escala'
  );
}

export function exportScaleToPdf(
  scale: ScaleRecord,
  precomputedCalc?: ScaleCalculationResult,
  generatedTimestamp?: string
): string {
  const calc = precomputedCalc ?? calculateScaleMetrics(scale);
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const calInfo = getScaleCalendarPeriod(scale);

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;

  const emittedAt = generatedTimestamp
    ? new Date(generatedTimestamp).toLocaleString('pt-BR')
    : new Date().toLocaleString('pt-BR');

  const companyLine = scale.companyCnpj
    ? `${scale.companyName || 'Empresa Matriz'} (CNPJ: ${scale.companyCnpj})`
    : scale.companyName || 'Empresa Matriz';

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(
    `Escala Operacional & Auditoria Trabalhista — ${scale.scaleName}`,
    marginX,
    10.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${companyLine}  |  Unidade: ${scale.scaleUnit || 'Geral'}  |  Competência: ${calInfo.monthLabel} (${calInfo.daysInMonth}d)  |  Modelo: ${model.id}`,
    marginX,
    17
  );
  doc.text(
    `Enquadramento: ${stage.name} (${stage.divisor}h)  |  Gerado em: ${emittedAt}`,
    marginX,
    22.2
  );

  let cursorY = 32;

  // Section 1: Executive Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    `1. Resumo Executivo & Financeiro (${calInfo.monthLabel})`,
    marginX,
    cursorY
  );

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      fontSize: 7.8,
      cellPadding: 2.3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    head: [
      [
        'Equipe',
        'Cobertura (4 Sem.)',
        'Folha Base',
        'HE + Not. + Feriado + DSR',
        'Encargos',
        'VT + VR (Dias Reais)',
        'Folha c/ Encargos',
        'Total Geral (c/ Benef.)',
      ],
    ],
    body: [
      [
        `${scale.employees.length} colab. (ideal: ${calc.neededTotalHeadcount})`,
        `${formatDuration(calc.totalCycleCoveredMins)} (${calc.coveragePercent}%)`,
        formatCurrency(calc.totalBaseSalaries),
        formatCurrency(
          calc.totalOvertimeCostCurrentDiv +
            calc.totalNightBonusCost +
            calc.totalHolidayBonusCost +
            calc.totalDsrReflexCost
        ),
        `${calc.chargesPct}% (${formatCurrency(calc.chargesCost)})`,
        formatCurrency(calc.totalBenefitsCost),
        formatCurrency(calc.grandTotalPayroll),
        formatCurrency(calc.grandTotalWithBenefits),
      ],
    ],
  });

  cursorY = getLastY(doc, cursorY + 20) + 7;

  // Section 2: Team Summary across 4 weeks
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Quadro de Colaboradores, Contratos & Auditoria Individual', marginX, cursorY);

  const empSummaryBody = scale.employees.map((emp, idx) => {
    const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];
    let cycleWorked = 0;
    let sunCount = 0;
    for (let w = 0; w < 4; w++) {
      DAYS.forEach((d) => {
        const cell = emp.weeks[w]?.[d.key];
        const slot = getSlotForWeekAndDay(calInfo.year, calInfo.month, w, d.key);
        const abs = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
        if (cell?.working && !abs) {
          if (d.key === 'sun') sunCount++;
          cycleWorked += analyzeShift(
            cell,
            scale.breakMinutes,
            scale.scaleModel
          ).workedMins;
        }
      });
    }
    const maxSun = emp.art386
      ? 2
      : scale.activityType === 'commerce'
      ? 3
      : 2;
    const shiftDesc =
      emp.shiftMode === 'fixed' && emp.shiftStart && emp.shiftEnd
        ? `${emp.shiftStart}–${emp.shiftEnd}`
        : 'Automático';
    const rowAudit = calc.employeeRows[idx];
    const monthlyRest = rowAudit?.monthlyRestDays ?? 9;
    const minMonthly = rowAudit?.minMonthlyRestRequired ?? model.minMonthlyRest30d;
    const isOk =
      (rowAudit?.weekOk ?? true) &&
      sunCount <= maxSun &&
      (rowAudit?.monthlyRestOk ?? true);

    return [
      emp.employeeCode || String(idx + 1),
      emp.name,
      `${emp.role || 'Operacional'}\n(${cMeta.shortLabel})`,
      formatCurrency(emp.salary),
      shiftDesc,
      emp.art386 ? 'Sim' : 'Não',
      `${rowAudit?.workedDaysInMonth ?? 0}d / ${rowAudit?.absentDaysInMonth ?? 0} aus.`,
      formatDuration(cycleWorked),
      `${sunCount}/4 (máx ${maxSun})`,
      `${monthlyRest}/${calInfo.daysInMonth}d (mín ${minMonthly})`,
      isOk ? 'Conforme' : 'Ajustar',
    ];
  });

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    theme: 'striped',
    styles: {
      fontSize: 7.2,
      cellPadding: 1.9,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 16 },
      3: { halign: 'right' },
      5: { halign: 'center' },
      6: { halign: 'center' },
      7: { halign: 'right' },
      8: { halign: 'center' },
      9: { halign: 'center' },
      10: { halign: 'center', fontStyle: 'bold' },
    },
    head: [
      [
        'Matrícula',
        'Colaborador',
        'Cargo / Contrato',
        'Salário Base',
        'Turno Padrão',
        'Art. 386',
        'Dias / Aus.',
        'Carga (4 sem)',
        'Domingos',
        'Folgas Mês',
        'Status',
      ],
    ],
    body: empSummaryBody,
  });

  cursorY = getLastY(doc, cursorY + 30) + 7;

  // Section 3: Legal Audit Diagnostics
  if (cursorY > pageHeight - 40) {
    doc.addPage();
    cursorY = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Parecer de Conformidade Jurídica (EC 141/2026 & CLT)', marginX, cursorY);

  const auditRows =
    calc.alerts.length === 0
      ? [
          [
            'CONFORME',
            'Auditoria Integral Aprovada',
            `Escala respeita teto semanal (${formatDuration(stage.weeklyLimitMinutes)}), regras contratuais, interjornada de 11h e revezamento dominical.`,
          ],
        ]
      : calc.alerts.map((a) => [
          a.severity === 'error'
            ? 'CRÍTICO'
            : a.severity === 'warning'
            ? 'ATENÇÃO'
            : 'INFO',
          a.title,
          a.detail,
        ]);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      fontSize: 7.4,
      cellPadding: 2.1,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 24, fontStyle: 'bold', halign: 'center' },
      1: { cellWidth: 65, fontStyle: 'bold' },
    },
    head: [['Severidade', 'Ocorrência / Regra', 'Detalhamento']],
    body: auditRows,
  });

  // Section 4: 4 Weekly Schedules
  for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
    doc.addPage();
    let wy = 14;

    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, wy - 5, pageWidth - marginX * 2, 11, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(
      `Grade Semanal — Semana ${weekIdx + 1} de 4 (${calInfo.monthLabel})  ·  ${scale.scaleName}`,
      marginX + 3,
      wy + 2
    );
    wy += 10;

    const weekDayCovered = Array<number>(7).fill(0);
    const weekDayStaff = Array<number>(7).fill(0);

    const dayHeaders = DAYS.map((d) => {
      const slot = getSlotForWeekAndDay(calInfo.year, calInfo.month, weekIdx, d.key);
      const hol = calInfo.holidayMap.get(slot.dateIso);
      return `${d.short} (${slot.dateBr})${hol ? '\n★ FERIADO' : ''}`;
    });

    const weekBody = scale.employees.map((emp, empIdx) => {
      let empWeekMins = 0;
      let empWeekDays = 0;

      const dayCols = DAYS.map((d, dIdx) => {
        const slot = getSlotForWeekAndDay(calInfo.year, calInfo.month, weekIdx, d.key);
        const abs = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
        if (abs) {
          return ABSENCE_TYPE_META[abs.type].shortLabel;
        }
        const cell = emp.weeks[weekIdx]?.[d.key];
        if (!cell || !cell.working) {
          return 'FOLGA';
        }
        empWeekDays++;
        const info = analyzeShift(cell, scale.breakMinutes, scale.scaleModel);
        empWeekMins += info.workedMins;
        weekDayCovered[dIdx] += info.workedMins;
        weekDayStaff[dIdx]++;
        return `${cell.start}–${cell.end}\n(${formatDuration(info.workedMins)})`;
      });

      return [
        String(empIdx + 1),
        `${emp.name}\n${emp.role || 'Operacional'}`,
        ...dayCols,
        `${formatDuration(empWeekMins)}\n(${empWeekDays}x${7 - empWeekDays})`,
      ];
    });

    const summaryRow = [
      '',
      'Cobertura / Demanda',
      ...DAYS.map((_, dIdx) => {
        const op = scale.operation[dIdx];
        const demMins =
          op && op.active ? getOperationWindowMinutes(op) * op.minStaff : 0;
        const covMins = weekDayCovered[dIdx];
        return `${weekDayStaff[dIdx]} colab.\n${formatDuration(covMins)} / ${formatDuration(demMins)}`;
      }),
      formatDuration(weekDayCovered.reduce((a, b) => a + b, 0)),
    ];

    autoTable(doc, {
      startY: wy,
      margin: { left: marginX, right: marginX, bottom: 14 },
      theme: 'grid',
      styles: {
        fontSize: 7.1,
        cellPadding: 1.9,
        valign: 'middle',
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 42, fontStyle: 'bold' },
        2: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'center' },
        5: { halign: 'center' },
        6: { halign: 'center' },
        7: { halign: 'center' },
        8: { halign: 'center' },
        9: { halign: 'center', fontStyle: 'bold', cellWidth: 23 },
      },
      head: [['#', 'Colaborador / Cargo', ...dayHeaders, 'Total Sem.']],
      body: [...weekBody, summaryRow],
      didParseCell: (hookData) => {
        if (hookData.section === 'body') {
          const isLastRow = hookData.row.index === weekBody.length;
          if (isLastRow) {
            hookData.cell.styles.fillColor = [241, 245, 249];
            hookData.cell.styles.fontStyle = 'bold';
            hookData.cell.styles.textColor = [15, 23, 42];
            return;
          }
          const txt = String(hookData.cell.raw || '');
          if (txt === 'FOLGA') {
            hookData.cell.styles.fillColor = [248, 250, 252];
            hookData.cell.styles.textColor = [148, 163, 184];
            hookData.cell.styles.fontStyle = 'bold';
          } else if (
            txt === 'FÉRIAS' ||
            txt === 'ATESTADO' ||
            txt === 'BANCO H.' ||
            txt === 'LICENÇA'
          ) {
            hookData.cell.styles.fillColor = [254, 243, 199];
            hookData.cell.styles.textColor = [146, 64, 14];
            hookData.cell.styles.fontStyle = 'bold';
          } else if (hookData.column.index >= 2 && hookData.column.index <= 8) {
            hookData.cell.styles.fillColor = [236, 253, 245];
            hookData.cell.styles.textColor = [6, 95, 70];
          }
        }
      },
    });
  }

  // Section 5: Monthly Closing (Days 29..31 when applicable)
  if (calInfo.extraDaysCount > 0) {
    doc.addPage();
    let extraY = 14;
    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, extraY - 5, pageWidth - marginX * 2, 11, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(
      `Fechamento Mensal (Dias 29 a ${calInfo.daysInMonth} · ${calInfo.monthLabel})  ·  ${scale.scaleName}`,
      marginX + 3,
      extraY + 2
    );
    extraY += 10;

    const extraHeadCols = Array.from({ length: calInfo.extraDaysCount }, (_, idx) => {
      const slot = getCalendarSlotForDate(calInfo.year, calInfo.month, 29 + idx);
      const hol = calInfo.holidayMap.get(slot.dateIso);
      return `Dia ${29 + idx} (${slot.dateBr})${hol ? '\n★ FERIADO' : ''}`;
    });

    const extraBody = scale.employees.map((emp, empIdx) => {
      const extra = emp.monthExtraDays ?? createEmptyMonthExtraDays();
      const rowAudit = calc.employeeRows[empIdx];
      const cells = Array.from({ length: calInfo.extraDaysCount }, (_, idx) => {
        const slot = getCalendarSlotForDate(calInfo.year, calInfo.month, 29 + idx);
        const abs = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
        if (abs) return ABSENCE_TYPE_META[abs.type].shortLabel;
        const c = extra[idx];
        return c?.working
          ? `${c.start}–${c.end} (${formatDuration(analyzeShift(c, scale.breakMinutes, scale.scaleModel).workedMins)})`
          : 'FOLGA';
      });
      const restCount = rowAudit?.monthlyRestDays ?? 9;
      const minReq = rowAudit?.minMonthlyRestRequired ?? model.minMonthlyRest30d;

      return [
        String(empIdx + 1),
        emp.name,
        emp.role || 'Operacional',
        ...cells,
        `${restCount} folgas / ${calInfo.daysInMonth}d`,
        restCount >= minReq ? 'Conforme' : `Abaixo (mín ${minReq})`,
      ];
    });

    autoTable(doc, {
      startY: extraY,
      margin: { left: marginX, right: marginX, bottom: 14 },
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        cellPadding: 2.2,
        valign: 'middle',
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      head: [
        [
          '#',
          'Colaborador',
          'Cargo',
          ...extraHeadCols,
          'Total Folgas',
          'Conformidade',
        ],
      ],
      body: extraBody,
    });
  }

  // Footer across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      `WFM Pro · ${companyLine} · ${scale.scaleName} (${calInfo.monthLabel})`,
      marginX,
      pageHeight - 6
    );
    doc.text(
      `Página ${p} de ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 6,
      { align: 'right' }
    );
  }

  const fileName = `escala_${sanitizeFileName(scale.scaleName)}_${model.id}_${calInfo.year}_${String(calInfo.month).padStart(2, '0')}.pdf`;
  doc.save(fileName);
  return fileName;
}

export function exportIndividualEmployeePdf(
  scale: ScaleRecord,
  empIdx: number
): string {
  const emp = scale.employees[empIdx];
  if (!emp) {
    throw new Error('Colaborador não encontrado.');
  }

  const calc = calculateScaleMetrics(scale);
  const rowAudit = calc.employeeRows[empIdx];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const calInfo = getScaleCalendarPeriod(scale);
  const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('ESCALA INDIVIDUAL DE TRABALHO & FOLGAS', marginX, 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${scale.companyName || 'Empresa Matriz'}${scale.companyCnpj ? ` · CNPJ ${scale.companyCnpj}` : ''} · ${scale.scaleUnit || 'Unidade'}`,
    marginX,
    17
  );
  doc.text(
    `Competência: ${calInfo.monthLabel} (${calInfo.daysInMonth} dias) · Modelo ${model.id}`,
    marginX,
    22
  );

  // Employee Info Box
  autoTable(doc, {
    startY: 31,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      fontSize: 8.2,
      cellPadding: 2.3,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    head: [['Colaborador', 'Matrícula', 'Cargo', 'Contrato', 'Turno Base']],
    body: [
      [
        emp.name,
        emp.employeeCode || `MAT-${String(empIdx + 1).padStart(3, '0')}`,
        emp.role || 'Operacional',
        cMeta.shortLabel,
        emp.shiftMode === 'fixed' && emp.shiftStart && emp.shiftEnd
          ? `${emp.shiftStart} – ${emp.shiftEnd}`
          : 'Conforme Grade',
      ],
    ],
  });

  let totalWorkedMins = 0;
  const rows: string[][] = [];

  for (let d = 1; d <= calInfo.daysInMonth; d++) {
    const slot = getCalendarSlotForDate(calInfo.year, calInfo.month, d);
    const dayMeta = DAYS[slot.dowIdx];
    const abs = getEmployeeAbsenceOnDate(scale, emp.id, slot.dateIso);
    const hol = calInfo.holidayMap.get(slot.dateIso);

    const cell =
      d <= 28
        ? emp.weeks[slot.weekIdx]?.[slot.dayKey]
        : (emp.monthExtraDays ?? createEmptyMonthExtraDays())[
            slot.extraIdx ?? 0
          ];

    let statusText = 'FOLGA REMUNERADA';
    let hoursText = '-';
    let obsText = hol ? `Feriado: ${hol.name}` : '';

    if (abs) {
      statusText = ABSENCE_TYPE_META[abs.type].label.toUpperCase();
      obsText = abs.notes || 'Ausência registrada';
    } else if (cell && cell.working) {
      const info = analyzeShift(cell, scale.breakMinutes, scale.scaleModel);
      totalWorkedMins += info.workedMins;
      statusText = `${cell.start} às ${cell.end}`;
      hoursText = formatDuration(info.workedMins);
      if (hol) {
        obsText =
          hol.compensation === 'pay_100'
            ? `Feriado (${hol.name}) — Adicional 100%`
            : `Feriado (${hol.name}) — Folga Compensatória`;
      }
    }

    rows.push([
      formatDateBr(slot.dateIso),
      dayMeta.label,
      statusText,
      hoursText,
      obsText || '-',
    ]);
  }

  autoTable(doc, {
    startY: getLastY(doc, 48) + 4,
    margin: { left: marginX, right: marginX, bottom: 38 },
    theme: 'grid',
    styles: {
      fontSize: 7.4,
      cellPadding: 1.55,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 32 },
      2: { cellWidth: 38, halign: 'center' },
      3: { cellWidth: 18, halign: 'center' },
    },
    head: [['Data', 'Dia da Semana', 'Horário / Situação', 'Carga Líq.', 'Observações / Feriados']],
    body: rows,
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 2) {
        const txt = String(hookData.cell.raw || '');
        if (txt.startsWith('FOLGA')) {
          hookData.cell.styles.fillColor = [248, 250, 252];
          hookData.cell.styles.textColor = [100, 116, 139];
        } else if (
          txt.includes('FÉRIAS') ||
          txt.includes('ATESTADO') ||
          txt.includes('BANCO') ||
          txt.includes('LICENÇA')
        ) {
          hookData.cell.styles.fillColor = [254, 243, 199];
          hookData.cell.styles.textColor = [146, 64, 14];
          hookData.cell.styles.fontStyle = 'bold';
        } else {
          hookData.cell.styles.fillColor = [236, 253, 245];
          hookData.cell.styles.textColor = [6, 95, 70];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  // Signature Footer on the last page
  const lastY = getLastY(doc, 220);
  const pageH = doc.internal.pageSize.getHeight();
  let sigY = lastY + 8;
  if (sigY > pageH - 36) {
    doc.addPage();
    sigY = 24;
  }

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Resumo Mensal: ${rowAudit?.workedDaysInMonth ?? 0} dias trabalhados · ${rowAudit?.monthlyRestDays ?? 0} folgas · Carga total ${formatDuration(totalWorkedMins)}`,
    marginX,
    sigY
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Declaro ter tomado ciência da minha escala mensal de trabalho e repouso referente a ${calInfo.monthLabel}.`,
    marginX,
    sigY + 7
  );

  doc.line(marginX, sigY + 21, marginX + 78, sigY + 21);
  doc.text('Assinatura do Colaborador · Data: ___/___/_____', marginX, sigY + 25.5);

  doc.line(pageWidth - marginX - 78, sigY + 21, pageWidth - marginX, sigY + 21);
  doc.text('Gestão / Recursos Humanos', pageWidth - marginX - 78, sigY + 25.5);

  const fileName = `escala_individual_${sanitizeFileName(emp.name)}_${calInfo.year}_${String(calInfo.month).padStart(2, '0')}.pdf`;
  doc.save(fileName);
  return fileName;
}
