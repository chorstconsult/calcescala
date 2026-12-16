import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CalendarDays,
  FileDown,
  PlusCircle,
  Users,
} from 'lucide-react';
import type {
  GeneratedScaleEntry,
  ScaleRecord,
  WorkspaceTab,
} from '../types/wfm';
import { calculateScaleMetrics, formatCurrency } from '../utils/wfmEngine';

interface HomeViewProps {
  scales: ScaleRecord[];
  activeScale: ScaleRecord;
  generatedCount: number;
  recentGenerated: GeneratedScaleEntry[];
  onNavigate: (tab: WorkspaceTab) => void;
  onOpenRegisterCompany: () => void;
  onOpenNewScale: () => void;
  onOpenBatchModal: () => void;
}

interface MediaCardImageProps {
  src: string;
  alt: string;
  fallbackIcon: React.ReactNode;
  fallbackLabel: string;
  aspectClass?: string;
}

const MediaImage: React.FC<MediaCardImageProps> = ({
  src,
  alt,
  fallbackIcon,
  fallbackLabel,
  aspectClass = 'aspect-[4/3]',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 flex flex-col items-center justify-center gap-2 text-slate-200 p-6`}
      >
        <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700">
          {fallbackIcon}
        </div>
        <span className="text-xs font-semibold text-slate-300">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-slate-900 relative`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
    </div>
  );
};

export const HomeView: React.FC<HomeViewProps> = ({
  scales,
  activeScale,
  generatedCount,
  recentGenerated,
  onNavigate,
  onOpenRegisterCompany,
  onOpenNewScale,
  onOpenBatchModal,
}) => {
  const portfolioSummary = useMemo(() => {
    const companies = new Set<string>();
    let totalEmployees = 0;
    let totalPayroll = 0;

    scales.forEach((sc) => {
      const company = (sc.companyName || sc.scaleUnit || 'Empresa Matriz').trim();
      companies.add(company);
      totalEmployees += sc.employees.length;
      const metrics = calculateScaleMetrics(sc);
      totalPayroll += metrics.grandTotalPayroll;
    });

    return {
      companyCount: companies.size,
      scaleCount: scales.length,
      totalEmployees,
      totalPayroll,
    };
  }, [scales]);

  const activeCompany =
    activeScale.companyName || activeScale.scaleUnit || 'Empresa Matriz';

  return (
    <div className="space-y-8">
      {/* Hero Section with Volumetric Light-Ray & Gradient Backdrop */}
      <section className="wfm-hero-rays wfm-ray-border bg-gradient-to-br from-slate-950 via-[#0b182d] to-emerald-950 text-white rounded-2xl border border-slate-800/80 overflow-hidden shadow-xl shadow-slate-950/15">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-slate-300 flex-wrap">
                <span className="font-semibold text-white">WFM Pro</span>
                <span aria-hidden="true">·</span>
                <span>Planejamento de Força de Trabalho</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold bg-gradient-to-r from-emerald-300 to-sky-300 bg-clip-text text-transparent">
                  EC 141/2026 &amp; CLT
                </span>
              </div>

              <h1
                style={{ textWrap: 'balance' }}
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.12]"
              >
                Gestão de{' '}
                <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-sky-300 bg-clip-text text-transparent">
                  escalas, empresas e equipes
                </span>{' '}
                em um único fluxo.
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Organize múltiplas empresas e unidades, cadastre colaboradores por
                contrato e turno, feche o calendário real do mês (28 a 31 dias,
                com 9 folgas na 5x2, feriados e férias) e compare o impacto
                financeiro com VT/VR em PDF estruturado.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={onOpenRegisterCompany}
                  className="wfm-btn-gradient inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Cadastrar Empresa</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('overview')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/15 border border-white/15 text-white backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Visão por Empresa</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenNewScale}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/15 border border-white/15 text-white backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 text-emerald-300" />
                  <span>Nova Escala</span>
                </button>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center gap-3 text-xs text-slate-300 flex-wrap">
                <span>
                  Empresa ativa:{' '}
                  <strong className="text-white">{activeCompany}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Escala:{' '}
                  <strong className="text-emerald-300">
                    {activeScale.scaleName} ({activeScale.scaleModel})
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[380px]">
            <MediaImage
              src="/src/assets/images/hero_wfm_planning_1797431529129.jpg"
              alt="Gestores analisando escalas operacionais e dimensionamento de equipes em centro de planejamento corporativo"
              fallbackIcon={<CalendarDays className="w-7 h-7 text-emerald-400" />}
              fallbackLabel="Centro de Planejamento WFM Pro"
              aspectClass="w-full h-full"
            />
          </div>
        </div>
      </section>

      {/* 4-Column Consolidated Portfolio KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Empresas Cadastradas
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-slate-300 bg-clip-text text-transparent mt-1">
            {portfolioSummary.companyCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Com escalas ativas no banco
          </div>
        </div>

        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Escalas Configuradas
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums bg-gradient-to-r from-sky-700 to-indigo-600 dark:from-sky-300 dark:to-indigo-300 bg-clip-text text-transparent mt-1">
            {portfolioSummary.scaleCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {generatedCount} geração(ões) salva(s)
          </div>
        </div>

        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Total de Funcionários
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums bg-gradient-to-r from-emerald-600 to-teal-500 dark:from-emerald-300 dark:to-teal-300 bg-clip-text text-transparent mt-1">
            {portfolioSummary.totalEmployees}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Distribuídos entre as unidades
          </div>
        </div>

        <div className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Folha Consolidada Estimada
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums bg-gradient-to-r from-slate-900 via-emerald-800 to-sky-800 dark:from-white dark:via-emerald-200 dark:to-sky-200 bg-clip-text text-transparent mt-1">
            {formatCurrency(portfolioSummary.totalPayroll)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Salários + encargos + adicionais
          </div>
        </div>
      </section>

      {/* Visual Showcase: Escalas, Empresas, Funcionários */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Pilares da Operação: Empresas, Escalas e Funcionários
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Acesse diretamente qualquer módulo operacional clicando nos painéis abaixo.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Empresas */}
          <article className="group wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-950/10">
            <MediaImage
              src="/src/assets/images/card_empresas_unidades_1797431529208.jpg"
              alt="Complexo corporativo e lojas representando gestão de múltiplas empresas e filiais"
              fallbackIcon={<Building2 className="w-6 h-6 text-emerald-400" />}
              fallbackLabel="Empresas & Unidades"
            />
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">01. Empresas</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {portfolioSummary.companyCount} empresa(s)
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Visão Geral por Empresa
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Agrupe escalas por empresa e unidade, compare custo de folha,
                  cobertura média e alertas legais de cada organização.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('overview')}
                  className="flex-1 inline-flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-slate-900 to-slate-800 hover:from-emerald-600 hover:to-teal-600 dark:from-slate-800 dark:to-slate-800 dark:hover:from-emerald-600 dark:hover:to-teal-600 text-white transition-all cursor-pointer"
                >
                  <span>Ver empresas</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onOpenRegisterCompany}
                  className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  + Empresa
                </button>
              </div>
            </div>
          </article>

          {/* Card 2: Escalas */}
          <article className="group wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-sky-950/10">
            <MediaImage
              src="/src/assets/images/card_escalas_turnos_1797431531003.jpg"
              alt="Tablet e caderno com grade organizada de turnos e escalas mensais de trabalho"
              fallbackIcon={<CalendarDays className="w-6 h-6 text-blue-400" />}
              fallbackLabel="Escalas & Calendário Real"
            />
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-sky-700 dark:text-sky-400">02. Escalas</span>
                  <span aria-hidden="true">·</span>
                  <span>9 modelos (5x2 a 24x48)</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Grade Mensal Real &amp; PDF Assinável
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Gere ciclos reais de 28 a 31 dias (Semanas 1–4 + Dias 29–31),
                  audite feriados, 9 folgas mensais da 5x2 e emita PDFs gerais ou
                  individuais.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('matrix')}
                  className="flex-1 inline-flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-slate-900 to-slate-800 hover:from-sky-600 hover:to-cyan-600 dark:from-slate-800 dark:to-slate-800 dark:hover:from-sky-600 dark:hover:to-cyan-600 text-white transition-all cursor-pointer"
                >
                  <span>Abrir Grade</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('docs')}
                  className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Regras
                </button>
              </div>
            </div>
          </article>

          {/* Card 3: Funcionários */}
          <article className="group wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-950/10">
            <MediaImage
              src="/src/assets/images/card_funcionarios_equipes_1797431531127.jpg"
              alt="Equipe de colaboradores uniformizados alinhando turnos de atendimento em ambiente comercial"
              fallbackIcon={<Users className="w-6 h-6 text-emerald-400" />}
              fallbackLabel="Funcionários & Turnos"
            />
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-indigo-700 dark:text-indigo-400">03. Funcionários</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {portfolioSummary.totalEmployees} cadastrado(s)
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Cadastro de Equipe &amp; Turnos em Lote
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Adicione grupos inteiros com horários distintos (ex.: 10 no
                  turno A e 10 no turno B) ou jornada única para toda a equipe.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('team')}
                  className="flex-1 inline-flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-slate-900 to-slate-800 hover:from-indigo-600 hover:to-sky-600 dark:from-slate-800 dark:to-slate-800 dark:hover:from-indigo-600 dark:hover:to-sky-600 text-white transition-all cursor-pointer"
                >
                  <span>Gerenciar equipe</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onOpenBatchModal}
                  className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Em lote
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Workflow & Recent Generated Scales */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Fluxo Recomendado de Trabalho
          </h2>
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <li className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">
                01. Defina a Empresa e o Modelo
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Crie ou selecione a empresa na Visão por Empresa e escolha o
                modelo (5x2, 4x3, 12x36, etc.) e etapa da EC 141/2026.
              </p>
            </li>
            <li className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">
                02. Cadastre Funcionários e Horários
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Informe os colaboradores e seus horários fixos de entrada/saída
                em Funcionários ou pelo assistente em lote.
              </p>
            </li>
            <li className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">
                03. Gere e Audite o Mês Real (28–31 dias)
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Clique em Gerar Escala para distribuir as 4 semanas + Dias 29–31,
                validando feriados, férias, 9 folgas na 5x2, 11h e domingos.
              </p>
            </li>
            <li className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">
                04. Consulte e Exporte em PDF
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Todas as escalas geradas ficam salvas no menu Escalas geradas
                prontas para baixar em PDF estruturado ou CSV.
              </p>
            </li>
          </ol>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Últimas Escalas Geradas</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('generated')}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Ver todas ({generatedCount})
              </button>
            </div>

            {recentGenerated.length === 0 ? (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                Nenhuma escala foi salva no histórico de geração ainda. Cadastre
                a equipe e clique em <strong>Gerar Escala</strong> no menu lateral.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {recentGenerated.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {item.scaleName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.scaleUnit} · {item.scaleModel} · {item.employeeCount}{' '}
                        colab.
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">
                        {item.coveragePercent}%
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(item.generatedAt).toLocaleDateString('pt-BR')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('generated')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Ir para Escalas geradas (PDF)</span>
          </button>
        </div>
      </section>
    </div>
  );
};
