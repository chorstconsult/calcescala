import React from 'react';
import {
  ArrowRightLeft,
  BarChart3,
  Calculator,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { DAYS, LEGAL_STAGES, SCALE_MODELS } from '../constants/wfmRules';
import type {
  BenefitsConfig,
  ScaleCalculationResult,
  ScaleModelId,
  ScaleRecord,
} from '../types/wfm';
import { formatCurrency, formatDuration } from '../utils/wfmEngine';

interface CoverageAndFinanceProps {
  scale: ScaleRecord;
  calc: ScaleCalculationResult;
  onSelectChartDay: (dayIdx: number) => void;
  onUpdateBenefits?: (benefits: BenefitsConfig) => void;
}

export const CoverageAndFinance: React.FC<CoverageAndFinanceProps> = ({
  scale,
  calc,
  onSelectChartDay,
  onUpdateBenefits,
}) => {
  const stage = LEGAL_STAGES[scale.legalStage];
  const dayObj = DAYS[scale.chartDayIdx] || DAYS[0];
  const benefits = scale.benefits ?? {
    vtDaily: 11,
    vrDaily: 32,
    baselineModel: '6x1' as ScaleModelId,
    includeDsrReflex: true,
  };
  const comp = calc.beforeAfterComparison;

  const maxVal = Math.max(
    3,
    ...calc.hourlyCurve.map((p) => p.demand),
    ...calc.hourlyCurve.map((p) => p.staff)
  );

  const handleBenefitsChange = (patch: Partial<BenefitsConfig>) => {
    if (!onUpdateBenefits) return;
    onUpdateBenefits({ ...benefits, ...patch });
  };

  return (
    <div className="space-y-5 no-print">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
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
                  Pessoas ativas por hora (já descontando ausências/férias e
                  intervalo) vs. meta operacional. Faixa azul = noturno (22h–05h).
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
              {dayObj.short} (Sem. {Math.min(3, Math.max(0, scale.activeWeek)) + 1}): Pico {calc.peakStaff}{' '}
              · {calc.deficitHoursCount}h déficit
            </span>
          </div>
        </section>

        {/* Right: Financial Breakdown & Divisor EC 141 */}
        <section className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                <Calculator className="w-4 h-4 text-slate-700 dark:text-blue-400" />
                <span>Simulador Financeiro (Folha + VT/VR)</span>
              </h3>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {calc.daysInCalendarMonth}d
              </span>
            </div>

            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">
                  Salários Base (Soma da Equipe)
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatCurrency(calc.totalBaseSalaries)}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">
                  Horas Extras 50% (Divisor {stage.divisor}h vs 220h:{' '}
                  <span className="font-mono text-slate-500">
                    {formatCurrency(calc.totalOvertimeCost220Div)}
                  </span>
                  )
                </span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                  {formatCurrency(calc.totalOvertimeCostCurrentDiv)}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">
                  Adicional Noturno 20% + Hora Reduzida
                </span>
                <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                  {formatCurrency(calc.totalNightBonusCost)}
                </span>
              </div>
              {calc.totalHolidayBonusCost > 0 && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">
                    Feriados Trabalhados (Adicional 100%)
                  </span>
                  <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                    {formatCurrency(calc.totalHolidayBonusCost)}
                  </span>
                </div>
              )}
              {calc.totalDsrReflexCost > 0 && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">
                    Reflexo DSR sobre Variáveis (1/6)
                  </span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {formatCurrency(calc.totalDsrReflexCost)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">
                  Encargos &amp; Provisões ({calc.chargesPct}%)
                </span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {formatCurrency(calc.chargesCost)}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">
                  VT + VR ({comp.currentWorkedDaysTotal} dias presenciais)
                </span>
                <span className="font-mono font-bold text-sky-700 dark:text-sky-400">
                  {formatCurrency(calc.totalBenefitsCost)}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 text-white rounded-lg p-4 flex items-center justify-between gap-3 tabular-nums">
            <div>
              <div className="text-xs text-slate-400">
                Custo Total Mensal (Folha + Benefícios)
              </div>
              <div className="text-xl font-extrabold font-mono text-emerald-400 mt-0.5">
                {formatCurrency(calc.grandTotalWithBenefits)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Apenas Folha c/ Encargos: {formatCurrency(calc.grandTotalPayroll)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Noturno / Mês</div>
              <div className="text-sm font-bold font-mono text-blue-300 mt-0.5">
                {formatDuration(
                  calc.totalCycleNightClockMins + calc.totalCycleNightBonusMins
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Before vs After Financial Simulator with VT/VR & DSR */}
      <section className="wfm-ray-border bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Comparativo Financeiro: Antes vs. Depois (VT, VR &amp; DSR)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Avalie o impacto real de migrar do modelo anterior (ex.: 6x1 com
              26 dias presenciais/mês) para a escala atual (ex.: 5x2 com 21
              dias presenciais e economia em VT/VR).
            </p>
          </div>

          {onUpdateBenefits && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  VT/dia:
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={benefits.vtDaily}
                  onChange={(e) =>
                    handleBenefitsChange({
                      vtDaily: Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="w-20 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-slate-900 dark:text-white tabular-nums"
                />
              </label>

              <label className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  VR/dia:
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={benefits.vrDaily}
                  onChange={(e) =>
                    handleBenefitsChange({
                      vrDaily: Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="w-20 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-slate-900 dark:text-white tabular-nums"
                />
              </label>

              <label className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Antes:
                </span>
                <select
                  value={benefits.baselineModel}
                  onChange={(e) =>
                    handleBenefitsChange({
                      baselineModel: e.target.value as ScaleModelId,
                    })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  {Object.values(SCALE_MODELS).map((m) => (
                    <option key={m.id} value={m.id}>
                      Modelo {m.id}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={benefits.includeDsrReflex !== false}
                  onChange={(e) =>
                    handleBenefitsChange({ includeDsrReflex: e.target.checked })
                  }
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Reflexo DSR
                </span>
              </label>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs tabular-nums">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cenário Anterior · {comp.baselineModel}
            </div>
            <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
              {formatCurrency(comp.baselineTotal)}
            </div>
            <div className="space-y-1 text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
              <div className="flex justify-between">
                <span>Dias presenciais (equipe):</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {comp.baselineWorkedDaysTotal} dias
                </span>
              </div>
              <div className="flex justify-between">
                <span>Folha + Encargos est.:</span>
                <span className="font-mono">
                  {formatCurrency(comp.baselinePayroll)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>VT + VR ({comp.baselineWorkedDaysTotal}d):</span>
                <span className="font-mono">
                  {formatCurrency(comp.baselineBenefits)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Cenário Atual · {scale.scaleModel} ({stage.divisor}h)
            </div>
            <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
              {formatCurrency(comp.currentTotal)}
            </div>
            <div className="space-y-1 text-slate-600 dark:text-slate-400 pt-1 border-t border-emerald-200/60 dark:border-emerald-900/50">
              <div className="flex justify-between">
                <span>Dias presenciais (reais):</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {comp.currentWorkedDaysTotal} dias
                </span>
              </div>
              <div className="flex justify-between">
                <span>Folha + HE + Not. + Encargos:</span>
                <span className="font-mono">
                  {formatCurrency(comp.currentPayroll)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>VT + VR ({comp.currentWorkedDaysTotal}d):</span>
                <span className="font-mono">
                  {formatCurrency(comp.currentBenefits)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 flex flex-col justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Impacto Orçamentário Líquido</span>
                {comp.netDelta <= 0 ? (
                  <TrendingDown className="w-4 h-4 text-emerald-600" />
                ) : (
                  <TrendingUp className="w-4 h-4 text-amber-600" />
                )}
              </div>
              <div
                className={`text-lg font-extrabold font-mono mt-1 ${
                  comp.netDelta <= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {comp.netDelta > 0 ? '+' : ''}
                {formatCurrency(comp.netDelta)}{' '}
                <span className="text-xs font-semibold">
                  ({comp.netDelta > 0 ? '+' : ''}
                  {comp.netDeltaPercent}%)
                </span>
              </div>
            </div>

            <div className="space-y-1 text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex justify-between">
                <span>Economia em VT + VR:</span>
                <span
                  className={`font-mono font-bold ${
                    comp.vtVrSavings >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {comp.vtVrSavings >= 0 ? 'Economia ' : '+'}
                  {formatCurrency(Math.abs(comp.vtVrSavings))}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {comp.baselineWorkedDaysTotal - comp.currentWorkedDaysTotal >= 0
                  ? `${comp.baselineWorkedDaysTotal - comp.currentWorkedDaysTotal} deslocamento(s)/refeição(ões) a menos no mês.`
                  : `${Math.abs(comp.baselineWorkedDaysTotal - comp.currentWorkedDaysTotal)} dia(s) presencial(is) a mais no mês.`}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
