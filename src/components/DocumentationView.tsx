import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Scale,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { LEGAL_STAGES, SCALE_MODELS } from '../constants/wfmRules';
import type { LegalStageId, ScaleModelId } from '../types/wfm';

interface DocumentationViewProps {
  activeModel: ScaleModelId;
  activeLegalStage: LegalStageId;
  onApplyModel: (modelId: ScaleModelId) => void;
}

type DocCategory = 'all' | 'general' | 'act' | 'plant' | 'extinct';

interface ScaleDocSpec {
  id: ScaleModelId;
  category: Exclude<DocCategory, 'all'>;
  categoryLabel: string;
  cycleSummary: string;
  typicalDailyHours: string;
  weeklyHoursGuide: string;
  teamsFor24x7: string;
  legalBasis: string;
  monthlyClosingRule: string;
  auditFocus: string[];
  practicalExample: string;
}

const SCALE_DOCS: ScaleDocSpec[] = [
  {
    id: '5x2',
    category: 'general',
    categoryLabel: 'Regra Geral',
    cycleSummary: '5 dias de trabalho seguidos por 2 dias de descanso (ciclo semanal de 7 dias).',
    typicalDailyHours: '8h24 (Etapa 1 · 42h) ou 8h00 (40h)',
    weeklyHoursGuide: '42h/sem (Etapa 1) → 40h/sem (Etapa 2)',
    teamsFor24x7: 'Mín. 3 turnos + folguistas (4–5 equipes)',
    legalBasis:
      'EC 141/2026 (Nova regra geral, extinguindo a 6x1 como padrão) + CLT Art. 58/67.',
    monthlyClosingRule:
      'Em um ciclo base de 4 semanas (28 dias), totaliza 20 dias trabalhados e 8 folgas. No fechamento real de 30 dias (Dias 29 e 30), cada colaborador recebe +1 folga alternada, garantindo 9 folgas no mês (21 dias trabalhados + 9 folgas).',
    auditFocus: [
      'Máximo de 5 dias trabalhados por semana solar (Seg–Dom).',
      'Mínimo de 9 folgas no fechamento mensal de 30 dias.',
      'Respeito ao teto semanal (42h na Etapa 1 Padrão; 40h na Conservadora e Etapa 2).',
      'Revezamento de domingos conforme Art. 386 CLT (1/2) ou setor (1/3 comércio, 1/4 geral).',
    ],
    practicalExample:
      'Ex.: Segunda a sexta das 08:00 às 17:24 (com 1h de intervalo), folgando sábados e domingos — ou em rodízio de folgas para lojas/operações de segunda a domingo, alternando Dia 29/30 para fechar 9 folgas no mês.',
  },
  {
    id: '4x3',
    category: 'act',
    categoryLabel: 'Flexível / ACT',
    cycleSummary: '4 dias de trabalho seguidos por 3 dias de descanso na semana.',
    typicalDailyHours: '8h00 (32h/sem) ou 10h00 (40h/sem c/ ACT)',
    weeklyHoursGuide: '32h/sem padrão ou até 40h/sem com ACT/CCT',
    teamsFor24x7: 'Mín. 5 a 6 equipes em rodízio',
    legalBasis:
      'EC 141/2026 (estímulo à redução com 3 DSRs) + CLT Art. 59 / 611-A (acordo ou convenção coletiva quando exceder 8h diárias).',
    monthlyClosingRule:
      'No ciclo de 28 dias, soma 16 dias trabalhados e 12 folgas. Em 30 dias corridos, alcança no mínimo 13 folgas mensais (17 dias trabalhados + 13 folgas).',
    auditFocus: [
      'Máximo de 4 dias trabalhados na semana.',
      'Mínimo de 13 folgas no mês de 30 dias.',
      'Jornadas acima de 8h24/8h00 exigem previsão explícita em ACT ou CCT.',
      'Avaliar custo de cobertura em operações de 6 ou 7 dias devido à menor carga por colaborador.',
    ],
    practicalExample:
      'Ex.: Semana de 4 dias úteis (08:00 às 17:00 com 1h de intervalo = 32h/sem) ou 4 dias de 10h mediante acordo coletivo (40h/sem).',
  },
  {
    id: '4x2',
    category: 'general',
    categoryLabel: 'Rodízio Contínuo',
    cycleSummary: 'Ciclo corrido de 6 dias: 4 dias consecutivos de trabalho por 2 dias seguidos de folga.',
    typicalDailyHours: '8h00 por dia trabalhado',
    weeklyHoursGuide: '32h a 40h/sem (varia por semana solar)',
    teamsFor24x7: 'Mín. 4 equipes (turnos + revezamento)',
    legalBasis:
      'CLT Art. 58/67 e EC 141/2026 — exige validação do teto semanal nas semanas com 5 dias trabalhados e acordo coletivo se houver compensação.',
    monthlyClosingRule:
      'Ciclo de 6 dias repete 5 vezes em um mês de 30 dias, resultando exatamente em 20 dias de trabalho e 10 folgas mensais.',
    auditFocus: [
      'Como o ciclo tem 6 dias, em algumas semanas solares o colaborador trabalha 5 dias (máx. permitido: 5 dias/sem).',
      'Mínimo de 10 folgas no fechamento mensal de 30 dias.',
      'Verificar se a semana com 5 dias trabalhados não ultrapassa 40h/42h.',
      'Controlar intervalo interjornada mínimo de 11h nas viradas de turno.',
    ],
    practicalExample:
      'Ex.: Turno contínuo em logística ou atendimento 24x7: trabalha Seg–Qui, folga Sex–Sáb, retorna Dom–Qua e assim sucessivamente.',
  },
  {
    id: '5x1',
    category: 'act',
    categoryLabel: 'Exige ACT/CCT',
    cycleSummary: 'Ciclo corrido de 6 dias: 5 dias seguidos de trabalho por 1 dia de folga.',
    typicalDailyHours: '7h00 (até 6h40 na Etapa 2 para manter 40h)',
    weeklyHoursGuide: '40h a 42h/sem (6 dias na semana solar de virada)',
    teamsFor24x7: 'Mín. 4 equipes com turnos reduzidos',
    legalBasis:
      'Exige Acordo ou Convenção Coletiva (ACT/CCT) sob a EC 141/2026 por manter semanas solares com apenas 1 folga (enquanto a regra geral exige 2 folgas/semana).',
    monthlyClosingRule:
      'Em 30 dias (5 ciclos completos de 6 dias), gera 25 dias trabalhados e 5 folgas mensais. O simulador audita o mínimo de 5 folgas/30d e o limite semanal de horas.',
    auditFocus: [
      'Alerta normativo: exige respaldo em norma coletiva vigente (ACT/CCT).',
      'Mínimo de 5 folgas no fechamento de 30 dias.',
      'Limitar a jornada diária (máx. 6h40–7h00) para que semanas de 6 dias não estourem 40h/42h.',
      'Acompanhar domingos consecutivos (comércio 1/3, geral 1/4 e Art. 386 CLT 1/2).',
    ],
    practicalExample:
      'Ex.: Turnos de 6h40 + 15 min de intervalo em operações contínuas autorizadas por sindicato, com rodízio de 5 dias de trabalho por 1 de descanso.',
  },
  {
    id: '6x2',
    category: 'act',
    categoryLabel: 'Exige ACT/CCT',
    cycleSummary: 'Ciclo corrido de 8 dias: 6 dias seguidos de trabalho por 2 dias seguidos de folga.',
    typicalDailyHours: '6h00 a 7h00 por turno',
    weeklyHoursGuide: '36h a 42h/sem conforme jornada diária',
    teamsFor24x7: 'Mín. 4 equipes (turnos de 6h/8h)',
    legalBasis:
      'CLT Art. 7º XIV CF/88 (turnos ininterruptos) + ACT/CCT para adequação ao teto semanal e dupla folga sob a EC 141/2026.',
    monthlyClosingRule:
      'No mês de 30 dias (3 ciclos de 8 dias + 6 dias), o colaborador soma 22 a 23 dias de trabalho e no mínimo 7 folgas no mês.',
    auditFocus: [
      'Exige norma coletiva para validar 6 dias corridos antes da folga dupla.',
      'Mínimo de 7 folgas no fechamento mensal de 30 dias.',
      'Em semanas com 6 dias trabalhados, a jornada de 6h00 (36h/sem) evita hora extra acima de 40h/42h.',
      'Atenção à redução noturna (52m30s) para o turno da madrugada.',
    ],
    practicalExample:
      'Ex.: Indústria ou central de monitoramento em turnos de 6h (com 15 min de intervalo) trabalhando 6 dias seguidos e folgando 2 dias consecutivos.',
  },
  {
    id: '12x36',
    category: 'plant',
    categoryLabel: 'Plantão Art. 59-A CLT',
    cycleSummary: 'Plantão de 12 horas contínuas de trabalho seguidas por 36 horas ininterruptas de descanso.',
    typicalDailyHours: '12h00 por plantão (dia sim, dia não)',
    weeklyHoursGuide: '36h (3 plantões) ou 48h (4 plantões) — média 42h',
    teamsFor24x7: '4 equipes (Diurno A/B + Noturno C/D)',
    legalBasis:
      'Art. 59-A da CLT (Reforma Trabalhista / acordo individual escrito ou ACT/CCT, observando jurisprudência e convenções da categoria).',
    monthlyClosingRule:
      'Alternância 1×1 resulta em 15 plantões trabalhados e 15 dias de descanso (folgas) em um mês de 30 dias.',
    auditFocus: [
      'Mínimo de 15 folgas (dias sem plantão) no mês de 30 dias.',
      'Mínimo de 4 equipes para cobrir 24 horas × 7 dias sem lacunas (2 equipes de dia, 2 à noite).',
      'Intervalo intrajornada pode ser gozado ou indenizado conforme Art. 59-A CLT.',
      'Plantões noturnos incidem adicional noturno (20%) e hora reduzida (52m30s) das 22h às 05h.',
    ],
    practicalExample:
      'Ex.: Portaria, saúde ou segurança 24x7: Equipe A (07:00–19:00 dias pares), Equipe B (07:00–19:00 dias ímpares), Equipe C (19:00–07:00 dias pares), Equipe D (19:00–07:00 dias ímpares).',
  },
  {
    id: '18x36',
    category: 'plant',
    categoryLabel: 'Plantão Especial',
    cycleSummary: 'Plantão estendido de 18 horas seguido por 36 horas de descanso (ciclo aproximado de 1 plantão a cada 3 dias).',
    typicalDailyHours: '18h00 por plantão',
    weeklyHoursGuide: '36h a 54h/sem conforme virada do ciclo',
    teamsFor24x7: '3 a 4 equipes sob previsão sindical/estatutária',
    legalBasis:
      'Excepcional — permitida apenas para categorias específicas com previsão legal expressa ou convenção/acordo coletivo.',
    monthlyClosingRule:
      'Em 30 dias corridos, totaliza cerca de 10 plantões e no mínimo 20 dias de folga no calendário.',
    auditFocus: [
      'Restrita a setores autorizados por lei ou norma coletiva específica.',
      'Mínimo de 20 dias de descanso no fechamento mensal de 30 dias.',
      'Forte impacto de adicional noturno e intervalo interjornada em plantões que atravessam a madrugada.',
    ],
    practicalExample:
      'Ex.: Plantões especiais de vigilância patrimonial específica ou serviços de emergência com previsão em CCT.',
  },
  {
    id: '24x48',
    category: 'plant',
    categoryLabel: 'Plantão Especial',
    cycleSummary: 'Plantão de 24 horas seguidas de trabalho por 48 horas contínuas de descanso (ciclo de 3 dias: 1×2).',
    typicalDailyHours: '24h00 por plantão',
    weeklyHoursGuide: '48h (2 plantões) ou 72h (3 plantões) na semana',
    teamsFor24x7: '3 equipes fixas (A, B e C) para cobertura 24x7',
    legalBasis:
      'Restrita a categorias com previsão legal específica ou norma coletiva (ex.: bombeiros civis, saúde, operações críticas regulamentadas).',
    monthlyClosingRule:
      'Em um mês de 30 dias (10 ciclos de 3 dias), cada colaborador cumpre 10 plantões e tem 20 dias de folga.',
    auditFocus: [
      'Exige previsão legal/sindical expressa para jornada de 24h contínuas.',
      'Mínimo de 20 dias de folga no fechamento de 30 dias.',
      'Cuidado redobrado com cômputo de adicional noturno (22h às 05h) em todo plantão.',
    ],
    practicalExample:
      'Ex.: Equipes A, B e C em revezamento de 24h (07:00 às 07:00 do dia seguinte), folgando os dois dias subsequentes.',
  },
  {
    id: '6x1',
    category: 'extinct',
    categoryLabel: 'Extinta (Regra Geral)',
    cycleSummary: 'Antigo padrão de 6 dias trabalhados para apenas 1 dia de descanso semanal (44h semanais).',
    typicalDailyHours: '7h20 por dia (ou 8h Seg–Sex + 4h Sáb)',
    weeklyHoursGuide: 'Antigas 44h/sem (incompatível com EC 141/2026)',
    teamsFor24x7: 'Descontinuada como regra geral',
    legalBasis:
      'EXTINTA como regra geral pela EC 141/2026. Mantida no simulador apenas para auditoria de passivo e simulação de transição para 5x2.',
    monthlyClosingRule:
      'Resultava em apenas 4 folgas em 28 dias (ou 4 a 5 em 30 dias), abaixo do novo padrão de 9 folgas mensais da 5x2.',
    auditFocus: [
      'O sistema emite alerta crítico de inconformidade legal sempre que o modelo 6x1 estiver ativo.',
      'Ultrapassa o teto de 5 dias/semana e de 40h/42h semanais quando mantida jornada de 7h20×6 (44h).',
      'Recomenda-se migrar imediatamente para 5x2 (com aumento de folguistas/turnos se operar 6 ou 7 dias).',
    ],
    practicalExample:
      'Ex.: Comércio tradicional antigo (Seg a Sáb 7h20/dia = 44h). Na migração para EC 141/2026, converte-se em 5x2 com revezamento de folgas entre segunda e sábado.',
  },
];

const CATEGORY_FILTERS: { id: DocCategory; label: string }[] = [
  { id: 'all', label: 'Todas (9)' },
  { id: 'general', label: 'Regra Geral / Contínuas' },
  { id: 'act', label: 'Exigem ACT / CCT' },
  { id: 'plant', label: 'Plantões (12x36 / 18x36 / 24x48)' },
  { id: 'extinct', label: 'Extinta (6x1)' },
];

export const DocumentationView: React.FC<DocumentationViewProps> = ({
  activeModel,
  activeLegalStage,
  onApplyModel,
}) => {
  const [category, setCategory] = useState<DocCategory>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<ScaleModelId>(activeModel);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SCALE_DOCS.filter((doc) => {
      if (category !== 'all' && doc.category !== category) return false;
      if (!q) return true;
      const meta = SCALE_MODELS[doc.id];
      const haystack = [
        doc.id,
        meta.label,
        doc.categoryLabel,
        doc.cycleSummary,
        doc.legalBasis,
        doc.monthlyClosingRule,
        ...doc.auditFocus,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [category, search]);

  const activeDoc = useMemo(() => {
    return (
      filteredDocs.find((d) => d.id === selectedId) ||
      filteredDocs[0] ||
      SCALE_DOCS.find((d) => d.id === selectedId) ||
      SCALE_DOCS[0]
    );
  }, [filteredDocs, selectedId]);

  const activeDocMeta = SCALE_MODELS[activeDoc.id];
  const currentStage = LEGAL_STAGES[activeLegalStage];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Documentação Normativa</span>
              <span aria-hidden="true">·</span>
              <span>EC 141/2026 &amp; CLT</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                Modelo ativo: {activeModel} ({currentStage.shortLabel})
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Regras de Cada Escala &amp; Auditoria Trabalhista</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Consulte as regras de ciclo semanal, fechamento do calendário real
              (28 a 31 dias, incluindo as 9 folgas mensais da 5x2), feriados,
              divisores salariais, exigência de acordo coletivo (ACT/CCT) e
              critérios automáticos de auditoria aplicados pelo simulador.
            </p>
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar escala, artigo ou regra..."
              aria-label="Buscar escala ou regra na documentação"
              className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          {CATEGORY_FILTERS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-emerald-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Master Comparison Table */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Quadro Comparativo dos 9 Modelos de Escala
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clique em uma linha para inspecionar as regras detalhadas abaixo ou aplique o modelo
              diretamente na simulação atual.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {filteredDocs.length} modelo(s) exibido(s)
          </span>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Nenhuma escala encontrada para &ldquo;{search}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('all');
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-emerald-600 text-white hover:opacity-90 cursor-pointer"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  <th className="py-3 px-4 whitespace-nowrap">Escala</th>
                  <th className="py-3 px-4 whitespace-nowrap">Enquadramento</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Máx. dias/sem</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Folgas (30d)</th>
                  <th className="py-3 px-4 whitespace-nowrap">Jornada Típica</th>
                  <th className="py-3 px-4 whitespace-nowrap">Cobertura 24x7</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredDocs.map((doc) => {
                  const meta = SCALE_MODELS[doc.id];
                  const isSelected = activeDoc.id === doc.id;
                  const isCurrentInApp = activeModel === doc.id;
                  return (
                    <tr
                      key={doc.id}
                      onClick={() => setSelectedId(doc.id)}
                      className={`transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {doc.id}
                          </span>
                          {isCurrentInApp && (
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              · Ativa
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            meta.extinctRule
                              ? 'text-red-700 dark:text-red-400'
                              : meta.requiresACT
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {doc.categoryLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {meta.maxWorkDaysPerWeek} dias
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        mín. {meta.minMonthlyRest30d}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {doc.typicalDailyHours}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {doc.teamsFor24x7}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onApplyModel(doc.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Simular {doc.id}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Detailed Rule Inspector for Selected Scale */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
              <span>Ficha Técnica da Escala</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  activeDocMeta.extinctRule
                    ? 'text-red-700 dark:text-red-400 font-semibold'
                    : activeDocMeta.requiresACT
                      ? 'text-amber-700 dark:text-amber-400 font-semibold'
                      : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                }
              >
                {activeDoc.categoryLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Ciclo {activeDocMeta.cycleWork}×{activeDocMeta.cycleRest}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              {activeDocMeta.label}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onApplyModel(activeDoc.id)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Aplicar modelo {activeDoc.id} na grade</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quantitative Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-2">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Folgas Mínimas (Mês 30d)
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {activeDocMeta.minMonthlyRest30d} folgas
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Limite Semanal (Dias)
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              máx. {activeDocMeta.maxWorkDaysPerWeek} dias
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Carga Semanal Referência
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
              {activeDoc.weeklyHoursGuide}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Dimensionamento 24x7
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
              {activeDoc.teamsFor24x7}
            </div>
          </div>
        </div>

        {/* Rule Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Mecânica do Ciclo &amp; Fechamento de 30 Dias
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {activeDoc.cycleSummary}
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
                {activeDoc.monthlyClosingRule}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Base Legal &amp; Exigência Normativa
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {activeDoc.legalBasis}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Exemplo Prático de Aplicação
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeDoc.practicalExample}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              O que a Auditoria do Simulador Verifica nesta Escala
            </h3>
            <ul className="space-y-2.5">
              {activeDoc.auditFocus.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
                >
                  {activeDocMeta.extinctRule ? (
                    <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* General Compliance & Calculation Rules */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Etapas da EC 141/2026 &amp; Divisores Salariais</span>
          </div>
          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              <strong>Etapa 1 — Padrão (16/12/2026 a 15/12/2027):</strong> limite de{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-white">42h/sem</span>{' '}
              (até <span className="font-mono">8h24/dia</span> sem hora extra) e divisor salarial de{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-white">210h</span>.
            </p>
            <p>
              <strong>Etapa 1 — Conservador (40h):</strong> antecipa a jornada de{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-white">40h/sem</span>{' '}
              (<span className="font-mono">8h00/dia</span>) para mitigar passivo da 8ª hora, mantendo divisor{' '}
              <span className="font-mono">210h</span>.
            </p>
            <p>
              <strong>Etapa 2 — Definitiva (a partir de 16/12/2027):</strong> teto definitivo de{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-white">40h/sem</span>{' '}
              (<span className="font-mono">8h00/dia</span>) sem redução salarial e divisor{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-white">200h</span>.
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Intervalos, Interjornada &amp; Adicional Noturno</span>
          </div>
          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              <strong>Intrajornada (Art. 71 CLT):</strong> jornadas até 4h não exigem intervalo; de 4h01 a
              6h00 exigem <span className="font-mono font-semibold">15 min</span>; acima de 6h exigem{' '}
              <span className="font-mono font-semibold">1h a 2h</span> (ou regra específica em 12x36 / ACT).
            </p>
            <p>
              <strong>Interjornada (Art. 66 CLT):</strong> descanso mínimo obrigatório de{' '}
              <span className="font-mono font-semibold">11 horas consecutivas</span> entre o fim de um
              expediente e o início do próximo.
            </p>
            <p>
              <strong>Horário Noturno Urbano (Art. 73 CLT):</strong> das <span className="font-mono">22:00 às 05:00</span>,
              cada hora computa <span className="font-mono font-semibold">52min30s</span> (fator 60/52,5) e
              recebe adicional mínimo de <span className="font-mono font-semibold">20%</span>.
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Revezamento de Domingos &amp; Art. 386 CLT</span>
          </div>
          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              <strong>Comércio (Lei 10.101/2000):</strong> o descanso semanal deve coincidir com o domingo ao
              menos uma vez a cada 3 semanas (máximo de 2 ou 3 domingos trabalhados em 4 semanas, regra{' '}
              <span className="font-mono">1/3</span>).
            </p>
            <p>
              <strong>Atividades Gerais:</strong> tradicionalmente o revezamento segue periodicidade máxima de{' '}
              <span className="font-mono">1 domingo a cada 4 semanas</span> (ou conforme norma coletiva).
            </p>
            <p>
              <strong>Art. 386 da CLT (Escala Feminina):</strong> determina rodízio quinzenal nos domingos
              (<span className="font-mono font-semibold">1/2</span> — máximo de 2 domingos trabalhados no ciclo de 4
              semanas). Marque a opção &ldquo;Art. 386&rdquo; no cadastro do colaborador para auditar esse teto.
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Fechamento do Mês Real (28–31d) vs. Grade de 4 Semanas</span>
          </div>
          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              As escalas semanais fecham ciclos exatos de 4 semanas (<span className="font-mono">28 dias</span>).
              Para refletir cada mês civil real (<span className="font-mono font-semibold">28 a 31 dias</span>), a
              Grade Mensal exibe automaticamente a aba de fechamento{' '}
              <strong>Dias 29–30</strong> ou <strong>Dias 29–31</strong> quando aplicável.
            </p>
            <p>
              Na escala <strong>5x2</strong>, 4 semanas entregam 8 folgas; nos Dias 29–31 o motor alterna{' '}
              <span className="font-mono font-semibold">folgas adicionais proporcionais</span> por colaborador,
              fechando <span className="font-mono font-semibold">9 folgas em 30 dias</span> (e 10 em 31 dias)
              sem descobrir a operação e respeitando feriados e ausências.
            </p>
            <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 pt-1">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>
                Os totais de folgas no mês real e os Dias 29–31 também são exportados no CSV e nos PDFs (geral e individual).
              </span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
