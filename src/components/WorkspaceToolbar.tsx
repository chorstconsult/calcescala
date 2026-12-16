import React from 'react';
import {
  Camera,
  Copy,
  FileDown,
  FileSpreadsheet,
  FolderKanban,
  Menu,
  Moon,
  Pencil,
  PlusCircle,
  Printer,
  Save,
  Sun,
  Trash2,
} from 'lucide-react';
import type { ScaleRecord } from '../types/wfm';

interface WorkspaceToolbarProps {
  scales: ScaleRecord[];
  activeScale: ScaleRecord;
  hasUnsavedChanges: boolean;
  onOpenMobileMenu: () => void;
  onSwitchScale: (scaleId: string) => void;
  onOpenNewModal: () => void;
  onSaveScale: () => void;
  onSaveSnapshot: () => void;
  onOpenEditModal: () => void;
  onOpenDeleteModal: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onCopyReport: () => void;
  onPrint: () => void;
  onToggleDarkMode: () => void;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  scales,
  activeScale,
  hasUnsavedChanges,
  onOpenMobileMenu,
  onSwitchScale,
  onOpenNewModal,
  onSaveScale,
  onSaveSnapshot,
  onOpenEditModal,
  onOpenDeleteModal,
  onExportCsv,
  onExportPdf,
  onCopyReport,
  onPrint,
  onToggleDarkMode,
}) => {
  const updatedLabel = activeScale.updatedAt
    ? new Date(activeScale.updatedAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'agora';

  return (
    <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 no-print">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Abrir menu lateral"
            className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <FolderKanban className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Escala ativa</span>
          </div>

          <select
            aria-label="Selecionar escala salva"
            value={activeScale.id}
            onChange={(e) => onSwitchScale(e.target.value)}
            className="rounded-lg bg-slate-50/90 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-semibold px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer max-w-[300px] truncate"
          >
            {scales.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {(sc.companyName || sc.scaleUnit || 'Empresa')} — {sc.scaleName} [{sc.scaleModel}] ({sc.employees.length} colab.)
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {activeScale.companyName || 'Empresa Matriz'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeScale.scaleUnit || 'Unidade Geral'}</span>
            <span aria-hidden="true">·</span>
            <span>Atualizado {updatedLabel}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                hasUnsavedChanges
                  ? 'font-semibold text-amber-700 dark:text-amber-400'
                  : 'font-semibold text-emerald-700 dark:text-emerald-400'
              }
            >
              {hasUnsavedChanges ? 'Alterações pendentes' : 'Salvo no banco'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenNewModal}
            className="wfm-btn-gradient inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Nova</span>
          </button>

          <button
            type="button"
            onClick={onSaveScale}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-slate-900 to-slate-800 hover:from-slate-800 hover:to-slate-700 dark:from-blue-600 dark:to-cyan-600 dark:hover:from-blue-500 dark:hover:to-cyan-500 text-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Salvar</span>
          </button>

          <button
            type="button"
            onClick={onSaveSnapshot}
            title="Registrar snapshot de auditoria no histórico do banco de dados"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Snapshot</span>
          </button>

          <button
            type="button"
            onClick={onOpenEditModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Editar</span>
          </button>

          <button
            type="button"
            onClick={onOpenDeleteModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-red-50 dark:bg-slate-800 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Excluir</span>
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />

          <button
            type="button"
            onClick={onExportPdf}
            title="Baixar escala estruturada em PDF"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-300 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={onCopyReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Parecer</span>
          </button>

          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Alternar tema claro e escuro"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeScale.darkMode ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-slate-600" />
            )}
            <span>{activeScale.darkMode ? 'Claro' : 'Escuro'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
