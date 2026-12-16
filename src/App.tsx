import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, Info } from 'lucide-react';
import { BatchTeamModal } from './components/BatchTeamModal';
import { CompanyOverviewView } from './components/CompanyOverviewView';
import { ConfigSection } from './components/ConfigSection';
import { CoverageAndFinance } from './components/CoverageAndFinance';
import { DatabaseManagerView } from './components/DatabaseManagerView';
import { DocumentationView } from './components/DocumentationView';
import { GeneratedScalesView } from './components/GeneratedScalesView';
import { HomeView } from './components/HomeView';
import { HrManagementView } from './components/HrManagementView';
import { KpiAndDiagnostics } from './components/KpiAndDiagnostics';
import { LegalBanner } from './components/LegalBanner';
import {
  DeleteScaleModal,
  EditScaleModal,
  NewScaleModal,
  RegisterCompanyModal,
} from './components/ScaleModals';
import { ScheduleMatrix } from './components/ScheduleMatrix';
import { SidebarNav } from './components/SidebarNav';
import { TeamRosterView } from './components/TeamRosterView';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import {
  getBrazilianNationalHolidays,
  getDaysInMonth,
} from './constants/brazilHolidays';
import {
  DAYS,
  LEGAL_STAGES,
  SCALE_MODELS,
  createDefaultScaleRecord,
  createEmployeeObject,
  createEmptyMonthExtraDays,
  createEmptyWeek,
  getPresetOperation,
} from './constants/wfmRules';
import { type DatabaseBackupPayload, wfmDb } from './db/wfmDatabase';
import type {
  ActivityType,
  AuditSnapshot,
  BenefitsConfig,
  ContractType,
  DayKey,
  Employee,
  EmployeeAbsence,
  GeneratedScaleEntry,
  HolidayItem,
  LegalStageId,
  OperationDay,
  OperationPresetId,
  RoleRequirement,
  ScaleModelId,
  ScaleRecord,
  ShiftBatchGroup,
  ShiftCell,
  WorkspaceTab,
} from './types/wfm';
import {
  applyShiftSwap,
  balanceSundaysForScale,
  buildAuditReportText,
  buildCsvExport,
  calculateScaleMetrics,
  formatCurrency,
  generateFullCycleEmployees,
  getConfiguredBreakMinutes,
  minutesToTime,
  timeToMinutes,
} from './utils/wfmEngine';
import {
  exportIndividualEmployeePdf,
  exportScaleToPdf,
} from './utils/pdfExporter';

interface ToastState {
  message: string;
  type: 'info' | 'success' | 'error';
  visible: boolean;
}

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [scales, setScales] = useState<ScaleRecord[]>([]);
  const [activeScale, setActiveScale] = useState<ScaleRecord | null>(null);
  const [snapshots, setSnapshots] = useState<AuditSnapshot[]>([]);
  const [generatedScales, setGeneratedScales] = useState<GeneratedScaleEntry[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [isIndexedDbActive, setIsIndexedDbActive] = useState(true);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [registerCompanyModalOpen, setRegisterCompanyModalOpen] =
    useState(false);
  const [newScaleCompany, setNewScaleCompany] = useState<string>('');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastState>({
    message: '',
    type: 'info',
    visible: false,
  });
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, type: 'info' | 'success' | 'error' = 'info') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, type, visible: true });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => ({ ...prev, visible: false }));
      }, 3200);
    },
    []
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    const isDark = Boolean(activeScale?.darkMode);
    document.documentElement.classList.toggle('dark', isDark);
  }, [activeScale?.darkMode]);

  // Boot Database
  useEffect(() => {
    let mounted = true;
    async function boot() {
      try {
        const res = await wfmDb.initializeAndLoad();
        if (!mounted) return;
        setIsIndexedDbActive(wfmDb.isIndexedDBActive());
        setScales(res.scales);
        const current =
          res.scales.find((s) => s.id === res.activeScaleId) || res.scales[0];
        setActiveScale(current);
        setSnapshots(res.snapshots);
        setGeneratedScales(res.generatedScales);
        setHasUnsavedChanges(false);
      } catch {
        if (!mounted) return;
        const fallback = createDefaultScaleRecord();
        fallback.employees = generateFullCycleEmployees(fallback);
        setScales([fallback]);
        setActiveScale(fallback);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    boot();
    return () => {
      mounted = false;
    };
  }, []);

  const calc = useMemo(() => {
    if (!activeScale) return null;
    return calculateScaleMetrics(activeScale);
  }, [activeScale]);

  const updateActiveScale = useCallback(
    (
      updater: (prev: ScaleRecord) => ScaleRecord,
      markUnsaved = true
    ): ScaleRecord | null => {
      let nextRef: ScaleRecord | null = null;
      setActiveScale((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        nextRef = next;
        return next;
      });
      if (markUnsaved) {
        setHasUnsavedChanges(true);
      }
      return nextRef;
    },
    []
  );

  const handleSaveScale = useCallback(
    async (notify = true) => {
      if (!activeScale) return;
      const saved = await wfmDb.saveScale(activeScale);
      await wfmDb.setActiveScaleId(saved.id);
      const updatedList = await wfmDb.listScales();
      setActiveScale(saved);
      setScales(updatedList);
      setHasUnsavedChanges(false);
      if (notify) {
        showToast(`Escala "${saved.scaleName}" salva no banco!`, 'success');
      }
    },
    [activeScale, showToast]
  );

  const handleSaveSnapshot = useCallback(async () => {
    if (!activeScale || !calc) return;
    const saved = await wfmDb.saveScale(activeScale);
    await wfmDb.setActiveScaleId(saved.id);
    const snap = await wfmDb.createAuditSnapshot(saved, calc);
    const [updatedScales, updatedSnaps] = await Promise.all([
      wfmDb.listScales(),
      wfmDb.listAllSnapshots(),
    ]);
    setActiveScale(saved);
    setScales(updatedScales);
    setSnapshots(updatedSnaps);
    setHasUnsavedChanges(false);
    showToast(
      `Snapshot de auditoria registrado (${snap.coveragePercent}% cobertura)!`,
      'success'
    );
  }, [activeScale, calc, showToast]);

  const handleSwitchScale = useCallback(
    async (scaleId: string) => {
      if (activeScale && scaleId === activeScale.id) return;
      const target = scales.find((s) => s.id === scaleId);
      if (!target) return;
      await wfmDb.setActiveScaleId(target.id);
      setActiveScale(JSON.parse(JSON.stringify(target)) as ScaleRecord);
      setHasUnsavedChanges(false);
      showToast(`Escala "${target.scaleName}" carregada.`, 'info');
    },
    [activeScale, scales, showToast]
  );

  const handleGenerateCycle = useCallback(
    async (notify = true, navigateToMatrix = false) => {
      if (!activeScale) return;
      if (activeScale.employees.length === 0) {
        showToast(
          'Cadastre pelo menos 1 funcionário antes de gerar a escala.',
          'error'
        );
        setActiveTab('team');
        return;
      }
      const model =
        SCALE_MODELS[activeScale.scaleModel] || SCALE_MODELS['5x2'];
      const generatedEmployees = generateFullCycleEmployees(activeScale);
      const nextScale: ScaleRecord = {
        ...activeScale,
        employees: generatedEmployees,
      };
      const nextCalc = calculateScaleMetrics(nextScale);

      const saved = await wfmDb.saveScale(nextScale);
      await wfmDb.setActiveScaleId(saved.id);
      await wfmDb.saveGeneratedScale(saved, nextCalc);

      const [updatedScales, updatedGenerated] = await Promise.all([
        wfmDb.listScales(),
        wfmDb.listGeneratedScales(),
      ]);
      setActiveScale(saved);
      setScales(updatedScales);
      setGeneratedScales(updatedGenerated);
      setHasUnsavedChanges(false);

      if (
        navigateToMatrix ||
        activeTab === 'team' ||
        activeTab === 'analytics' ||
        activeTab === 'docs' ||
        activeTab === 'database'
      ) {
        setActiveTab('matrix');
      }
      if (notify) {
        showToast(
          `Escala "${saved.scaleName}" (${model.id}) gerada e salva em "Escalas geradas"!`,
          'success'
        );
      }
    },
    [activeScale, activeTab, showToast]
  );

  const handleOpenMatrixForScale = useCallback(
    async (scaleId: string) => {
      if (!activeScale || scaleId !== activeScale.id) {
        await handleSwitchScale(scaleId);
      }
      setActiveTab('matrix');
    },
    [activeScale, handleSwitchScale]
  );

  const handleOpenTeamForScale = useCallback(
    async (scaleId: string) => {
      if (!activeScale || scaleId !== activeScale.id) {
        await handleSwitchScale(scaleId);
      }
      setActiveTab('team');
    },
    [activeScale, handleSwitchScale]
  );

  const handleGenerateForScale = useCallback(
    async (scaleId: string) => {
      const target =
        activeScale && activeScale.id === scaleId
          ? activeScale
          : scales.find((s) => s.id === scaleId);
      if (!target) return;
      if (target.employees.length === 0) {
        await handleSwitchScale(target.id);
        showToast(
          'Cadastre pelo menos 1 funcionário antes de gerar a escala.',
          'error'
        );
        setActiveTab('team');
        return;
      }
      const generatedEmployees = generateFullCycleEmployees(target);
      const nextScale: ScaleRecord = {
        ...target,
        employees: generatedEmployees,
      };
      const nextCalc = calculateScaleMetrics(nextScale);
      const saved = await wfmDb.saveScale(nextScale);
      await wfmDb.setActiveScaleId(saved.id);
      await wfmDb.saveGeneratedScale(saved, nextCalc);
      const [updatedScales, updatedGenerated] = await Promise.all([
        wfmDb.listScales(),
        wfmDb.listGeneratedScales(),
      ]);
      setActiveScale(saved);
      setScales(updatedScales);
      setGeneratedScales(updatedGenerated);
      setHasUnsavedChanges(false);
      showToast(
        `Escala "${saved.scaleName}" (${saved.companyName || saved.scaleUnit}) gerada e salva em "Escalas geradas"!`,
        'success'
      );
    },
    [activeScale, scales, handleSwitchScale, showToast]
  );

  const handleSelectModel = useCallback(
    (modelKey: ScaleModelId) => {
      updateActiveScale((prev) => {
        const activeOps = prev.operation.filter((o) => o.active).length;
        let nextOp = prev.operation;
        let nextEmps = prev.employees;
        if ((modelKey === '12x36' || modelKey === '24x48') && activeOps <= 5) {
          nextOp = getPresetOperation('regime_24x7');
          const minNeeded = modelKey === '12x36' ? 8 : 6;
          if (nextEmps.length < minNeeded) {
            const added = Array.from(
              { length: minNeeded - nextEmps.length },
              (_, idx) =>
                createEmployeeObject(
                  nextEmps.length + idx,
                  prev.defaultSalary,
                  'Operacional'
                )
            );
            nextEmps = [...nextEmps, ...added];
          }
        }
        const nextScale: ScaleRecord = {
          ...prev,
          scaleModel: modelKey,
          operation: nextOp,
          employees: nextEmps,
        };
        return {
          ...nextScale,
          employees: generateFullCycleEmployees(nextScale),
        };
      });
      showToast(`Modelo ${modelKey} aplicado ao ciclo de 4 semanas.`, 'success');
    },
    [updateActiveScale, showToast]
  );

  const handleSelectLegalStage = useCallback(
    (stageKey: LegalStageId) => {
      updateActiveScale((prev) => {
        const nextScale: ScaleRecord = { ...prev, legalStage: stageKey };
        return {
          ...nextScale,
          employees: generateFullCycleEmployees(nextScale),
        };
      });
    },
    [updateActiveScale]
  );

  const handleApplyPreset = useCallback(
    (preset: 'regime_8x5' | 'regime_24x7' | 'mon_sat' | 'night_ops') => {
      updateActiveScale((prev) => {
        const op = getPresetOperation(preset);
        let desiredCount = prev.employees.length;
        if (preset === 'regime_8x5') desiredCount = 3;
        else if (preset === 'regime_24x7') {
          desiredCount = Math.max(
            prev.employees.length,
            prev.scaleModel === '12x36' ? 8 : 6
          );
        } else if (preset === 'mon_sat') desiredCount = 3;
        else if (preset === 'night_ops') desiredCount = 3;

        let employees = [...prev.employees];
        while (employees.length < desiredCount) {
          employees.push(
            createEmployeeObject(
              employees.length,
              prev.defaultSalary,
              'Operacional'
            )
          );
        }
        if (employees.length > desiredCount) {
          employees = employees.slice(0, desiredCount);
        }

        const nextScale: ScaleRecord = { ...prev, operation: op, employees };
        return {
          ...nextScale,
          employees: generateFullCycleEmployees(nextScale),
        };
      });
      showToast('Regime operacional aplicado e escala recalculada.', 'success');
    },
    [updateActiveScale, showToast]
  );

  const handleSetEmployeeCount = useCallback(
    (rawCount: number) => {
      const clamped = Math.max(1, Math.min(100, rawCount || 1));
      updateActiveScale((prev) => {
        let employees = [...prev.employees];
        while (employees.length < clamped) {
          employees.push(
            createEmployeeObject(
              employees.length,
              prev.defaultSalary,
              'Operacional'
            )
          );
        }
        if (employees.length > clamped) {
          employees = employees.slice(0, clamped);
        }
        const nextScale: ScaleRecord = { ...prev, employees };
        return {
          ...nextScale,
          employees: generateFullCycleEmployees(nextScale),
        };
      });
    },
    [updateActiveScale]
  );

  const handleRemoveEmployee = useCallback(
    (empIdx: number) => {
      updateActiveScale((prev) => ({
        ...prev,
        employees: prev.employees.filter((_, idx) => idx !== empIdx),
      }));
    },
    [updateActiveScale]
  );

  const handleClearEmployees = useCallback(() => {
    updateActiveScale((prev) => ({
      ...prev,
      employees: [],
    }));
    showToast('Lista de funcionários limpa. Cadastre sua equipe para gerar a escala.', 'info');
  }, [updateActiveScale, showToast]);

  const handleAddEmployees = useCallback(
    (params: {
      name: string;
      role: string;
      salary: number;
      start: string;
      end: string;
      count: number;
      art386: boolean;
      employeeCode?: string;
      admissionDate?: string;
      contractType?: ContractType;
      preferredRestDay?: DayKey | 'none';
      restrictNightShift?: boolean;
    }) => {
      const qty = Math.max(1, Math.min(100, params.count || 1));
      updateActiveScale((prev) => {
        const startNumber = prev.employees.length;
        const added: Employee[] = Array.from({ length: qty }, (_, i) => {
          const displayName = params.name
            ? qty === 1
              ? params.name
              : `${params.name} ${i + 1}`
            : `Colaborador ${startNumber + i + 1}`;
          const code = params.employeeCode
            ? qty === 1
              ? params.employeeCode
              : `${params.employeeCode}-${i + 1}`
            : `MAT-${String(startNumber + i + 1).padStart(3, '0')}`;
          return {
            id: `emp_${Date.now()}_${startNumber + i}_${Math.random()
              .toString(36)
              .slice(2, 6)}`,
            name: displayName,
            role: params.role || 'Operacional',
            salary: Math.max(0, Number(params.salary) || prev.defaultSalary),
            art386: params.art386,
            employeeCode: code,
            admissionDate: params.admissionDate || '2025-03-01',
            contractType: params.contractType || 'clt',
            preferredRestDay: params.preferredRestDay || 'none',
            restrictNightShift: Boolean(params.restrictNightShift),
            shiftMode: 'fixed',
            shiftStart: params.start,
            shiftEnd: params.end,
            shiftLabel: `${params.start}–${params.end}`,
            weeks: [
              createEmptyWeek(),
              createEmptyWeek(),
              createEmptyWeek(),
              createEmptyWeek(),
            ],
            monthExtraDays: createEmptyMonthExtraDays(),
          };
        });
        const nextScale: ScaleRecord = {
          ...prev,
          employees: [...prev.employees, ...added],
        };
        return {
          ...nextScale,
          employees: generateFullCycleEmployees(nextScale),
        };
      });
      showToast(
        `${qty} funcionário(s) cadastrado(s) com horário ${params.start}–${params.end} e escala atualizada!`,
        'success'
      );
    },
    [updateActiveScale, showToast]
  );

  const handleUpdateEmployeeShiftConfig = useCallback(
    (
      empIdx: number,
      updates: {
        shiftMode?: 'auto' | 'fixed';
        shiftStart?: string;
        shiftEnd?: string;
        shiftLabel?: string;
      }
    ) => {
      updateActiveScale((prev) => ({
        ...prev,
        employees: prev.employees.map((emp, idx) =>
          idx === empIdx
            ? {
                ...emp,
                ...updates,
                shiftLabel:
                  updates.shiftStart && updates.shiftEnd
                    ? `${updates.shiftStart}–${updates.shiftEnd}`
                    : emp.shiftLabel,
              }
            : emp
        ),
      }));
    },
    [updateActiveScale]
  );

  const handleApplyShiftToAll = useCallback(
    (start: string, end: string) => {
      updateActiveScale((prev) => {
        const nextEmployees = prev.employees.map((emp) => ({
          ...emp,
          shiftMode: 'fixed' as const,
          shiftStart: start,
          shiftEnd: end,
          shiftLabel: `${start}–${end}`,
        }));
        const nextScale: ScaleRecord = { ...prev, employees: nextEmployees };
        return {
          ...nextScale,
          employees: generateFullCycleEmployees(nextScale),
        };
      });
      showToast(
        `Horário ${start}–${end} aplicado a todos e escala regenerada!`,
        'success'
      );
    },
    [updateActiveScale, showToast]
  );

  const handleApplyBatchTeam = useCallback(
    async (groups: ShiftBatchGroup[], replaceExisting: boolean) => {
      if (!activeScale) return;
      const baseList: Employee[] = replaceExisting
        ? []
        : [...activeScale.employees];
      let counter = baseList.length;
      let createdCount = 0;

      groups.forEach((grp) => {
        const qty = Math.max(1, Math.min(100, Number(grp.count) || 1));
        for (let i = 0; i < qty; i++) {
          counter++;
          createdCount++;
          baseList.push({
            id: `emp_${Date.now()}_${counter}_${Math.random().toString(36).slice(2, 6)}`,
            name: `${grp.label ? grp.label + ' — ' : 'Colaborador '}${i + 1}`,
            role: grp.role || 'Operacional',
            salary: Math.max(0, Number(grp.salary) || activeScale.defaultSalary),
            art386: grp.art386,
            employeeCode: `MAT-${String(counter).padStart(3, '0')}`,
            admissionDate: '2025-03-01',
            contractType: 'clt',
            preferredRestDay: 'none',
            restrictNightShift: false,
            shiftMode: 'fixed',
            shiftStart: grp.start,
            shiftEnd: grp.end,
            shiftLabel: grp.label || 'Turno',
            weeks: [
              createEmptyWeek(),
              createEmptyWeek(),
              createEmptyWeek(),
              createEmptyWeek(),
            ],
            monthExtraDays: createEmptyMonthExtraDays(),
          });
        }
      });

      const draftScale: ScaleRecord = { ...activeScale, employees: baseList };
      const generatedScale: ScaleRecord = {
        ...draftScale,
        employees: generateFullCycleEmployees(draftScale),
      };
      const nextCalc = calculateScaleMetrics(generatedScale);

      const saved = await wfmDb.saveScale(generatedScale);
      await wfmDb.setActiveScaleId(saved.id);
      await wfmDb.saveGeneratedScale(saved, nextCalc);

      const [updatedScales, updatedGenerated] = await Promise.all([
        wfmDb.listScales(),
        wfmDb.listGeneratedScales(),
      ]);
      setActiveScale(saved);
      setScales(updatedScales);
      setGeneratedScales(updatedGenerated);
      setHasUnsavedChanges(false);
      setBatchModalOpen(false);
      showToast(
        `${createdCount} colaborador(es) configurados e escala salva em "Escalas geradas"!`,
        'success'
      );
    },
    [activeScale, showToast]
  );

  const handleApplyDefaultSalaryToAll = useCallback(() => {
    if (!activeScale) return;
    const sal = Math.max(0, Number(activeScale.defaultSalary) || 2200);
    updateActiveScale((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => ({ ...e, salary: sal })),
    }));
    showToast(
      `Salário de ${formatCurrency(sal)} aplicado a toda a equipe!`,
      'success'
    );
  }, [activeScale, updateActiveScale, showToast]);

  const handleUpdateOperationDay = useCallback(
    (
      idx: number,
      field: keyof OperationDay,
      value: boolean | string | number
    ) => {
      updateActiveScale((prev) => ({
        ...prev,
        operation: prev.operation.map((op, i) =>
          i === idx ? { ...op, [field]: value } : op
        ),
      }));
    },
    [updateActiveScale]
  );

  const handleBalanceSundays = useCallback(() => {
    if (!activeScale) return;
    const balanced = balanceSundaysForScale(activeScale);
    if (!balanced) {
      showToast(
        'Domingo está marcado como fechado na configuração da operação.',
        'info'
      );
      return;
    }
    updateActiveScale((prev) => ({ ...prev, employees: balanced }));
    showToast('Revezamento de domingos aplicado nas 4 semanas!', 'success');
  }, [activeScale, updateActiveScale, showToast]);

  const handleUpdateEmployeeField = useCallback(
    (
      empIdx: number,
      field:
        | 'name'
        | 'role'
        | 'salary'
        | 'art386'
        | 'employeeCode'
        | 'admissionDate'
        | 'contractType'
        | 'preferredRestDay'
        | 'restrictNightShift',
      value: string | number | boolean
    ) => {
      updateActiveScale((prev) => ({
        ...prev,
        employees: prev.employees.map((emp, idx) => {
          if (idx !== empIdx) return emp;
          const updated: Employee = { ...emp, [field]: value };
          if (
            field === 'contractType' &&
            (value === 'intern' || value === 'apprentice')
          ) {
            updated.restrictNightShift = true;
          }
          return updated;
        }),
      }));
    },
    [updateActiveScale]
  );

  const handleToggleEmployeeDay = useCallback(
    (empIdx: number, dayKey: DayKey) => {
      updateActiveScale((prev) => {
        const stage = LEGAL_STAGES[prev.legalStage];
        const dayOp = prev.operation.find((o) => o.day === dayKey);
        const openM = timeToMinutes(dayOp?.open || '08:00');
        const workMins = stage.dailyLimitMinutes;
        const effectiveBreak = getConfiguredBreakMinutes(
          prev.breakMinutes,
          prev.scaleModel,
          workMins + 60
        );

        return {
          ...prev,
          employees: prev.employees.map((emp, idx) => {
            if (idx !== empIdx) return emp;
            const defaultStart =
              emp.shiftMode === 'fixed' && emp.shiftStart
                ? emp.shiftStart
                : minutesToTime(openM);
            const defaultEnd =
              emp.shiftMode === 'fixed' && emp.shiftEnd
                ? emp.shiftEnd
                : minutesToTime(openM + workMins + effectiveBreak);
            const newWeeks = emp.weeks.map((wk, wIdx) => {
              if (wIdx !== prev.activeWeek) return wk;
              const current = wk[dayKey];
              return {
                ...wk,
                [dayKey]: current.working
                  ? { ...current, working: false }
                  : {
                      working: true,
                      start: defaultStart,
                      end: defaultEnd,
                    },
              };
            }) as ScaleRecord['employees'][number]['weeks'];
            return { ...emp, weeks: newWeeks };
          }),
        };
      });
    },
    [updateActiveScale]
  );

  const handleUpdateShiftTime = useCallback(
    (
      empIdx: number,
      dayKey: DayKey,
      field: 'start' | 'end',
      val: string
    ) => {
      updateActiveScale((prev) => ({
        ...prev,
        employees: prev.employees.map((emp, idx) => {
          if (idx !== empIdx) return emp;
          const activeCell = emp.weeks[prev.activeWeek]?.[dayKey];
          const updatedStart =
            field === 'start' ? val : activeCell?.start || emp.shiftStart || '08:00';
          const updatedEnd =
            field === 'end' ? val : activeCell?.end || emp.shiftEnd || '17:24';
          const newWeeks = emp.weeks.map((wk, wIdx) => {
            if (wIdx !== prev.activeWeek) return wk;
            return {
              ...wk,
              [dayKey]: { ...wk[dayKey], [field]: val },
            };
          }) as ScaleRecord['employees'][number]['weeks'];
          return {
            ...emp,
            shiftMode: 'fixed',
            shiftStart: updatedStart,
            shiftEnd: updatedEnd,
            shiftLabel: `${updatedStart}–${updatedEnd}`,
            weeks: newWeeks,
          };
        }),
      }));
    },
    [updateActiveScale]
  );

  const handleToggleExtraDay = useCallback(
    (empIdx: number, extraIdx: 0 | 1 | 2) => {
      updateActiveScale((prev) => {
        const stage = LEGAL_STAGES[prev.legalStage];
        const openM = timeToMinutes(
          prev.operation[extraIdx % 7]?.open || '08:00'
        );
        const workMins = stage.dailyLimitMinutes;
        const effectiveBreak = getConfiguredBreakMinutes(
          prev.breakMinutes,
          prev.scaleModel,
          workMins + 60
        );

        return {
          ...prev,
          employees: prev.employees.map((emp, idx) => {
            if (idx !== empIdx) return emp;
            const defaultStart =
              emp.shiftMode === 'fixed' && emp.shiftStart
                ? emp.shiftStart
                : minutesToTime(openM);
            const defaultEnd =
              emp.shiftMode === 'fixed' && emp.shiftEnd
                ? emp.shiftEnd
                : minutesToTime(openM + workMins + effectiveBreak);

            const prevExtra = emp.monthExtraDays ?? createEmptyMonthExtraDays();
            const baseExtra: [ShiftCell, ShiftCell, ShiftCell] = [
              { ...(prevExtra[0] ?? { working: false, start: defaultStart, end: defaultEnd }) },
              { ...(prevExtra[1] ?? { working: false, start: defaultStart, end: defaultEnd }) },
              { ...(prevExtra[2] ?? { working: false, start: defaultStart, end: defaultEnd }) },
            ];

            const curr = baseExtra[extraIdx];
            baseExtra[extraIdx] = curr.working
              ? { ...curr, working: false }
              : { working: true, start: defaultStart, end: defaultEnd };

            return { ...emp, monthExtraDays: baseExtra };
          }),
        };
      });
    },
    [updateActiveScale]
  );

  const handleUpdateExtraShiftTime = useCallback(
    (
      empIdx: number,
      extraIdx: 0 | 1 | 2,
      field: 'start' | 'end',
      val: string
    ) => {
      updateActiveScale((prev) => ({
        ...prev,
        employees: prev.employees.map((emp, idx) => {
          if (idx !== empIdx) return emp;
          const prevExtra = emp.monthExtraDays ?? createEmptyMonthExtraDays();
          const defS = emp.shiftStart || '08:00';
          const defE = emp.shiftEnd || '17:24';
          const baseExtra: [ShiftCell, ShiftCell, ShiftCell] = [
            { ...(prevExtra[0] ?? { working: false, start: defS, end: defE }) },
            { ...(prevExtra[1] ?? { working: false, start: defS, end: defE }) },
            { ...(prevExtra[2] ?? { working: false, start: defS, end: defE }) },
          ];
          baseExtra[extraIdx] = {
            ...baseExtra[extraIdx],
            [field]: val,
          };
          return { ...emp, monthExtraDays: baseExtra };
        }),
      }));
    },
    [updateActiveScale]
  );

  const handleChangeCalendarPeriod = useCallback(
    (year: number, month: number) => {
      updateActiveScale((prev) => {
        const yearChanged = (prev.calendarYear ?? 2026) !== year;
        const regionalHolidays = (prev.holidays ?? []).filter(
          (h) => h.scope === 'regional'
        );
        const nextHolidays =
          yearChanged || !prev.holidays?.length
            ? [...getBrazilianNationalHolidays(year), ...regionalHolidays].sort(
                (a, b) => a.date.localeCompare(b.date)
              )
            : prev.holidays;
        const daysInNextMonth = getDaysInMonth(year, month);
        const nextActiveWeek =
          daysInNextMonth <= 28 && prev.activeWeek > 3 ? 0 : prev.activeWeek;
        const nextScale: ScaleRecord = {
          ...prev,
          calendarYear: year,
          calendarMonth: month,
          activeWeek: nextActiveWeek,
          holidays: nextHolidays,
        };
        return {
          ...nextScale,
          employees: generateFullCycleEmployees(nextScale),
        };
      });
      showToast('Competência do calendário atualizada!', 'success');
    },
    [updateActiveScale, showToast]
  );

  const handleResetNationalHolidays = useCallback(
    (year: number) => {
      updateActiveScale((prev) => {
        const regionalHolidays = (prev.holidays ?? []).filter(
          (h) => h.scope === 'regional'
        );
        return {
          ...prev,
          holidays: [
            ...getBrazilianNationalHolidays(year),
            ...regionalHolidays,
          ].sort((a, b) => a.date.localeCompare(b.date)),
        };
      });
      showToast(
        `Feriados nacionais de ${year} carregados (feriados locais mantidos)!`,
        'success'
      );
    },
    [updateActiveScale, showToast]
  );

  const handleAddHoliday = useCallback(
    (holiday: HolidayItem) => {
      updateActiveScale((prev) => ({
        ...prev,
        holidays: [...(prev.holidays ?? []), holiday].sort((a, b) =>
          a.date.localeCompare(b.date)
        ),
      }));
      showToast(`Feriado "${holiday.name}" adicionado!`, 'success');
    },
    [updateActiveScale, showToast]
  );

  const handleToggleHolidayComp = useCallback(
    (holidayId: string) => {
      updateActiveScale((prev) => ({
        ...prev,
        holidays: (prev.holidays ?? []).map((h) =>
          h.id === holidayId
            ? {
                ...h,
                compensation:
                  h.compensation === 'pay_100' ? 'comp_off' : 'pay_100',
              }
            : h
        ),
      }));
    },
    [updateActiveScale]
  );

  const handleDeleteHoliday = useCallback(
    (holidayId: string) => {
      updateActiveScale((prev) => ({
        ...prev,
        holidays: (prev.holidays ?? []).filter((h) => h.id !== holidayId),
      }));
    },
    [updateActiveScale]
  );

  const handleAddAbsence = useCallback(
    (absence: EmployeeAbsence) => {
      updateActiveScale((prev) => ({
        ...prev,
        absences: [...(prev.absences ?? []), absence],
      }));
      showToast('Férias / Ausência lançada na escala!', 'success');
    },
    [updateActiveScale, showToast]
  );

  const handleDeleteAbsence = useCallback(
    (absenceId: string) => {
      updateActiveScale((prev) => ({
        ...prev,
        absences: (prev.absences ?? []).filter((a) => a.id !== absenceId),
      }));
    },
    [updateActiveScale]
  );

  const handleAddRoleRequirement = useCallback(
    (req: RoleRequirement) => {
      updateActiveScale((prev) => ({
        ...prev,
        roleRequirements: [
          ...(prev.roleRequirements ?? []).filter(
            (r) => r.role.toLowerCase() !== req.role.toLowerCase()
          ),
          req,
        ],
      }));
      showToast(`Mínimo para cargo "${req.role}" definido!`, 'success');
    },
    [updateActiveScale, showToast]
  );

  const handleDeleteRoleRequirement = useCallback(
    (reqId: string) => {
      updateActiveScale((prev) => ({
        ...prev,
        roleRequirements: (prev.roleRequirements ?? []).filter(
          (r) => r.id !== reqId
        ),
      }));
    },
    [updateActiveScale]
  );

  const handleExecuteShiftSwap = useCallback(
    (
      fromEmpIdx: number,
      toEmpIdx: number,
      weekIdx: number,
      dayKey: DayKey,
      reason: string
    ) => {
      updateActiveScale((prev) =>
        applyShiftSwap(prev, fromEmpIdx, toEmpIdx, weekIdx, dayKey, reason)
      );
      showToast('Troca de turno registrada e validada pela CLT!', 'success');
    },
    [updateActiveScale, showToast]
  );

  const handleUpdateBenefits = useCallback(
    (benefits: BenefitsConfig) => {
      updateActiveScale((prev) => ({ ...prev, benefits }));
    },
    [updateActiveScale]
  );

  const handleCreateNewScale = useCallback(
    async (params: {
      companyName: string;
      name: string;
      unit: string;
      scaleModel: ScaleModelId;
      template: OperationPresetId;
      notes: string;
    }) => {
      if (!activeScale) return;
      let created: ScaleRecord;

      if (params.template === 'duplicate') {
        const cloned = JSON.parse(JSON.stringify(activeScale)) as ScaleRecord;
        created = {
          ...cloned,
          id: `scale_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          companyName: params.companyName,
          scaleName: params.name,
          scaleUnit: params.unit,
          scaleNotes: params.notes,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      } else {
        const model: ScaleModelId = params.scaleModel || '5x2';
        let activity: ActivityType = 'commerce';
        let op = getPresetOperation('mon_sun');
        let empCount = 4;

        if (params.template === 'regime_8x5') {
          op = getPresetOperation('regime_8x5');
          empCount = 3;
        } else if (params.template === 'regime_24x7') {
          op = getPresetOperation('regime_24x7');
          empCount = model === '12x36' ? 8 : 6;
        } else if (params.template === 'mon_sat') {
          op = getPresetOperation('mon_sat');
          empCount = 3;
        } else if (params.template === 'night_ops') {
          activity = 'general';
          op = getPresetOperation('night_ops');
          empCount = 3;
        }

        created = createDefaultScaleRecord({
          companyName: params.companyName,
          scaleName: params.name,
          scaleUnit: params.unit,
          scaleNotes: params.notes,
          darkMode: activeScale.darkMode,
          scaleModel: model,
          legalStage: activeScale.legalStage,
          activityType: activity,
          defaultSalary: activeScale.defaultSalary,
          chargesPercent: activeScale.chargesPercent,
          operation: op,
          employees: Array.from({ length: empCount }, (_, i) =>
            createEmployeeObject(i, activeScale.defaultSalary, 'Operacional')
          ),
        });

        if (params.template !== 'blank') {
          created.employees = generateFullCycleEmployees(created);
        }
      }

      const saved = await wfmDb.saveScale(created);
      await wfmDb.setActiveScaleId(saved.id);
      const updatedList = await wfmDb.listScales();
      setScales(updatedList);
      setActiveScale(saved);
      setHasUnsavedChanges(false);
      setNewModalOpen(false);
      showToast(`Nova escala "${saved.scaleName}" criada em ${saved.companyName}!`, 'success');
    },
    [activeScale, showToast]
  );

  const handleSaveMetadata = useCallback(
    async (
      companyName: string,
      companyCnpj: string,
      name: string,
      unit: string,
      notes: string
    ) => {
      if (!activeScale) return;
      const updated: ScaleRecord = {
        ...activeScale,
        companyName,
        companyCnpj,
        scaleName: name,
        scaleUnit: unit,
        scaleNotes: notes,
      };
      const saved = await wfmDb.saveScale(updated);
      const updatedList = await wfmDb.listScales();
      setActiveScale(saved);
      setScales(updatedList);
      setHasUnsavedChanges(false);
      setEditModalOpen(false);
      showToast(`Escala "${saved.scaleName}" atualizada!`, 'success');
    },
    [activeScale, showToast]
  );

  const handleRegisterCompany = useCallback(
    async (params: {
      companyName: string;
      companyCnpj: string;
      unit: string;
      scaleName: string;
      scaleModel: ScaleModelId;
      activityType: 'commerce' | 'general';
      defaultSalary: number;
      goToEmployees: boolean;
    }) => {
      if (!activeScale) return;
      const op =
        params.scaleModel === '12x36' ||
        params.scaleModel === '18x36' ||
        params.scaleModel === '24x48'
          ? getPresetOperation('regime_24x7')
          : params.activityType === 'commerce'
            ? getPresetOperation('mon_sun')
            : getPresetOperation('regime_8x5');

      const created = createDefaultScaleRecord({
        companyName: params.companyName,
        companyCnpj: params.companyCnpj,
        scaleName: params.scaleName,
        scaleUnit: params.unit,
        scaleModel: params.scaleModel,
        legalStage: activeScale.legalStage,
        activityType: params.activityType,
        defaultSalary: params.defaultSalary,
        chargesPercent: activeScale.chargesPercent,
        darkMode: activeScale.darkMode,
        operation: op,
        employees: [],
      });

      const saved = await wfmDb.saveScale(created);
      await wfmDb.setActiveScaleId(saved.id);
      const updatedList = await wfmDb.listScales();
      setScales(updatedList);
      setActiveScale(saved);
      setHasUnsavedChanges(false);
      setRegisterCompanyModalOpen(false);
      if (params.goToEmployees) {
        setActiveTab('team');
        showToast(
          `Empresa "${saved.companyName}" cadastrada! Agora adicione os funcionários.`,
          'success'
        );
      } else {
        setActiveTab('overview');
        showToast(`Empresa "${saved.companyName}" cadastrada!`, 'success');
      }
    },
    [activeScale, showToast]
  );

  const handleDuplicateScale = useCallback(
    async (scaleId: string) => {
      const source =
        activeScale && scaleId === activeScale.id
          ? activeScale
          : scales.find((s) => s.id === scaleId);
      if (!source) return;
      const copy: ScaleRecord = {
        ...(JSON.parse(JSON.stringify(source)) as ScaleRecord),
        id: `scale_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        scaleName: `${source.scaleName} (Cópia)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const saved = await wfmDb.saveScale(copy);
      await wfmDb.setActiveScaleId(saved.id);
      const updatedList = await wfmDb.listScales();
      setScales(updatedList);
      setActiveScale(saved);
      setHasUnsavedChanges(false);
      setEditModalOpen(false);
      showToast(`Cópia "${saved.scaleName}" criada e aberta!`, 'success');
    },
    [activeScale, scales, showToast]
  );

  const handleConfirmDeleteScale = useCallback(async () => {
    if (!deleteTargetId) return;
    const target = scales.find((s) => s.id === deleteTargetId);
    const deletedName = target?.scaleName || 'Escala';
    await wfmDb.deleteScale(deleteTargetId);

    let remaining = await wfmDb.listScales();
    let nextActive: ScaleRecord;

    if (remaining.length > 0) {
      nextActive =
        activeScale && activeScale.id !== deleteTargetId
          ? activeScale
          : remaining[0];
    } else {
      const fresh = createDefaultScaleRecord({
        scaleName: 'Escala Operacional Padrão',
        scaleUnit: 'Unidade Principal',
        darkMode: activeScale?.darkMode ?? false,
      });
      fresh.employees = generateFullCycleEmployees(fresh);
      nextActive = await wfmDb.saveScale(fresh);
      remaining = [nextActive];
    }

    await wfmDb.setActiveScaleId(nextActive.id);
    const updatedSnapshots = await wfmDb.listAllSnapshots();
    setScales(remaining);
    setActiveScale(nextActive);
    setSnapshots(updatedSnapshots);
    setHasUnsavedChanges(false);
    setDeleteTargetId(null);
    showToast(`Escala "${deletedName}" excluída.`, 'info');
  }, [deleteTargetId, scales, activeScale, showToast]);

  const handleRestoreSnapshot = useCallback(
    async (snap: AuditSnapshot) => {
      const restored: ScaleRecord = {
        ...(JSON.parse(JSON.stringify(snap.snapshotData)) as ScaleRecord),
        updatedAt: new Date().toISOString(),
      };
      const saved = await wfmDb.saveScale(restored);
      await wfmDb.setActiveScaleId(saved.id);
      const updatedScales = await wfmDb.listScales();
      setScales(updatedScales);
      setActiveScale(saved);
      setHasUnsavedChanges(false);
      setActiveTab('overview');
      showToast(`Snapshot de "${snap.scaleName}" restaurado!`, 'success');
    },
    [showToast]
  );

  const handleDeleteSnapshot = useCallback(
    async (snapshotId: string) => {
      await wfmDb.deleteSnapshot(snapshotId);
      const updated = await wfmDb.listAllSnapshots();
      setSnapshots(updated);
      showToast('Snapshot removido do histórico.', 'info');
    },
    [showToast]
  );

  const handleExportBackup = useCallback(async () => {
    const payload = await wfmDb.exportBackup();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wfm_pro_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Backup completo (.JSON) exportado!', 'success');
  }, [showToast]);

  const handleImportBackup = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as DatabaseBackupPayload;
        const { importedScales, importedSnapshots } =
          await wfmDb.importBackup(parsed);
        const res = await wfmDb.initializeAndLoad();
        setScales(res.scales);
        const current =
          res.scales.find((s) => s.id === res.activeScaleId) || res.scales[0];
        setActiveScale(current);
        setSnapshots(res.snapshots);
        setGeneratedScales(res.generatedScales);
        setHasUnsavedChanges(false);
        showToast(
          `Backup restaurado: ${importedScales} escala(s) e ${importedSnapshots} snapshot(s).`,
          'success'
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Falha ao importar arquivo de backup.',
          'error'
        );
      }
    },
    [showToast]
  );

  const handleOpenGeneratedEntry = useCallback(
    async (entry: GeneratedScaleEntry) => {
      const restored: ScaleRecord = {
        ...(JSON.parse(JSON.stringify(entry.scaleData)) as ScaleRecord),
        updatedAt: new Date().toISOString(),
      };
      const saved = await wfmDb.saveScale(restored);
      await wfmDb.setActiveScaleId(saved.id);
      const updatedScales = await wfmDb.listScales();
      setScales(updatedScales);
      setActiveScale(saved);
      setHasUnsavedChanges(false);
      setActiveTab('matrix');
      showToast(
        `Escala "${entry.scaleName}" carregada na Grade 4 Semanas!`,
        'success'
      );
    },
    [showToast]
  );

  const handleDuplicateGeneratedEntry = useCallback(
    async (entry: GeneratedScaleEntry) => {
      const copy: ScaleRecord = {
        ...(JSON.parse(JSON.stringify(entry.scaleData)) as ScaleRecord),
        id: `scale_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        scaleName: `${entry.scaleName} (Gerada)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const saved = await wfmDb.saveScale(copy);
      await wfmDb.setActiveScaleId(saved.id);
      const updatedScales = await wfmDb.listScales();
      setScales(updatedScales);
      setActiveScale(saved);
      setHasUnsavedChanges(false);
      setActiveTab('matrix');
      showToast(`Cópia "${saved.scaleName}" criada e aberta!`, 'success');
    },
    [showToast]
  );

  const handleDeleteGeneratedEntry = useCallback(
    async (entryId: string) => {
      await wfmDb.deleteGeneratedScale(entryId);
      const updated = await wfmDb.listGeneratedScales();
      setGeneratedScales(updated);
      showToast('Registro removido de Escalas geradas.', 'info');
    },
    [showToast]
  );

  const handleExportCsvForScale = useCallback(
    (targetScale: ScaleRecord) => {
      const csv = buildCsvExport(targetScale);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `escala_${targetScale.scaleModel}_ciclo_mensal_${targetScale.legalStage}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Arquivo Excel (.CSV) com as 4 semanas exportado!', 'success');
    },
    [showToast]
  );

  const handleExportCsv = useCallback(() => {
    if (!activeScale) return;
    handleExportCsvForScale(activeScale);
  }, [activeScale, handleExportCsvForScale]);

  const handleExportPdfForScale = useCallback(
    (
      targetScale: ScaleRecord,
      generatedTimestamp?: string
    ) => {
      try {
        const fileName = exportScaleToPdf(
          targetScale,
          undefined,
          generatedTimestamp
        );
        showToast(`PDF estruturado "${fileName}" salvo com sucesso!`, 'success');
      } catch {
        showToast('Não foi possível gerar o PDF da escala.', 'error');
      }
    },
    [showToast]
  );

  const handleExportPdf = useCallback(() => {
    if (!activeScale) return;
    handleExportPdfForScale(activeScale);
  }, [activeScale, handleExportPdfForScale]);

  const handleExportIndividualPdf = useCallback(
    (empIdx: number) => {
      if (!activeScale) return;
      try {
        const fileName = exportIndividualEmployeePdf(activeScale, empIdx);
        showToast(`PDF individual assinável "${fileName}" gerado!`, 'success');
      } catch {
        showToast('Não foi possível gerar o PDF individual.', 'error');
      }
    },
    [activeScale, showToast]
  );

  const handleCopyReport = useCallback(async () => {
    if (!activeScale || !calc) return;
    const text = buildAuditReportText(activeScale, calc);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Parecer técnico copiado para a área de transferência!', 'success');
    } catch {
      showToast('Não foi possível copiar automaticamente.', 'error');
    }
  }, [activeScale, calc, showToast]);

  const handleToggleDarkMode = useCallback(async () => {
    if (!activeScale) return;
    const nextDark = !activeScale.darkMode;
    const updated: ScaleRecord = { ...activeScale, darkMode: nextDark };
    setActiveScale(updated);
    await wfmDb.saveScale(updated);
    setScales((prev) =>
      prev.map((s) => (s.id === updated.id ? updated : s))
    );
  }, [activeScale]);

  const deleteTargetScale = useMemo(
    () => scales.find((s) => s.id === deleteTargetId) || null,
    [scales, deleteTargetId]
  );

  const existingCompanies = useMemo(() => {
    const set = new Set<string>();
    scales.forEach((sc) => {
      const c = (sc.companyName || sc.scaleUnit || '').trim();
      if (c) set.add(c);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [scales]);

  if (isLoading || !activeScale || !calc) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 max-w-[1440px] mx-auto space-y-5">
        <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-24 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 h-96 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="xl:col-span-7 h-96 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex wfm-app-canvas text-slate-900 dark:text-slate-100 transition-colors">
      {/* Toast Notification */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg bg-slate-900 text-white text-xs font-semibold shadow-xl border border-slate-700 transition-all duration-200 no-print ${
          toast.visible
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 pointer-events-none translate-y-2'
        }`}
      >
        {toast.type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        ) : toast.type === 'error' ? (
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
        ) : (
          <Info className="w-4 h-4 text-blue-400 shrink-0" />
        )}
        <span>{toast.message}</span>
      </div>

      <SidebarNav
        activeTab={activeTab}
        activeScale={activeScale}
        generatedCount={generatedScales.length}
        hasUnsavedChanges={hasUnsavedChanges}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectTab={setActiveTab}
        onGenerateCycle={() => handleGenerateCycle(true)}
        onOpenBatchModal={() => setBatchModalOpen(true)}
        onToggleDarkMode={handleToggleDarkMode}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <WorkspaceToolbar
          scales={scales}
          activeScale={activeScale}
          hasUnsavedChanges={hasUnsavedChanges}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSwitchScale={handleSwitchScale}
          onOpenNewModal={() => {
            setNewScaleCompany(
              activeScale.companyName || activeScale.scaleUnit || 'Empresa Matriz'
            );
            setNewModalOpen(true);
          }}
          onSaveScale={() => handleSaveScale(true)}
          onSaveSnapshot={handleSaveSnapshot}
          onOpenEditModal={() => setEditModalOpen(true)}
          onOpenDeleteModal={() => setDeleteTargetId(activeScale.id)}
          onExportCsv={handleExportCsv}
          onExportPdf={handleExportPdf}
          onCopyReport={handleCopyReport}
          onPrint={() => window.print()}
          onToggleDarkMode={handleToggleDarkMode}
        />

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Print Header */}
        <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
          <h1 className="text-xl font-bold text-slate-900">
            Relatório de Dimensionamento &amp; Escala (EC 141/2026) —{' '}
            {activeScale.scaleName}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            {activeScale.companyName || 'Empresa Matriz'} · {activeScale.scaleUnit} · Emitido em{' '}
            {new Date().toLocaleDateString('pt-BR')}
          </p>
        </div>

        {activeTab === 'home' && (
          <HomeView
            scales={scales}
            activeScale={activeScale}
            generatedCount={generatedScales.length}
            recentGenerated={generatedScales}
            onNavigate={setActiveTab}
            onOpenRegisterCompany={() => setRegisterCompanyModalOpen(true)}
            onOpenNewScale={() => {
              setNewScaleCompany(
                activeScale.companyName || activeScale.scaleUnit || 'Empresa Matriz'
              );
              setNewModalOpen(true);
            }}
            onOpenBatchModal={() => setBatchModalOpen(true)}
          />
        )}

        {activeTab === 'overview' && (
          <CompanyOverviewView
            scales={scales}
            activeScale={activeScale}
            onSelectScale={handleSwitchScale}
            onOpenTeamForScale={handleOpenTeamForScale}
            onOpenMatrixForScale={handleOpenMatrixForScale}
            onGenerateForScale={handleGenerateForScale}
            onExportPdfForScale={(sc) => handleExportPdfForScale(sc)}
            onCreateScaleForCompany={(companyName) => {
              setNewScaleCompany(companyName);
              setNewModalOpen(true);
            }}
            onOpenRegisterCompany={() => setRegisterCompanyModalOpen(true)}
          >
            <LegalBanner
              scaleModel={activeScale.scaleModel}
              legalStage={activeScale.legalStage}
            />

            <ConfigSection
              scale={activeScale}
              onSelectModel={handleSelectModel}
              onSelectLegalStage={handleSelectLegalStage}
              onChangeActivityType={(activity) =>
                updateActiveScale((prev) => ({ ...prev, activityType: activity }))
              }
              onChangeBreakMinutes={(breakMinutes) =>
                updateActiveScale((prev) => ({ ...prev, breakMinutes }))
              }
              onChangeFinancial={(defaultSalary, chargesPercent) =>
                updateActiveScale((prev) => ({
                  ...prev,
                  defaultSalary,
                  chargesPercent,
                }))
              }
              onApplyDefaultSalaryToAll={handleApplyDefaultSalaryToAll}
              onUpdateOperationDay={handleUpdateOperationDay}
              onApplyPreset={handleApplyPreset}
              onSetEmployeeCount={handleSetEmployeeCount}
              onOpenBatchModal={() => setBatchModalOpen(true)}
              onOpenTeamTab={() => setActiveTab('team')}
            />

            <KpiAndDiagnostics scale={activeScale} calc={calc} />

            <CoverageAndFinance
              scale={activeScale}
              calc={calc}
              onSelectChartDay={(dayIdx) =>
                updateActiveScale(
                  (prev) => ({ ...prev, chartDayIdx: dayIdx }),
                  false
                )
              }
              onUpdateBenefits={handleUpdateBenefits}
            />

            <ScheduleMatrix
              scale={activeScale}
              calc={calc}
              onSelectWeek={(weekIdx) =>
                updateActiveScale(
                  (prev) => ({ ...prev, activeWeek: weekIdx }),
                  false
                )
              }
              onBalanceSundays={handleBalanceSundays}
              onOpenBatchModal={() => setBatchModalOpen(true)}
              onOpenTeamTab={() => setActiveTab('team')}
              onOpenHrTab={() => setActiveTab('hr')}
              onExportIndividualPdf={handleExportIndividualPdf}
              onRemoveEmployee={handleRemoveEmployee}
              onUpdateEmployeeField={handleUpdateEmployeeField}
              onToggleEmployeeDay={handleToggleEmployeeDay}
              onUpdateShiftTime={handleUpdateShiftTime}
              onToggleExtraDay={handleToggleExtraDay}
              onUpdateExtraShiftTime={handleUpdateExtraShiftTime}
            />
          </CompanyOverviewView>
        )}

        {activeTab === 'team' && (
          <TeamRosterView
            scale={activeScale}
            scales={scales}
            onSwitchScale={handleSwitchScale}
            onOpenRegisterCompany={() => setRegisterCompanyModalOpen(true)}
            onAddEmployees={handleAddEmployees}
            onUpdateEmployeeField={handleUpdateEmployeeField}
            onUpdateEmployeeShiftConfig={handleUpdateEmployeeShiftConfig}
            onApplyShiftToAll={handleApplyShiftToAll}
            onRemoveEmployee={handleRemoveEmployee}
            onClearEmployees={handleClearEmployees}
            onOpenBatchModal={() => setBatchModalOpen(true)}
            onGenerateAndViewMatrix={() => handleGenerateCycle(true, true)}
            onExportIndividualPdf={handleExportIndividualPdf}
          />
        )}

        {activeTab === 'hr' && (
          <HrManagementView
            scale={activeScale}
            calc={calc}
            onChangeCalendarPeriod={handleChangeCalendarPeriod}
            onResetNationalHolidays={handleResetNationalHolidays}
            onAddHoliday={handleAddHoliday}
            onToggleHolidayComp={handleToggleHolidayComp}
            onDeleteHoliday={handleDeleteHoliday}
            onAddAbsence={handleAddAbsence}
            onDeleteAbsence={handleDeleteAbsence}
            onUpdateEmployeeAdmission={(empIdx, admissionDate) =>
              handleUpdateEmployeeField(empIdx, 'admissionDate', admissionDate)
            }
            onAddRoleRequirement={handleAddRoleRequirement}
            onDeleteRoleRequirement={handleDeleteRoleRequirement}
            onExecuteShiftSwap={handleExecuteShiftSwap}
            onExportIndividualPdf={handleExportIndividualPdf}
          />
        )}

        {activeTab === 'matrix' && (
          <>
            <KpiAndDiagnostics scale={activeScale} calc={calc} />
            <ScheduleMatrix
              scale={activeScale}
              calc={calc}
              onSelectWeek={(weekIdx) =>
                updateActiveScale(
                  (prev) => ({ ...prev, activeWeek: weekIdx }),
                  false
                )
              }
              onBalanceSundays={handleBalanceSundays}
              onOpenBatchModal={() => setBatchModalOpen(true)}
              onOpenTeamTab={() => setActiveTab('team')}
              onOpenHrTab={() => setActiveTab('hr')}
              onExportIndividualPdf={handleExportIndividualPdf}
              onRemoveEmployee={handleRemoveEmployee}
              onUpdateEmployeeField={handleUpdateEmployeeField}
              onToggleEmployeeDay={handleToggleEmployeeDay}
              onUpdateShiftTime={handleUpdateShiftTime}
              onToggleExtraDay={handleToggleExtraDay}
              onUpdateExtraShiftTime={handleUpdateExtraShiftTime}
            />
          </>
        )}

        {activeTab === 'generated' && (
          <GeneratedScalesView
            entries={generatedScales}
            onOpenEntry={handleOpenGeneratedEntry}
            onDuplicateEntry={handleDuplicateGeneratedEntry}
            onExportCsvEntry={(entry) =>
              handleExportCsvForScale(entry.scaleData)
            }
            onExportPdfEntry={(entry) =>
              handleExportPdfForScale(entry.scaleData, entry.generatedAt)
            }
            onDeleteEntry={handleDeleteGeneratedEntry}
            onGenerateCurrent={() => handleGenerateCycle(true, false)}
          />
        )}

        {activeTab === 'analytics' && (
          <>
            <LegalBanner
              scaleModel={activeScale.scaleModel}
              legalStage={activeScale.legalStage}
            />
            <KpiAndDiagnostics scale={activeScale} calc={calc} />
            <CoverageAndFinance
              scale={activeScale}
              calc={calc}
              onSelectChartDay={(dayIdx) =>
                updateActiveScale(
                  (prev) => ({ ...prev, chartDayIdx: dayIdx }),
                  false
                )
              }
              onUpdateBenefits={handleUpdateBenefits}
            />
          </>
        )}

        {activeTab === 'docs' && (
          <DocumentationView
            activeModel={activeScale.scaleModel}
            activeLegalStage={activeScale.legalStage}
            onApplyModel={(modelId) => {
              handleSelectModel(modelId);
              setActiveTab('matrix');
            }}
          />
        )}

        {activeTab === 'database' && (
          <DatabaseManagerView
            scales={scales}
            activeScaleId={activeScale.id}
            snapshots={snapshots}
            isIndexedDbActive={isIndexedDbActive}
            onSwitchScale={(id) => {
              handleSwitchScale(id);
              setActiveTab('overview');
            }}
            onDuplicateScale={handleDuplicateScale}
            onDeleteScale={(id) => setDeleteTargetId(id)}
            onCreateSnapshot={handleSaveSnapshot}
            onRestoreSnapshot={handleRestoreSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}

        {/* Legal Notes Footer */}
        <footer className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 text-xs text-slate-600 dark:text-slate-400 space-y-2 no-print">
          <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-slate-700 dark:text-blue-400" />
            <span>
              Base Normativa, Escalas Individuais &amp; Regimes (8x5 e 24x7)
            </span>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              <strong>
                Escalas Individuais (5x2, 4x3, 4x2, 5x1, 6x2, 12x36, 18x36,
                24x48 &amp; 6x1):
              </strong>{' '}
              A 5x2 é a nova regra geral (EC 141/2026: 42h até dez/2027 e 40h
              após dez/2027), enquanto 6x1 deixa de ser regra geral. Modelos
              5x1, 6x2, 4x3 (40h/10h), 12x36 (Art. 59-A CLT), 18x36 e 24x48
              dependem de previsão legal ou norma coletiva.
            </li>
            <li>
              <strong>Regimes de Operação 8x5 vs. 24x7:</strong> O regime 8x5
              (40h/sem, seg–sex) pode ser atendido por 1 equipe 5x2. O regime
              24x7 (168h/sem contínuas) exige múltiplas equipes e folguistas.
            </li>
            <li>
              <strong>Intervalo Intrajornada &amp; Interjornada:</strong> Até 4h
              não exige intervalo; entre 4h e 6h exige 15 min; acima de 6h exige
              1h–2h (salvo ACT/CCT ou exceção da 12x36). Interjornada mínima
              obrigatória de 11h consecutivas.
            </li>
            <li>
              <strong>Adicional Noturno &amp; Revezamento Dominical:</strong> Das
              22h às 5h (urbano), a hora equivale a 52min30s com adicional mínimo
              de 20%. Domingos auditados conforme Art. 386 CLT (1/2) e setor
              (1/3 comércio, 1/4 demais).
            </li>
          </ul>
        </footer>
      </main>
      </div>

      <NewScaleModal
        open={newModalOpen}
        defaultCompany={
          newScaleCompany ||
          activeScale.companyName ||
          activeScale.scaleUnit ||
          'Empresa Matriz'
        }
        defaultUnit={activeScale.scaleUnit}
        existingCompanies={existingCompanies}
        scaleCount={scales.length}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateNewScale}
      />

      <EditScaleModal
        open={editModalOpen}
        scale={activeScale}
        allScales={scales}
        onClose={() => setEditModalOpen(false)}
        onSaveMetadata={handleSaveMetadata}
        onDuplicate={handleDuplicateScale}
        onSwitchScale={handleSwitchScale}
      />

      <DeleteScaleModal
        open={deleteTargetId !== null}
        scale={deleteTargetScale}
        onClose={() => setDeleteTargetId(null)}
        onConfirmDelete={handleConfirmDeleteScale}
      />

      <BatchTeamModal
        open={batchModalOpen}
        scale={activeScale}
        onClose={() => setBatchModalOpen(false)}
        onApplyBatch={handleApplyBatchTeam}
      />

      <RegisterCompanyModal
        open={registerCompanyModalOpen}
        defaultSalary={activeScale.defaultSalary}
        onClose={() => setRegisterCompanyModalOpen(false)}
        onRegister={handleRegisterCompany}
      />
    </div>
  );
}
