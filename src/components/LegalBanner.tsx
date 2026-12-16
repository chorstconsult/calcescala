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
    <section className="wfm-hero-rays wfm-ray-border bg-gradient-to-r from-slate-950 via-[#0d1b2f] to-emerald-950 text-white rounded-xl p-5 border border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-6 no-print shadow-md shadow-slate-950/10">
      <div className="relative z-10 flex items-start gap-3.5 min-w-0">
        <div className="p-2.5 bg-white/10 border border-white/10 rounded-lg text-emerald-300 shrink-0 mt-0.5 backdrop-blur-sm">
          <Scale className="w-5 h-5" />
        </div>
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-300 flex-wrap">
            <span className="font-semibold text-white text-sm">
              Enquadramento Legal Vigente (EC 141/2026 &amp; CLT)
            </span>
            <span aria-hidden="true">·</span>
            <span className="bg-gradient-to-r from-emerald-300 to-sky-300 bg-clip-text text-transparent font-semibold">
              {model.badge}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {stage.summaryText}
          </p>
          <p className="text-[11px] text-sky-200/90 leading-relaxed">
            {model.ruleText}
          </p>
        </div>
      </div>

      <div className="relative z-10 flex items-center gap-5 shrink-0 bg-slate-950/65 backdrop-blur-md px-5 py-3 rounded-lg border border-white/10 tabular-nums">
        <div>
          <div className="text-[11px] text-slate-400">Divisor Mensal</div>
          <div className="text-lg font-extrabold font-mono text-emerald-400">
            {stage.divisor}h
          </div>
        </div>
        <div className="h-8 w-px bg-white/10" />
        <div>
          <div className="text-[11px] text-slate-400">Teto Semanal</div>
          <div className="text-lg font-extrabold font-mono text-sky-300">
            {formatDuration(stage.weeklyLimitMinutes)}
          </div>
        </div>
        <div className="h-8 w-px bg-white/10" />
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
