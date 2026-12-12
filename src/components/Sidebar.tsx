import React from 'react';
import {
  CheckCircle2,
  Clock,
  FolderKanban,
  Inbox,
  Lightbulb,
  Plus,
  RefreshCw,
  Search,
  Zap,
} from 'lucide-react';
import { PROJECT_COLORS } from '../constants/gtd';
import { GtdBucket, ProjectItem, ViewId } from '../types/gtd';

interface SidebarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  counts: Record<GtdBucket | 'completed' | 'projects', number>;
  projects: ProjectItem[];
  projectTaskCounts: Record<string, number>;
  onOpenNewProject: () => void;
  onOpenSearch: () => void;
  onOpenDataModal: () => void;
  onManualSync?: () => void;
  isSyncEnabled?: boolean;
  isSyncing?: boolean;
}

const BUCKET_NAV: {
  id: GtdBucket;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'inbox', label: '收集箱', icon: Inbox },
  { id: 'next', label: '下一步行动', icon: Zap },
  { id: 'waiting', label: '等待中', icon: Clock },
  { id: 'someday', label: '将来 / 也许', icon: Lightbulb },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  counts,
  projects,
  projectTaskCounts,
  onOpenNewProject,
  onOpenSearch,
  onOpenDataModal,
  onManualSync,
  isSyncEnabled = false,
  isSyncing = false,
}) => {
  const activeProjects = projects.filter((p) => !p.deletedAt && p.status !== 'completed');

  return (
    <aside className="hidden md:flex md:w-56 md:flex-col md:border-r md:border-slate-200/80 md:bg-white">
      <div
        data-tauri-drag-region
        className="px-5 py-4 flex items-center gap-2 select-none"
      >
        <div className="pointer-events-none h-6 w-6 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
          <CheckCircle2 className="h-4 w-4" />
        </div>
        <span className="pointer-events-none text-sm font-bold tracking-tight text-slate-900">
          Zeno
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-6">
        <div className="space-y-0.5">
          {BUCKET_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            const count = counts[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-medium'
                    : 'text-slate-600 hover:bg-slate-100/80'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {count > 0 && (
                  <span className="text-xs text-slate-400">{count}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-0.5 pt-2 border-t border-slate-100">
          <div
            className={`flex items-center justify-between rounded-lg pr-1.5 transition-colors ${
              activeView === 'projects'
                ? 'bg-indigo-50 text-indigo-700 font-medium'
                : 'text-slate-600 hover:bg-slate-100/80'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectView('projects')}
              className="flex-1 flex items-center gap-2.5 px-2.5 py-2 text-sm text-left"
            >
              <FolderKanban
                className={`h-4 w-4 ${
                  activeView === 'projects' ? 'text-indigo-600' : 'text-slate-400'
                }`}
              />
              <span>项目</span>
            </button>
            <button
              type="button"
              onClick={onOpenNewProject}
              title="新建项目"
              className="rounded p-1 text-slate-400 hover:bg-white/80 hover:text-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeProjects.map((project) => {
            const viewKey: ViewId = `project:${project.id}`;
            const isActive = activeView === viewKey;
            const colorMeta = PROJECT_COLORS[project.color];
            const count = projectTaskCounts[project.id] || 0;
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => onSelectView(viewKey)}
                className={`w-full flex items-center justify-between rounded-lg pl-5 pr-2.5 py-1.5 text-sm transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-medium'
                    : 'text-slate-600 hover:bg-slate-100/80'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${colorMeta.dot}`} />
                  <span className="truncate">{project.title}</span>
                </span>
                {count > 0 && <span className="ml-2 text-xs text-slate-400">{count}</span>}
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onSelectView('completed')}
            className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
              activeView === 'completed'
                ? 'bg-indigo-50 text-indigo-700 font-medium'
                : 'text-slate-500 hover:bg-slate-100/80'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-slate-400" />
              已完成
            </span>
            {counts.completed > 0 && (
              <span className="text-xs text-slate-400">{counts.completed}</span>
            )}
          </button>
        </div>
      </nav>

      <div className="p-3 space-y-1">
        <button
          type="button"
          onClick={onOpenSearch}
          className="w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            搜索任务
          </span>
          <span className="text-[10px] text-slate-400">Ctrl+F</span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenDataModal}
            className="flex-1 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                isSyncing
                  ? 'animate-spin text-indigo-600'
                  : isSyncEnabled
                  ? 'text-emerald-600'
                  : ''
              }`}
            />
            <span>
              {isSyncing ? '同步中...' : isSyncEnabled ? '坚果云已连接' : '同步与备份'}
            </span>
          </button>
          {isSyncEnabled && onManualSync && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onManualSync}
              title="立即同步"
              aria-label="立即同步"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-40 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
