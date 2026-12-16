import React from 'react';
import { Scale } from 'lucide-react';
import { LEGAL_STAGES, SCALE_MODELS } from '../constants/wfmRules';
import type { LegalStageId, ScaleModelId } from '../types/wfm';
import { formatDuration } from '../utils/wfmEngine';

interface LegalBannerProps {
  scaleModel: ScaleModelId;
  legalStage: LegalStageId;
}

export const LegalBanner: React.FC<LegalBannerProps> = ({
  scaleModel,
  legalStage,
}) => {
  const stage = LEGAL_STAGES[legalStage];
  const model = SCALE_MODELS[scaleModel] || SCALE_MODELS['5x2'];

  return (
    <section className="bg-slate-900 dark:bg-slate-900 text-white rounded-xl p-5 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6 no-print">
      <div className="flex items-start gap-3.5 min-w-0">
        <div className="p-2.5 bg-slate-800 rounded-lg text-blue-300 shrink-0 mt-0.5">
          <Scale className="w-5 h-5" />
        </div>
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-300 flex-wrap">
            <span className="font-semibold text-white text-sm">
              Enquadramento Legal Vigente (EC 141/2026 &amp; CLT)
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300 font-medium">{model.badge}</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {stage.summaryText}
          </p>
          <p className="text-[11px] text-blue-200/90 leading-relaxed">
            {model.ruleText}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-5 shrink-0 bg-slate-950/70 px-5 py-3 rounded-lg border border-slate-800 tabular-nums">
        <div>
          <div className="text-[11px] text-slate-400">Divisor Mensal</div>
          <div className="text-lg font-extrabold font-mono text-emerald-400">
            {stage.divisor}h
          </div>
        </div>
        <div className="h-8 w-px bg-slate-800" />
        <div>
          <div className="text-[11px] text-slate-400">Teto Semanal</div>
          <div className="text-lg font-extrabold font-mono text-blue-300">
            {formatDuration(stage.weeklyLimitMinutes)}
          </div>
        </div>
        <div className="h-8 w-px bg-slate-800" />
        <div>
          <div className="text-[11px] text-slate-400">Teto Diário</div>
          <div className="text-lg font-extrabold font-mono text-amber-300">
            {formatDuration(stage.dailyLimitMinutes)}
          </div>
        </div>
      </div>
    </section>
  );
};
