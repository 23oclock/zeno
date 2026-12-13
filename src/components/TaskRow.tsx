import React from 'react';
import { Bell, Calendar, Check, Clock, Lightbulb, Repeat, Zap } from 'lucide-react';
import { BUCKET_META, PROJECT_COLORS } from '../constants/gtd';
import { formatScheduleLabel, REPEAT_LABELS } from '../lib/date';
import { launchFirework } from '../lib/fireworks';
import { GtdBucket, ProjectItem, TaskItem } from '../types/gtd';

interface TaskRowProps {
  task: TaskItem;
  project?: ProjectItem;
  showBucketQuickActions?: boolean;
  showBucketBadge?: boolean;
  isHighlighted?: boolean;
  isSelected?: boolean;
  isDragging?: boolean;
  onToggleSelect?: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onMoveBucket: (id: string, bucket: GtdBucket) => void;
  onOpenDetail: (task: TaskItem) => void;
  onSelectProject: (projectId: string) => void;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  project,
  showBucketQuickActions = false,
  showBucketBadge = false,
  isHighlighted = false,
  isSelected = false,
  isDragging = false,
  onToggleSelect,
  onToggleComplete,
  onMoveBucket,
  onOpenDetail,
  onSelectProject,
}) => {
  const projectColor = project ? PROJECT_COLORS[project.color] : null;
  const schedule = task.completed
    ? null
    : formatScheduleLabel(task.dueDate, task.dueTime);
  const showAllThreeMoveIcons =
    !task.completed &&
    (showBucketQuickActions || (showBucketBadge && task.bucket === 'inbox'));
  const showQuickToNextOnly =
    !task.completed &&
    !showAllThreeMoveIcons &&
    (task.bucket === 'waiting' || task.bucket === 'someday');
  const hasRepeat = Boolean(task.repeatRule && task.repeatRule !== 'none');
  const hasReminder = Boolean(
    !task.completed && task.reminderEnabled && task.dueDate && task.dueTime
  );

  const hasMeta =
    Boolean(project) ||
    Boolean(schedule) ||
    hasRepeat ||
    (showBucketBadge && !task.completed) ||
    (task.bucket === 'waiting' && Boolean(task.waitingFor));

  return (
    <div
      data-task-id={task.id}
      className={`group flex items-center gap-2.5 rounded-xl px-3 py-3 transition-all duration-200 ${
        isDragging
          ? 'bg-white border border-indigo-400 shadow-lg ring-2 ring-indigo-200 scale-[1.01]'
          : isSelected
          ? 'bg-indigo-50/60 border border-indigo-300'
          : task.completed
          ? 'bg-slate-50/60 border border-slate-100 opacity-65'
          : isHighlighted
          ? 'bg-indigo-50/70 border border-indigo-300 ring-2 ring-indigo-200/70'
          : 'bg-white border border-slate-200/70 hover:border-slate-300'
      }`}
    >
      {/* Left Multi-Select Checkbox */}
      {onToggleSelect && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(task.id);
          }}
          aria-label={isSelected ? '取消选中任务' : '选中任务'}
          className="shrink-0 p-1 -ml-1 rounded-md"
        >
          <span
            className={`flex h-4 w-4 items-center justify-center rounded-[5px] border transition-colors ${
              isSelected
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-300/80 bg-white/80 group-hover:border-slate-400'
            }`}
          >
            {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
          </span>
        </button>
      )}

      <div
        className="min-w-0 flex-1 cursor-pointer"
        onClick={() => onOpenDetail(task)}
      >
        <p
          className={`text-sm leading-snug ${
            task.completed ? 'line-through text-slate-400' : 'text-slate-800'
          }`}
        >
          {task.title}
        </p>

        {hasMeta && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
            {schedule && (
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  schedule.tone === 'overdue'
                    ? 'text-rose-600'
                    : schedule.tone === 'today'
                    ? 'text-indigo-600'
                    : 'text-slate-500'
                }`}
              >
                <Calendar className="h-3 w-3" />
                {schedule.text}
                {hasReminder && <Bell className="h-3 w-3 text-indigo-500 ml-0.5" />}
              </span>
            )}
            {hasRepeat && task.repeatRule && (
              <span className="inline-flex items-center gap-0.5 text-slate-400">
                <Repeat className="h-3 w-3" />
                {REPEAT_LABELS[task.repeatRule]}
              </span>
            )}
            {showBucketBadge && !task.completed && (
              <span className="text-slate-400">
                {BUCKET_META[task.bucket].shortLabel}
              </span>
            )}
            {project && projectColor && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectProject(project.id);
                }}
                className={`inline-flex items-center gap-1 font-medium ${projectColor.text} hover:underline`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${projectColor.dot}`} />
                {project.title}
              </button>
            )}
            {task.bucket === 'waiting' && task.waitingFor && (
              <span className="text-amber-600">等：{task.waitingFor}</span>
            )}
          </div>
        )}
      </div>

      {showAllThreeMoveIcons && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="flex items-center gap-0.5 shrink-0 pr-1 border-r border-slate-100"
        >
          <button
            type="button"
            onClick={() => onMoveBucket(task.id, 'next')}
            title="移至今日行动"
            aria-label="移至今日行动"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 active:scale-95 transition-colors"
          >
            <Zap className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onMoveBucket(task.id, 'waiting')}
            title="移至等待中"
            aria-label="移至等待中"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600 active:scale-95 transition-colors"
          >
            <Clock className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onMoveBucket(task.id, 'someday')}
            title="移至将来/也许"
            aria-label="移至将来/也许"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 active:scale-95 transition-colors"
          >
            <Lightbulb className="h-4 w-4" />
          </button>
        </div>
      )}

      {showQuickToNextOnly && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="flex items-center shrink-0 pr-1 border-r border-slate-100"
        >
          <button
            type="button"
            onClick={() => onMoveBucket(task.id, 'next')}
            title="转为今日行动"
            aria-label="转为今日行动"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 active:scale-95 transition-colors"
          >
            <Zap className="h-4 w-4" />
          </button>
        </div>
      )}

      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (!task.completed) {
            const rect = e.currentTarget.getBoundingClientRect();
            launchFirework(
              rect.left + rect.width / 2,
              rect.top + rect.height / 2
            );
          }
          onToggleComplete(task.id);
        }}
        aria-label={task.completed ? '标记为未完成' : '标记为完成'}
        className="shrink-0 p-1.5 -mr-1.5 rounded-full active:scale-95 transition-transform"
      >
        <span
          className={`flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] transition-colors ${
            task.completed
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-300 bg-white hover:border-indigo-500'
          }`}
        >
          {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
        </span>
      </button>
    </div>
  );
};
