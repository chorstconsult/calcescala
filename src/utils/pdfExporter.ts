import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DAYS, LEGAL_STAGES, SCALE_MODELS } from '../constants/wfmRules';
import type { ScaleCalculationResult, ScaleRecord } from '../types/wfm';
import {
  analyzeShift,
  calculateScaleMetrics,
  formatCurrency,
  formatDuration,
  getOperationWindowMinutes,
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

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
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
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(
    `Unidade/Setor: ${scale.scaleUnit || 'Geral'}  |  Modelo: ${model.id} (${model.tag})  |  Enquadramento: ${stage.name} (${stage.divisor}h)`,
    marginX,
    17
  );
  doc.text(`Gerado em: ${emittedAt}`, marginX, 22.2);

  let cursorY = 32;

  // Section 1: Executive Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('1. Resumo Executivo & Dimensionamento (Ciclo 4 Semanas)', marginX, cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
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
        'Equipe Escalada',
        'Demanda (4 Sem.)',
        'Cobertura Real',
        'Saldo de Horas',
        'Folha Base',
        'Horas Extras + Ad. Noturno',
        'Encargos',
        'Folha Mensal Total',
      ],
    ],
    body: [
      [
        `${scale.employees.length} colab. (ideal: ${calc.neededTotalHeadcount})`,
        formatDuration(calc.totalCycleDemandMins),
        `${formatDuration(calc.totalCycleCoveredMins)} (${calc.coveragePercent}%)`,
        `${calc.balanceMins >= 0 ? '+' : ''}${formatDuration(calc.balanceMins)}`,
        formatCurrency(calc.totalBaseSalaries),
        formatCurrency(
          calc.totalOvertimeCostCurrentDiv + calc.totalNightBonusCost
        ),
        `${calc.chargesPct}% (${formatCurrency(calc.chargesCost)})`,
        formatCurrency(calc.grandTotalPayroll),
      ],
    ],
  });

  cursorY = getLastY(doc, cursorY + 20) + 7;

  // Section 2: Team Summary across 4 weeks
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Quadro de Colaboradores, Turnos & Auditoria Individual', marginX, cursorY);

  const empSummaryBody = scale.employees.map((emp, idx) => {
    let cycleWorked = 0;
    let totalWorkDays = 0;
    let sunCount = 0;
    for (let w = 0; w < 4; w++) {
      DAYS.forEach((d) => {
        const cell = emp.weeks[w]?.[d.key];
        if (cell?.working) {
          totalWorkDays++;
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
    const monthlyRest = rowAudit?.monthlyRestDays ?? 8;
    const minMonthly = rowAudit?.minMonthlyRestRequired ?? model.minMonthlyRest30d;
    const isOk =
      (rowAudit?.weekOk ?? true) &&
      sunCount <= maxSun &&
      (rowAudit?.monthlyRestOk ?? true);

    return [
      String(idx + 1),
      emp.name,
      emp.role || 'Operacional',
      formatCurrency(emp.salary),
      shiftDesc,
      emp.art386 ? 'Sim (1/2)' : 'Não',
      `${totalWorkDays} dias`,
      formatDuration(cycleWorked),
      `${sunCount}/4 (máx ${maxSun})`,
      `${monthlyRest}/30 (mín ${minMonthly})`,
      isOk ? 'Conforme' : 'Ajustar',
    ];
  });

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    theme: 'striped',
    styles: {
      fontSize: 7.3,
      cellPadding: 2,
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
      0: { halign: 'center', cellWidth: 9 },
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
        '#',
        'Colaborador',
        'Cargo',
        'Salário Base',
        'Turno Padrão',
        'Art. 386',
        'Dias (4 sem)',
        'Carga Total',
        'Domingos',
        'Folgas (30d)',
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
            `Escala respeita teto semanal (${formatDuration(stage.weeklyLimitMinutes)}), descanso interjornada mínimo de 11h (Art. 66 CLT) e revezamento dominical.`,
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
      fontSize: 7.5,
      cellPadding: 2.2,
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

  // Section 4: 4 Weekly Schedules (one dedicated structured table per week)
  for (let weekIdx = 0; weekIdx < 4; weekIdx++) {
    doc.addPage();
    let wy = 14;

    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, wy - 5, pageWidth - marginX * 2, 11, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(
      `Grade Semanal — Semana ${weekIdx + 1} de 4  ·  ${scale.scaleName} (${model.id})`,
      marginX + 3,
      wy + 2
    );
    wy += 10;

    const weekDayCovered = Array<number>(7).fill(0);
    const weekDayStaff = Array<number>(7).fill(0);

    const weekBody = scale.employees.map((emp, empIdx) => {
      let empWeekMins = 0;
      let empWeekDays = 0;

      const dayCols = DAYS.map((d, dIdx) => {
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
        fontSize: 7.2,
        cellPadding: 2,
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
        1: { cellWidth: 44, fontStyle: 'bold' },
        2: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'center' },
        5: { halign: 'center' },
        6: { halign: 'center' },
        7: { halign: 'center' },
        8: { halign: 'center' },
        9: { halign: 'center', fontStyle: 'bold', cellWidth: 23 },
      },
      head: [
        [
          '#',
          'Colaborador / Cargo',
          'Segunda',
          'Terça',
          'Quarta',
          'Quinta',
          'Sexta',
          'Sábado',
          'Domingo',
          'Total Sem.',
        ],
      ],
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
          } else if (hookData.column.index >= 2 && hookData.column.index <= 8) {
            hookData.cell.styles.fillColor = [236, 253, 245];
            hookData.cell.styles.textColor = [6, 95, 70];
          }
        }
      },
    });
  }

  // Section 5: Monthly Closing (Days 29 & 30)
  doc.addPage();
  let extraY = 14;
  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, extraY - 5, pageWidth - marginX * 2, 11, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `Fechamento Mensal (Dias 29 e 30 · Mês 30 dias)  ·  ${scale.scaleName} (${model.id})`,
    marginX + 3,
    extraY + 2
  );
  extraY += 10;

  const extraBody = scale.employees.map((emp, empIdx) => {
    const extra = emp.monthExtraDays ?? [
      { working: empIdx % 2 === 0, start: '08:00', end: '17:24' },
      { working: empIdx % 2 !== 0, start: '08:00', end: '17:24' },
    ];
    const rowAudit = calc.employeeRows[empIdx];
    const d29 = extra[0]?.working
      ? `${extra[0].start}–${extra[0].end} (${formatDuration(analyzeShift(extra[0], scale.breakMinutes, scale.scaleModel).workedMins)})`
      : 'FOLGA';
    const d30 = extra[1]?.working
      ? `${extra[1].start}–${extra[1].end} (${formatDuration(analyzeShift(extra[1], scale.breakMinutes, scale.scaleModel).workedMins)})`
      : 'FOLGA';
    const restCount = rowAudit?.monthlyRestDays ?? 9;
    const minReq = rowAudit?.minMonthlyRestRequired ?? model.minMonthlyRest30d;

    return [
      String(empIdx + 1),
      emp.name,
      emp.role || 'Operacional',
      d29,
      d30,
      `${restCount} folgas / 30 dias`,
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
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { fontStyle: 'bold' },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'center', fontStyle: 'bold' },
      6: { halign: 'center', fontStyle: 'bold' },
    },
    head: [
      [
        '#',
        'Colaborador',
        'Cargo',
        'Dia 29 (Seg)',
        'Dia 30 (Ter)',
        'Total Folgas (Mês 30d)',
        'Conformidade Folgas',
      ],
    ],
    body: extraBody,
  });

  // Footer across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      `WFM Pro · EC 141/2026 · ${scale.scaleName} (${model.id})`,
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

  const fileName = `escala_${sanitizeFileName(scale.scaleName)}_${model.id}.pdf`;
  doc.save(fileName);
  return fileName;
}
