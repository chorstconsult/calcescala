import React, { useMemo, useState } from 'react';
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

  // Absence form state
  const [absEmpId, setAbsEmpId] = useState(scale.employees[0]?.id || '');
  const [absType, setAbsType] = useState<AbsenceType>('vacation');
  const [absStart, setAbsStart] = useState(
    `${calInfo.year}-${String(calInfo.month).padStart(2, '0')}-05`
  );
  const [absEnd, setAbsEnd] = useState(
    `${calInfo.year}-${String(calInfo.month).padStart(2, '0')}-14`
  );
  const [absNotes, setAbsNotes] = useState('');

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
    const empId = absEmpId || scale.employees[0]?.id;
    if (!empId || !absStart || !absEnd) return;
    const finalEnd = absEnd < absStart ? absStart : absEnd;
    onAddAbsence({
      id: `abs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      employeeId: empId,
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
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
          </div>

          <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-bold text-sm text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              Registrar Férias, Atestado Médico ou Folga de Banco de Horas
            </h2>

            <form
              onSubmit={handleCreateAbsence}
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
              <div className="sm:col-span-3">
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
                <button
                  type="submit"
                  disabled={scale.employees.length === 0}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white cursor-pointer"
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
                          <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                            {formatDateBr(ab.startDate)} até{' '}
                            {formatDateBr(ab.endDate)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteAbsence(ab.id)}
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
                    <th className="py-2.5 px-3 text-right">Média Escalada (Sem. {scale.activeWeek + 1})</th>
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
