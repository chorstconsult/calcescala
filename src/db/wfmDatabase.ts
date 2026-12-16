import {
  SCALE_MODELS,
  createDefaultScaleRecord,
  createEmptyMonthExtraDays,
  createEmptyWeek,
} from '../constants/wfmRules';
import type {
  AuditSnapshot,
  Employee,
  GeneratedScaleEntry,
  ScaleCalculationResult,
  ScaleRecord,
} from '../types/wfm';
import { getDaysInMonth } from '../constants/brazilHolidays';
import { generateFullCycleEmployees } from '../utils/wfmEngine';

const DB_NAME = 'WFMProDatabase';
const DB_VERSION = 2;
const STORE_SCALES = 'scales';
const STORE_SNAPSHOTS = 'audit_snapshots';
const STORE_GENERATED = 'generated_scales';
const STORE_META = 'meta';

const LEGACY_STORAGE_KEY = 'escalas_wfm_5x2_db_v1';
const FALLBACK_STORAGE_KEY = 'wfm_pro_idb_fallback_v1';

export interface DatabaseBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  activeScaleId: string | null;
  scales: ScaleRecord[];
  auditSnapshots: AuditSnapshot[];
  generatedScales?: GeneratedScaleEntry[];
}

interface FallbackStore {
  activeScaleId: string | null;
  scales: Record<string, ScaleRecord>;
  auditSnapshots: Record<string, AuditSnapshot>;
  generatedScales: Record<string, GeneratedScaleEntry>;
}

function readFallbackStore(): FallbackStore {
  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FallbackStore>;
      return {
        activeScaleId: parsed.activeScaleId ?? null,
        scales: parsed.scales ?? {},
        auditSnapshots: parsed.auditSnapshots ?? {},
        generatedScales: parsed.generatedScales ?? {},
      };
    }
  } catch {
    // ignore
  }
  return {
    activeScaleId: null,
    scales: {},
    auditSnapshots: {},
    generatedScales: {},
  };
}

function writeFallbackStore(data: FallbackStore): void {
  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SCALES)) {
          const scalesStore = db.createObjectStore(STORE_SCALES, {
            keyPath: 'id',
          });
          scalesStore.createIndex('updatedAt', 'updatedAt', { unique: false });
          scalesStore.createIndex('scaleModel', 'scaleModel', {
            unique: false,
          });
        }
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          const snapStore = db.createObjectStore(STORE_SNAPSHOTS, {
            keyPath: 'id',
          });
          snapStore.createIndex('scaleId', 'scaleId', { unique: false });
          snapStore.createIndex('createdAt', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_GENERATED)) {
          const genStore = db.createObjectStore(STORE_GENERATED, {
            keyPath: 'id',
          });
          genStore.createIndex('scaleId', 'scaleId', { unique: false });
          genStore.createIndex('generatedAt', 'generatedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function txRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeEmployee(emp: Partial<Employee>, idx: number, defaultSalary: number): Employee {
  const weeks = Array.isArray(emp.weeks) && emp.weeks.length === 4
    ? (emp.weeks.map((wk) => ({ ...createEmptyWeek(), ...(wk || {}) })) as Employee['weeks'])
    : ([
        createEmptyWeek(),
        createEmptyWeek(),
        createEmptyWeek(),
        createEmptyWeek(),
      ] as Employee['weeks']);
  const extraRaw = Array.isArray(emp.monthExtraDays)
    ? emp.monthExtraDays
    : createEmptyMonthExtraDays();
  const defExtra = createEmptyMonthExtraDays();
  return {
    id: emp.id || `emp_norm_${idx}_${Date.now()}`,
    name: emp.name || `Colaborador ${idx + 1}`,
    role: emp.role || 'Operacional',
    salary: Math.max(0, Number(emp.salary ?? defaultSalary) || 0),
    art386: Boolean(emp.art386),
    employeeCode: emp.employeeCode || `MAT-${String(idx + 1).padStart(3, '0')}`,
    admissionDate: emp.admissionDate,
    contractType: emp.contractType || 'clt',
    costCenter: emp.costCenter,
    preferredRestDay: emp.preferredRestDay || 'none',
    restrictNightShift: Boolean(emp.restrictNightShift),
    shiftMode: emp.shiftMode,
    shiftStart: emp.shiftStart,
    shiftEnd: emp.shiftEnd,
    shiftLabel: emp.shiftLabel,
    weeks,
    monthExtraDays: [
      extraRaw[0] ?? defExtra[0],
      extraRaw[1] ?? defExtra[1],
      extraRaw[2] ?? defExtra[2],
    ],
  };
}

function normalizeScale(raw: Partial<ScaleRecord>): ScaleRecord {
  const base = createDefaultScaleRecord({
    ...raw,
    companyName: raw.companyName || raw.scaleUnit || 'Empresa Matriz',
  });
  if (!SCALE_MODELS[base.scaleModel]) {
    base.scaleModel = '5x2';
  }
  const daysInMonth = getDaysInMonth(
    base.calendarYear ?? 2026,
    base.calendarMonth ?? 12
  );
  if (base.activeWeek > 3 && daysInMonth <= 28) {
    base.activeWeek = 0;
  }
  base.employees = (base.employees || []).map((emp, idx) =>
    normalizeEmployee(emp, idx, base.defaultSalary)
  );
  return base;
}

class WfmDatabaseService {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private usingIndexedDB = true;

  private async getDB(): Promise<IDBDatabase | null> {
    if (!this.dbPromise) {
      this.dbPromise = openIDB();
    }
    const db = await this.dbPromise;
    this.usingIndexedDB = db !== null;
    return db;
  }

  public isIndexedDBActive(): boolean {
    return this.usingIndexedDB;
  }

  public async initializeAndLoad(): Promise<{
    scales: ScaleRecord[];
    activeScaleId: string;
    snapshots: AuditSnapshot[];
    generatedScales: GeneratedScaleEntry[];
  }> {
    const db = await this.getDB();

    // Check legacy migration from single-file HTML localStorage
    await this.migrateLegacyLocalStorageIfNeeded(db);

    let scales = await this.listScales();
    let activeScaleId = await this.getActiveScaleId();

    if (scales.length === 0) {
      const starter = createDefaultScaleRecord();
      starter.employees = generateFullCycleEmployees(starter);
      await this.saveScale(starter);
      await this.setActiveScaleId(starter.id);
      scales = [starter];
      activeScaleId = starter.id;
    }

    if (!activeScaleId || !scales.some((s) => s.id === activeScaleId)) {
      activeScaleId = scales[0].id;
      await this.setActiveScaleId(activeScaleId);
    }

    const [snapshots, generatedScales] = await Promise.all([
      this.listAllSnapshots(),
      this.listGeneratedScales(),
    ]);
    return { scales, activeScaleId, snapshots, generatedScales };
  }

  private async migrateLegacyLocalStorageIfNeeded(
    db: IDBDatabase | null
  ): Promise<void> {
    try {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!legacyRaw) return;
      const parsed = JSON.parse(legacyRaw) as {
        activeId?: string;
        scales?: Record<string, Partial<ScaleRecord>>;
      };
      if (!parsed || !parsed.scales || typeof parsed.scales !== 'object') {
        return;
      }

      const existingScales = await this.listScales();
      if (existingScales.length > 0) return;

      const entries = Object.values(parsed.scales);
      for (const item of entries) {
        const normalized = normalizeScale(item);
        if (db) {
          const tx = db.transaction(STORE_SCALES, 'readwrite');
          await txRequest(tx.objectStore(STORE_SCALES).put(normalized));
        } else {
          const fb = readFallbackStore();
          fb.scales[normalized.id] = normalized;
          writeFallbackStore(fb);
        }
      }

      if (parsed.activeId) {
        await this.setActiveScaleId(parsed.activeId);
      }
    } catch {
      // Ignore malformed legacy storage
    }
  }

  public async listScales(): Promise<ScaleRecord[]> {
    const db = await this.getDB();
    if (db) {
      const tx = db.transaction(STORE_SCALES, 'readonly');
      const items = await txRequest(tx.objectStore(STORE_SCALES).getAll());
      return (items as ScaleRecord[])
        .map(normalizeScale)
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
    }
    const fb = readFallbackStore();
    return Object.values(fb.scales)
      .map(normalizeScale)
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  }

  public async saveScale(scale: ScaleRecord): Promise<ScaleRecord> {
    const toSave: ScaleRecord = {
      ...scale,
      updatedAt: new Date().toISOString(),
      createdAt: scale.createdAt || new Date().toISOString(),
    };
    const db = await this.getDB();
    if (db) {
      const tx = db.transaction(STORE_SCALES, 'readwrite');
      await txRequest(tx.objectStore(STORE_SCALES).put(toSave));
    } else {
      const fb = readFallbackStore();
      fb.scales[toSave.id] = toSave;
      writeFallbackStore(fb);
    }
    return toSave;
  }

  public async deleteScale(scaleId: string): Promise<void> {
    const db = await this.getDB();
    if (db) {
      const tx = db.transaction([STORE_SCALES, STORE_SNAPSHOTS], 'readwrite');
      await txRequest(tx.objectStore(STORE_SCALES).delete(scaleId));
      const snapStore = tx.objectStore(STORE_SNAPSHOTS);
      const allSnaps = (await txRequest(snapStore.getAll())) as AuditSnapshot[];
      for (const snap of allSnaps) {
        if (snap.scaleId === scaleId) {
          await txRequest(snapStore.delete(snap.id));
        }
      }
    } else {
      const fb = readFallbackStore();
      delete fb.scales[scaleId];
      for (const key of Object.keys(fb.auditSnapshots)) {
        if (fb.auditSnapshots[key].scaleId === scaleId) {
          delete fb.auditSnapshots[key];
        }
      }
      writeFallbackStore(fb);
    }
  }

  public async getActiveScaleId(): Promise<string | null> {
    const db = await this.getDB();
    if (db) {
      const tx = db.transaction(STORE_META, 'readonly');
      const rec = (await txRequest(
        tx.objectStore(STORE_META).get('activeScaleId')
      )) as { key: string; value: string | null } | undefined;
      return rec?.value ?? null;
    }
    return readFallbackStore().activeScaleId;
  }

  public async setActiveScaleId(scaleId: string | null): Promise<void> {
    const db = await this.getDB();
    if (db) {
      const tx = db.transaction(STORE_META, 'readwrite');
      await txRequest(
        tx.objectStore(STORE_META).put({ key: 'activeScaleId', value: scaleId })
      );
    } else {
      const fb = readFallbackStore();
      fb.activeScaleId = scaleId;
      writeFallbackStore(fb);
    }
  }

  public async listAllSnapshots(): Promise<AuditSnapshot[]> {
    const db = await this.getDB();
    if (db) {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const items = (await txRequest(
        tx.objectStore(STORE_SNAPSHOTS).getAll()
      )) as AuditSnapshot[];
      return items.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    const fb = readFallbackStore();
    return Object.values(fb.auditSnapshots).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public async createAuditSnapshot(
    scale: ScaleRecord,
    calc: ScaleCalculationResult
  ): Promise<AuditSnapshot> {
    const snapshot: AuditSnapshot = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      scaleId: scale.id,
      scaleName: scale.scaleName,
      scaleUnit: scale.scaleUnit,
      scaleModel: scale.scaleModel,
      legalStage: scale.legalStage,
      createdAt: new Date().toISOString(),
      employeeCount: scale.employees.length,
      demandMinutes: calc.totalCycleDemandMins,
      coveredMinutes: calc.totalCycleCoveredMins,
      coveragePercent: calc.coveragePercent,
      totalPayroll: calc.grandTotalPayroll,
      alertsCount: calc.alerts.length,
      alertsSummary: calc.alerts.slice(0, 6).map((a) => `${a.title}: ${a.detail}`),
      snapshotData: JSON.parse(JSON.stringify(scale)) as ScaleRecord,
    };

    const db = await this.getDB();
    if (db) {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      await txRequest(tx.objectStore(STORE_SNAPSHOTS).put(snapshot));
    } else {
      const fb = readFallbackStore();
      fb.auditSnapshots[snapshot.id] = snapshot;
      writeFallbackStore(fb);
    }
    return snapshot;
  }

  public async deleteSnapshot(snapshotId: string): Promise<void> {
    const db = await this.getDB();
    if (db) {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      await txRequest(tx.objectStore(STORE_SNAPSHOTS).delete(snapshotId));
    } else {
      const fb = readFallbackStore();
      delete fb.auditSnapshots[snapshotId];
      writeFallbackStore(fb);
    }
  }

  public async listGeneratedScales(): Promise<GeneratedScaleEntry[]> {
    const db = await this.getDB();
    if (db && db.objectStoreNames.contains(STORE_GENERATED)) {
      const tx = db.transaction(STORE_GENERATED, 'readonly');
      const items = (await txRequest(
        tx.objectStore(STORE_GENERATED).getAll()
      )) as GeneratedScaleEntry[];
      return items.sort(
        (a, b) =>
          new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime()
      );
    }
    const fb = readFallbackStore();
    return Object.values(fb.generatedScales).sort(
      (a, b) =>
        new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime()
    );
  }

  public async saveGeneratedScale(
    scale: ScaleRecord,
    calc: ScaleCalculationResult
  ): Promise<GeneratedScaleEntry> {
    const shiftBuckets = new Map<string, number>();
    scale.employees.forEach((emp) => {
      const key =
        emp.shiftMode === 'fixed' && emp.shiftStart && emp.shiftEnd
          ? `${emp.shiftStart}–${emp.shiftEnd}`
          : 'Automático';
      shiftBuckets.set(key, (shiftBuckets.get(key) || 0) + 1);
    });
    const shiftsSummary = Array.from(shiftBuckets.entries())
      .map(([slot, count]) => `${count}× ${slot}`)
      .join(' · ');

    const entry: GeneratedScaleEntry = {
      id: `gen_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      scaleId: scale.id,
      scaleName: scale.scaleName,
      scaleUnit: scale.scaleUnit,
      scaleModel: scale.scaleModel,
      legalStage: scale.legalStage,
      generatedAt: new Date().toISOString(),
      employeeCount: scale.employees.length,
      shiftsSummary: shiftsSummary || 'Sem equipe',
      demandMinutes: calc.totalCycleDemandMins,
      coveredMinutes: calc.totalCycleCoveredMins,
      coveragePercent: calc.coveragePercent,
      totalPayroll: calc.grandTotalPayroll,
      alertsCount: calc.alerts.length,
      scaleData: JSON.parse(JSON.stringify(scale)) as ScaleRecord,
    };

    const db = await this.getDB();
    if (db && db.objectStoreNames.contains(STORE_GENERATED)) {
      const tx = db.transaction(STORE_GENERATED, 'readwrite');
      await txRequest(tx.objectStore(STORE_GENERATED).put(entry));
    } else {
      const fb = readFallbackStore();
      fb.generatedScales[entry.id] = entry;
      writeFallbackStore(fb);
    }
    return entry;
  }

  public async deleteGeneratedScale(generatedId: string): Promise<void> {
    const db = await this.getDB();
    if (db && db.objectStoreNames.contains(STORE_GENERATED)) {
      const tx = db.transaction(STORE_GENERATED, 'readwrite');
      await txRequest(tx.objectStore(STORE_GENERATED).delete(generatedId));
    } else {
      const fb = readFallbackStore();
      delete fb.generatedScales[generatedId];
      writeFallbackStore(fb);
    }
  }

  public async exportBackup(): Promise<DatabaseBackupPayload> {
    const [scales, auditSnapshots, generatedScales, activeScaleId] =
      await Promise.all([
        this.listScales(),
        this.listAllSnapshots(),
        this.listGeneratedScales(),
        this.getActiveScaleId(),
      ]);
    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      activeScaleId,
      scales,
      auditSnapshots,
      generatedScales,
    };
  }

  public async importBackup(
    payload: DatabaseBackupPayload
  ): Promise<{ importedScales: number; importedSnapshots: number }> {
    if (!payload || !Array.isArray(payload.scales) || payload.scales.length === 0) {
      throw new Error('Arquivo de backup inválido ou sem escalas registradas.');
    }

    const db = await this.getDB();
    let importedScales = 0;
    let importedSnapshots = 0;

    for (const rawScale of payload.scales) {
      const normalized = normalizeScale(rawScale);
      if (db) {
        const tx = db.transaction(STORE_SCALES, 'readwrite');
        await txRequest(tx.objectStore(STORE_SCALES).put(normalized));
      } else {
        const fb = readFallbackStore();
        fb.scales[normalized.id] = normalized;
        writeFallbackStore(fb);
      }
      importedScales++;
    }

    if (Array.isArray(payload.auditSnapshots)) {
      for (const snap of payload.auditSnapshots) {
        if (!snap?.id || !snap?.scaleId) continue;
        if (db) {
          const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
          await txRequest(tx.objectStore(STORE_SNAPSHOTS).put(snap));
        } else {
          const fb = readFallbackStore();
          fb.auditSnapshots[snap.id] = snap;
          writeFallbackStore(fb);
        }
        importedSnapshots++;
      }
    }

    if (Array.isArray(payload.generatedScales)) {
      for (const gen of payload.generatedScales) {
        if (!gen?.id || !gen?.scaleData) continue;
        if (db && db.objectStoreNames.contains(STORE_GENERATED)) {
          const tx = db.transaction(STORE_GENERATED, 'readwrite');
          await txRequest(tx.objectStore(STORE_GENERATED).put(gen));
        } else {
          const fb = readFallbackStore();
          fb.generatedScales[gen.id] = gen;
          writeFallbackStore(fb);
        }
      }
    }

    if (payload.activeScaleId) {
      await this.setActiveScaleId(payload.activeScaleId);
    }

    return { importedScales, importedSnapshots };
  }
}

export const wfmDb = new WfmDatabaseService();
