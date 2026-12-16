import React from 'react';
import { BarChart3, Calculator } from 'lucide-react';
import { DAYS, LEGAL_STAGES } from '../constants/wfmRules';
import type { ScaleCalculationResult, ScaleRecord } from '../types/wfm';
import { formatCurrency, formatDuration } from '../utils/wfmEngine';

interface CoverageAndFinanceProps {
  scale: ScaleRecord;
  calc: ScaleCalculationResult;
  onSelectChartDay: (dayIdx: number) => void;
}

export const CoverageAndFinance: React.FC<CoverageAndFinanceProps> = ({
  scale,
  calc,
  onSelectChartDay,
}) => {
  const stage = LEGAL_STAGES[scale.legalStage];
  const dayObj = DAYS[scale.chartDayIdx] || DAYS[0];

  const maxVal = Math.max(
    3,
    ...calc.hourlyCurve.map((p) => p.demand),
    ...calc.hourlyCurve.map((p) => p.staff)
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch no-print">
      {/* Left: 24h Hourly Coverage Curve */}
      <section className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between space-y-4">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Curva de Cobertura Hora a Hora (00h – 23h)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pessoas ativas por hora (descontando intervalo no meio da
                jornada) vs. meta operacional. Faixa azul = noturno (22h–05h).
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
              {DAYS.map((d, idx) => {
                const active = idx === scale.chartDayIdx;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => onSelectChartDay(idx)}
                    className={`px-2.5 py-1 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium'
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chart Bars */}
          <div className="pt-2">
            <div className="flex items-end gap-0.5 sm:gap-1 w-full overflow-x-auto pb-1">
              {calc.hourlyCurve.map((pt) => {
                const heightPct = Math.min(
                  100,
                  Math.round((pt.staff / maxVal) * 100)
                );
                const demPct =
                  pt.demand > 0
                    ? Math.min(100, Math.round((pt.demand / maxVal) * 100))
                    : 0;

                let barColor = 'bg-slate-300 dark:bg-slate-700';
                if (pt.demand > 0) {
                  if (pt.staff < pt.demand) barColor = 'bg-red-500';
                  else if (pt.staff === pt.demand) barColor = 'bg-emerald-500';
                  else barColor = 'bg-amber-400';
                } else if (pt.staff > 0) {
                  barColor = 'bg-blue-400';
                }

                return (
                  <div
                    key={pt.hour}
                    title={`${String(pt.hour).padStart(2, '0')}h: ${pt.staff} ativo(s) / Meta: ${pt.demand}`}
                    className={`flex flex-col items-center flex-1 min-w-0 ${
                      pt.isNight
                        ? 'bg-blue-500/10 dark:bg-blue-400/10 rounded-t-md'
                        : ''
                    }`}
                  >
                    <span
                      className={`text-[10px] font-mono font-bold mb-1 tabular-nums ${
                        pt.staff > 0
                          ? 'text-slate-700 dark:text-slate-200'
                          : 'text-transparent'
                      }`}
                    >
                      {pt.staff}
                    </span>
                    <div className="relative w-full h-32 flex items-end justify-center px-0.5">
                      {pt.demand > 0 && (
                        <div
                          className="absolute left-0 right-0 border-t-2 border-dashed border-slate-800 dark:border-white/80 pointer-events-none"
                          style={{ bottom: `${demPct}%` }}
                        />
                      )}
                      <div
                        className={`w-full rounded-t-sm transition-all duration-200 ${barColor}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[10px] mt-1 font-mono tabular-nums ${
                        pt.isNight
                          ? 'text-blue-700 dark:text-blue-300 font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      {String(pt.hour).padStart(2, '0')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
              Ideal (≥ Meta)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
              Excedente
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-500 inline-block" />
              Déficit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-500/25 border border-blue-400 inline-block" />
              Noturno (22h–05h)
            </span>
          </div>
          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
            {dayObj.short} (Sem. {scale.activeWeek + 1}): Pico {calc.peakStaff}{' '}
            · {calc.deficitHoursCount}h déficit
          </span>
        </div>
      </section>

      {/* Right: Financial Breakdown & Divisor EC 141 Comparison */}
      <section className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between space-y-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
              <Calculator className="w-4 h-4 text-slate-700 dark:text-blue-400" />
              <span>Simulador Financeiro &amp; Divisor EC 141</span>
            </h3>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Projeção Mensal
            </span>
          </div>

          <div className="space-y-2 text-xs tabular-nums">
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">
                Salários Base (Soma da Equipe)
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {formatCurrency(calc.totalBaseSalaries)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">
                Horas Extras (50% s/ Divisor Vigente)
              </span>
              <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                {formatCurrency(calc.totalOvertimeCostCurrentDiv)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">
                Adicional Noturno 20% + Hora Reduzida (52m30s)
              </span>
              <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                {formatCurrency(calc.totalNightBonusCost)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">
                Encargos &amp; Provisões ({calc.chargesPct}%)
              </span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {formatCurrency(calc.chargesCost)}
              </span>
            </div>
          </div>

          {/* Divisor Comparison (clean hairline section, no nested card clutter) */}
          <div className="pt-2 space-y-2 text-xs tabular-nums">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Impacto do Divisor no Custo de Hora Extra
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                HE Mensal no Divisor Antigo (220h):
              </span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {formatCurrency(calc.totalOvertimeCost220Div * calc.chargesFactor)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                HE Mensal no Divisor Atual ({stage.divisor}h):
              </span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {formatCurrency(
                  calc.totalOvertimeCostCurrentDiv * calc.chargesFactor
                )}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Com divisor menor (210h ou 200h), o valor da hora normal sobe
              para o mesmo salário, encarecendo horas extras eventuais.
            </p>
          </div>
        </div>

        <div className="bg-slate-900 text-white rounded-lg p-4 flex items-center justify-between tabular-nums">
          <div>
            <div className="text-xs text-slate-400">
              Custo Total Mensal da Escala
            </div>
            <div className="text-xl font-extrabold font-mono text-emerald-400 mt-0.5">
              {formatCurrency(calc.grandTotalPayroll)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400">Horas Noturnas/Mês</div>
            <div className="text-sm font-bold font-mono text-blue-300 mt-0.5">
              {formatDuration(
                calc.totalCycleNightClockMins + calc.totalCycleNightBonusMins
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
