import React, { useEffect, useState } from 'react';
import { Copy, Pencil, PlusCircle, Trash2, X } from 'lucide-react';
import { SCALE_MODELS } from '../constants/wfmRules';
import type {
  OperationPresetId,
  ScaleModelId,
  ScaleRecord,
} from '../types/wfm';

interface NewScaleModalProps {
  open: boolean;
  defaultCompany: string;
  defaultUnit: string;
  existingCompanies: string[];
  scaleCount: number;
  onClose: () => void;
  onCreate: (params: {
    companyName: string;
    name: string;
    unit: string;
    scaleModel: ScaleModelId;
    template: OperationPresetId;
    notes: string;
  }) => void;
}

export const NewScaleModal: React.FC<NewScaleModalProps> = ({
  open,
  defaultCompany,
  defaultUnit,
  existingCompanies,
  scaleCount,
  onClose,
  onCreate,
}) => {
  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [scaleModel, setScaleModel] = useState<ScaleModelId>('5x2');
  const [template, setTemplate] = useState<OperationPresetId>('mon_sun');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setCompanyName(defaultCompany || 'Empresa Matriz');
      setName(`Nova Escala ${scaleCount + 1}`);
      setUnit(defaultUnit || 'Unidade Operacional');
      setScaleModel('5x2');
      setTemplate('mon_sun');
      setNotes('');
    }
  }, [open, defaultCompany, defaultUnit, scaleCount]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 no-print">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-emerald-600" />
            <span>Criar Nova Escala</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onCreate({
              companyName: companyName.trim() || 'Empresa Matriz',
              name: name.trim(),
              unit: unit.trim() || 'Unidade Geral',
              scaleModel,
              template,
              notes: notes.trim(),
            });
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Empresa
            </label>
            <input
              type="text"
              required
              list="existing-companies-list"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ex.: Grupo Horst Comércio Ltda"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <datalist id="existing-companies-list">
              {existingCompanies.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nome da Escala
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Loja Shopping 5x2 - Turno Manhã/Tarde"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Setor / Unidade / Filial
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Ex.: Filial Centro / Atendimento"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Modelo de Escala
            </label>
            <select
              value={scaleModel}
              disabled={template === 'duplicate'}
              onChange={(e) => {
                const nextModel = e.target.value as ScaleModelId;
                setScaleModel(nextModel);
                if (
                  (nextModel === '12x36' ||
                    nextModel === '18x36' ||
                    nextModel === '24x48') &&
                  template !== 'duplicate' &&
                  template !== 'blank'
                ) {
                  setTemplate('regime_24x7');
                }
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
            >
              {Object.values(SCALE_MODELS).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Regime / Template Operacional
            </label>
            <select
              value={template}
              onChange={(e) =>
                setTemplate(e.target.value as OperationPresetId)
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="mon_sun">
                Comércio / Loja (Seg a Dom + Revezamento)
              </option>
              <option value="regime_8x5">
                Regime 8x5 (Seg a Sex · 40h/sem)
              </option>
              <option value="regime_24x7">
                Regime 24x7 (Operação Contínua 168h/sem)
              </option>
              <option value="mon_sat">Varejo / Serviços (Seg a Sáb)</option>
              <option value="night_ops">Operação Noturna (22h–05h)</option>
              <option value="duplicate">Duplicar Escala Atual</option>
              <option value="blank">Em Branco (4 Colaboradores)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Observações (Opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Acordo coletivo, regras locais ou observações..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              Criar Escala
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface EditScaleModalProps {
  open: boolean;
  scale: ScaleRecord;
  allScales: ScaleRecord[];
  onClose: () => void;
  onSaveMetadata: (
    companyName: string,
    companyCnpj: string,
    name: string,
    unit: string,
    notes: string
  ) => void;
  onDuplicate: (scaleId: string) => void;
  onSwitchScale: (scaleId: string) => void;
}

export const EditScaleModal: React.FC<EditScaleModalProps> = ({
  open,
  scale,
  allScales,
  onClose,
  onSaveMetadata,
  onDuplicate,
  onSwitchScale,
}) => {
  const [companyName, setCompanyName] = useState(
    scale.companyName || scale.scaleUnit || 'Empresa Matriz'
  );
  const [companyCnpj, setCompanyCnpj] = useState(scale.companyCnpj || '');
  const [name, setName] = useState(scale.scaleName);
  const [unit, setUnit] = useState(scale.scaleUnit);
  const [notes, setNotes] = useState(scale.scaleNotes);

  useEffect(() => {
    if (open) {
      setCompanyName(scale.companyName || scale.scaleUnit || 'Empresa Matriz');
      setCompanyCnpj(scale.companyCnpj || '');
      setName(scale.scaleName);
      setUnit(scale.scaleUnit);
      setNotes(scale.scaleNotes);
    }
  }, [open, scale]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 no-print">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Pencil className="w-4 h-4 text-amber-500" />
            <span>Editar Escala Atual</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onSaveMetadata(
              companyName.trim() || 'Empresa Matriz',
              companyCnpj.trim(),
              name.trim(),
              unit.trim(),
              notes.trim()
            );
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Empresa
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                CNPJ (Opcional)
              </label>
              <input
                type="text"
                value={companyCnpj}
                onChange={(e) => setCompanyCnpj(e.target.value)}
                placeholder="00.000.000/0001-00"
                className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nome da Escala
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Setor / Unidade / Filial
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Observações
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Escalas Salvas no Banco ({allScales.length})
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {allScales.map((sc) => {
                const isCurrent = sc.id === scale.id;
                return (
                  <div
                    key={sc.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border ${
                      isCurrent
                        ? 'border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {sc.scaleName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {sc.scaleUnit || 'Geral'} · {sc.employees.length} colab.
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!isCurrent && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSwitchScale(sc.id);
                          }}
                          className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer"
                        >
                          Abrir
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDuplicate(sc.id)}
                        title="Duplicar"
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onDuplicate(scale.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Salvar como Cópia</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
              >
                Salvar Alterações
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

interface DeleteScaleModalProps {
  open: boolean;
  scale: ScaleRecord | null;
  onClose: () => void;
  onConfirmDelete: () => void;
}

export const DeleteScaleModal: React.FC<DeleteScaleModalProps> = ({
  open,
  scale,
  onClose,
  onConfirmDelete,
}) => {
  if (!open || !scale) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 no-print">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Excluir Escala
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Esta ação removerá a escala e seus snapshots vinculados do banco
              de dados.
            </p>
          </div>
        </div>

        <div className="bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-lg p-3 text-xs">
          <div className="font-bold text-red-900 dark:text-red-200">
            {scale.scaleName}
          </div>
          <div className="text-red-700 dark:text-red-300 mt-0.5">
            Unidade/Setor: {scale.scaleUnit || 'Não informado'} ·{' '}
            {scale.employees.length} colaborador(es)
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmDelete}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
          >
            Confirmar Exclusão
          </button>
        </div>
      </div>
    </div>
  );
};

interface RegisterCompanyModalProps {
  open: boolean;
  defaultSalary: number;
  onClose: () => void;
  onRegister: (params: {
    companyName: string;
    companyCnpj: string;
    unit: string;
    scaleName: string;
    scaleModel: ScaleModelId;
    activityType: 'commerce' | 'general';
    defaultSalary: number;
    goToEmployees: boolean;
  }) => void;
}

export const RegisterCompanyModal: React.FC<RegisterCompanyModalProps> = ({
  open,
  defaultSalary,
  onClose,
  onRegister,
}) => {
  const [companyName, setCompanyName] = useState('');
  const [companyCnpj, setCompanyCnpj] = useState('');
  const [unit, setUnit] = useState('Matriz');
  const [scaleModel, setScaleModel] = useState<ScaleModelId>('5x2');
  const [scaleName, setScaleName] = useState('');
  const [activityType, setActivityType] = useState<'commerce' | 'general'>(
    'commerce'
  );
  const [salaryStr, setSalaryStr] = useState(String(defaultSalary || 2200));
  const [goToEmployees, setGoToEmployees] = useState(true);

  useEffect(() => {
    if (open) {
      setCompanyName('');
      setCompanyCnpj('');
      setUnit('Matriz');
      setScaleModel('5x2');
      setScaleName('');
      setActivityType('commerce');
      setSalaryStr(String(defaultSalary || 2200));
      setGoToEmployees(true);
    }
  }, [open, defaultSalary]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 no-print">
      <div className="wfm-ray-border bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Cadastrar Nova Empresa
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Passo 1: Cadastre a empresa e a unidade. Em seguida, adicione seus
              funcionários.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!companyName.trim()) return;
            const cleanUnit = unit.trim() || 'Matriz';
            const finalScaleName =
              scaleName.trim() || `Escala ${scaleModel} — ${cleanUnit}`;
            onRegister({
              companyName: companyName.trim(),
              companyCnpj: companyCnpj.trim(),
              unit: cleanUnit,
              scaleName: finalScaleName,
              scaleModel,
              activityType,
              defaultSalary: Math.max(0, Number(salaryStr) || 2200),
              goToEmployees,
            });
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Razão Social / Nome da Empresa *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex.: Comercial Horizonte Ltda"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                CNPJ (Opcional)
              </label>
              <input
                type="text"
                value={companyCnpj}
                onChange={(e) => setCompanyCnpj(e.target.value)}
                placeholder="00.000.000/0001-00"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Unidade / Filial *
              </label>
              <input
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Ex.: Loja Centro / Matriz"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Modelo de Escala Inicial
              </label>
              <select
                value={scaleModel}
                onChange={(e) => setScaleModel(e.target.value as ScaleModelId)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {Object.values(SCALE_MODELS).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Setor / Regra Dominical
              </label>
              <select
                value={activityType}
                onChange={(e) =>
                  setActivityType(e.target.value as 'commerce' | 'general')
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="commerce">Comércio (Dom 1/3)</option>
                <option value="general">Demais Setores (Dom 1/4)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nome da Escala (Opcional)
              </label>
              <input
                type="text"
                value={scaleName}
                onChange={(e) => setScaleName(e.target.value)}
                placeholder={`Escala ${scaleModel} — ${unit || 'Matriz'}`}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Salário Base Padrão (R$)
              </label>
              <input
                type="number"
                min={0}
                step={50}
                value={salaryStr}
                onChange={(e) => setSalaryStr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={goToEmployees}
              onChange={(e) => setGoToEmployees(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>
              Abrir imediatamente a tela de <strong>Funcionários</strong> desta
              empresa após salvar
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="wfm-btn-gradient px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
            >
              {goToEmployees
                ? 'Salvar Empresa e Cadastrar Funcionários'
                : 'Salvar Empresa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
