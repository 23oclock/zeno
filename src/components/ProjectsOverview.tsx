import React from 'react';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { PROJECT_COLORS } from '../constants/gtd';
import { ProjectItem, TaskItem } from '../types/gtd';
import { SortableItem, SortableList } from './SortableList';

interface ProjectsOverviewProps {
  projects: ProjectItem[];
  tasks: TaskItem[];
  selectedProjectIds: Set<string>;
  onToggleSelectProject: (id: string) => void;
  onReorderProjects: (orderedIds: string[]) => void;
  onSelectProject: (projectId: string) => void;
  onOpenNewProject: () => void;
}

export const ProjectsOverview: React.FC<ProjectsOverviewProps> = ({
  projects,
  tasks,
  selectedProjectIds,
  onToggleSelectProject,
  onReorderProjects,
  onSelectProject,
  onOpenNewProject,
}) => {
  const visibleProjects = projects.filter((p) => !p.deletedAt);

  return (
    <div className="space-y-2">
      <SortableList
        ids={visibleProjects.map((p) => p.id)}
        onReorder={onReorderProjects}
      >
        {visibleProjects.map((project) => {
          const projectTasks = tasks.filter(
            (t) => !t.deletedAt && t.projectId === project.id
          );
          const completedCount = projectTasks.filter((t) => t.completed).length;
          const totalCount = projectTasks.length;
          const remainingCount = totalCount - completedCount;
          const colorMeta = PROJECT_COLORS[project.color];
          const isSelected = selectedProjectIds.has(project.id);

          return (
            <SortableItem key={project.id} id={project.id}>
              {(isDragging) => (
                <div
                  className={`group w-full flex items-center gap-2.5 rounded-xl px-3 py-3.5 transition-all duration-200 ${
                    isDragging
                      ? 'bg-white border border-indigo-400 shadow-lg ring-2 ring-indigo-200 scale-[1.01]'
                      : isSelected
                      ? 'bg-indigo-50/60 border border-indigo-300'
                      : 'bg-white border border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  {/* Left Multi-Select Checkbox */}
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelectProject(project.id);
                    }}
                    aria-label={isSelected ? '取消选中项目' : '选中项目'}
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

                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="min-w-0 flex-1 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${colorMeta.dot}`}
                      />
                      <h3 className="truncate text-sm font-medium text-slate-800 group-hover:text-indigo-700">
                        {project.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 ml-3">
                      <span className="text-xs text-slate-400">
                        {remainingCount > 0 ? `剩余 ${remainingCount} 项` : '全部完成'}
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-500" />
                    </div>
                  </button>
                </div>
              )}
            </SortableItem>
          );
        })}
      </SortableList>

      <button
        type="button"
        onClick={onOpenNewProject}
        className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300/90 bg-white/50 py-3 text-xs font-medium text-slate-500 hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-600 transition-colors"
      >
        <Plus className="h-4 w-4" />
        新建项目
      </button>
    </div>
  );
};
