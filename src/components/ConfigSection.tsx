import React from 'react';
import { Minus, Plus, Users } from 'lucide-react';
import { DAYS, LEGAL_STAGES, SCALE_MODELS } from '../constants/wfmRules';
import type {
  ActivityType,
  LegalStageId,
  OperationDay,
  ScaleModelId,
  ScaleRecord,
} from '../types/wfm';
import { formatDuration, getOperationWindowMinutes } from '../utils/wfmEngine';

interface ConfigSectionProps {
  scale: ScaleRecord;
  onSelectModel: (model: ScaleModelId) => void;
  onSelectLegalStage: (stage: LegalStageId) => void;
  onChangeActivityType: (activity: ActivityType) => void;
  onChangeBreakMinutes: (breakPref: string) => void;
  onChangeFinancial: (defaultSalary: number, chargesPercent: number) => void;
  onApplyDefaultSalaryToAll: () => void;
  onUpdateOperationDay: (
    idx: number,
    field: keyof OperationDay,
    value: boolean | string | number
  ) => void;
  onApplyPreset: (
    preset: 'regime_8x5' | 'regime_24x7' | 'mon_sat' | 'night_ops'
  ) => void;
  onSetEmployeeCount: (count: number) => void;
  onOpenBatchModal: () => void;
  onOpenTeamTab: () => void;
}

export const ConfigSection: React.FC<ConfigSectionProps> = ({
  scale,
  onSelectModel,
  onSelectLegalStage,
  onChangeActivityType,
  onChangeBreakMinutes,
  onChangeFinancial,
  onApplyDefaultSalaryToAll,
  onUpdateOperationDay,
  onApplyPreset,
  onSetEmployeeCount,
  onOpenBatchModal,
  onOpenTeamTab,
}) => {
  const model = SCALE_MODELS[scale.scaleModel] || SCALE_MODELS['5x2'];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch no-print">
      {/* Left Card: Scale Model, EC 141 Stage & Financial Parameters */}
      <section className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between space-y-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
              01. Escala Individual, Legal &amp; Encargos
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              EC 141/2026
            </span>
          </div>

          {/* Individual Scale Model Selector */}
          <div className="space-y-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="scale-model-select"
                className="text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Modelo de Escala Individual
              </label>
              <span
                className={`text-xs font-semibold ${
                  model.extinctRule
                    ? 'text-red-600 dark:text-red-400'
                    : model.requiresACT
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {model.tag}
              </span>
            </div>
            <select
              id="scale-model-select"
              value={scale.scaleModel}
              onChange={(e) => onSelectModel(e.target.value as ScaleModelId)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              {Object.values(SCALE_MODELS).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {model.helper}
            </p>
          </div>

          {/* EC 141/2026 Stage Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Fase da Transição (EC 141/2026)
            </div>

            {(['stage1_standard', 'stage1_conservative', 'stage2'] as LegalStageId[]).map(
              (stageId) => {
                const st = LEGAL_STAGES[stageId];
                const isSelected = scale.legalStage === stageId;
                return (
                  <button
                    key={stageId}
                    type="button"
                    onClick={() => onSelectLegalStage(stageId)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-slate-900 dark:border-emerald-400 bg-slate-50 dark:bg-slate-800'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white">
                        {st.name}
                      </span>
                      <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                        {st.metaText}
                      </span>
                    </div>
                  </button>
                );
              }
            )}
          </div>

          {/* Sector & Break */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor="activity-type-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Setor / Revezamento Domingo
              </label>
              <select
                id="activity-type-select"
                value={scale.activityType}
                onChange={(e) =>
                  onChangeActivityType(e.target.value as ActivityType)
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="commerce">
                  Comércio (Folga Dom 1 a cada 3 sem.)
                </option>
                <option value="general">
                  Demais Setores (Folga Dom 1 a cada 4 sem.)
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="break-minutes-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Intervalo Intrajornada
              </label>
              <select
                id="break-minutes-select"
                value={scale.breakMinutes}
                onChange={(e) => onChangeBreakMinutes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="auto">
                  Automático p/ Duração (≤4h: 0m | 4–6h: 15m | &gt;6h: 60m)
                </option>
                <option value="0">0h00 (0 min — Jornada ≤ 4h ou 12x36)</option>
                <option value="15">0h15 (15 min — Jornada &gt;4h até 6h)</option>
                <option value="30">0h30 (30 min — Redução ACT/CCT)</option>
                <option value="45">0h45 (45 min — ACT/CCT)</option>
                <option value="60">1h00 (60 min — Padrão &gt; 6h)</option>
                <option value="90">1h30 (90 min)</option>
                <option value="120">2h00 (120 min)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Financial Config */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="default-salary-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Salário Base Padrão (R$)
              </label>
              <input
                id="default-salary-input"
                type="number"
                min={500}
                step={50}
                value={scale.defaultSalary}
                onChange={(e) =>
                  onChangeFinancial(
                    Math.max(0, parseFloat(e.target.value) || 0),
                    scale.chargesPercent
                  )
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="charges-percent-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Encargos &amp; Provisões (%)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="charges-percent-input"
                  type="number"
                  min={0}
                  max={150}
                  step={1}
                  value={scale.chargesPercent}
                  onChange={(e) =>
                    onChangeFinancial(
                      scale.defaultSalary,
                      Math.max(0, parseFloat(e.target.value) || 0)
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => onChangeFinancial(scale.defaultSalary, 35)}
                  title="Simples Nacional (~35%)"
                  className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                >
                  35%
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFinancial(scale.defaultSalary, 68)}
                  title="Padrão CLT (~68%)"
                  className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                >
                  68%
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onApplyDefaultSalaryToAll}
            className="w-full py-2 px-4 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
          >
            Aplicar Salário Base Padrão a Todos os Colaboradores
          </button>
        </div>
      </section>

      {/* Right Card: Operation Regimes & Demand Table */}
      <section className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between space-y-5">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
              02. Regime de Operação (8x5, 24x7) &amp; Demanda
            </h2>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onApplyPreset('regime_8x5')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Regime 8x5
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('regime_24x7')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Regime 24x7
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('mon_sat')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Seg–Sáb
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('night_ops')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Noturno
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-2">Dia</th>
                  <th className="py-2 px-2 text-center">Operação</th>
                  <th className="py-2 px-2">Abertura</th>
                  <th className="py-2 px-2">Fechamento</th>
                  <th className="py-2 px-2 text-right">Janela</th>
                  <th className="py-2 pl-2 text-right">Pessoas/Hora</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                {DAYS.map((d, idx) => {
                  const op = scale.operation[idx];
                  const winMins = getOperationWindowMinutes(op);
                  return (
                    <tr
                      key={d.key}
                      className={
                        op?.active
                          ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          : 'opacity-50 bg-slate-50/60 dark:bg-slate-800/20'
                      }
                    >
                      <td className="py-2 pr-2 font-semibold text-slate-900 dark:text-slate-100">
                        <span className="sm:hidden">{d.short}</span>
                        <span className="hidden sm:inline">{d.label}</span>
                      </td>
                      <td className="py-2 px-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Operação ativa em ${d.label}`}
                          checked={Boolean(op?.active)}
                          onChange={(e) =>
                            onUpdateOperationDay(idx, 'active', e.target.checked)
                          }
                          className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="time"
                          aria-label={`Abertura ${d.label}`}
                          value={op?.open || '08:00'}
                          disabled={!op?.active}
                          onChange={(e) =>
                            onUpdateOperationDay(idx, 'open', e.target.value)
                          }
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 disabled:opacity-50"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="time"
                          aria-label={`Fechamento ${d.label}`}
                          value={op?.close || '20:00'}
                          disabled={!op?.active}
                          onChange={(e) =>
                            onUpdateOperationDay(idx, 'close', e.target.value)
                          }
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 disabled:opacity-50"
                        />
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {op?.active ? formatDuration(winMins) : 'Fechado'}
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <input
                          type="number"
                          min={1}
                          max={30}
                          aria-label={`Pessoas por hora em ${d.label}`}
                          value={op?.minStaff ?? 1}
                          disabled={!op?.active}
                          onChange={(e) =>
                            onUpdateOperationDay(
                              idx,
                              'minStaff',
                              Math.max(1, parseInt(e.target.value, 10) || 1)
                            )
                          }
                          className="w-14 text-right rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums disabled:opacity-50"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Team Size Control (separated with hairline divider, no nested card) */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">
              Quadro de Colaboradores na Escala
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Ajuste o headcount para simular cobertura e folha salarial.
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenTeamTab}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Cadastrar Equipe</span>
            </button>
            <button
              type="button"
              onClick={onOpenBatchModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Montar Turnos / Lote</span>
            </button>
            <button
              type="button"
              aria-label="Remover colaborador"
              onClick={() => onSetEmployeeCount(scale.employees.length - 1)}
              className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <input
              type="number"
              min={1}
              max={100}
              aria-label="Quantidade de colaboradores"
              value={scale.employees.length}
              onChange={(e) =>
                onSetEmployeeCount(parseInt(e.target.value, 10) || 1)
              }
              className="w-16 text-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 py-1.5 font-mono font-bold text-sm text-slate-900 dark:text-white tabular-nums"
            />
            <button
              type="button"
              aria-label="Adicionar colaborador"
              onClick={() => onSetEmployeeCount(scale.employees.length + 1)}
              className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
