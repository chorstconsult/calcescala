import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Clock,
  FileDown,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CONTRACT_TYPE_META,
  DAYS,
  LEGAL_STAGES,
  SCALE_MODELS,
} from '../constants/wfmRules';
import type { ContractType, DayKey, ScaleRecord } from '../types/wfm';
import {
  analyzeShift,
  formatCurrency,
  formatDuration,
  getConfiguredBreakMinutes,
  minutesToTime,
  timeToMinutes,
} from '../utils/wfmEngine';

interface TeamRosterViewProps {
  scale: ScaleRecord;
  scales: ScaleRecord[];
  onSwitchScale: (scaleId: string) => void;
  onOpenRegisterCompany: () => void;
  onAddEmployees: (params: {
    name: string;
    role: string;
    salary: number;
    start: string;
    end: string;
    count: number;
    art386: boolean;
    employeeCode?: string;
    admissionDate?: string;
    contractType?: ContractType;
    preferredRestDay?: DayKey | 'none';
    restrictNightShift?: boolean;
  }) => void;
  onUpdateEmployeeField: (
    empIdx: number,
    field:
      | 'name'
      | 'role'
      | 'salary'
      | 'art386'
      | 'employeeCode'
      | 'admissionDate'
      | 'contractType'
      | 'preferredRestDay'
      | 'restrictNightShift',
    value: string | number | boolean
  ) => void;
  onUpdateEmployeeShiftConfig: (
    empIdx: number,
    updates: {
      shiftMode?: 'auto' | 'fixed';
      shiftStart?: string;
      shiftEnd?: string;
      shiftLabel?: string;
    }
  ) => void;
  onApplyShiftToAll: (start: string, end: string) => void;
  onRemoveEmployee: (empIdx: number) => void;
  onClearEmployees: () => void;
  onOpenBatchModal: () => void;
  onGenerateAndViewMatrix: () => void;
  onExportIndividualPdf: (empIdx: number) => void;
}

export const TeamRosterView: React.FC<TeamRosterViewProps> = ({
  scale,
  scales,
  onSwitchScale,
  onOpenRegisterCompany,
  onAddEmployees,
  onUpdateEmployeeField,
  onUpdateEmployeeShiftConfig,
  onApplyShiftToAll,
  onRemoveEmployee,
  onClearEmployees,
  onOpenBatchModal,
  onGenerateAndViewMatrix,
  onExportIndividualPdf,
}) => {
  const stage = LEGAL_STAGES[scale.legalStage];
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];
  const defaultBreak = getConfiguredBreakMinutes(
    scale.breakMinutes,
    scale.scaleModel,
    stage.dailyLimitMinutes + 60
  );
  const defaultEnd = minutesToTime(
    timeToMinutes('08:00') + stage.dailyLimitMinutes + defaultBreak
  );

  const [name, setName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [admissionDate, setAdmissionDate] = useState('2025-03-01');
  const [role, setRole] = useState('Operacional');
  const [contractType, setContractType] = useState<ContractType>('clt');
  const [preferredRestDay, setPreferredRestDay] = useState<DayKey | 'none'>('none');
  const [restrictNightShift, setRestrictNightShift] = useState(false);
  const [salaryStr, setSalaryStr] = useState(
    String(scale.defaultSalary || 2200)
  );
  const [start, setStart] = useState('08:00');
  const [end, setEnd] = useState(defaultEnd);
  const [countStr, setCountStr] = useState('1');
  const [art386, setArt386] = useState(false);

  const [bulkStart, setBulkStart] = useState('08:00');
  const [bulkEnd, setBulkEnd] = useState(defaultEnd);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setSalaryStr(String(scale.defaultSalary || 2200));
  }, [scale.id, scale.defaultSalary]);

  useEffect(() => {
    setBulkEnd(defaultEnd);
    setEnd(
      (contractType === 'intern' || contractType === 'apprentice') &&
        start === '08:00'
        ? '14:15'
        : defaultEnd
    );
  }, [scale.id, defaultEnd, contractType, start]);

  const previewDuration = useMemo(
    () =>
      analyzeShift(
        { working: true, start, end },
        scale.breakMinutes,
        scale.scaleModel
      ).workedMins,
    [start, end, scale.breakMinutes, scale.scaleModel]
  );

  const totalBasePayroll = useMemo(
    () =>
      scale.employees.reduce(
        (acc, e) => acc + Math.max(0, Number(e.salary) || 0),
        0
      ),
    [scale.employees]
  );

  const fixedCount = useMemo(
    () =>
      scale.employees.filter(
        (e) => e.shiftMode === 'fixed' && e.shiftStart && e.shiftEnd
      ).length,
    [scale.employees]
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scale.employees
      .map((emp, idx) => ({ emp, idx }))
      .filter(({ emp }) => {
        if (!q) return true;
        return (
          emp.name.toLowerCase().includes(q) ||
          emp.role.toLowerCase().includes(q) ||
          (emp.employeeCode || '').toLowerCase().includes(q) ||
          (emp.shiftLabel || '').toLowerCase().includes(q)
        );
      });
  }, [scale.employees, searchQuery]);

  const handleContractChangeInForm = (ct: ContractType) => {
    setContractType(ct);
    if (ct === 'intern' || ct === 'apprentice') {
      setRestrictNightShift(true);
      if (start === '08:00') {
        setEnd('14:15');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Math.min(100, parseInt(countStr, 10) || 1));
    const sal = Math.max(0, parseFloat(salaryStr) || scale.defaultSalary || 2200);
    onAddEmployees({
      name: name.trim(),
      role: role.trim() || 'Operacional',
      salary: sal,
      start: start || '08:00',
      end: end || defaultEnd,
      count: qty,
      art386,
      employeeCode: employeeCode.trim() || undefined,
      admissionDate: admissionDate || undefined,
      contractType,
      preferredRestDay,
      restrictNightShift,
    });
    setName('');
    setEmployeeCode('');
    setCountStr('1');
  };

  return (
    <div className="space-y-5">
      {/* Company & Scale Target Context Bar */}
      <section className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
            <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Empresa / Escala de destino:</span>
          </div>
          <select
            aria-label="Selecionar empresa e escala para cadastrar funcionários"
            value={scale.id}
            onChange={(e) => onSwitchScale(e.target.value)}
            className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-semibold px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer max-w-[340px] truncate"
          >
            {scales.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {(sc.companyName || sc.scaleUnit || 'Empresa Matriz')} — {sc.scaleName} ({sc.employees.length} colab.)
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenRegisterCompany}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>+ Cadastrar Nova Empresa</span>
        </button>
      </section>

      {/* Header Card */}
      <section className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1 flex-wrap">
            <span>Passo 1: Empresa ({scale.companyName || scale.scaleUnit || 'Empresa Matriz'})</span>
            <span aria-hidden="true">&rarr;</span>
            <span>Passo 2: Ficha Trabalhista &amp; Horários</span>
            <span aria-hidden="true">&rarr;</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Passo 3: Gerar Escala ({model.id})
            </span>
          </div>
          <h1 className="font-bold text-slate-900 dark:text-white text-base sm:text-lg">
            Cadastro de Funcionários &amp; Contratos — {scale.companyName || scale.scaleUnit || 'Empresa Matriz'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Defina matrícula, tipo de contrato (CLT, Estágio 6h, Aprendiz ou
            Parcial), restrição noturna, folga preferencial e turno. Depois
            clique em <strong>Gerar Escala</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBatchModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition-colors cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Montar Turnos / Lote</span>
          </button>

          <button
            type="button"
            disabled={scale.employees.length === 0}
            onClick={onGenerateAndViewMatrix}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Gerar Escala ({scale.employees.length} colab.)
            </span>
          </button>
        </div>
      </section>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Funcionários Cadastrados
          </div>
          <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
            {scale.employees.length}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Com Horário Definido / Automático
          </div>
          <div className="text-xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {fixedCount}{' '}
            <span className="text-xs font-sans font-normal text-slate-400">
              fixos · {scale.employees.length - fixedCount} automáticos
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Folha Base Cadastrada
          </div>
          <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
            {formatCurrency(totalBasePayroll)}
          </div>
        </div>
      </div>

      {/* Add Employee Form */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-emerald-600" />
            <span>Adicionar Funcionário (Ficha Trabalhista + Horário)</span>
          </h2>
          <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
            Jornada líquida: {formatDuration(previewDuration)}/dia
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Matrícula (opcional)
              </label>
              <input
                type="text"
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                placeholder="Ex.: MAT-015"
                className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nome do Funcionário (ou prefixo)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Maria Silva (ou deixe vazio)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Cargo / Função
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Operacional"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Salário Base (R$)
              </label>
              <input
                type="number"
                min={0}
                step={50}
                value={salaryStr}
                onChange={(e) => setSalaryStr(e.target.value)}
                className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Entrada
              </label>
              <input
                type="time"
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Saída
              </label>
              <input
                type="time"
                required
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Qtd.
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={countStr}
                onChange={(e) => setCountStr(e.target.value)}
                className="w-full font-mono font-bold text-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center pt-1">
            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data de Admissão
              </label>
              <input
                type="date"
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                title="Base para cálculo de férias CLT (período aquisitivo e concessivo)"
                className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-slate-900 dark:text-white cursor-pointer"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tipo de Contrato
              </label>
              <select
                value={contractType}
                onChange={(e) =>
                  handleContractChangeInForm(e.target.value as ContractType)
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white cursor-pointer"
              >
                {Object.values(CONTRACT_TYPE_META).map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Folga Preferencial
              </label>
              <select
                value={preferredRestDay}
                onChange={(e) =>
                  setPreferredRestDay(e.target.value as DayKey | 'none')
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white cursor-pointer"
              >
                <option value="none">Rotativa (Auto)</option>
                {DAYS.filter((d) => d.key !== 'sun').map((d) => (
                  <option key={d.key} value={d.key}>
                    Preferir {d.short}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 flex items-center gap-4 pt-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={art386}
                  onChange={(e) => setArt386(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Art. 386 (1/2 Dom.)
                </span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={restrictNightShift}
                  onChange={(e) => setRestrictNightShift(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Vedar Noturno
                </span>
              </label>
            </div>

            <div className="lg:col-span-2 flex justify-end pt-3">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 text-white whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cadastrar</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Roster Table */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar matrícula, nome ou cargo..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {scale.employees.length > 0 && (
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-600 dark:text-slate-300 font-medium hidden sm:inline">
                  Horário em todos:
                </span>
                <input
                  type="time"
                  value={bulkStart}
                  onChange={(e) => setBulkStart(e.target.value)}
                  className="font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-0.5 text-xs"
                />
                <span className="text-slate-400">–</span>
                <input
                  type="time"
                  value={bulkEnd}
                  onChange={(e) => setBulkEnd(e.target.value)}
                  className="font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-0.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onApplyShiftToAll(bulkStart, bulkEnd)}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                >
                  Aplicar
                </button>
              </div>
            )}
          </div>

          {scale.employees.length > 0 && (
            <button
              type="button"
              onClick={onClearEmployees}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70 cursor-pointer self-start md:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar Lista</span>
            </button>
          )}
        </div>

        {scale.employees.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Nenhum funcionário cadastrado nesta escala ainda.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Use o formulário acima para cadastrar colaboradores com ficha
              trabalhista, entrada e saída, ou clique em{' '}
              <strong>Montar Turnos / Lote</strong>.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1180px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 w-24">Matrícula</th>
                  <th className="py-2.5 px-3">Nome</th>
                  <th className="py-2.5 px-3 w-32">Admissão</th>
                  <th className="py-2.5 px-3">Cargo</th>
                  <th className="py-2.5 px-3 w-28">Contrato</th>
                  <th className="py-2.5 px-3 w-28">Salário (R$)</th>
                  <th className="py-2.5 px-3 w-32">Regra Horário</th>
                  <th className="py-2.5 px-2 w-24">Entrada</th>
                  <th className="py-2.5 px-2 w-24">Saída</th>
                  <th className="py-2.5 px-2 text-right w-20">Dia Líq.</th>
                  <th className="py-2.5 px-2 w-28">Folga Pref.</th>
                  <th className="py-2.5 px-2 text-center w-16" title="Vedar turno noturno 22h-05h">
                    S/ Not.
                  </th>
                  <th className="py-2.5 px-2 text-center w-16">Art. 386</th>
                  <th className="py-2.5 px-3 text-right w-24">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredEmployees.map(({ emp, idx }) => {
                  const effStart = emp.shiftStart || '08:00';
                  const effEnd = emp.shiftEnd || defaultEnd;
                  const isFixed = emp.shiftMode === 'fixed';
                  const dayWorked = isFixed
                    ? analyzeShift(
                        { working: true, start: effStart, end: effEnd },
                        scale.breakMinutes,
                        scale.scaleModel
                      ).workedMins
                    : stage.dailyLimitMinutes;

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={emp.employeeCode ?? ''}
                          placeholder={`MAT-${String(idx + 1).padStart(3, '0')}`}
                          onChange={(e) =>
                            onUpdateEmployeeField(
                              idx,
                              'employeeCode',
                              e.target.value
                            )
                          }
                          className="w-20 font-mono text-[11px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded px-1.5 py-1"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={emp.name}
                          onChange={(e) =>
                            onUpdateEmployeeField(idx, 'name', e.target.value)
                          }
                          className="w-full font-semibold text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-slate-300 focus:border-emerald-500 focus:outline-none py-0.5"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="date"
                          aria-label={`Data de admissão de ${emp.name}`}
                          value={emp.admissionDate || ''}
                          onChange={(e) =>
                            onUpdateEmployeeField(
                              idx,
                              'admissionDate',
                              e.target.value
                            )
                          }
                          className="w-full font-mono text-[11px] text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded px-1.5 py-1"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={emp.role}
                          onChange={(e) =>
                            onUpdateEmployeeField(idx, 'role', e.target.value)
                          }
                          className="w-full text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded px-2 py-1 border border-transparent focus:border-emerald-500 focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={emp.contractType || 'clt'}
                          onChange={(e) =>
                            onUpdateEmployeeField(
                              idx,
                              'contractType',
                              e.target.value as ContractType
                            )
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-100"
                        >
                          {Object.values(CONTRACT_TYPE_META).map((ct) => (
                            <option key={ct.id} value={ct.id}>
                              {ct.shortLabel}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={emp.salary}
                          onChange={(e) =>
                            onUpdateEmployeeField(
                              idx,
                              'salary',
                              Math.max(0, parseFloat(e.target.value) || 0)
                            )
                          }
                          className="w-24 font-mono font-semibold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 rounded px-2 py-1 tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={isFixed ? 'fixed' : 'auto'}
                          onChange={(e) =>
                            onUpdateEmployeeShiftConfig(idx, {
                              shiftMode: e.target.value as 'auto' | 'fixed',
                              shiftStart: effStart,
                              shiftEnd: effEnd,
                            })
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-100"
                        >
                          <option value="fixed">Fixo</option>
                          <option value="auto">Automático</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="time"
                          disabled={!isFixed}
                          value={effStart}
                          onChange={(e) =>
                            onUpdateEmployeeShiftConfig(idx, {
                              shiftMode: 'fixed',
                              shiftStart: e.target.value,
                              shiftEnd: effEnd,
                            })
                          }
                          className="w-full font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-slate-900 dark:text-white disabled:opacity-40 tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="time"
                          disabled={!isFixed}
                          value={effEnd}
                          onChange={(e) =>
                            onUpdateEmployeeShiftConfig(idx, {
                              shiftMode: 'fixed',
                              shiftStart: effStart,
                              shiftEnd: e.target.value,
                            })
                          }
                          className="w-full font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-slate-900 dark:text-white disabled:opacity-40 tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatDuration(dayWorked)}
                      </td>
                      <td className="py-2.5 px-2">
                        <select
                          value={emp.preferredRestDay || 'none'}
                          onChange={(e) =>
                            onUpdateEmployeeField(
                              idx,
                              'preferredRestDay',
                              e.target.value
                            )
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-[11px]"
                        >
                          <option value="none">Livre</option>
                          {DAYS.filter((d) => d.key !== 'sun').map((d) => (
                            <option key={d.key} value={d.key}>
                              {d.short}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(emp.restrictNightShift)}
                          onChange={(e) =>
                            onUpdateEmployeeField(
                              idx,
                              'restrictNightShift',
                              e.target.checked
                            )
                          }
                          className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={emp.art386}
                          onChange={(e) =>
                            onUpdateEmployeeField(
                              idx,
                              'art386',
                              e.target.checked
                            )
                          }
                          className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onExportIndividualPdf(idx)}
                            title={`Gerar PDF individual assinável de ${emp.name}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border border-red-200 dark:border-red-900/60 bg-red-50/70 hover:bg-red-100 dark:bg-red-950/30 text-red-700 dark:text-red-300 cursor-pointer"
                          >
                            <FileDown className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveEmployee(idx)}
                            title={`Remover ${emp.name}`}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
  );
};
