import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatDateGroupHeading, getLocalDateString } from '../lib/date';
import { GtdBucket, ProjectItem, TaskItem } from '../types/gtd';
import { SortableItem, SortableList } from './SortableList';
import { TaskRow } from './TaskRow';

interface NextActionsPaneProps {
  tasks: TaskItem[];
  projectMap: Record<string, ProjectItem>;
  lastAddedId: string | null;
  selectedTaskIds: Set<string>;
  onToggleSelectTask: (id: string) => void;
  onReorderTasks: (orderedIds: string[]) => void;
  onToggleComplete: (id: string) => void;
  onMoveBucket: (id: string, bucket: GtdBucket) => void;
  onOpenDetail: (task: TaskItem) => void;
  onSelectProject: (projectId: string) => void;
  onRescheduleOverdueToToday: () => void;
}

export const NextActionsPane: React.FC<NextActionsPaneProps> = ({
  tasks,
  projectMap,
  lastAddedId,
  selectedTaskIds,
  onToggleSelectTask,
  onReorderTasks,
  onToggleComplete,
  onMoveBucket,
  onOpenDetail,
  onSelectProject,
  onRescheduleOverdueToToday,
}) => {
  const [isFutureExpanded, setIsFutureExpanded] = useState(false);
  const todayStr = getLocalDateString(0);

  const { overdueTasks, todayTasks, futureGroups, futureCount } = useMemo(() => {
    const overdue: TaskItem[] = [];
    const today: TaskItem[] = [];
    const futureMap = new Map<string, TaskItem[]>();

    for (const task of tasks) {
      const d = task.dueDate || todayStr;
      if (d < todayStr) {
        overdue.push(task);
      } else if (d === todayStr) {
        today.push(task);
      } else {
        const list = futureMap.get(d) ?? [];
        list.push(task);
        futureMap.set(d, list);
      }
    }

    const sortByOrderThenTime = (a: TaskItem, b: TaskItem) => {
      const aHasOrder = typeof a.order === 'number';
      const bHasOrder = typeof b.order === 'number';
      if (aHasOrder && bHasOrder && a.order !== b.order) {
        return (a.order as number) - (b.order as number);
      }
      if (aHasOrder && !bHasOrder) return -1;
      if (!aHasOrder && bHasOrder) return 1;

      const aKey = `${a.dueDate || todayStr}T${a.dueTime || '99:99'}`;
      const bKey = `${b.dueDate || todayStr}T${b.dueTime || '99:99'}`;
      if (aKey !== bKey) return aKey.localeCompare(bKey);
      return b.createdAt.localeCompare(a.createdAt);
    };

    overdue.sort(sortByOrderThenTime);
    today.sort(sortByOrderThenTime);

    const groups = Array.from(futureMap.entries())
      .sort(([d1], [d2]) => d1.localeCompare(d2))
      .map(([date, items]) => ({
        date,
        heading: formatDateGroupHeading(date),
        items: items.sort(sortByOrderThenTime),
      }));

    const totalFuture = groups.reduce((acc, g) => acc + g.items.length, 0);

    return {
      overdueTasks: overdue,
      todayTasks: today,
      futureGroups: groups,
      futureCount: totalFuture,
    };
  }, [tasks, todayStr]);

  const renderSortableRows = (items: TaskItem[]) => (
    <SortableList ids={items.map((t) => t.id)} onReorder={onReorderTasks}>
      {items.map((task) => (
        <SortableItem key={task.id} id={task.id}>
          {(isDragging) => (
            <TaskRow
              task={task}
              project={task.projectId ? projectMap[task.projectId] : undefined}
              isHighlighted={task.id === lastAddedId}
              isSelected={selectedTaskIds.has(task.id)}
              isDragging={isDragging}
              onToggleSelect={onToggleSelectTask}
              onToggleComplete={onToggleComplete}
              onMoveBucket={onMoveBucket}
              onOpenDetail={onOpenDetail}
              onSelectProject={onSelectProject}
            />
          )}
        </SortableItem>
      ))}
    </SortableList>
  );

  return (
    <div className="min-h-full flex-1 flex flex-col">
      <div className="flex-1 space-y-5 pb-4">
        {/* Overdue Section */}
        {overdueTasks.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-rose-500">
                已过期 · {overdueTasks.length}
              </span>
              <button
                type="button"
                onClick={onRescheduleOverdueToToday}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                全部移到今天
              </button>
            </div>
            {renderSortableRows(overdueTasks)}
          </section>
        )}

        {/* Today Section */}
        <section className="space-y-2">
          {overdueTasks.length > 0 && (
            <div className="px-1">
              <span className="text-xs font-semibold text-slate-400">今天</span>
            </div>
          )}
          {todayTasks.length > 0 ? (
            renderSortableRows(todayTasks)
          ) : (
            overdueTasks.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-400">
                今日暂无行动，在下方输入即可安排到今天
              </div>
            )
          )}
        </section>
      </div>

      {/* Bottom-pinned Collapsible Future Section */}
      {futureCount > 0 && (
        <section
          className={`mt-auto border-t border-slate-200/70 bg-slate-50/95 backdrop-blur ${
            isFutureExpanded
              ? 'pt-1 pb-2'
              : 'sticky bottom-0 -mx-4 px-4 md:mx-0 md:px-0 py-1'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsFutureExpanded((v) => !v)}
            className="w-full flex items-center justify-between rounded-xl px-1.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-700 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              {isFutureExpanded ? (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronRight className="h-4 w-4 text-slate-400" />
              )}
              <span>以后</span>
            </span>
            <span className="text-slate-400 tabular-nums">{futureCount} 项</span>
          </button>

          {isFutureExpanded && (
            <div className="mt-2 space-y-4">
              {futureGroups.map((group) => (
                <div key={group.date} className="space-y-2">
                  <div className="px-1 text-[11px] font-medium text-slate-400">
                    {group.heading}
                  </div>
                  {renderSortableRows(group.items)}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
