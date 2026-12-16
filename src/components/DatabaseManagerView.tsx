import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Copy,
  Database,
  Download,
  FolderOpen,
  History,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { LEGAL_STAGES, SCALE_MODELS } from '../constants/wfmRules';
import type { AuditSnapshot, ScaleModelId, ScaleRecord } from '../types/wfm';
import { formatCurrency, formatDuration } from '../utils/wfmEngine';

interface DatabaseManagerViewProps {
  scales: ScaleRecord[];
  activeScaleId: string;
  snapshots: AuditSnapshot[];
  isIndexedDbActive: boolean;
  onSwitchScale: (scaleId: string) => void;
  onDuplicateScale: (scaleId: string) => void;
  onDeleteScale: (scaleId: string) => void;
  onCreateSnapshot: () => void;
  onRestoreSnapshot: (snapshot: AuditSnapshot) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export const DatabaseManagerView: React.FC<DatabaseManagerViewProps> = ({
  scales,
  activeScaleId,
  snapshots,
  isIndexedDbActive,
  onSwitchScale,
  onDuplicateScale,
  onDeleteScale,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onExportBackup,
  onImportBackup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modelFilter, setModelFilter] = useState<'ALL' | ScaleModelId>('ALL');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredScales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scales.filter((sc) => {
      if (modelFilter !== 'ALL' && sc.scaleModel !== modelFilter) return false;
      if (!q) return true;
      return (
        sc.scaleName.toLowerCase().includes(q) ||
        (sc.scaleUnit || '').toLowerCase().includes(q) ||
        sc.scaleModel.toLowerCase().includes(q)
      );
    });
  }, [scales, searchQuery, modelFilter]);

  return (
    <div className="space-y-6">
      {/* Database Header & Backup Controls */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              Motor de Persistência:{' '}
              {isIndexedDbActive
                ? 'IndexedDB (WFMProDatabase)'
                : 'Armazenamento Local Estruturado'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {scales.length} escala(s) · {snapshots.length} snapshot(s)
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Banco de Dados de Escalas &amp; Histórico de Auditorias
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gerencie todas as escalas salvas por unidade, registre snapshots de
            auditoria trabalhista e faça backup ou restauração completa em JSON.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onCreateSnapshot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Salvar Snapshot Atual</span>
          </button>

          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar Backup (.JSON)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportBackup(file);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Importar Backup</span>
          </button>
        </div>
      </section>

      {/* Saved Scales Table */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
            Escalas Registradas no Banco
          </h3>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar escala ou unidade..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 w-56"
              />
            </div>

            <select
              aria-label="Filtrar por modelo de escala"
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

        {filteredScales.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhuma escala encontrada com os filtros informados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Nome da Escala</th>
                  <th className="py-3 px-3">Unidade / Setor</th>
                  <th className="py-3 px-3">Modelo</th>
                  <th className="py-3 px-3">Etapa EC 141</th>
                  <th className="py-3 px-3 text-right">Equipe</th>
                  <th className="py-3 px-3 text-right">Atualização</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredScales.map((sc) => {
                  const isCurrent = sc.id === activeScaleId;
                  const stage = LEGAL_STAGES[sc.legalStage];
                  return (
                    <tr
                      key={sc.id}
                      className={
                        isCurrent
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/15'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                      }
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        <div>{sc.scaleName}</div>
                        {isCurrent && (
                          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                            Em edição agora
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {sc.scaleUnit || 'Geral'}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {sc.scaleModel}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {stage.shortLabel} ({stage.divisor}h)
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {sc.employees.length}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {new Date(sc.updatedAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={() => onSwitchScale(sc.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white cursor-pointer"
                            >
                              <FolderOpen className="w-3 h-3" />
                              <span>Abrir</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDuplicateScale(sc.id)}
                            title="Duplicar escala"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteScale(sc.id)}
                            title="Excluir escala"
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

      {/* Audit Snapshots History Table */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
              Histórico de Snapshots de Auditoria
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {snapshots.length} registro(s)
          </span>
        </div>

        {snapshots.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nenhum snapshot de auditoria gravado ainda. Salve um snapshot para
              comparar evolução de cobertura, folha e conformidade ao longo do
              tempo.
            </p>
            <button
              type="button"
              onClick={onCreateSnapshot}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Registrar Primeiro Snapshot</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Data / Hora</th>
                  <th className="py-3 px-3">Escala</th>
                  <th className="py-3 px-3">Modelo</th>
                  <th className="py-3 px-3 text-right">Cobertura</th>
                  <th className="py-3 px-3 text-right">Folha Total</th>
                  <th className="py-3 px-3 text-right">Conformidade</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
                {snapshots.map((snap) => (
                  <tr
                    key={snap.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {new Date(snap.createdAt).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {snap.scaleName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {snap.scaleUnit || 'Geral'} · {snap.employeeCount} colab.
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {snap.scaleModel}
                    </td>
                    <td className="py-3 px-3 text-right font-mono">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {snap.coveragePercent}%
                      </span>{' '}
                      <span className="text-slate-400">
                        ({formatDuration(snap.coveredMinutes)})
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {formatCurrency(snap.totalPayroll)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span
                        className={`font-semibold ${
                          snap.alertsCount === 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {snap.alertsCount === 0
                          ? 'Conforme'
                          : `${snap.alertsCount} alerta(s)`}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRestoreSnapshot(snap)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Restaurar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSnapshot(snap.id)}
                          title="Excluir snapshot"
                          className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
