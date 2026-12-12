import React from 'react';
import { GtdBucket, ProjectItem, TaskItem } from '../types/gtd';
import { SortableItem, SortableList } from './SortableList';
import { TaskRow } from './TaskRow';

interface TaskListPaneProps {
  tasks: TaskItem[];
  projectMap: Record<string, ProjectItem>;
  emptyText: string;
  showBucketQuickActions?: boolean;
  showBucketBadge?: boolean;
  lastAddedId: string | null;
  selectedTaskIds: Set<string>;
  onToggleSelectTask: (id: string) => void;
  onReorderTasks: (orderedIds: string[]) => void;
  onToggleComplete: (id: string) => void;
  onMoveBucket: (id: string, bucket: GtdBucket) => void;
  onOpenDetail: (task: TaskItem) => void;
  onSelectProject: (projectId: string) => void;
}

export const TaskListPane: React.FC<TaskListPaneProps> = ({
  tasks,
  projectMap,
  emptyText,
  showBucketQuickActions = false,
  showBucketBadge = false,
  lastAddedId,
  selectedTaskIds,
  onToggleSelectTask,
  onReorderTasks,
  onToggleComplete,
  onMoveBucket,
  onOpenDetail,
  onSelectProject,
}) => {
  if (tasks.length === 0) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">{emptyText}</div>
    );
  }

  return (
    <SortableList ids={tasks.map((t) => t.id)} onReorder={onReorderTasks}>
      {tasks.map((task) => (
        <SortableItem key={task.id} id={task.id} disabled={task.completed}>
          {(isDragging) => (
            <TaskRow
              task={task}
              project={task.projectId ? projectMap[task.projectId] : undefined}
              showBucketQuickActions={showBucketQuickActions}
              showBucketBadge={showBucketBadge}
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
};
