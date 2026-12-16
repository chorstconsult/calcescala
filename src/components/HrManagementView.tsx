import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  FileDown,
  Plane,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  MONTH_NAMES_PT,
  formatDateBr,
  getBrazilianNationalHolidays,
  getSlotForWeekAndDay,
} from '../constants/brazilHolidays';
import { ABSENCE_TYPE_META, DAYS } from '../constants/wfmRules';
import type {
  AbsenceType,
  DayKey,
  EmployeeAbsence,
  HolidayItem,
  RoleRequirement,
  ScaleCalculationResult,
  ScaleRecord,
} from '../types/wfm';
import {
  analyzeShift,
  calculateTeamVacations,
  formatCurrency,
  formatDuration,
  getScaleCalendarPeriod,
  validateShiftSwap,
} from '../utils/wfmEngine';

interface HrManagementViewProps {
  scale: ScaleRecord;
  calc: ScaleCalculationResult;
  onChangeCalendarPeriod: (year: number, month: number) => void;
  onResetNationalHolidays: (year: number) => void;
  onAddHoliday: (holiday: HolidayItem) => void;
  onToggleHolidayComp: (holidayId: string) => void;
  onDeleteHoliday: (holidayId: string) => void;
  onAddAbsence: (absence: EmployeeAbsence) => void;
  onDeleteAbsence: (absenceId: string) => void;
  onUpdateEmployeeAdmission?: (empIdx: number, admissionDate: string) => void;
  onAddRoleRequirement: (req: RoleRequirement) => void;
  onDeleteRoleRequirement: (reqId: string) => void;
  onExecuteShiftSwap: (
    fromEmpIdx: number,
    toEmpIdx: number,
    weekIdx: number,
    dayKey: DayKey,
    reason: string
  ) => void;
  onExportIndividualPdf: (empIdx: number) => void;
}

type HrSubTab = 'calendar' | 'absences' | 'roles' | 'swaps';

export const HrManagementView: React.FC<HrManagementViewProps> = ({
  scale,
  calc,
  onChangeCalendarPeriod,
  onResetNationalHolidays,
  onAddHoliday,
  onToggleHolidayComp,
  onDeleteHoliday,
  onAddAbsence,
  onDeleteAbsence,
  onUpdateEmployeeAdmission,
  onAddRoleRequirement,
  onDeleteRoleRequirement,
  onExecuteShiftSwap,
  onExportIndividualPdf,
}) => {
  const [subTab, setSubTab] = useState<HrSubTab>('calendar');
  const calInfo = useMemo(() => getScaleCalendarPeriod(scale), [scale]);

  // Holiday form state
  const [holDate, setHolDate] = useState(
    `${calInfo.year}-${String(calInfo.month).padStart(2, '0')}-15`
  );
  const [holName, setHolName] = useState('');
  const [holComp, setHolComp] = useState<'pay_100' | 'comp_off'>('pay_100');

  // Absence form & CLT vacation simulator state
  const [absEmpId, setAbsEmpId] = useState(scale.employees[0]?.id || '');
  const [absType, setAbsType] = useState<AbsenceType>('vacation');
  const [absStart, setAbsStart] = useState(
    `${calInfo.year}-${String(calInfo.month).padStart(2, '0')}-05`
  );
  const [absEnd, setAbsEnd] = useState(
    `${calInfo.year}-${String(calInfo.month).padStart(2, '0')}-14`
  );
  const [absNotes, setAbsNotes] = useState('');
  const [vacSimDays, setVacSimDays] = useState<10 | 15 | 20 | 30>(30);
  const [vacSellAbono, setVacSellAbono] = useState(false);
  const [vacPrefillNotice, setVacPrefillNotice] = useState('');
  const absenceFormRef = React.useRef<HTMLElement | null>(null);

  // Role requirement form state
  const distinctRoles = useMemo(() => {
    const s = new Set<string>(['Operacional', 'Caixa', 'Líder', 'Atendimento']);
    scale.employees.forEach((e) => {
      if (e.role?.trim()) s.add(e.role.trim());
    });
    return Array.from(s);
  }, [scale.employees]);
  const [reqRole, setReqRole] = useState(distinctRoles[0] || 'Operacional');
  const [reqMinStaff, setReqMinStaff] = useState('1');

  // Shift swap form state
  const [swapWeekIdx, setSwapWeekIdx] = useState(scale.activeWeek > 3 ? 0 : scale.activeWeek);
  const [swapDayKey, setSwapDayKey] = useState<DayKey>('sat');
  const [swapFromIdx, setSwapFromIdx] = useState(0);
  const [swapToIdx, setSwapToIdx] = useState(scale.employees.length > 1 ? 1 : 0);
  const [swapReason, setSwapReason] = useState('Troca acordada entre colaboradores');

  useEffect(() => {
    const prefix = `${calInfo.year}-${String(calInfo.month).padStart(2, '0')}`;
    setHolDate(`${prefix}-15`);
    setAbsStart(`${prefix}-05`);
    setAbsEnd(`${prefix}-14`);
  }, [calInfo.year, calInfo.month]);

  useEffect(() => {
    setAbsEmpId((prev) =>
      scale.employees.some((e) => e.id === prev)
        ? prev
        : scale.employees[0]?.id || ''
    );
    const maxIdx = Math.max(0, scale.employees.length - 1);
    setSwapFromIdx((prev) => Math.min(prev, maxIdx));
    setSwapToIdx((prev) => {
      if (scale.employees.length <= 1) return 0;
      const clamped = Math.min(prev, maxIdx);
      return clamped === 0 && scale.employees.length > 1 ? 1 : clamped;
    });
  }, [scale.id, scale.employees]);

  useEffect(() => {
    setSwapWeekIdx(scale.activeWeek > 3 ? 0 : scale.activeWeek);
    setReqRole(distinctRoles[0] || 'Operacional');
  }, [scale.id, distinctRoles, scale.activeWeek]);

  const swapValidation = useMemo(() => {
    if (scale.employees.length < 2) return null;
    return validateShiftSwap(
      scale,
      swapFromIdx,
      swapToIdx,
      swapWeekIdx,
      swapDayKey
    );
  }, [scale, swapFromIdx, swapToIdx, swapWeekIdx, swapDayKey]);

  const swapSlot = useMemo(
    () => getSlotForWeekAndDay(calInfo.year, calInfo.month, swapWeekIdx, swapDayKey),
    [calInfo.year, calInfo.month, swapWeekIdx, swapDayKey]
  );

  const monthPrefix = `${calInfo.year}-${String(calInfo.month).padStart(2, '0')}-`;
  const allHolidays = scale.holidays ?? getBrazilianNationalHolidays(calInfo.year);
  const monthHolidays = allHolidays.filter((h) => h.date.startsWith(monthPrefix));
  const absences = scale.absences ?? [];
  const roleRequirements = scale.roleRequirements ?? [];
  const shiftSwaps = scale.shiftSwaps ?? [];

  const teamVacations = useMemo(() => calculateTeamVacations(scale), [scale]);
  const vacRiskCount = useMemo(
    () =>
      teamVacations.filter(
        (v) => v.status === 'overdue' || v.status === 'due_soon'
      ).length,
    [teamVacations]
  );
  const selectedVacSummary = useMemo(
    () =>
      teamVacations.find((v) => v.employeeId === absEmpId) ||
      teamVacations[0] ||
      null,
    [teamVacations, absEmpId]
  );

  const handlePrefillVacation = (employeeId: string, days: 10 | 15 | 20 | 30, withAbono: boolean) => {
    const startDt = new Date(calInfo.year, calInfo.month - 1, 1);
    const endDt = new Date(calInfo.year, calInfo.month - 1, days);
    const toIso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    setAbsEmpId(employeeId);
    setAbsType('vacation');
    setAbsStart(toIso(startDt));
    setAbsEnd(toIso(endDt));
    setAbsNotes(
      `Férias CLT (${days}d gozo${withAbono ? ' + 10d abono Art. 143' : ''})`
    );
    setVacPrefillNotice(
      `Campos preenchidos para ${days} dia(s) de gozo. Revise as datas e clique em "Lançar".`
    );
    absenceFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleCreateHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holDate || !holName.trim()) return;
    onAddHoliday({
      id: `hol_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: holDate,
      name: holName.trim(),
      scope: 'regional',
      compensation: holComp,
    });
    setHolName('');
  };

  const handleCreateAbsence = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedEmp =
      scale.employees.find((emp) => emp.id === absEmpId) || scale.employees[0];
    if (!matchedEmp || !absStart || !absEnd) return;
    const finalEnd = absEnd < absStart ? absStart : absEnd;
    onAddAbsence({
      id: `abs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      employeeId: matchedEmp.id,
      startDate: absStart,
      endDate: finalEnd,
      type: absType,
      notes: absNotes.trim() || undefined,
    });
    setAbsNotes('');
  };

  const handleCreateRoleReq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqRole.trim()) return;
    onAddRoleRequirement({
      id: `role_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: reqRole.trim(),
      minStaffPerDay: Math.max(1, parseInt(reqMinStaff, 10) || 1),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="wfm-ray-border bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Gestão Trabalhista &amp; RH Estratégico</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {calInfo.monthLabel} ({calInfo.daysInMonth} dias)
            </span>
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Calendário Real, Feriados, Férias, Cargos &amp; Trocas
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Configure a competência real do mês, feriados nacionais/municipais,
            ausências programadas, cobertura mínima por cargo e trocas de turno
            com trava legal de interjornada (11h) e teto semanal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Mês de competência"
            value={calInfo.month}
            onChange={(e) =>
              onChangeCalendarPeriod(calInfo.year, parseInt(e.target.value, 10))
            }
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
          >
            {MONTH_NAMES_PT.map((mName, idx) => (
              <option key={mName} value={idx + 1}>
                {mName}
              </option>
            ))}
          </select>

          <select
            aria-label="Ano de competência"
            value={calInfo.year}
            onChange={(e) =>
              onChangeCalendarPeriod(parseInt(e.target.value, 10), calInfo.month)
            }
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono font-semibold text-slate-900 dark:text-white cursor-pointer"
          >
            {[2025, 2026, 2027, 2028].map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Segmented Navigation */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-900 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
        {(
          [
            {
              id: 'calendar',
              label: `Calendário & Feriados (${monthHolidays.length})`,
              icon: Calendar,
            },
            {
              id: 'absences',
              label: `Férias & Ausências (${absences.length})`,
              icon: Plane,
            },
            {
              id: 'roles',
              label: `Cobertura por Cargo (${roleRequirements.length})`,
              icon: Users,
            },
            {
              id: 'swaps',
              label: `Trocas c/ Trava Legal (${shiftSwaps.length})`,
              icon: ArrowLeftRight,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CALENDAR & HOLIDAYS */}
      {subTab === 'calendar' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Competência Ativa
              </div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                {calInfo.monthLabel}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Dias Reais no Mês
              </div>
              <div className="text-base font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                {calInfo.daysInMonth} dias
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Feriados no Mês
              </div>
              <div className="text-base font-extrabold font-mono text-rose-700 dark:text-rose-400 mt-1">
                {monthHolidays.length} feriado(s)
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Custo Adicional Feriados (100%)
              </div>
              <div className="text-base font-extrabold font-mono text-amber-700 dark:text-amber-400 mt-1">
                {formatCurrency(calc.totalHolidayBonusCost)}
              </div>
            </div>
          </div>

          <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                Adicionar Feriado Municipal / Estadual / Regional
              </h2>
              <button
                type="button"
                onClick={() => onResetNationalHolidays(calInfo.year)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer self-start sm:self-auto"
              >
                Carregar Feriados Nacionais ({calInfo.year})
              </button>
            </div>

            <form
              onSubmit={handleCreateHoliday}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end text-xs"
            >
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data do Feriado
                </label>
                <input
                  type="date"
                  required
                  value={holDate}
                  onChange={(e) => setHolDate(e.target.value)}
                  className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição (Ex.: Aniversário da Cidade)
                </label>
                <input
                  type="text"
                  required
                  value={holName}
                  onChange={(e) => setHolName(e.target.value)}
                  placeholder="Nome do feriado..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Regra Trabalhada
                </label>
                <select
                  value={holComp}
                  onChange={(e) =>
                    setHolComp(e.target.value as 'pay_100' | 'comp_off')
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                >
                  <option value="pay_100">Pagar 100%</option>
                  <option value="comp_off">Folga Comp.</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>
            </form>

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-3">Data</th>
                    <th className="py-2.5 px-3">Feriado</th>
                    <th className="py-2.5 px-3">Abrangência</th>
                    <th className="py-2.5 px-3">Tratamento na Escala</th>
                    <th className="py-2.5 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allHolidays.map((h) => {
                    const inMonth = h.date.startsWith(monthPrefix);
                    return (
                      <tr
                        key={h.id}
                        className={
                          inMonth
                            ? 'bg-rose-50/40 dark:bg-rose-950/20'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                        }
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                          {formatDateBr(h.date)}
                          {inMonth && (
                            <span className="ml-2 text-[10px] font-sans font-semibold text-rose-700 dark:text-rose-400">
                              (Mês ativo)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                          {h.name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                          {h.scope === 'national' ? 'Nacional' : 'Regional/Local'}
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => onToggleHolidayComp(h.id)}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              h.compensation === 'pay_100'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                            }`}
                          >
                            {h.compensation === 'pay_100'
                              ? 'Adicional 100%'
                              : 'Folga Compensatória'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteHoliday(h.id)}
                            title="Remover feriado"
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: ABSENCES & VACATIONS */}
      {subTab === 'absences' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Ausências no Mês ({calInfo.monthLabel})
              </div>
              <div className="text-lg font-extrabold font-mono text-amber-700 dark:text-amber-400 mt-1">
                {calc.totalAbsentDaysInMonth} dia(s) descoberto(s)
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Colaboradores com Férias/Afastamento
              </div>
              <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                {calc.absentEmployeesCount} colaborador(es)
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Folguistas Sugeridos p/ Reposição
              </div>
              <div className="text-lg font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                {Math.ceil(calc.totalAbsentDaysInMonth / 21)} folguista(s)
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Alertas Concessivo / Dobra (Art. 137)
              </div>
              <div
                className={`text-lg font-extrabold font-mono mt-1 ${
                  vacRiskCount > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {vacRiskCount} colaborador(es)
              </div>
            </div>
          </div>

          <section
            ref={absenceFormRef}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                Registrar Férias, Atestado Médico ou Folga de Banco de Horas
              </h2>
              {vacPrefillNotice && (
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {vacPrefillNotice}
                </span>
              )}
            </div>

            <form
              onSubmit={(e) => {
                setVacPrefillNotice('');
                handleCreateAbsence(e);
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end text-xs"
            >
              <div className="sm:col-span-3">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Colaborador
                </label>
                <select
                  value={absEmpId || scale.employees[0]?.id || ''}
                  onChange={(e) => setAbsEmpId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                >
                  {scale.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Motivo / Tipo
                </label>
                <select
                  value={absType}
                  onChange={(e) => setAbsType(e.target.value as AbsenceType)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                >
                  {Object.values(ABSENCE_TYPE_META).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Início
                </label>
                <input
                  type="date"
                  required
                  value={absStart}
                  onChange={(e) => setAbsStart(e.target.value)}
                  className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Fim
                </label>
                <input
                  type="date"
                  required
                  value={absEnd}
                  onChange={(e) => setAbsEnd(e.target.value)}
                  className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Observação (Opcional)
                </label>
                <input
                  type="text"
                  value={absNotes}
                  onChange={(e) => setAbsNotes(e.target.value)}
                  placeholder="Ex.: 1º período, CID..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-1">
                <button
                  type="submit"
                  disabled={scale.employees.length === 0}
                  className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Lançar</span>
                </button>
              </div>
            </form>

            {absences.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                Nenhuma ausência programada cadastrada nesta escala.
              </p>
            ) : (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="py-2.5 px-3">Colaborador</th>
                      <th className="py-2.5 px-3">Tipo de Ausência</th>
                      <th className="py-2.5 px-3">Período</th>
                      <th className="py-2.5 px-3">Observação</th>
                      <th className="py-2.5 px-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {absences.map((ab) => {
                      const emp = scale.employees.find(
                        (e) => e.id === ab.employeeId
                      );
                      const meta = ABSENCE_TYPE_META[ab.type];
                      return (
                        <tr key={ab.id}>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                            {emp?.name || 'Colaborador removido'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                            {meta.label}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {formatDateBr(ab.startDate)} até{' '}
                            {formatDateBr(ab.endDate)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                            {ab.notes || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteAbsence(ab.id)}
                              title="Remover lançamento"
                              className="p-1.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* CLT VACATION CONTROL & FINANCIAL SIMULATOR */}
          <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                  Controle de Admissão &amp; Cálculo de Férias CLT (Arts. 130, 134, 137 &amp; 143)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Período aquisitivo, avos proporcionais (regra ≥15 dias), limite
                  concessivo antes da dobra salarial, 1/3 constitucional e simulação de abono pecuniário.
                </p>
              </div>
            </div>

            {selectedVacSummary && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Simulador Individual de Férias
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {selectedVacSummary.employeeName} · {selectedVacSummary.role}
                      <span className="ml-2 font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                        (Salário Base: {formatCurrency(selectedVacSummary.salary)})
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        Aquisitivo:{' '}
                        <strong className="font-mono">
                          {selectedVacSummary.aquisitiveStartIso
                            ? `${formatDateBr(selectedVacSummary.aquisitiveStartIso)} a ${formatDateBr(selectedVacSummary.aquisitiveEndIso || '')}`
                            : 'Informe a admissão'}
                        </strong>
                      </span>
                      <span>
                        Prazo Concessivo:{' '}
                        <strong className="font-mono">
                          {selectedVacSummary.concessiveEndIso
                            ? formatDateBr(selectedVacSummary.concessiveEndIso)
                            : '—'}
                        </strong>
                      </span>
                      <span>
                        Direito / Saldo:{' '}
                        <strong className="font-mono">
                          {selectedVacSummary.entitledDaysTotal}d ({selectedVacSummary.remainingDays}d livres)
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs">
                      {([10, 15, 20, 30] as const).map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => {
                            setVacSimDays(days);
                            if (days === 30 && vacSellAbono) {
                              setVacSellAbono(false);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-md font-mono font-semibold cursor-pointer transition-colors ${
                            vacSimDays === days
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {days}d
                        </button>
                      ))}
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vacSellAbono}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setVacSellAbono(checked);
                          if (checked && vacSimDays > 20) {
                            setVacSimDays(20);
                          }
                        }}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>Abono 10d (Art. 143)</span>
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        handlePrefillVacation(
                          selectedVacSummary.employeeId,
                          vacSimDays,
                          vacSellAbono
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plane className="w-3.5 h-3.5" />
                      <span>Preencher no Lançamento</span>
                    </button>
                  </div>
                </div>

                {(() => {
                  const basePay = (selectedVacSummary.salary / 30) * vacSimDays;
                  const oneThird = basePay / 3;
                  const abonoPay = vacSellAbono
                    ? (selectedVacSummary.salary / 30) * 10 * (4 / 3)
                    : 0;
                  const totalGross = basePay + oneThird + abonoPay;
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 tabular-nums text-xs">
                      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                        <div className="text-slate-500 dark:text-slate-400">
                          Salário Férias ({vacSimDays}d)
                        </div>
                        <div className="text-sm font-extrabold font-mono text-slate-900 dark:text-white mt-0.5">
                          {formatCurrency(basePay)}
                        </div>
                      </div>
                      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                        <div className="text-slate-500 dark:text-slate-400">
                          1/3 Constitucional (CF Art. 7º)
                        </div>
                        <div className="text-sm font-extrabold font-mono text-sky-700 dark:text-sky-400 mt-0.5">
                          {formatCurrency(oneThird)}
                        </div>
                      </div>
                      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                        <div className="text-slate-500 dark:text-slate-400">
                          Abono Pecuniário (10d + 1/3)
                        </div>
                        <div className="text-sm font-extrabold font-mono text-amber-700 dark:text-amber-400 mt-0.5">
                          {formatCurrency(abonoPay)}
                        </div>
                      </div>
                      <div className="bg-emerald-50/70 dark:bg-emerald-950/30 rounded-lg border border-emerald-200 dark:border-emerald-900/60 p-3">
                        <div className="text-emerald-800 dark:text-emerald-300 font-semibold">
                          Total Bruto Estimado
                        </div>
                        <div className="text-sm font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {formatCurrency(totalGross)}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {teamVacations.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Cadastre colaboradores na aba Funcionários para calcular os períodos de férias.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs tabular-nums min-w-[920px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="py-2.5 px-3">Colaborador</th>
                      <th className="py-2.5 px-3">Data de Admissão</th>
                      <th className="py-2.5 px-3">Período Aquisitivo</th>
                      <th className="py-2.5 px-3">Limite Concessivo</th>
                      <th className="py-2.5 px-3 text-right">Direito / Saldo</th>
                      <th className="py-2.5 px-3 text-right">Férias (30d + 1/3)</th>
                      <th className="py-2.5 px-3">Situação CLT</th>
                      <th className="py-2.5 px-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {teamVacations.map((vac) => {
                      const statusClass =
                        vac.status === 'overdue'
                          ? 'text-rose-700 dark:text-rose-400 font-bold'
                          : vac.status === 'due_soon'
                          ? 'text-amber-700 dark:text-amber-400 font-bold'
                          : vac.status === 'available'
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-slate-600 dark:text-slate-300 font-medium';
                      return (
                        <tr
                          key={vac.employeeId}
                          className={
                            vac.employeeId === selectedVacSummary?.employeeId
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/15'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                          }
                        >
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {vac.employeeName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {vac.role} · {formatCurrency(vac.salary)}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            {onUpdateEmployeeAdmission ? (
                              <input
                                type="date"
                                aria-label={`Data de admissão de ${vac.employeeName}`}
                                value={vac.admissionDate || ''}
                                onChange={(e) =>
                                  onUpdateEmployeeAdmission(vac.empIdx, e.target.value)
                                }
                                className="font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-slate-900 dark:text-white text-xs"
                              />
                            ) : (
                              <span className="font-mono text-slate-700 dark:text-slate-300">
                                {vac.admissionDate ? formatDateBr(vac.admissionDate) : '—'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {vac.aquisitiveStartIso && vac.aquisitiveEndIso
                              ? `${formatDateBr(vac.aquisitiveStartIso)} – ${formatDateBr(vac.aquisitiveEndIso)}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {vac.concessiveEndIso ? formatDateBr(vac.concessiveEndIso) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {vac.remainingDays}d
                            </span>
                            <span className="text-slate-400"> / {vac.entitledDaysTotal}d</span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {formatCurrency(vac.estimatedVacationPay30d)}
                          </td>
                          <td className={`py-2.5 px-3 ${statusClass}`}>
                            {vac.statusLabel}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                const suggestedDays =
                                  vac.remainingDays >= 30
                                    ? 30
                                    : vac.remainingDays >= 20
                                    ? 20
                                    : vac.remainingDays >= 15
                                    ? 15
                                    : 10;
                                setVacSimDays(suggestedDays);
                                setVacSellAbono(false);
                                handlePrefillVacation(vac.employeeId, suggestedDays, false);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Plane className="w-3 h-3" />
                              <span>Programar</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: ROLE / SKILL COVERAGE */}
      {subTab === 'roles' && (
        <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="font-bold text-sm text-slate-900 dark:text-white">
              Cobertura Mínima por Cargo / Competência (Skill-Based)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Defina quantos colaboradores de cada função (ex.: Caixa, Líder,
              Enfermeiro) devem estar escalados por dia de loja/operação aberta.
            </p>
          </div>

          <form
            onSubmit={handleCreateRoleReq}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end text-xs"
          >
            <div className="sm:col-span-6">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Cargo / Competência
              </label>
              <input
                type="text"
                list="wfm-role-options"
                required
                value={reqRole}
                onChange={(e) => setReqRole(e.target.value)}
                placeholder="Ex.: Operacional, Caixa, Líder..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
              <datalist id="wfm-role-options">
                {distinctRoles.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-3">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mínimo por Dia Aberto
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={reqMinStaff}
                onChange={(e) => setReqMinStaff(e.target.value)}
                className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Definir Regra</span>
              </button>
            </div>
          </form>

          {roleRequirements.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              Nenhuma regra por cargo configurada ainda. Adicione acima para que
              o auditor verifique descoberturas por função.
            </p>
          ) : (
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-3">Cargo / Competência</th>
                    <th className="py-2.5 px-3 text-right">Mín. Exigido / Dia</th>
                    <th className="py-2.5 px-3 text-right">
                      Média Escalada (Sem. {Math.min(3, Math.max(0, scale.activeWeek)) + 1})
                    </th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {roleRequirements.map((req) => {
                    const gap = calc.roleGaps.find(
                      (g) => g.role.toLowerCase() === req.role.toLowerCase()
                    );
                    const hasGap = (gap?.deficitDays ?? 0) > 0;
                    return (
                      <tr key={req.id}>
                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                          {req.role}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {req.minStaffPerDay} pessoa(s)
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {gap?.avgAvailable ?? 0} pessoa(s)
                        </td>
                        <td className="py-2.5 px-3">
                          {hasGap ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Déficit em {gap?.deficitDays} dia(s)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Cobertura Conforme
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteRoleRequirement(req.id)}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: SHIFT SWAPS WITH LEGAL LOCK + INDIVIDUAL PDF QUICK LIST */}
      {subTab === 'swaps' && (
        <div className="space-y-5">
          <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                Troca de Turno / Folga com Trava Legal Automática
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                O sistema simula a troca antes de confirmar e bloqueia violações
                de interjornada mínima de 11h (Art. 66 CLT), limite de contrato
                (Estágio/Aprendiz 6h) ou restrição noturna.
              </p>
            </div>

            {scale.employees.length < 2 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastre pelo menos 2 colaboradores para realizar trocas de turno.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Semana do Ciclo
                    </label>
                    <select
                      value={swapWeekIdx}
                      onChange={(e) =>
                        setSwapWeekIdx(parseInt(e.target.value, 10))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                    >
                      {[0, 1, 2, 3].map((w) => (
                        <option key={w} value={w}>
                          Semana {w + 1}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Dia ({swapSlot.dateBr})
                    </label>
                    <select
                      value={swapDayKey}
                      onChange={(e) => setSwapDayKey(e.target.value as DayKey)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                    >
                      {DAYS.map((d) => (
                        <option key={d.key} value={d.key}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Colaborador A
                    </label>
                    <select
                      value={swapFromIdx}
                      onChange={(e) =>
                        setSwapFromIdx(parseInt(e.target.value, 10))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                    >
                      {scale.employees.map((emp, idx) => {
                        const c = emp.weeks[swapWeekIdx]?.[swapDayKey];
                        const status = c?.working
                          ? `${c.start}–${c.end}`
                          : 'FOLGA';
                        return (
                          <option key={emp.id} value={idx}>
                            {emp.name} ({status})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Colaborador B
                    </label>
                    <select
                      value={swapToIdx}
                      onChange={(e) =>
                        setSwapToIdx(parseInt(e.target.value, 10))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                    >
                      {scale.employees.map((emp, idx) => {
                        const c = emp.weeks[swapWeekIdx]?.[swapDayKey];
                        const status = c?.working
                          ? `${c.start}–${c.end}`
                          : 'FOLGA';
                        return (
                          <option key={emp.id} value={idx}>
                            {emp.name} ({status})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Motivo / Justificativa
                    </label>
                    <input
                      type="text"
                      value={swapReason}
                      onChange={(e) => setSwapReason(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {swapValidation && (
                  <div
                    className={`rounded-lg border p-4 text-xs space-y-2 ${
                      swapValidation.valid
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'border-red-200 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/20'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold">
                        {swapValidation.valid ? (
                          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
                        )}
                        <span
                          className={
                            swapValidation.valid
                              ? 'text-emerald-800 dark:text-emerald-300'
                              : 'text-red-800 dark:text-red-300'
                          }
                        >
                          {swapValidation.summary}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={!swapValidation.valid}
                        onClick={() =>
                          onExecuteShiftSwap(
                            swapFromIdx,
                            swapToIdx,
                            swapWeekIdx,
                            swapDayKey,
                            swapReason
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>Confirmar Troca</span>
                      </button>
                    </div>

                    {swapValidation.errors.length > 0 && (
                      <ul className="list-disc pl-5 text-red-700 dark:text-red-300 space-y-0.5">
                        {swapValidation.errors.map((err, idx) => (
                          <li key={idx}>{err}</li>
                        ))}
                      </ul>
                    )}

                    {swapValidation.warnings.length > 0 && (
                      <ul className="list-disc pl-5 text-amber-700 dark:text-amber-300 space-y-0.5">
                        {swapValidation.warnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {shiftSwaps.length > 0 && (
                  <div className="overflow-x-auto pt-2">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      Histórico de Trocas Registradas
                    </div>
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <th className="py-2 px-3">Data / Sem.</th>
                          <th className="py-2 px-3">Troca Realizada</th>
                          <th className="py-2 px-3">Motivo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {shiftSwaps.map((sw) => (
                          <tr key={sw.id}>
                            <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">
                              Sem. {sw.weekIdx + 1} ·{' '}
                              {sw.dateIso ? formatDateBr(sw.dateIso) : sw.dayKey}
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                              {sw.fromEmployeeName} &harr; {sw.toEmployeeName}
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                              {sw.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Individual Signable PDF Export List */}
          <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                  Cartão Individual Assinável por Colaborador (PDF)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Gere a folha individual mensal com horários, feriados, férias e
                  campo de assinatura/ciência do colaborador.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {scale.employees.map((emp, idx) => {
                const row = calc.employeeRows[idx];
                const sampleCell = emp.weeks[0]?.mon;
                const sampleHours = sampleCell?.working
                  ? formatDuration(
                      analyzeShift(
                        sampleCell,
                        scale.breakMinutes,
                        scale.scaleModel
                      ).workedMins
                    )
                  : '-';
                return (
                  <div
                    key={emp.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {emp.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {emp.employeeCode || 'S/ Matrícula'} · {emp.role} ·{' '}
                        {row?.workedDaysInMonth ?? 0}d trab. ({sampleHours})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onExportIndividualPdf(idx)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-semibold border border-red-200 dark:border-red-900/60 bg-red-50/70 hover:bg-red-100 dark:bg-red-950/30 text-red-700 dark:text-red-300 shrink-0 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
