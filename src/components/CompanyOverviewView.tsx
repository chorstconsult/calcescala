import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileDown,
  PlusCircle,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { LEGAL_STAGES } from '../constants/wfmRules';
import type { ScaleCalculationResult, ScaleRecord } from '../types/wfm';
import { calculateScaleMetrics, formatCurrency } from '../utils/wfmEngine';

interface CompanyOverviewViewProps {
  scales: ScaleRecord[];
  activeScale: ScaleRecord;
  onSelectScale: (scaleId: string) => void;
  onOpenTeamForScale: (scaleId: string) => void;
  onOpenMatrixForScale: (scaleId: string) => void;
  onGenerateForScale: (scaleId: string) => void;
  onExportPdfForScale: (scale: ScaleRecord) => void;
  onCreateScaleForCompany: (companyName: string) => void;
  onOpenRegisterCompany: () => void;
  children?: React.ReactNode;
}

interface ScaleWithMetrics {
  scale: ScaleRecord;
  calc: ScaleCalculationResult;
  companyName: string;
}

interface CompanyBucket {
  companyName: string;
  cnpj?: string;
  units: string[];
  scales: ScaleWithMetrics[];
  totalEmployees: number;
  totalPayroll: number;
  avgCoverage: number;
  totalAlerts: number;
}

export const CompanyOverviewView: React.FC<CompanyOverviewViewProps> = ({
  scales,
  activeScale,
  onSelectScale,
  onOpenTeamForScale,
  onOpenMatrixForScale,
  onGenerateForScale,
  onExportPdfForScale,
  onCreateScaleForCompany,
  onOpenRegisterCompany,
  children,
}) => {
  const [selectedCompany, setSelectedCompany] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const { companies, globalTotals } = useMemo(() => {
    const map = new Map<string, ScaleWithMetrics[]>();

    scales.forEach((sc) => {
      const company = (sc.companyName || sc.scaleUnit || 'Empresa Matriz').trim();
      const calc = calculateScaleMetrics(sc);
      const list = map.get(company) || [];
      list.push({ scale: sc, calc, companyName: company });
      map.set(company, list);
    });

    const buckets: CompanyBucket[] = [];
    let gEmployees = 0;
    let gPayroll = 0;
    let gAlerts = 0;

    map.forEach((items, companyName) => {
      const unitSet = new Set<string>();
      let totalEmployees = 0;
      let totalPayroll = 0;
      let covSum = 0;
      let totalAlerts = 0;
      let companyCnpj = '';

      items.forEach(({ scale, calc }) => {
        if (!companyCnpj && scale.companyCnpj?.trim()) {
          companyCnpj = scale.companyCnpj.trim();
        }
        if (scale.scaleUnit) unitSet.add(scale.scaleUnit);
        totalEmployees += scale.employees.length;
        totalPayroll += calc.grandTotalPayroll;
        covSum += calc.coveragePercent;
        totalAlerts += calc.alerts.length;
      });

      gEmployees += totalEmployees;
      gPayroll += totalPayroll;
      gAlerts += totalAlerts;

      buckets.push({
        companyName,
        cnpj: companyCnpj || undefined,
        units: Array.from(unitSet),
        scales: items,
        totalEmployees,
        totalPayroll,
        avgCoverage: items.length > 0 ? Math.round(covSum / items.length) : 0,
        totalAlerts,
      });
    });

    buckets.sort((a, b) => a.companyName.localeCompare(b.companyName, 'pt-BR'));

    return {
      companies: buckets,
      globalTotals: {
        companyCount: buckets.length,
        scaleCount: scales.length,
        totalEmployees: gEmployees,
        totalPayroll: gPayroll,
        totalAlerts: gAlerts,
      },
    };
  }, [scales]);

  const visibleCompanies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return companies.filter((comp) => {
      if (selectedCompany !== 'ALL' && comp.companyName !== selectedCompany) {
        return false;
      }
      if (!q) return true;
      const matchesCompany = comp.companyName.toLowerCase().includes(q);
      const matchesScale = comp.scales.some(
        (s) =>
          s.scale.scaleName.toLowerCase().includes(q) ||
          s.scale.scaleUnit.toLowerCase().includes(q) ||
          s.scale.scaleModel.toLowerCase().includes(q)
      );
      return matchesCompany || matchesScale;
    });
  }, [companies, selectedCompany, searchTerm]);

  const activeCompanyName =
    activeScale.companyName || activeScale.scaleUnit || 'Empresa Matriz';

  return (
    <div className="space-y-6">
      {/* Portfolio Header by Company */}
      <section className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Visão Geral Corporativa</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {globalTotals.companyCount} empresa(s)
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {globalTotals.scaleCount} escala(s)
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Visão Geral por Empresa</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Acompanhe headcount, folha mensal estimada, cobertura e alertas
              trabalhistas agrupados por empresa e unidade operacional.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar empresa ou escala..."
                aria-label="Filtrar empresa ou escala"
                className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-slate-50/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={onOpenRegisterCompany}
              className="wfm-btn-gradient inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Cadastrar Empresa</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onCreateScaleForCompany(
                  selectedCompany === 'ALL' ? activeCompanyName : selectedCompany
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Nova Escala</span>
            </button>
          </div>
        </div>

        {/* Company Filter Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedCompany('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCompany === 'ALL'
                ? 'wfm-btn-gradient text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Todas as Empresas ({companies.length})
          </button>

          {companies.map((comp) => {
            const active = selectedCompany === comp.companyName;
            return (
              <button
                key={comp.companyName}
                type="button"
                onClick={() => setSelectedCompany(comp.companyName)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'wfm-btn-gradient text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {comp.companyName} ({comp.scales.length})
              </button>
            );
          })}
        </div>

        {/* Consolidated Cross-Company KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-lg bg-gradient-to-br from-slate-50 to-white dark:from-slate-800/70 dark:to-slate-900 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Empresas no Portfólio
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {globalTotals.companyCount}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-gradient-to-br from-emerald-50/60 to-white dark:from-emerald-950/30 dark:to-slate-900 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Colaboradores Totais
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
              {globalTotals.totalEmployees}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-gradient-to-br from-sky-50/60 to-white dark:from-sky-950/30 dark:to-slate-900 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Folha Consolidada / Mês
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatCurrency(globalTotals.totalPayroll)}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-gradient-to-br from-slate-50 to-white dark:from-slate-800/70 dark:to-slate-900 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Alertas Consolidados
            </div>
            <div
              className={`text-lg font-extrabold font-mono tabular-nums mt-0.5 ${
                globalTotals.totalAlerts > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {globalTotals.totalAlerts}
            </div>
          </div>
        </div>
      </section>

      {/* Company Sections */}
      {visibleCompanies.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3 no-print">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Nenhuma empresa ou escala corresponde ao filtro atual.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCompany('ALL');
              setSearchTerm('');
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-emerald-600 text-white cursor-pointer"
          >
            Mostrar todas as empresas
          </button>
        </section>
      ) : (
        <div className="space-y-4 no-print">
          {visibleCompanies.map((company) => (
            <section
              key={company.companyName}
              className="wfm-ray-border bg-white/90 dark:bg-slate-900/85 backdrop-blur-sm rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden"
            >
              {/* Company Summary Header */}
              <div className="px-5 py-4 bg-gradient-to-r from-slate-50/90 via-white/70 to-emerald-50/40 dark:from-slate-800/60 dark:via-slate-900/70 dark:to-emerald-950/25 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                      {company.companyName}
                    </h2>
                    {company.cnpj && (
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        CNPJ: {company.cnpj}
                      </span>
                    )}
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      · {company.scales.length} escala(s)
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Unidades:{' '}
                    {company.units.length > 0
                      ? company.units.join(' · ')
                      : 'Unidade Principal'}
                  </div>
                </div>

                <div className="flex items-center gap-5 flex-wrap text-xs tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Equipe
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white">
                      {company.totalEmployees} colab.
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cobertura Média
                    </div>
                    <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {company.avgCoverage}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Folha da Empresa
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatCurrency(company.totalPayroll)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Conformidade
                    </div>
                    <div className="flex items-center gap-1 font-semibold">
                      {company.totalAlerts === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Conforme</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{company.totalAlerts} alerta(s)</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCreateScaleForCompany(company.companyName)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>+ Escala</span>
                  </button>
                </div>
              </div>

              {/* Scales Table inside Company */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                      <th className="py-2.5 px-4 whitespace-nowrap">Escala</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Unidade / Setor</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Modelo / Etapa</th>
                      <th className="py-2.5 px-4 whitespace-nowrap text-right">
                        Colaboradores
                      </th>
                      <th className="py-2.5 px-4 whitespace-nowrap text-right">
                        Cobertura
                      </th>
                      <th className="py-2.5 px-4 whitespace-nowrap text-right">
                        Folha Mensal
                      </th>
                      <th className="py-2.5 px-4 whitespace-nowrap text-right">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {company.scales.map(({ scale, calc }) => {
                      const isActive = scale.id === activeScale.id;
                      const stage = LEGAL_STAGES[scale.legalStage];
                      return (
                        <tr
                          key={scale.id}
                          className={`transition-colors ${
                            isActive
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/25'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {scale.scaleName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {isActive ? 'Selecionada no simulador abaixo' : 'Salva no banco'}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {scale.scaleUnit || 'Geral'}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {scale.scaleModel}
                            </span>
                            <span className="text-slate-400 mx-1.5">·</span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {stage.shortLabel}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {scale.employees.length}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                            {calc.coveragePercent}%
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-900 dark:text-white">
                            {formatCurrency(calc.grandTotalPayroll)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {!isActive ? (
                                <button
                                  type="button"
                                  onClick={() => onSelectScale(scale.id)}
                                  className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white cursor-pointer"
                                >
                                  Configurar
                                </button>
                              ) : (
                                <span className="px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  Em edição
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenTeamForScale(scale.id)}
                                title="Cadastrar ou editar funcionários desta escala"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                              >
                                <Users className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>Funcionários</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenMatrixForScale(scale.id)}
                                title="Abrir Grade Mensal"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                              >
                                <CalendarDays className="w-3 h-3" />
                                <span>Grade</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onGenerateForScale(scale.id)}
                                title="Gerar Escala"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>Gerar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onExportPdfForScale(scale)}
                                title="Exportar PDF"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-300 cursor-pointer"
                              >
                                <FileDown className="w-3 h-3" />
                                <span>PDF</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Selected Scale Simulator Detail Section */}
      {children && (
        <div className="space-y-6 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 no-print">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Simulador Ativo da Empresa
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {activeCompanyName} · {activeScale.scaleName} ({activeScale.scaleModel})
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Unidade: {activeScale.scaleUnit || 'Geral'}
            </span>
          </div>
          {children}
        </div>
      )}
    </div>
  );
};
