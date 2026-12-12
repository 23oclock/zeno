import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Search, X } from 'lucide-react';
import { BUCKET_META, PROJECT_COLORS } from '../constants/gtd';
import { formatScheduleLabel } from '../lib/date';
import { ProjectItem, TaskItem } from '../types/gtd';

interface SearchModalProps {
  isOpen: boolean;
  tasks: TaskItem[];
  projectMap: Record<string, ProjectItem>;
  onClose: () => void;
  onSelectTask: (task: TaskItem) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  tasks,
  projectMap,
  onClose,
  onSelectTask,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [isOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return tasks
      .filter((t) => {
        if (t.deletedAt) return false;
        const projTitle = t.projectId
          ? projectMap[t.projectId]?.title.toLowerCase() ?? ''
          : '';
        return (
          t.title.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.waitingFor.toLowerCase().includes(q) ||
          projTitle.includes(q)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.updatedAt.localeCompare(a.updatedAt);
      })
      .slice(0, 30);
  }, [query, tasks, projectMap]);

  if (!isOpen) return null;

  return (
    <div
      className="absolute inset-0 z-50 flex items-start justify-center bg-slate-900/35 backdrop-blur-[1px] p-3 pt-10 sm:pt-16"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[82%] flex flex-col rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center gap-2.5 border-b border-slate-100 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索任务名称、备注、项目..."
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="清空"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            关闭
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="py-10 text-center text-xs text-slate-400">
              输入关键词快速查找所有清单和已完成任务
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              未找到匹配「{query.trim()}」的任务
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((task) => {
                const project = task.projectId ? projectMap[task.projectId] : undefined;
                const schedule = task.completed
                  ? null
                  : formatScheduleLabel(task.dueDate, task.dueTime);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectTask(task);
                    }}
                    className="w-full text-left flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm ${
                          task.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-800'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                        <span>
                          {task.completed
                            ? '已完成'
                            : BUCKET_META[task.bucket].shortLabel}
                        </span>
                        {schedule && <span>· {schedule.text}</span>}
                        {project && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              PROJECT_COLORS[project.color].text
                            }`}
                          >
                            · {project.title}
                          </span>
                        )}
                      </div>
                    </div>
                    {task.completed && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-slate-300" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
