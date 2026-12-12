import {
  GtdBucket,
  GtdStoreData,
  ProjectColor,
  ProjectItem,
  TaskItem,
} from '../types/gtd';
import { getLocalDateString } from './date';

const STORAGE_KEY = 'flowgtd_store_v1';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function createSeedData(): GtdStoreData {
  return {
    schemaVersion: 1,
    deviceId: generateId(),
    lastModifiedAt: nowIso(),
    tasks: [],
    projects: [],
  };
}

export function loadStore(): GtdStoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      saveStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<GtdStoreData>;
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.projects)) {
      const seed = createSeedData();
      saveStore(seed);
      return seed;
    }
    const today = getLocalDateString(0);
    const normalizedTasks = parsed.tasks.map((t) =>
      !t.deletedAt && !t.completed && t.bucket === 'next' && !t.dueDate
        ? { ...t, dueDate: today }
        : t
    );
    return {
      schemaVersion: 1,
      deviceId: parsed.deviceId || generateId(),
      lastModifiedAt: parsed.lastModifiedAt || nowIso(),
      tasks: normalizedTasks,
      projects: parsed.projects,
    };
  } catch {
    const seed = createSeedData();
    saveStore(seed);
    return seed;
  }
}

export function saveStore(data: GtdStoreData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('保存本地数据失败:', err);
  }
}

export function makeNewTask(params: {
  title: string;
  bucket?: GtdBucket;
  projectId?: string | null;
  contextTag?: string | null;
  waitingFor?: string;
  dueDate?: string | null;
  notes?: string;
}): TaskItem {
  const ts = nowIso();
  return {
    id: generateId(),
    title: params.title.trim(),
    notes: params.notes ?? '',
    bucket: params.bucket ?? 'inbox',
    projectId: params.projectId ?? null,
    contextTag: params.contextTag ?? null,
    waitingFor: params.waitingFor ?? '',
    dueDate: params.dueDate ?? null,
    completed: false,
    completedAt: null,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
}

export function makeNewProject(params: {
  title: string;
  description?: string;
  color?: ProjectColor;
}): ProjectItem {
  const ts = nowIso();
  return {
    id: generateId(),
    title: params.title.trim(),
    description: params.description ?? '',
    color: params.color ?? 'indigo',
    status: 'active',
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
}
