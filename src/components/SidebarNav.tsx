import React from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Database,
  Home,
  Moon,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { ScaleRecord, WorkspaceTab } from '../types/wfm';

interface SidebarNavProps {
  activeTab: WorkspaceTab;
  activeScale: ScaleRecord;
  generatedCount: number;
  hasUnsavedChanges: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onGenerateCycle: () => void;
  onOpenBatchModal: () => void;
  onToggleDarkMode: () => void;
}

interface NavGroup {
  title: string;
  items: {
    id: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[];
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  activeScale,
  generatedCount,
  hasUnsavedChanges,
  mobileOpen,
  onCloseMobile,
  onSelectTab,
  onGenerateCycle,
  onOpenBatchModal,
  onToggleDarkMode,
}) => {
  const groups: NavGroup[] = [
    {
      title: 'Planejamento',
      items: [
        {
          id: 'home',
          label: 'Página Inicial',
          icon: Home,
        },
        {
          id: 'overview',
          label: 'Visão por Empresa',
          icon: Building2,
        },
        {
          id: 'team',
          label: 'Funcionários',
          icon: Users,
          badge: activeScale.employees.length,
        },
        {
          id: 'hr',
          label: 'Feriados, Férias & RH',
          icon: CalendarRange,
          badge: activeScale.absences?.length || undefined,
        },
        {
          id: 'matrix',
          label: 'Grade Mensal',
          icon: CalendarDays,
        },
      ],
    },
    {
      title: 'Resultados & Análise',
      items: [
        {
          id: 'generated',
          label: 'Escalas geradas',
          icon: CalendarCheck,
          badge: generatedCount,
        },
        {
          id: 'analytics',
          label: 'Curva & Custos',
          icon: BarChart3,
        },
      ],
    },
    {
      title: 'Sistema',
      items: [
        {
          id: 'docs',
          label: 'Documentação',
          icon: BookOpen,
        },
        {
          id: 'database',
          label: 'Banco de Dados',
          icon: Database,
        },
      ],
    },
  ];

  const handleSelect = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-slate-950 via-[#0a1324] to-slate-950 text-slate-100">
      {/* Brand Header */}
      <div className="wfm-hero-rays px-4 h-14 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="relative z-10 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded"
        >
          <div className="text-base font-extrabold tracking-tight bg-gradient-to-r from-white via-emerald-200 to-sky-300 bg-clip-text text-transparent">
            WFM Pro
          </div>
          <div className="text-[11px] text-slate-400 leading-none">
            EC 141/2026 &amp; Escalas
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="relative z-10 lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Action CTA */}
      <div className="p-4 border-b border-slate-800/80 space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onGenerateCycle();
            onCloseMobile();
          }}
          className="wfm-btn-gradient w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Gerar Escala</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenBatchModal();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800/80 hover:bg-slate-800 border border-slate-700/70 text-slate-200 transition-colors cursor-pointer"
        >
          <Users className="w-3.5 h-3.5 text-sky-300" />
          <span>Montar Turnos / Lote</span>
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav
        aria-label="Menu principal"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {groups.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-sky-500/10 text-emerald-200 font-semibold border border-emerald-400/35 shadow-sm shadow-emerald-950/50'
                        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Status & Theme */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-950/60 space-y-3 shrink-0">
        <div className="text-xs space-y-1">
          <div className="text-[11px] bg-gradient-to-r from-emerald-300 to-sky-300 bg-clip-text text-transparent font-semibold truncate">
            {activeScale.companyName || activeScale.scaleUnit || 'Empresa Matriz'}
          </div>
          <div className="font-semibold text-white truncate">
            {activeScale.scaleName}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-mono">Modelo {activeScale.scaleModel}</span>
            <span
              className={
                hasUnsavedChanges
                  ? 'text-amber-400 font-semibold'
                  : 'text-emerald-400 font-semibold'
              }
            >
              {hasUnsavedChanges ? 'Pendente' : 'Salvo'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800/80 hover:bg-slate-800 border border-slate-700/70 text-slate-200 transition-colors cursor-pointer"
        >
          {activeScale.darkMode ? (
            <Sun className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-sky-300" />
          )}
          <span>{activeScale.darkMode ? 'Tema Claro' : 'Tema Escuro'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed/Sticky Left Rail */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen border-r border-slate-800 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full border-r border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
