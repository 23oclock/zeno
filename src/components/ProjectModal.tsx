import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { PROJECT_COLORS } from '../constants/gtd';
import { ProjectColor, ProjectItem, ProjectStatus } from '../types/gtd';

interface ProjectModalProps {
  isOpen: boolean;
  editingProject: ProjectItem | null;
  onClose: () => void;
  onCreate: (data: {
    title: string;
    description: string;
    color: ProjectColor;
  }) => void;
  onUpdate: (project: ProjectItem) => void;
  onDelete: (id: string) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  isOpen,
  editingProject,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<ProjectColor>('indigo');
  const [status, setStatus] = useState<ProjectStatus>('active');

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setTitle(editingProject.title);
      setDescription(editingProject.description);
      setColor(editingProject.color);
      setStatus(editingProject.status);
    } else {
      setTitle('');
      setDescription('');
      setColor('indigo');
      setStatus('active');
    }
  }, [isOpen, editingProject]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingProject) {
      onUpdate({
        ...editingProject,
        title: title.trim(),
        description: description.trim(),
        color,
        status,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onCreate({
        title: title.trim(),
        description: description.trim(),
        color,
      });
    }
    onClose();
  };

  return (
    <div className="absolute inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4">
      <div className="w-full sm:max-w-md max-h-[92%] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-800">
            {editingProject ? '编辑项目' : '新建 GTD 项目'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              项目名称（预期达成的成果）
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：完成年度体检、上线个人网站"
              autoFocus
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              目标说明（可选）
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="写下项目成功完成时的画面或核心目标..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
              标识颜色
            </label>
            <div className="flex items-center gap-2.5">
              {(Object.keys(PROJECT_COLORS) as ProjectColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  title={PROJECT_COLORS[c].label}
                  className={`h-7 w-7 rounded-full ${PROJECT_COLORS[c].dot} flex items-center justify-center transition-transform ${
                    color === c ? 'ring-2 ring-offset-2 ring-slate-800 scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          {editingProject && (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                项目状态
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'active', label: '进行中' },
                  { id: 'on_hold', label: '搁置中' },
                  { id: 'completed', label: '已完成' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatus(opt.id as ProjectStatus)}
                    className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${
                      status === opt.id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            {editingProject ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingProject.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" />
                删除项目
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {editingProject ? '保存' : '创建项目'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
