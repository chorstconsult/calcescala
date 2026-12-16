import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Users, X } from 'lucide-react';
import { LEGAL_STAGES } from '../constants/wfmRules';
import type { ScaleRecord, ShiftBatchGroup } from '../types/wfm';
import {
  analyzeShift,
  formatDuration,
  getConfiguredBreakMinutes,
  minutesToTime,
  timeToMinutes,
} from '../utils/wfmEngine';

interface BatchTeamModalProps {
  open: boolean;
  scale: ScaleRecord;
  onClose: () => void;
  onApplyBatch: (groups: ShiftBatchGroup[], replaceExisting: boolean) => void;
}

export const BatchTeamModal: React.FC<BatchTeamModalProps> = ({
  open,
  scale,
  onClose,
  onApplyBatch,
}) => {
  const [groups, setGroups] = useState<ShiftBatchGroup[]>([]);
  const [replaceExisting, setReplaceExisting] = useState(true);

  const stage = LEGAL_STAGES[scale.legalStage];
  const defaultBreak = getConfiguredBreakMinutes(
    scale.breakMinutes,
    scale.scaleModel,
    stage.dailyLimitMinutes + 60
  );
  const defaultEndMorning = minutesToTime(
    timeToMinutes('08:00') + stage.dailyLimitMinutes + defaultBreak
  );
  const defaultEndAfternoon = minutesToTime(
    timeToMinutes('11:00') + stage.dailyLimitMinutes + defaultBreak
  );

  useEffect(() => {
    if (!open) return;
    setReplaceExisting(true);
    setGroups([
      {
        id: 'grp_1',
        label: 'Turno 1 (Manhã)',
        count: 10,
        role: 'Operacional',
        salary: scale.defaultSalary || 2200,
        start: '08:00',
        end: defaultEndMorning,
        art386: false,
      },
      {
        id: 'grp_2',
        label: 'Turno 2 (Tarde)',
        count: 10,
        role: 'Operacional',
        salary: scale.defaultSalary || 2200,
        start: '11:00',
        end: defaultEndAfternoon,
        art386: false,
      },
    ]);
  }, [open, scale.defaultSalary, defaultEndMorning, defaultEndAfternoon]);

  if (!open) return null;

  const totalCount = groups.reduce(
    (sum, g) => sum + Math.max(0, Number(g.count) || 0),
    0
  );

  const applyQuickPreset = (mode: 'single_20' | 'split_10_10' | 'three_shifts') => {
    const sal = scale.defaultSalary || 2200;
    if (mode === 'single_20') {
      setGroups([
        {
          id: 'grp_single',
          label: 'Turno Único',
          count: 20,
          role: 'Operacional',
          salary: sal,
          start: '08:00',
          end: defaultEndMorning,
          art386: false,
        },
      ]);
    } else if (mode === 'split_10_10') {
      setGroups([
        {
          id: 'grp_1',
          label: 'Turno 1 (Manhã)',
          count: 10,
          role: 'Operacional',
          salary: sal,
          start: '08:00',
          end: defaultEndMorning,
          art386: false,
        },
        {
          id: 'grp_2',
          label: 'Turno 2 (Tarde)',
          count: 10,
          role: 'Operacional',
          salary: sal,
          start: '11:00',
          end: defaultEndAfternoon,
          art386: false,
        },
      ]);
    } else {
      setGroups([
        {
          id: 'grp_m',
          label: 'Turno Manhã',
          count: 7,
          role: 'Operacional',
          salary: sal,
          start: '06:00',
          end: minutesToTime(360 + stage.dailyLimitMinutes + defaultBreak),
          art386: false,
        },
        {
          id: 'grp_t',
          label: 'Turno Tarde',
          count: 7,
          role: 'Operacional',
          salary: sal,
          start: '14:00',
          end: minutesToTime(840 + stage.dailyLimitMinutes + defaultBreak),
          art386: false,
        },
        {
          id: 'grp_n',
          label: 'Turno Noite',
          count: 6,
          role: 'Operacional',
          salary: sal,
          start: '22:00',
          end: minutesToTime(1320 + stage.dailyLimitMinutes + defaultBreak),
          art386: false,
        },
      ]);
    }
  };

  const updateGroup = (
    idx: number,
    field: keyof ShiftBatchGroup,
    value: string | number | boolean
  ) => {
    setGroups((prev) =>
      prev.map((g, i) => (i === idx ? { ...g, [field]: value } : g))
    );
  };

  const addGroup = () => {
    setGroups((prev) => [
      ...prev,
      {
        id: `grp_${Date.now()}_${prev.length}`,
        label: `Turno ${prev.length + 1}`,
        count: 5,
        role: 'Operacional',
        salary: scale.defaultSalary || 2200,
        start: '08:00',
        end: defaultEndMorning,
        art386: false,
      },
    ]);
  };

  const removeGroup = (idx: number) => {
    setGroups((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 no-print">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              <span>Montar Equipe &amp; Turnos em Lote</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Defina quantos colaboradores trabalham em cada horário (ex.: 20 no
              mesmo turno ou 10 no turno A + 10 no turno B).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Quick Presets */}
          <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Modelos rápidos:
              </span>
              <button
                type="button"
                onClick={() => applyQuickPreset('single_20')}
                className="px-3 py-1.5 rounded-lg font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                20 no mesmo horário
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('split_10_10')}
                className="px-3 py-1.5 rounded-lg font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-200 cursor-pointer"
              >
                10 + 10 (2 Turnos)
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('three_shifts')}
                className="px-3 py-1.5 rounded-lg font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                3 Turnos (24h)
              </button>
            </div>

            <button
              type="button"
              onClick={addGroup}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Turno</span>
            </button>
          </div>

          {/* Shift Groups List */}
          <div className="space-y-3">
            {groups.map((grp, idx) => {
              const info = analyzeShift(
                { working: true, start: grp.start, end: grp.end },
                scale.breakMinutes,
                scale.scaleModel
              );
              return (
                <div
                  key={grp.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className="font-mono font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={grp.label}
                        onChange={(e) =>
                          updateGroup(idx, 'label', e.target.value)
                        }
                        placeholder="Nome do turno (ex.: Manhã)"
                        className="font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md px-2.5 py-1.5 w-full max-w-[220px]"
                      />
                      <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold whitespace-nowrap">
                        {formatDuration(info.workedMins)}/dia líq.
                      </span>
                    </div>

                    {groups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeGroup(idx)}
                        title="Remover turno"
                        className="p-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Qtd. Pessoas
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={grp.count === 0 ? '' : grp.count}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            updateGroup(idx, 'count', 0);
                            return;
                          }
                          const parsed = parseInt(raw, 10);
                          if (!Number.isNaN(parsed)) {
                            updateGroup(idx, 'count', Math.min(100, Math.max(0, parsed)));
                          }
                        }}
                        onBlur={() => {
                          if (!grp.count || grp.count < 1) {
                            updateGroup(idx, 'count', 1);
                          }
                        }}
                        className="w-full font-mono font-bold rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Entrada
                      </label>
                      <input
                        type="time"
                        value={grp.start}
                        onChange={(e) =>
                          updateGroup(idx, 'start', e.target.value)
                        }
                        className="w-full font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Saída
                      </label>
                      <input
                        type="time"
                        value={grp.end}
                        onChange={(e) =>
                          updateGroup(idx, 'end', e.target.value)
                        }
                        className="w-full font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Cargo
                      </label>
                      <input
                        type="text"
                        value={grp.role}
                        onChange={(e) =>
                          updateGroup(idx, 'role', e.target.value)
                        }
                        className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Salário (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={50}
                        value={grp.salary}
                        onChange={(e) =>
                          updateGroup(
                            idx,
                            'salary',
                            Math.max(0, parseFloat(e.target.value) || 0)
                          )
                        }
                        className="w-full font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>

                    <label className="flex items-center gap-1.5 py-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={grp.art386}
                        onChange={(e) =>
                          updateGroup(idx, 'art386', e.target.checked)
                        }
                        className="w-4 h-4 rounded accent-emerald-600"
                      />
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        Art. 386 (1/2)
                      </span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-600"
              />
              <span>
                Substituir quadro atual (desmarque para apenas adicionar à equipe
                existente)
              </span>
            </label>

            <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
              Total neste lote: {totalCount} colaborador(es)
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={totalCount === 0}
            onClick={() => onApplyBatch(groups, replaceExisting)}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer"
          >
            Aplicar ({totalCount} colab.) e Gerar Escala
          </button>
        </div>
      </div>
    </div>
  );
};
