import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { LEGAL_STAGES } from '../constants/wfmRules';
import type { ScaleCalculationResult, ScaleRecord } from '../types/wfm';
import { formatCurrency, formatDuration } from '../utils/wfmEngine';

interface KpiAndDiagnosticsProps {
  scale: ScaleRecord;
  calc: ScaleCalculationResult;
}

export const KpiAndDiagnostics: React.FC<KpiAndDiagnosticsProps> = ({
  scale,
  calc,
}) => {
  const stage = LEGAL_STAGES[scale.legalStage];

  return (
    <div className="space-y-5">
      {/* 5 KPI Cards Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Demanda (Ciclo 4 Sem)</span>
            <Clock className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
            {formatDuration(calc.totalCycleDemandMins)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {formatDuration(calc.weeklyDemandMins)}/sem · 4 semanas
          </div>
        </div>

        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Cobertura (Ciclo 4 Sem)</span>
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-extrabold font-mono bg-gradient-to-r from-emerald-600 to-teal-500 dark:from-emerald-300 dark:to-teal-300 bg-clip-text text-transparent mt-2 tabular-nums">
            {formatDuration(calc.totalCycleCoveredMins)}
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {calc.coveragePercent}% da necessidade operacional
          </div>
        </div>

        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Saldo / Déficit (4 Sem)</span>
            <Activity className="w-4 h-4 text-amber-500" />
          </div>
          <div
            className={`text-2xl font-extrabold font-mono mt-2 tabular-nums ${
              calc.balanceMins >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {calc.balanceMins >= 0 ? '+' : ''}
            {formatDuration(calc.balanceMins)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {calc.diffHeadcount > 0
              ? `Sugestão: +${calc.diffHeadcount} colab. (~${calc.neededTotalHeadcount} total)`
              : `Quadro atual (${scale.employees.length}) comporta a carga`}
          </div>
        </div>

        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Folha Mensal Estimada</span>
            <Wallet className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
          </div>
          <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
            {formatCurrency(calc.grandTotalPayroll)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {scale.employees.length} colab. · Encargos {calc.chargesPct}%
          </div>
        </div>

        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Auditoria Trabalhista</span>
            <ShieldCheck className="w-4 h-4 text-slate-700 dark:text-blue-400" />
          </div>
          <div
            className={`mt-2 flex items-center gap-1.5 text-lg font-extrabold ${
              calc.alerts.length === 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {calc.alerts.length === 0 ? (
              <>
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Conforme</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span className="tabular-nums">
                  {calc.alerts.length} Alerta(s)
                </span>
              </>
            )}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {calc.alerts.length === 0
              ? 'Sem infrações de teto, folga, 11h ou domingos'
              : 'Revise os apontamentos abaixo'}
          </div>
        </div>
      </section>

      {/* Diagnostics Panel */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
            Diagnóstico Operacional, Jurídico e Financeiro
          </h3>
          <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {calc.alerts.length} apontamento(s)
          </span>
        </div>

        {calc.alerts.length === 0 ? (
          <div className="py-2 text-xs text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Tudo em conformidade: A escala respeita o teto semanal (
              {formatDuration(stage.weeklyLimitMinutes)}), folgas, descanso
              interjornada de 11h e revezamento dominical.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {calc.alerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-3 rounded-lg border ${
                  alert.severity === 'error'
                    ? 'border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/20 text-red-900 dark:text-red-200'
                    : alert.severity === 'info'
                    ? 'border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20 text-blue-900 dark:text-blue-200'
                    : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200'
                }`}
              >
                <span className="font-bold">{alert.title}:</span> {alert.detail}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
