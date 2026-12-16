import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Copy,
  FileDown,
  FileSpreadsheet,
  FolderOpen,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LEGAL_STAGES, SCALE_MODELS } from '../constants/wfmRules';
import type { GeneratedScaleEntry, ScaleModelId } from '../types/wfm';
import { formatCurrency, formatDuration } from '../utils/wfmEngine';

interface GeneratedScalesViewProps {
  entries: GeneratedScaleEntry[];
  onOpenEntry: (entry: GeneratedScaleEntry) => void;
  onDuplicateEntry: (entry: GeneratedScaleEntry) => void;
  onExportCsvEntry: (entry: GeneratedScaleEntry) => void;
  onExportPdfEntry: (entry: GeneratedScaleEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onGenerateCurrent: () => void;
}

export const GeneratedScalesView: React.FC<GeneratedScalesViewProps> = ({
  entries,
  onOpenEntry,
  onDuplicateEntry,
  onExportCsvEntry,
  onExportPdfEntry,
  onDeleteEntry,
  onGenerateCurrent,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modelFilter, setModelFilter] = useState<'ALL' | ScaleModelId>('ALL');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (modelFilter !== 'ALL' && item.scaleModel !== modelFilter) return false;
      if (!q) return true;
      return (
        item.scaleName.toLowerCase().includes(q) ||
        (item.scaleUnit || '').toLowerCase().includes(q) ||
        item.shiftsSummary.toLowerCase().includes(q) ||
        item.scaleModel.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, modelFilter]);

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CalendarCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Histórico Persistido no Banco (IndexedDB)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {entries.length} escala(s) gerada(s)
            </span>
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Escalas Geradas
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Toda escala gerada pelo simulador ou pela montagem de turnos é salva
            automaticamente aqui. Você pode reabrir na grade, duplicar como nova
            versão ou exportar o CSV completo de 4 semanas.
          </p>
        </div>

        <button
          type="button"
          onClick={onGenerateCurrent}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Gerar e Salvar Escala Atual</span>
        </button>
      </section>

      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-bold text-sm text-slate-900 dark:text-white">
            Lista de Escalas Geradas ({filtered.length})
          </h2>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar escala, unidade ou turno..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 w-60"
              />
            </div>

            <select
              aria-label="Filtrar escalas geradas por modelo"
              value={modelFilter}
              onChange={(e) =>
                setModelFilter(e.target.value as 'ALL' | ScaleModelId)
              }
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">Todos os Modelos</option>
              {Object.values(SCALE_MODELS).map((m) => (
                <option key={m.id} value={m.id}>
                  Modelo {m.id}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {entries.length === 0
                ? 'Nenhuma escala gerada salva ainda.'
                : 'Nenhuma escala gerada encontrada com os filtros informados.'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Cadastre os funcionários e horários na aba{' '}
              <strong>Funcionários</strong> e clique em{' '}
              <strong>Gerar Escala</strong> para salvar automaticamente aqui.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Gerada em</th>
                  <th className="py-3 px-3">Escala &amp; Unidade</th>
                  <th className="py-3 px-3">Modelo / Etapa</th>
                  <th className="py-3 px-3">Equipe &amp; Turnos</th>
                  <th className="py-3 px-3 text-right">Cobertura</th>
                  <th className="py-3 px-3 text-right">Folha Total</th>
                  <th className="py-3 px-3 text-right">Auditoria</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
                {filtered.map((entry) => {
                  const stage = LEGAL_STAGES[entry.legalStage];
                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {new Date(entry.generatedAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {entry.scaleName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.scaleUnit || 'Unidade Geral'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {entry.scaleModel}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {stage?.shortLabel || entry.legalStage}
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-[240px]">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {entry.employeeCount} colaborador(es)
                        </div>
                        <div
                          className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate"
                          title={entry.shiftsSummary}
                        >
                          {entry.shiftsSummary}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {entry.coveragePercent}%
                        </span>{' '}
                        <span className="text-slate-400">
                          ({formatDuration(entry.coveredMinutes)})
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(entry.totalPayroll)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span
                          className={`font-semibold ${
                            entry.alertsCount === 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {entry.alertsCount === 0
                            ? 'Conforme'
                            : `${entry.alertsCount} alerta(s)`}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenEntry(entry)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white cursor-pointer"
                          >
                            <FolderOpen className="w-3 h-3" />
                            <span>Abrir Grade</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportPdfEntry(entry)}
                            title="Salvar escala estruturada em PDF"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold border border-red-200 dark:border-red-900/60 bg-red-50/70 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportCsvEntry(entry)}
                            title="Exportar CSV de 4 semanas"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateEntry(entry)}
                            title="Criar cópia editável desta escala"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry.id)}
                            title="Excluir de Escalas geradas"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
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
