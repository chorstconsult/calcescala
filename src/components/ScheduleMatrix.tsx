import React from 'react';
import { CalendarCheck, CalendarRange, FileDown, Trash2, Users } from 'lucide-react';
import {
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
import type { DayKey, ScaleCalculationResult, ScaleRecord } from '../types/wfm';
import {
  analyzeShift,
  formatDuration,
  getEmployeeAbsenceOnDate,
  getScaleCalendarPeriod,
} from '../utils/wfmEngine';

interface ScheduleMatrixProps {
  scale: ScaleRecord;
  calc: ScaleCalculationResult;
  onSelectWeek: (weekIdx: number) => void;
  onBalanceSundays: () => void;
  onOpenBatchModal: () => void;
  onOpenTeamTab: () => void;
  onOpenHrTab?: () => void;
  onExportIndividualPdf?: (empIdx: number) => void;
  onRemoveEmployee: (empIdx: number) => void;
  onUpdateEmployeeField: (
    empIdx: number,
    field: 'name' | 'role' | 'salary' | 'art386',
    value: string | number | boolean
  ) => void;
  onToggleEmployeeDay: (empIdx: number, dayKey: DayKey) => void;
  onUpdateShiftTime: (
    empIdx: number,
    dayKey: DayKey,
    field: 'start' | 'end',
    val: string
  ) => void;
  onToggleExtraDay: (empIdx: number, extraIdx: 0 | 1 | 2) => void;
  onUpdateExtraShiftTime: (
    empIdx: number,
    extraIdx: 0 | 1 | 2,
    field: 'start' | 'end',
    val: string
  ) => void;
}

export const ScheduleMatrix: React.FC<ScheduleMatrixProps> = ({
  scale,
  calc,
  onSelectWeek,
  onBalanceSundays,
  onOpenBatchModal,
  onOpenTeamTab,
  onOpenHrTab,
  onExportIndividualPdf,
  onRemoveEmployee,
  onUpdateEmployeeField,
  onToggleEmployeeDay,
  onUpdateShiftTime,
  onToggleExtraDay,
  onUpdateExtraShiftTime,
}) => {
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const calInfo = getScaleCalendarPeriod(scale);
  const isExtraClosingTab = scale.activeWeek === 4 && calInfo.extraDaysCount > 0;
  const displayWeekIdx = Math.min(3, Math.max(0, scale.activeWeek));

  return (
    <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden print-full">
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1 flex-wrap">
            <span>05. Grade Mensal Real</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {calInfo.monthLabel} ({calInfo.daysInMonth} dias)
            </span>
            <span aria-hidden="true">·</span>
            <span>{model.badge}</span>
          </div>
          <h2 className="font-bold text-slate-900 dark:text-white text-base sm:text-lg">
            Grade Interativa de Turnos, Feriados &amp; Ausências
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Datas reais vinculadas ao calendário de {calInfo.monthLabel}. Feriados
            e férias/atestados aparecem destacados diretamente na grade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="inline-flex flex-wrap rounded-lg bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700">
            {[0, 1, 2, 3].map((wIdx) => {
              const isSelected = scale.activeWeek === wIdx;
              return (
                <button
                  key={wIdx}
                  type="button"
                  onClick={() => onSelectWeek(wIdx)}
                  className={`px-3 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  Sem. {wIdx + 1}
                </button>
              );
            })}
            {calInfo.extraDaysCount > 0 && (
              <button
                type="button"
                onClick={() => onSelectWeek(4)}
                className={`px-3 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isExtraClosingTab
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-200 font-semibold'
                }`}
              >
                Dias 29–{calInfo.daysInMonth}
              </button>
            )}
          </div>

          {onOpenHrTab && (
            <button
              type="button"
              onClick={onOpenHrTab}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarRange className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Feriados / Férias</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBatchModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Turnos / Lote</span>
          </button>

          <button
            type="button"
            onClick={onBalanceSundays}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Revezar Domingos</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[1080px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <th className="py-3 px-4 w-64">Colaborador, Cargo &amp; Contrato</th>
              <th
                className="py-3 px-2 text-center w-16"
                title="Escala dominical quinzenal (máx. 2 domingos/mês — CLT Art. 386)"
              >
                Art. 386
              </th>
              {isExtraClosingTab ? (
                <>
                  {Array.from({ length: calInfo.extraDaysCount }, (_, idx) => {
                    const slot = getCalendarSlotForDate(
                      calInfo.year,
                      calInfo.month,
                      29 + idx
                    );
                    const hol = calInfo.holidayMap.get(slot.dateIso);
                    return (
                      <th key={idx} className="py-2.5 px-2">
                        <div>
                          Dia {29 + idx} · {DAYS[slot.dowIdx].short} ({slot.dateBr})
                        </div>
                        {hol && (
                          <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate max-w-[130px]" title={hol.name}>
                            ★ {hol.name}
                          </div>
                        )}
                      </th>
                    );
                  })}
                  <th
                    colSpan={Math.max(1, 7 - calInfo.extraDaysCount)}
                    className="py-2.5 px-2 text-slate-400 font-normal"
                  >
                    Fechamento mensal ({calInfo.daysInMonth} dias · mín.{' '}
                    {calc.employeeRows[0]?.minMonthlyRestRequired ?? model.minMonthlyRest30d}{' '}
                    folgas em {model.id})
                  </th>
                </>
              ) : (
                DAYS.map((d) => {
                  const slot = getSlotForWeekAndDay(
                    calInfo.year,
                    calInfo.month,
                    displayWeekIdx,
                    d.key
                  );
                  const hol = calInfo.holidayMap.get(slot.dateIso);
                  return (
                    <th key={d.key} className="py-2.5 px-2">
                      <div className="flex items-center justify-between gap-1">
                        <span>{d.label.replace('-feira', '')}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {slot.dateBr}
                        </span>
                      </div>
                      {hol && (
                        <div
                          className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate max-w-[115px]"
                          title={`${hol.name} (${hol.compensation === 'pay_100' ? 'Adic. 100%' : 'Folga Comp.'})`}
                        >
                          ★ {hol.name}
                        </div>
                      )}
                    </th>
                  );
                })
              )}
              <th className="py-3 px-4 text-right w-48">
                Semana, Domingos &amp; Mês
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {scale.employees.map((emp, empIdx) => {
              const rowAudit = calc.employeeRows[empIdx];
              const activeWeekObj = emp.weeks[displayWeekIdx];
              const extraDays = emp.monthExtraDays ?? createEmptyMonthExtraDays();
              const cMeta = CONTRACT_TYPE_META[emp.contractType || 'clt'];

              return (
                <tr
                  key={emp.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <td className="py-2.5 px-4 align-top">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        aria-label={`Nome do colaborador ${empIdx + 1}`}
                        value={emp.name}
                        onChange={(e) =>
                          onUpdateEmployeeField(empIdx, 'name', e.target.value)
                        }
                        className="w-full font-bold text-xs text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-slate-300 focus:border-slate-900 dark:focus:border-emerald-400 focus:outline-none pb-0.5"
                      />
                      {onExportIndividualPdf && (
                        <button
                          type="button"
                          onClick={() => onExportIndividualPdf(empIdx)}
                          title={`PDF individual assinável de ${emp.name}`}
                          className="p-1 rounded text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0 no-print"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveEmployee(empIdx)}
                        title={`Remover ${emp.name}`}
                        className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0 no-print"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <input
                        type="text"
                        aria-label={`Cargo de ${emp.name}`}
                        value={emp.role}
                        onChange={(e) =>
                          onUpdateEmployeeField(empIdx, 'role', e.target.value)
                        }
                        className="w-24 text-[11px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded px-2 py-0.5 border border-transparent focus:border-slate-400 focus:outline-none"
                      />
                      <span className="text-[11px] text-slate-400">R$</span>
                      <input
                        type="number"
                        min={0}
                        step={50}
                        aria-label={`Salário de ${emp.name}`}
                        value={emp.salary}
                        onChange={(e) =>
                          onUpdateEmployeeField(
                            empIdx,
                            'salary',
                            Math.max(0, parseFloat(e.target.value) || 0)
                          )
                        }
                        className="w-20 text-[11px] font-mono font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 rounded px-2 py-0.5 tabular-nums border border-transparent focus:border-slate-400 focus:outline-none"
                      />
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                      {emp.employeeCode && (
                        <span>{emp.employeeCode} ·</span>
                      )}
                      <span>{cMeta.shortLabel}</span>
                      {emp.shiftMode === 'fixed' && emp.shiftStart && emp.shiftEnd && (
                        <span>
                          · {emp.shiftStart}–{emp.shiftEnd}
                        </span>
                      )}
                      {emp.restrictNightShift && (
                        <span className="text-amber-700 dark:text-amber-400 font-semibold">
                          · S/Not.
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-2.5 px-2 text-center align-middle">
                    <input
                      type="checkbox"
                      aria-label={`Aplicar Art. 386 CLT para ${emp.name}`}
                      checked={emp.art386}
                      onChange={(e) =>
                        onUpdateEmployeeField(
                          empIdx,
                          'art386',
                          e.target.checked
                        )
                      }
                      title="Regra dominical quinzenal (máx. 2 domingos/mês)"
                      className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                    />
                  </td>

                  {isExtraClosingTab ? (
                    <>
                      {Array.from({ length: calInfo.extraDaysCount }, (_, idx) => {
                        const extraIdx = idx as 0 | 1 | 2;
                        const slot = getCalendarSlotForDate(
                          calInfo.year,
                          calInfo.month,
                          29 + idx
                        );
                        const abs = getEmployeeAbsenceOnDate(
                          scale,
                          emp.id,
                          slot.dateIso
                        );
                        if (abs) {
                          return (
                            <td key={extraIdx} className="py-2 px-1.5 align-top">
                              <div className="w-full h-[54px] rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 flex flex-col items-center justify-center text-[10px] font-bold text-amber-800 dark:text-amber-300">
                                <span>{ABSENCE_TYPE_META[abs.type].shortLabel}</span>
                                <span className="font-normal text-[9px]">Dia {29 + idx}</span>
                              </div>
                            </td>
                          );
                        }

                        const cell = extraDays[extraIdx];
                        if (!cell || !cell.working) {
                          return (
                            <td key={extraIdx} className="py-2 px-1.5 align-top">
                              <button
                                type="button"
                                onClick={() => onToggleExtraDay(empIdx, extraIdx)}
                                className="w-full h-[54px] rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-[11px] font-semibold text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer"
                              >
                                Folga (Dia {29 + extraIdx})
                              </button>
                            </td>
                          );
                        }
                        const info = analyzeShift(
                          cell,
                          scale.breakMinutes,
                          scale.scaleModel
                        );
                        return (
                          <td key={extraIdx} className="py-2 px-1.5 align-top">
                            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-1.5 space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                                  {formatDuration(info.workedMins)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onToggleExtraDay(empIdx, extraIdx)}
                                  title="Marcar Folga"
                                  className="text-xs font-bold text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer leading-none px-1"
                                >
                                  &times;
                                </button>
                              </div>
                              <div className="flex items-center gap-0.5">
                                <input
                                  type="time"
                                  value={cell.start}
                                  onChange={(e) =>
                                    onUpdateExtraShiftTime(
                                      empIdx,
                                      extraIdx,
                                      'start',
                                      e.target.value
                                    )
                                  }
                                  className="w-full text-[10px] font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1 py-0.5 tabular-nums"
                                />
                                <input
                                  type="time"
                                  value={cell.end}
                                  onChange={(e) =>
                                    onUpdateExtraShiftTime(
                                      empIdx,
                                      extraIdx,
                                      'end',
                                      e.target.value
                                    )
                                  }
                                  className="w-full text-[10px] font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1 py-0.5 tabular-nums"
                                />
                              </div>
                            </div>
                          </td>
                        );
                      })}
                      <td
                        colSpan={Math.max(1, 7 - calInfo.extraDaysCount)}
                        className="py-2 px-3 align-middle text-[11px] text-slate-500 dark:text-slate-400"
                      >
                        {rowAudit?.monthlyRestOk ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            Meta mensal atingida ({rowAudit.monthlyRestDays} folgas em {calInfo.daysInMonth}d).
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400 font-semibold">
                            Abaixo do mínimo de {rowAudit?.minMonthlyRestRequired ?? model.minMonthlyRest30d} folgas em {calInfo.daysInMonth}d.
                          </span>
                        )}
                      </td>
                    </>
                  ) : (
                    DAYS.map((d) => {
                      const slot = getSlotForWeekAndDay(
                        calInfo.year,
                        calInfo.month,
                        displayWeekIdx,
                        d.key
                      );
                      const abs = getEmployeeAbsenceOnDate(
                        scale,
                        emp.id,
                        slot.dateIso
                      );
                      const hol = calInfo.holidayMap.get(slot.dateIso);

                      if (abs) {
                        return (
                          <td key={d.key} className="py-2 px-1.5 align-top">
                            <div
                              title={`${ABSENCE_TYPE_META[abs.type].label} (${slot.dateBr})`}
                              className="w-full h-[54px] rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 flex flex-col items-center justify-center text-[10px] font-bold text-amber-800 dark:text-amber-300"
                            >
                              <span>{ABSENCE_TYPE_META[abs.type].shortLabel}</span>
                              <span className="font-mono font-normal text-[9px]">
                                {slot.dateBr}
                              </span>
                            </div>
                          </td>
                        );
                      }

                      const cell = activeWeekObj?.[d.key] ?? {
                        working: false,
                        start: '08:00',
                        end: '17:24',
                      };

                      if (!cell.working) {
                        return (
                          <td key={d.key} className="py-2 px-1.5 align-top">
                            <button
                              type="button"
                              onClick={() => onToggleEmployeeDay(empIdx, d.key)}
                              className="w-full h-[54px] rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-[11px] font-semibold text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer"
                            >
                              Folga
                            </button>
                          </td>
                        );
                      }

                      const info = analyzeShift(
                        cell,
                        scale.breakMinutes,
                        scale.scaleModel
                      );
                      const overDaily =
                        model.id !== '12x36' &&
                        model.id !== '18x36' &&
                        model.id !== '24x48' &&
                        info.workedMins > stage.dailyLimitMinutes;
                      const hasNight = info.nightClockMins > 0;

                      return (
                        <td key={d.key} className="py-2 px-1.5 align-top">
                          <div
                            className={`rounded-lg border p-1.5 space-y-1 ${
                              hol
                                ? 'border-rose-300 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20'
                                : overDaily
                                ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/25'
                                : 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-[11px] font-mono font-bold tabular-nums ${
                                  hol
                                    ? 'text-rose-700 dark:text-rose-300'
                                    : overDaily
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {formatDuration(info.workedMins)}
                              </span>
                              {hol && (
                                <span
                                  className="text-[10px] font-bold text-rose-600 dark:text-rose-400"
                                  title={hol.name}
                                >
                                  ★Fer.
                                </span>
                              )}
                              {hasNight && (
                                <span
                                  className="text-[10px] font-mono font-bold text-blue-700 dark:text-blue-300"
                                  title="Adicional Noturno"
                                >
                                  22h+
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => onToggleEmployeeDay(empIdx, d.key)}
                                title="Marcar Folga"
                                className="text-xs font-bold text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer leading-none px-1"
                              >
                                &times;
                              </button>
                            </div>

                            <div className="flex items-center gap-0.5">
                              <input
                                type="time"
                                aria-label={`Entrada ${emp.name} ${d.short}`}
                                value={cell.start}
                                onChange={(e) =>
                                  onUpdateShiftTime(
                                    empIdx,
                                    d.key,
                                    'start',
                                    e.target.value
                                  )
                                }
                                className="w-full text-[10px] font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1 py-0.5 tabular-nums"
                              />
                              <input
                                type="time"
                                aria-label={`Saída ${emp.name} ${d.short}`}
                                value={cell.end}
                                onChange={(e) =>
                                  onUpdateShiftTime(
                                    empIdx,
                                    d.key,
                                    'end',
                                    e.target.value
                                  )
                                }
                                className="w-full text-[10px] font-mono rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1 py-0.5 tabular-nums"
                              />
                            </div>
                          </div>
                        </td>
                      );
                    })
                  )}

                  <td className="py-2.5 px-4 text-right align-top tabular-nums">
                    <div
                      className={`font-extrabold font-mono text-xs sm:text-sm ${
                        rowAudit && rowAudit.activeWeekMins > stage.weeklyLimitMinutes
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {formatDuration(rowAudit?.activeWeekMins ?? 0)}{' '}
                      <span className="text-[11px] font-sans font-normal text-slate-400">
                        ({rowAudit?.activeWeekWorkDays ?? 0}x
                        {7 - (rowAudit?.activeWeekWorkDays ?? 0)})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Domingos:{' '}
                      <strong
                        className={
                          rowAudit?.sundayRuleOk
                            ? 'text-emerald-700 dark:text-emerald-400 font-mono'
                            : 'text-red-600 dark:text-red-400 font-mono'
                        }
                      >
                        {rowAudit?.sundaysWorkedInCycle ?? 0}/4
                      </strong>{' '}
                      (máx {rowAudit?.maxSundaysAllowed ?? 2})
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Folgas ({calInfo.daysInMonth}d):{' '}
                      <strong
                        className={
                          rowAudit?.monthlyRestOk
                            ? 'text-emerald-700 dark:text-emerald-400 font-mono'
                            : 'text-amber-700 dark:text-amber-400 font-mono'
                        }
                      >
                        {rowAudit?.monthlyRestDays ?? 0}
                      </strong>{' '}
                      (mín {rowAudit?.minMonthlyRestRequired ?? model.minMonthlyRest30d})
                    </div>
                    <div
                      className={`text-[11px] font-semibold mt-1 ${
                        rowAudit?.weekOk &&
                        rowAudit?.sundayRuleOk &&
                        rowAudit?.monthlyRestOk
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {rowAudit?.weekOk &&
                      rowAudit?.sundayRuleOk &&
                      rowAudit?.monthlyRestOk
                        ? 'Conforme'
                        : 'Ajustar'}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {scale.employees.length === 0 && (
          <div className="p-8 text-center space-y-3 border-t border-slate-100 dark:border-slate-800">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Nenhum colaborador na escala.
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onOpenTeamTab}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                Cadastrar Funcionários &amp; Horários
              </button>
              <button
                type="button"
                onClick={onOpenBatchModal}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              >
                Montar Turnos / Lote
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Daily Coverage Footer */}
      <div className="bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 p-4">
        <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-3">
          Cobertura Diária Real na Semana {displayWeekIdx + 1} (Descontando Férias/Afastamentos vs. Demanda)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 tabular-nums">
          {calc.dailyCoverage.map((item) => (
            <div
              key={item.day}
              className={`p-3 rounded-lg border ${
                item.isOk
                  ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  : 'border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-900 dark:text-slate-100">
                  {item.shortLabel}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  {item.staffWorking} colab.
                </span>
              </div>
              <div
                className={`text-xs font-extrabold font-mono mt-1.5 ${
                  item.isOk
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatDuration(item.coveredMinutes)}{' '}
                <span className="text-[11px] font-sans font-normal text-slate-400">
                  / {formatDuration(item.demandMinutes)}
                </span>
              </div>
              <div
                className={`text-[11px] font-medium mt-0.5 font-mono ${
                  item.diffMinutes >= 0
                    ? 'text-slate-500 dark:text-slate-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {item.diffMinutes >= 0
                  ? `Sobra: +${formatDuration(item.diffMinutes)}`
                  : `Falta: ${formatDuration(item.diffMinutes)}`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
