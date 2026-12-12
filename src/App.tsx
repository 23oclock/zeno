import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Bell,
  CheckCircle2,
  Edit3,
  Minus,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { DataSyncModal } from './components/DataSyncModal';
import { NextActionsPane } from './components/NextActionsPane';
import { ProjectModal } from './components/ProjectModal';
import { ProjectsOverview } from './components/ProjectsOverview';
import { SearchModal } from './components/SearchModal';
import { Sidebar } from './components/Sidebar';
import { TaskDetailModal } from './components/TaskDetailModal';
import { TaskListPane } from './components/TaskListPane';
import { BUCKET_META, PROJECT_COLORS } from './constants/gtd';
import { getLocalDateString, getNextRepeatDate } from './lib/date';
import {
  createSeedData,
  loadStore,
  makeNewProject,
  makeNewTask,
  nowIso,
  saveStore,
} from './lib/storage';
import {
  loadWebDavConfig,
  saveWebDavConfig,
  syncWithWebDav,
  WebDavConfig,
} from './lib/webdav';
import {
  GtdBucket,
  GtdStoreData,
  ProjectColor,
  ProjectItem,
  TaskItem,
  ViewId,
} from './types/gtd';

const SWIPE_VIEWS = ['inbox', 'next', 'waiting', 'someday', 'projects'] as const;
type SwipeView = (typeof SWIPE_VIEWS)[number];

const SWIPE_LABELS: Record<SwipeView, string> = {
  inbox: '收集箱',
  next: '行动',
  waiting: '等待',
  someday: '将来',
  projects: '项目',
};

export function App() {
  const [store, setStore] = useState<GtdStoreData>(() => loadStore());
  const [webdavConfig, setWebdavConfig] = useState<WebDavConfig>(() =>
    loadWebDavConfig()
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncBanner, setSyncBanner] = useState<{
    type: 'info' | 'ok' | 'err';
    text: string;
  } | null>(null);
  const [activeView, setActiveView] = useState<ViewId>('inbox');
  const [swipeProgress, setSwipeProgress] = useState<number>(0);
  const [quickTitle, setQuickTitle] = useState('');
  const [addBucket, setAddBucket] = useState<GtdBucket>('inbox');
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<
    | {
        kind: 'move';
        taskId: string;
        fromBucket: GtdBucket;
        toBucket: GtdBucket;
        previousDueDate: string | null;
      }
    | {
        kind: 'toggle';
        taskId: string;
        wasCompleted: boolean;
        createdRepeatTaskId?: string;
        nextRepeatDate?: string;
      }
    | {
        kind: 'notice';
        message: string;
      }
    | {
        kind: 'batchDeleteTasks';
        taskIds: string[];
      }
    | {
        kind: 'batchDeleteProjects';
        projectIds: string[];
        detachedTaskProjects: { taskId: string; projectId: string }[];
      }
    | null
  >(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(
    new Set()
  );
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [activeReminder, setActiveReminder] = useState<TaskItem | null>(null);

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [isDataModalOpen, setIsDataModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const quickInputRef = useRef<HTMLInputElement>(null);
  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const mobileSubScrollRef = useRef<HTMLDivElement>(null);
  const mobilePagerRef = useRef<HTMLDivElement>(null);
  const mobilePaneRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const notifiedKeysRef = useRef<Set<string>>(new Set());
  const isProgrammaticScrollRef = useRef(false);
  const sourceWasSwipeRef = useRef(false);
  const storeRef = useRef(store);
  const webdavConfigRef = useRef(webdavConfig);
  const isSyncingRef = useRef(false);
  const isApplyingRemoteRef = useRef(false);
  const didMountSyncRef = useRef(false);

  storeRef.current = store;
  webdavConfigRef.current = webdavConfig;

  useEffect(() => {
    saveStore(store);
  }, [store]);

  useEffect(() => {
    saveWebDavConfig(webdavConfig);
  }, [webdavConfig]);

  const runWebDavSync = async (
    overrideConfig?: WebDavConfig,
    showSuccessToast = false
  ): Promise<{ ok: boolean; error?: string }> => {
    const cfg = overrideConfig ?? webdavConfigRef.current;
    if (!cfg.enabled) {
      if (showSuccessToast) {
        setActionToast({ kind: 'notice', message: '请先配置并开启坚果云同步' });
      }
      return { ok: false, error: '未开启同步' };
    }
    if (isSyncingRef.current) {
      if (showSuccessToast) {
        setActionToast({ kind: 'notice', message: '正在同步中，请稍候...' });
      }
      return { ok: false, error: '正在同步中' };
    }

    isSyncingRef.current = true;
    setIsSyncing(true);
    setSyncError(null);
    if (showSuccessToast) {
      setSyncBanner({ type: 'info', text: '正在与坚果云同步...' });
    }
    try {
      const { merged, syncedAt } = await syncWithWebDav(cfg, storeRef.current);
      isApplyingRemoteRef.current = true;
      setStore(merged);
      setWebdavConfig((prev) => ({
        ...prev,
        ...cfg,
        lastSyncedAt: syncedAt,
      }));
      if (showSuccessToast) {
        setSyncBanner({ type: 'ok', text: '坚果云同步完成' });
      }
      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 200);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '同步失败，请检查网络';
      setSyncError(msg);
      if (showSuccessToast) {
        setSyncBanner({ type: 'err', text: `同步失败：${msg}` });
      }
      return { ok: false, error: msg };
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  };

  // Auto-sync on startup & when returning to the app
  useEffect(() => {
    if (!didMountSyncRef.current) {
      didMountSyncRef.current = true;
      if (webdavConfigRef.current.enabled && webdavConfigRef.current.autoSync) {
        runWebDavSync();
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const cfg = webdavConfigRef.current;
      if (!cfg.enabled || !cfg.autoSync) return;
      const lastMs = cfg.lastSyncedAt ? new Date(cfg.lastSyncedAt).getTime() : 0;
      if (Date.now() - lastMs > 15000) {
        runWebDavSync();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Debounced auto-sync after local edits
  useEffect(() => {
    if (isApplyingRemoteRef.current) return;
    if (!webdavConfig.enabled || !webdavConfig.autoSync) return;

    const timer = window.setTimeout(() => {
      runWebDavSync();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [store.lastModifiedAt, webdavConfig.enabled, webdavConfig.autoSync]);

  // Keep mobile header & bottom input visible when virtual keyboard opens
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const syncViewport = () => {
      if (window.innerWidth < 768) {
        setViewportHeight(Math.round(vv.height));
        window.scrollTo(0, 0);
      } else {
        setViewportHeight(null);
      }
    };

    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        quickInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setIsSearchOpen(true);
      } else if (e.key === 'Escape') {
        setEditingTask(null);
        setIsProjectModalOpen(false);
        setIsDataModalOpen(false);
        setIsSearchOpen(false);
        setIsMobileMenuOpen(false);
        setSelectedTaskIds(new Set());
        setSelectedProjectIds(new Set());
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Periodic reminder checker for tasks with reminderEnabled + dueDate + dueTime
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      for (const task of store.tasks) {
        if (
          task.deletedAt ||
          task.completed ||
          !task.reminderEnabled ||
          !task.dueDate ||
          !task.dueTime
        ) {
          continue;
        }
        const key = `${task.id}@${task.dueDate}T${task.dueTime}`;
        if (notifiedKeysRef.current.has(key)) continue;

        const [y, m, d] = task.dueDate.split('-').map(Number);
        const [hh, mm] = task.dueTime.split(':').map(Number);
        const targetMs = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0).getTime();

        if (now >= targetMs && now - targetMs < 15 * 60 * 1000) {
          notifiedKeysRef.current.add(key);
          setActiveReminder(task);
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification('Zeno 到点提醒', {
                body: `${task.title}（${task.dueTime}）`,
                icon: '/icon.svg',
              });
            } catch {
              // Fallback handled by in-app reminder banner
            }
          }
          break;
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 10000);
    return () => window.clearInterval(timer);
  }, [store.tasks]);

  useEffect(() => {
    if (!lastAddedId) return;
    const t = window.setTimeout(() => setLastAddedId(null), 1400);
    return () => window.clearTimeout(t);
  }, [lastAddedId]);

  useEffect(() => {
    if (!actionToast) return;
    const t = window.setTimeout(() => setActionToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [actionToast]);

  useEffect(() => {
    if (!syncBanner || syncBanner.type === 'info') return;
    const t = window.setTimeout(() => setSyncBanner(null), 2500);
    return () => window.clearTimeout(t);
  }, [syncBanner]);

  // Reset quick-add target bucket & clear selection whenever switching views
  useEffect(() => {
    setAddBucket('inbox');
    setSelectedTaskIds(new Set());
    setSelectedProjectIds(new Set());
  }, [activeView]);

  // Jump pager position synchronously before paint when activeView changed via click/back
  useLayoutEffect(() => {
    const idx = SWIPE_VIEWS.indexOf(activeView as SwipeView);
    if (idx === -1) return;

    if (sourceWasSwipeRef.current) {
      sourceWasSwipeRef.current = false;
      return;
    }

    const pager = mobilePagerRef.current;
    if (!pager) return;
    const width = pager.clientWidth;
    if (width <= 0) return;

    const targetLeft = idx * width;
    if (Math.abs(pager.scrollLeft - targetLeft) > 2) {
      isProgrammaticScrollRef.current = true;
      pager.scrollLeft = targetLeft;
      setSwipeProgress(idx);
      requestAnimationFrame(() => {
        isProgrammaticScrollRef.current = false;
      });
    } else {
      setSwipeProgress(idx);
    }
  }, [activeView]);

  const handlePagerScroll = () => {
    const pager = mobilePagerRef.current;
    if (!pager) return;

    const width = pager.clientWidth;
    if (width <= 0) return;

    const rawProgress = Math.max(
      0,
      Math.min(SWIPE_VIEWS.length - 1, pager.scrollLeft / width)
    );
    setSwipeProgress(rawProgress);

    if (isProgrammaticScrollRef.current) return;

    const nearestIdx = Math.round(rawProgress);
    const nextView = SWIPE_VIEWS[nearestIdx];
    if (nextView && nextView !== activeView) {
      sourceWasSwipeRef.current = true;
      setActiveView(nextView);
    }
  };

  const activeTasks = useMemo(
    () => store.tasks.filter((t) => !t.deletedAt),
    [store.tasks]
  );

  const activeProjects = useMemo(
    () =>
      store.projects
        .filter((p) => !p.deletedAt)
        .sort((a, b) => {
          const aHas = typeof a.order === 'number';
          const bHas = typeof b.order === 'number';
          if (aHas && bHas && a.order !== b.order) {
            return (a.order as number) - (b.order as number);
          }
          if (aHas && !bHas) return -1;
          if (!aHas && bHas) return 1;
          return a.createdAt.localeCompare(b.createdAt);
        }),
    [store.projects]
  );

  const projectMap = useMemo(() => {
    const map: Record<string, ProjectItem> = {};
    for (const p of activeProjects) {
      map[p.id] = p;
    }
    return map;
  }, [activeProjects]);

  const counts = useMemo(() => {
    const res: Record<GtdBucket | 'completed' | 'projects', number> = {
      inbox: 0,
      next: 0,
      waiting: 0,
      someday: 0,
      completed: 0,
      projects: activeProjects.filter((p) => p.status !== 'completed').length,
    };
    for (const t of activeTasks) {
      if (t.completed) {
        res.completed += 1;
      } else {
        res[t.bucket] += 1;
      }
    }
    return res;
  }, [activeTasks, activeProjects]);

  const projectTaskCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of activeTasks) {
      if (!t.completed && t.projectId) {
        map[t.projectId] = (map[t.projectId] || 0) + 1;
      }
    }
    return map;
  }, [activeTasks]);

  const currentProjectId = activeView.startsWith('project:')
    ? activeView.slice('project:'.length)
    : null;
  const currentProject = currentProjectId ? projectMap[currentProjectId] ?? null : null;
  const isSubView = activeView === 'completed' || currentProject !== null;
  const showQuickAdd = activeView !== 'projects' && activeView !== 'completed';

  const getTasksForView = (view: ViewId): TaskItem[] => {
    let list = activeTasks;

    if (view === 'completed') {
      list = list.filter((t) => t.completed);
    } else if (view.startsWith('project:')) {
      const pid = view.slice('project:'.length);
      list = list.filter((t) => t.projectId === pid);
    } else if (
      view === 'inbox' ||
      view === 'next' ||
      view === 'waiting' ||
      view === 'someday'
    ) {
      list = list.filter((t) => !t.completed && t.bucket === view);
    } else {
      return [];
    }

    return [...list].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const aHasOrder = typeof a.order === 'number';
      const bHasOrder = typeof b.order === 'number';
      if (aHasOrder && bHasOrder && a.order !== b.order) {
        return (a.order as number) - (b.order as number);
      }
      if (aHasOrder && !bHasOrder) return -1;
      if (!aHasOrder && bHasOrder) return 1;
      if (view === 'next' && !a.completed) {
        const aKey = a.dueDate ? `${a.dueDate}T${a.dueTime || '99:99'}` : null;
        const bKey = b.dueDate ? `${b.dueDate}T${b.dueTime || '99:99'}` : null;
        if (aKey && bKey && aKey !== bKey) return aKey.localeCompare(bKey);
        if (aKey && !bKey) return -1;
        if (!aKey && bKey) return 1;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  };

  const updateStore = (updater: (prev: GtdStoreData) => GtdStoreData) => {
    setStore((prev) => ({ ...updater(prev), lastModifiedAt: nowIso() }));
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || !showQuickAdd) return;

    const targetBucket: GtdBucket = addBucket;
    const targetProjectId: string | null = currentProject ? currentProject.id : null;

    // Deduplicate only within Inbox, scoped by projectId (different projects are treated as distinct)
    if (targetBucket === 'inbox') {
      const normalizedTitle = title.toLowerCase();
      const duplicate = activeTasks.find(
        (t) =>
          !t.completed &&
          t.bucket === 'inbox' &&
          (t.projectId ?? null) === (targetProjectId ?? null) &&
          t.title.trim().toLowerCase() === normalizedTitle
      );
      if (duplicate) {
        setQuickTitle('');
        setLastAddedId(duplicate.id);
        setActionToast({ kind: 'notice', message: '收集箱中已有相同任务' });
        quickInputRef.current?.focus();
        requestAnimationFrame(() => {
          const targetEl = document.querySelector(`[data-task-id="${duplicate.id}"]`);
          targetEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
        return;
      }
    }

    const newTask = makeNewTask({
      title,
      bucket: targetBucket,
      projectId: targetProjectId,
      dueDate: targetBucket === 'next' ? getLocalDateString(0) : null,
    });

    updateStore((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }));
    setQuickTitle('');
    setLastAddedId(newTask.id);

    const visibleInCurrentView =
      currentProject !== null || activeView === targetBucket;
    if (!visibleInCurrentView) {
      setActionToast({
        kind: 'notice',
        message: `已放入「${BUCKET_META[targetBucket].label}」`,
      });
    }

    quickInputRef.current?.focus();

    if (visibleInCurrentView) {
      requestAnimationFrame(() => {
        const targetEl = document.querySelector(`[data-task-id="${newTask.id}"]`);
        if (targetEl) {
          targetEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } else {
          desktopScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          mobileSubScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          mobilePaneRefs.current[activeView]?.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }
  };

  const handleToggleComplete = (id: string) => {
    const existing = store.tasks.find((t) => t.id === id);
    if (!existing) return;

    const ts = nowIso();
    const wasCompleted = existing.completed;
    let createdRepeatTask: TaskItem | null = null;
    let nextRepeatDate: string | undefined;

    if (!wasCompleted && existing.repeatRule && existing.repeatRule !== 'none') {
      nextRepeatDate = getNextRepeatDate(existing.dueDate, existing.repeatRule);
      createdRepeatTask = {
        ...makeNewTask({
          title: existing.title,
          notes: existing.notes,
          bucket: 'next',
          projectId: existing.projectId,
          waitingFor: existing.waitingFor,
          dueDate: nextRepeatDate,
        }),
        dueTime: existing.dueTime ?? null,
        repeatRule: existing.repeatRule,
        reminderEnabled: Boolean(existing.reminderEnabled),
      };
    }

    updateStore((prev) => ({
      ...prev,
      tasks: [
        ...(createdRepeatTask ? [createdRepeatTask] : []),
        ...prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                completed: !wasCompleted,
                completedAt: !wasCompleted ? ts : null,
                updatedAt: ts,
              }
            : t
        ),
      ],
    }));
    if (activeReminder?.id === id) {
      setActiveReminder(null);
    }
    setActionToast({
      kind: 'toggle',
      taskId: id,
      wasCompleted,
      createdRepeatTaskId: createdRepeatTask?.id,
      nextRepeatDate,
    });
  };

  const handleMoveBucket = (id: string, bucket: GtdBucket) => {
    const existing = store.tasks.find((t) => t.id === id);
    if (!existing || existing.bucket === bucket) return;

    const ts = nowIso();
    const fromBucket = existing.bucket;
    const previousDueDate = existing.dueDate;
    const autoDueDate =
      bucket === 'next' && !existing.dueDate
        ? getLocalDateString(0)
        : existing.dueDate;

    updateStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id
          ? { ...t, bucket, dueDate: autoDueDate, updatedAt: ts }
          : t
      ),
    }));
    setActionToast({
      kind: 'move',
      taskId: id,
      fromBucket,
      toBucket: bucket,
      previousDueDate,
    });
  };

  const handleUndoAction = () => {
    if (!actionToast || actionToast.kind === 'notice') return;
    const ts = nowIso();
    if (actionToast.kind === 'move') {
      const { taskId, fromBucket, previousDueDate } = actionToast;
      updateStore((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? { ...t, bucket: fromBucket, dueDate: previousDueDate, updatedAt: ts }
            : t
        ),
      }));
      setLastAddedId(taskId);
    } else if (actionToast.kind === 'batchDeleteTasks') {
      const idSet = new Set(actionToast.taskIds);
      updateStore((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          idSet.has(t.id) ? { ...t, deletedAt: null, updatedAt: ts } : t
        ),
      }));
    } else if (actionToast.kind === 'batchDeleteProjects') {
      const projSet = new Set(actionToast.projectIds);
      const restoreMap = new Map(
        actionToast.detachedTaskProjects.map((x) => [x.taskId, x.projectId])
      );
      updateStore((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          projSet.has(p.id) ? { ...p, deletedAt: null, updatedAt: ts } : p
        ),
        tasks: prev.tasks.map((t) =>
          restoreMap.has(t.id)
            ? { ...t, projectId: restoreMap.get(t.id) ?? null, updatedAt: ts }
            : t
        ),
      }));
    } else {
      const { taskId, wasCompleted, createdRepeatTaskId } = actionToast;
      updateStore((prev) => ({
        ...prev,
        tasks: prev.tasks
          .filter((t) => t.id !== createdRepeatTaskId)
          .map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  completed: wasCompleted,
                  completedAt: wasCompleted ? ts : null,
                  updatedAt: ts,
                }
              : t
          ),
      }));
      setLastAddedId(taskId);
    }
    setActionToast(null);
  };

  const handleRescheduleOverdueToToday = () => {
    const today = getLocalDateString(0);
    const ts = nowIso();
    updateStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        !t.deletedAt &&
        !t.completed &&
        t.bucket === 'next' &&
        t.dueDate &&
        t.dueDate < today
          ? { ...t, dueDate: today, updatedAt: ts }
          : t
      ),
    }));
  };

  const handleSaveTask = (updated: TaskItem) => {
    updateStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
    }));
  };

  const handleDeleteTask = (id: string) => {
    const ts = nowIso();
    updateStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, deletedAt: ts, updatedAt: ts } : t
      ),
    }));
  };

  const handleCreateProject = (data: {
    title: string;
    description: string;
    color: ProjectColor;
  }) => {
    const project = makeNewProject(data);
    updateStore((prev) => ({
      ...prev,
      projects: [...prev.projects, project],
    }));
    setActiveView(`project:${project.id}`);
  };

  const handleUpdateProject = (project: ProjectItem) => {
    updateStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === project.id ? project : p)),
    }));
  };

  const handleDeleteProject = (id: string) => {
    const ts = nowIso();
    updateStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === id ? { ...p, deletedAt: ts, updatedAt: ts } : p
      ),
      tasks: prev.tasks.map((t) =>
        t.projectId === id ? { ...t, projectId: null, updatedAt: ts } : t
      ),
    }));
    if (activeView === `project:${id}`) {
      setActiveView('projects');
    }
  };

  const handleReorderTasks = (orderedIds: string[]) => {
    const ts = nowIso();
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    updateStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        orderMap.has(t.id)
          ? { ...t, order: orderMap.get(t.id), updatedAt: ts }
          : t
      ),
    }));
  };

  const handleReorderProjects = (orderedIds: string[]) => {
    const ts = nowIso();
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    updateStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        orderMap.has(p.id)
          ? { ...p, order: orderMap.get(p.id), updatedAt: ts }
          : p
      ),
    }));
  };

  const handleToggleSelectTask = (id: string) => {
    setSelectedProjectIds(new Set());
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectProject = (id: string) => {
    setSelectedTaskIds(new Set());
    setSelectedProjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isSelectingProjects = activeView === 'projects';
  const selectedCount = isSelectingProjects
    ? selectedProjectIds.size
    : selectedTaskIds.size;

  const handleSelectAllCurrent = () => {
    if (isSelectingProjects) {
      setSelectedProjectIds(new Set(activeProjects.map((p) => p.id)));
    } else {
      const currentList = getTasksForView(activeView);
      setSelectedTaskIds(new Set(currentList.map((t) => t.id)));
    }
  };

  const handleInvertSelectCurrent = () => {
    if (isSelectingProjects) {
      setSelectedProjectIds((prev) => {
        const next = new Set<string>();
        for (const p of activeProjects) {
          if (!prev.has(p.id)) next.add(p.id);
        }
        return next;
      });
    } else {
      const currentList = getTasksForView(activeView);
      setSelectedTaskIds((prev) => {
        const next = new Set<string>();
        for (const t of currentList) {
          if (!prev.has(t.id)) next.add(t.id);
        }
        return next;
      });
    }
  };

  const handleClearSelection = () => {
    setSelectedTaskIds(new Set());
    setSelectedProjectIds(new Set());
  };

  const handleBatchDelete = () => {
    const ts = nowIso();
    if (isSelectingProjects && selectedProjectIds.size > 0) {
      const projectIds = Array.from(selectedProjectIds);
      const idSet = new Set(projectIds);
      const detachedTaskProjects = store.tasks
        .filter((t) => !t.deletedAt && t.projectId && idSet.has(t.projectId))
        .map((t) => ({ taskId: t.id, projectId: t.projectId as string }));

      updateStore((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          idSet.has(p.id) ? { ...p, deletedAt: ts, updatedAt: ts } : p
        ),
        tasks: prev.tasks.map((t) =>
          t.projectId && idSet.has(t.projectId)
            ? { ...t, projectId: null, updatedAt: ts }
            : t
        ),
      }));
      setSelectedProjectIds(new Set());
      setActionToast({
        kind: 'batchDeleteProjects',
        projectIds,
        detachedTaskProjects,
      });
    } else if (!isSelectingProjects && selectedTaskIds.size > 0) {
      const taskIds = Array.from(selectedTaskIds);
      const idSet = new Set(taskIds);
      updateStore((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          idSet.has(t.id) ? { ...t, deletedAt: ts, updatedAt: ts } : t
        ),
      }));
      setSelectedTaskIds(new Set());
      setActionToast({ kind: 'batchDeleteTasks', taskIds });
    }
  };

  const pageTitle = useMemo(() => {
    if (activeView === 'projects') return '全部项目';
    if (activeView === 'completed') return '已完成';
    if (currentProject) return currentProject.title;
    return BUCKET_META[activeView as GtdBucket].label;
  }, [activeView, currentProject]);

  const inputPlaceholder = currentProject
    ? `添加到「${currentProject.title}」...`
    : `添加到${BUCKET_META[addBucket].label}...`;

  const desktopTasks = useMemo(
    () => getTasksForView(activeView),
    [activeTasks, activeView]
  );

  const isTauriDesktop =
    typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

  const highlightedTabIdx = Math.round(swipeProgress);

  return (
    <div
      className="relative flex h-[100dvh] overflow-hidden bg-slate-50 text-slate-900"
      style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
    >
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        counts={counts}
        projects={activeProjects}
        projectTaskCounts={projectTaskCounts}
        onOpenNewProject={() => {
          setEditingProject(null);
          setIsProjectModalOpen(true);
        }}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenDataModal={() => setIsDataModalOpen(true)}
        onManualSync={() => {
          runWebDavSync(undefined, true);
        }}
        isSyncEnabled={webdavConfig.enabled}
        isSyncing={isSyncing}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Desktop Header */}
        <header
          data-tauri-drag-region
          className="hidden md:flex shrink-0 items-center justify-between bg-white/95 backdrop-blur border-b border-slate-200/70 pl-8 pr-3 h-14 select-none"
        >
          <div
            data-tauri-drag-region
            className="flex-1 flex items-center justify-center min-w-0"
          >
            <div className="w-full max-w-2xl flex items-center gap-2 min-w-0">
              {isSubView && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveView(currentProject ? 'projects' : 'inbox')
                  }
                  className="rounded-lg p-1 -ml-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="返回"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              {currentProject && (
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    PROJECT_COLORS[currentProject.color].dot
                  }`}
                />
              )}
              <h2
                data-tauri-drag-region
                className="truncate text-lg font-bold tracking-tight text-slate-900"
              >
                {pageTitle}
              </h2>
              {currentProject && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProject(currentProject);
                    setIsProjectModalOpen(true);
                  }}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                  title="编辑项目"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {isTauriDesktop && (
            <div className="flex items-center gap-0.5 shrink-0 pl-2">
              <button
                type="button"
                onClick={() => getCurrentWindow().minimize()}
                title="最小化"
                aria-label="最小化"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => getCurrentWindow().toggleMaximize()}
                title="最大化 / 还原"
                aria-label="最大化"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => getCurrentWindow().close()}
                title="关闭"
                aria-label="关闭"
                className="rounded-lg p-2 text-slate-400 hover:bg-rose-500 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </header>

        {/* Mobile Compact Header: single-row tabs + single menu button */}
        <header className="md:hidden relative shrink-0 bg-white/95 backdrop-blur border-b border-slate-200/70 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-0 z-20">
          {isSubView ? (
            <div className="flex items-center justify-between gap-2 h-11">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    setActiveView(currentProject ? 'projects' : 'inbox')
                  }
                  className="rounded-lg p-1.5 -ml-1 text-slate-500 hover:bg-slate-100"
                  aria-label="返回"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                {currentProject && (
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      PROJECT_COLORS[currentProject.color].dot
                    }`}
                  />
                )}
                <h2 className="truncate text-base font-semibold text-slate-900">
                  {pageTitle}
                </h2>
                {currentProject && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProject(currentProject);
                      setIsProjectModalOpen(true);
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                    title="编辑项目"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsMobileMenuOpen((v) => !v)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 shrink-0"
                aria-label="更多"
              >
                <MoreHorizontal className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-1 h-11">
              <div className="relative flex-1 grid grid-cols-5 h-full">
                {SWIPE_VIEWS.map((view, idx) => {
                  const isActive = highlightedTabIdx === idx;
                  const count = counts[view];
                  return (
                    <button
                      key={view}
                      type="button"
                      onClick={() => setActiveView(view)}
                      className={`flex items-center justify-center whitespace-nowrap text-xs transition-colors ${
                        isActive
                          ? 'text-indigo-600 font-semibold'
                          : 'text-slate-400 font-medium'
                      }`}
                    >
                      <span>{SWIPE_LABELS[view]}</span>
                      {count > 0 && (
                        <span
                          className={`ml-0.5 text-[10px] tabular-nums ${
                            isActive ? 'text-indigo-500' : 'text-slate-400/80'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
                <div
                  className="pointer-events-none absolute bottom-0 left-0 w-1/5 flex justify-center"
                  style={{
                    transform: `translateX(${swipeProgress * 100}%)`,
                  }}
                >
                  <span className="h-0.5 w-7 rounded-full bg-indigo-600" />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsMobileMenuOpen((v) => !v)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 shrink-0"
                aria-label="更多"
              >
                {isSyncing ? (
                  <RefreshCw className="h-4 w-4 animate-spin text-indigo-600" />
                ) : (
                  <MoreHorizontal className="h-5 w-5" />
                )}
              </button>
            </div>
          )}

          {isMobileMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setIsMobileMenuOpen(false)}
              />
              <div className="absolute right-3 top-full mt-1.5 z-30 w-44 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsSearchOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Search className="h-4 w-4 text-slate-400" />
                  搜索任务
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setActiveView('completed');
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-slate-400" />
                    已完成
                  </span>
                  {counts.completed > 0 && (
                    <span className="text-slate-400">{counts.completed}</span>
                  )}
                </button>
                {webdavConfig.enabled && (
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      runWebDavSync(undefined, true);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50/60 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}
                    />
                    {isSyncing ? '正在同步...' : '立即同步'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsDataModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-4 w-4 text-slate-400" />
                  同步与备份
                </button>
              </div>
            </>
          )}
        </header>

        {/* In-App Due Reminder Banner */}
        {activeReminder && (
          <div className="shrink-0 bg-indigo-600 text-white px-4 sm:px-8 py-2.5">
            <div className="mx-auto max-w-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <Bell className="h-4 w-4 shrink-0" />
                <span className="truncate font-medium">
                  提醒：{activeReminder.title}
                  {activeReminder.dueTime ? `（${activeReminder.dueTime}）` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleComplete(activeReminder.id)}
                  className="rounded-lg bg-white/20 px-2.5 py-1 text-xs font-semibold hover:bg-white/30"
                >
                  完成
                </button>
                <button
                  type="button"
                  onClick={() => setActiveReminder(null)}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/20"
                  aria-label="关闭提醒"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Content Area */}
        <div
          ref={desktopScrollRef}
          className="hidden md:block flex-1 overflow-y-auto px-8 pt-4 pb-2"
        >
          <div className="mx-auto max-w-2xl min-h-full flex flex-col">
            {activeView === 'projects' ? (
              <ProjectsOverview
                projects={activeProjects}
                tasks={activeTasks}
                selectedProjectIds={selectedProjectIds}
                onToggleSelectProject={handleToggleSelectProject}
                onReorderProjects={handleReorderProjects}
                onSelectProject={(pid) => setActiveView(`project:${pid}`)}
                onOpenNewProject={() => {
                  setEditingProject(null);
                  setIsProjectModalOpen(true);
                }}
              />
            ) : activeView === 'next' ? (
              <NextActionsPane
                tasks={desktopTasks}
                projectMap={projectMap}
                lastAddedId={lastAddedId}
                selectedTaskIds={selectedTaskIds}
                onToggleSelectTask={handleToggleSelectTask}
                onReorderTasks={handleReorderTasks}
                onToggleComplete={handleToggleComplete}
                onMoveBucket={handleMoveBucket}
                onOpenDetail={setEditingTask}
                onSelectProject={(pid) => setActiveView(`project:${pid}`)}
                onRescheduleOverdueToToday={handleRescheduleOverdueToToday}
              />
            ) : (
              <TaskListPane
                tasks={desktopTasks}
                projectMap={projectMap}
                emptyText={
                  activeView === 'completed'
                    ? '暂无已完成的任务'
                    : currentProject
                    ? '该项目下暂无任务，在下方直接输入拆解第一步'
                    : BUCKET_META[activeView as GtdBucket]?.emptyTitle
                }
                showBucketQuickActions={activeView === 'inbox'}
                showBucketBadge={currentProject !== null}
                lastAddedId={lastAddedId}
                selectedTaskIds={selectedTaskIds}
                onToggleSelectTask={handleToggleSelectTask}
                onReorderTasks={handleReorderTasks}
                onToggleComplete={handleToggleComplete}
                onMoveBucket={handleMoveBucket}
                onOpenDetail={setEditingTask}
                onSelectProject={(pid) => setActiveView(`project:${pid}`)}
              />
            )}
          </div>
        </div>

        {/* Mobile Content Area: Sub-view OR Horizontal Swipeable Pager */}
        {isSubView ? (
          <div
            ref={mobileSubScrollRef}
            className="md:hidden flex-1 overflow-y-auto px-4 py-3"
          >
            <TaskListPane
              tasks={desktopTasks}
              projectMap={projectMap}
              emptyText={
                activeView === 'completed'
                  ? '暂无已完成的任务'
                  : '该项目下暂无任务，在下方直接输入拆解第一步'
              }
              showBucketBadge={currentProject !== null}
              lastAddedId={lastAddedId}
              selectedTaskIds={selectedTaskIds}
              onToggleSelectTask={handleToggleSelectTask}
              onReorderTasks={handleReorderTasks}
              onToggleComplete={handleToggleComplete}
              onMoveBucket={handleMoveBucket}
              onOpenDetail={setEditingTask}
              onSelectProject={(pid) => setActiveView(`project:${pid}`)}
            />
          </div>
        ) : (
          <div
            ref={mobilePagerRef}
            onScroll={handlePagerScroll}
            className="md:hidden flex-1 flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
          >
            {SWIPE_VIEWS.map((view) => (
              <div
                key={view}
                ref={(el) => {
                  mobilePaneRefs.current[view] = el;
                }}
                className="w-full shrink-0 snap-center snap-always h-full overflow-y-auto px-4 pt-3 pb-1 flex flex-col"
              >
                {view === 'projects' ? (
                  <ProjectsOverview
                    projects={activeProjects}
                    tasks={activeTasks}
                    selectedProjectIds={selectedProjectIds}
                    onToggleSelectProject={handleToggleSelectProject}
                    onReorderProjects={handleReorderProjects}
                    onSelectProject={(pid) => setActiveView(`project:${pid}`)}
                    onOpenNewProject={() => {
                      setEditingProject(null);
                      setIsProjectModalOpen(true);
                    }}
                  />
                ) : view === 'next' ? (
                  <NextActionsPane
                    tasks={getTasksForView('next')}
                    projectMap={projectMap}
                    lastAddedId={lastAddedId}
                    selectedTaskIds={selectedTaskIds}
                    onToggleSelectTask={handleToggleSelectTask}
                    onReorderTasks={handleReorderTasks}
                    onToggleComplete={handleToggleComplete}
                    onMoveBucket={handleMoveBucket}
                    onOpenDetail={setEditingTask}
                    onSelectProject={(pid) => setActiveView(`project:${pid}`)}
                    onRescheduleOverdueToToday={handleRescheduleOverdueToToday}
                  />
                ) : (
                  <TaskListPane
                    tasks={getTasksForView(view)}
                    projectMap={projectMap}
                    emptyText={BUCKET_META[view].emptyTitle}
                    showBucketQuickActions={view === 'inbox'}
                    lastAddedId={lastAddedId}
                    selectedTaskIds={selectedTaskIds}
                    onToggleSelectTask={handleToggleSelectTask}
                    onReorderTasks={handleReorderTasks}
                    onToggleComplete={handleToggleComplete}
                    onMoveBucket={handleMoveBucket}
                    onOpenDetail={setEditingTask}
                    onSelectProject={(pid) => setActiveView(`project:${pid}`)}
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Floating Action Feedback Toast */}
        {actionToast && (
          <div className="pointer-events-none absolute inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-20 z-[60] flex justify-center">
            <div className="pointer-events-auto flex items-center gap-3 rounded-xl bg-slate-900/90 px-3.5 py-2 text-xs text-white shadow-lg backdrop-blur">
              <span>
                {actionToast.kind === 'notice'
                  ? actionToast.message
                  : actionToast.kind === 'batchDeleteTasks'
                  ? `已删除 ${actionToast.taskIds.length} 项任务`
                  : actionToast.kind === 'batchDeleteProjects'
                  ? `已删除 ${actionToast.projectIds.length} 个项目`
                  : actionToast.kind === 'move'
                  ? `已移至「${BUCKET_META[actionToast.toBucket].label}」`
                  : actionToast.wasCompleted
                  ? '已恢复为未完成'
                  : actionToast.nextRepeatDate
                  ? `已完成，下次排期 ${actionToast.nextRepeatDate.slice(5)}`
                  : '已完成任务'}
              </span>
              {actionToast.kind !== 'notice' && (
                <button
                  type="button"
                  onClick={handleUndoAction}
                  className="font-semibold text-indigo-300 hover:text-indigo-200"
                >
                  撤销
                </button>
              )}
            </div>
          </div>
        )}

        {/* Bottom Dock: Batch Selection Bar OR Quick-Capture Dock */}
        {selectedCount > 0 ? (
          <div className="shrink-0 border-t border-slate-200/80 bg-white/95 backdrop-blur px-4 sm:px-8 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
            <div className="mx-auto max-w-2xl flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                已选 {selectedCount} 项
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectAllCurrent}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  全选
                </button>
                <button
                  type="button"
                  onClick={handleInvertSelectCurrent}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  反选
                </button>
                <button
                  type="button"
                  onClick={handleBatchDelete}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  删除
                </button>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  取消
                </button>
              </div>
            </div>
          </div>
        ) : (
          showQuickAdd && (
            <div className="shrink-0 border-t border-slate-200/70 bg-white/95 backdrop-blur px-4 sm:px-8 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
              <form
                onSubmit={handleQuickAdd}
                className="mx-auto max-w-2xl flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-indigo-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-100 transition-all"
              >
                <Plus className="h-4 w-4 shrink-0 text-indigo-500" />
                <input
                  ref={quickInputRef}
                  type="text"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={inputPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <select
                  aria-label="新建任务目标分类"
                  value={addBucket}
                  onChange={(e) => setAddBucket(e.target.value as GtdBucket)}
                  className="shrink-0 rounded-lg bg-slate-200/70 px-1.5 py-1 text-xs text-slate-700 focus:outline-none cursor-pointer"
                >
                  <option value="inbox">收集箱</option>
                  <option value="next">行动</option>
                  <option value="waiting">等待</option>
                  <option value="someday">将来</option>
                </select>
                <button
                  type="submit"
                  disabled={!quickTitle.trim()}
                  aria-label="添加任务"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition-all hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </form>
            </div>
          )
        )}
      </main>

      {/* Top Sync Feedback Pill (always visible near top header) */}
      {syncBanner && (
        <div className="pointer-events-none absolute inset-x-4 top-14 md:top-4 z-[70] flex justify-center">
          <div
            className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium shadow-lg ${
              syncBanner.type === 'ok'
                ? 'bg-emerald-600 text-white'
                : syncBanner.type === 'err'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-900/90 text-white'
            }`}
          >
            {syncBanner.type === 'info' ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : syncBanner.type === 'ok' ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : null}
            <span>{syncBanner.text}</span>
          </div>
        </div>
      )}

      <TaskDetailModal
        task={editingTask}
        projects={activeProjects}
        onClose={() => setEditingTask(null)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      <ProjectModal
        isOpen={isProjectModalOpen}
        editingProject={editingProject}
        onClose={() => setIsProjectModalOpen(false)}
        onCreate={handleCreateProject}
        onUpdate={handleUpdateProject}
        onDelete={handleDeleteProject}
      />

      <DataSyncModal
        isOpen={isDataModalOpen}
        store={store}
        webdavConfig={webdavConfig}
        isSyncing={isSyncing}
        syncError={syncError}
        onClose={() => setIsDataModalOpen(false)}
        onSaveWebDavConfig={(nextConfig, triggerSync) => {
          setWebdavConfig(nextConfig);
          setSyncError(null);
          if (triggerSync) {
            runWebDavSync(nextConfig, true);
          }
        }}
        onManualSync={() => runWebDavSync(undefined, true)}
        onImport={(imported) => setStore(imported)}
        onResetSeed={() => setStore(createSeedData())}
      />

      <SearchModal
        isOpen={isSearchOpen}
        tasks={activeTasks}
        projectMap={projectMap}
        onClose={() => setIsSearchOpen(false)}
        onSelectTask={(task) => setEditingTask(task)}
      />
    </div>
  );
}

export default App;
