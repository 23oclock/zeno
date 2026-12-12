import React, { useEffect, useRef, useState } from 'react';
import { Bell, CalendarClock, Repeat, Trash2, X } from 'lucide-react';
import { BUCKET_META } from '../constants/gtd';
import { getLocalDateString, getNextMondayString, REPEAT_LABELS } from '../lib/date';
import { GtdBucket, ProjectItem, RepeatRule, TaskItem } from '../types/gtd';

interface TaskDetailModalProps {
  task: TaskItem | null;
  projects: ProjectItem[];
  onClose: () => void;
  onSave: (updated: TaskItem) => void;
  onDelete: (id: string) => void;
}

const REPEAT_OPTIONS: RepeatRule[] = ['none', 'daily', 'weekly', 'monthly'];

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  projects,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [bucket, setBucket] = useState<GtdBucket>('inbox');
  const [projectId, setProjectId] = useState<string>('');
  const [waitingFor, setWaitingFor] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [repeatRule, setRepeatRule] = useState<RepeatRule>('none');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const dateTimeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setNotes(task.notes);
    setBucket(task.bucket);
    setProjectId(task.projectId ?? '');
    setWaitingFor(task.waitingFor ?? '');
    setDueDate(task.dueDate ?? '');
    setDueTime(task.dueTime ?? '');
    setRepeatRule(task.repeatRule ?? 'none');
    setReminderEnabled(Boolean(task.reminderEnabled));
  }, [task]);

  if (!task) return null;

  const activeProjects = projects.filter((p) => !p.deletedAt);
  const todayStr = getLocalDateString(0);
  const tomorrowStr = getLocalDateString(1);
  const nextMondayStr = getNextMondayString();

  const dateTimeValue = dueDate ? `${dueDate}T${dueTime || '09:00'}` : '';

  const scheduleDisplayText = dueDate
    ? dueTime
      ? `${dueDate} ${dueTime}`
      : `${dueDate}（全天）`
    : '选择日期与时间';

  const promoteToNextIfNeeded = () => {
    if (bucket === 'inbox' || bucket === 'someday') {
      setBucket('next');
    }
  };

  const handleDateTimeChange = (val: string) => {
    if (!val) {
      setDueDate('');
      setDueTime('');
      setReminderEnabled(false);
      return;
    }
    const [d, t] = val.split('T');
    const nextDate = d || '';
    const nextTime = t ? t.slice(0, 5) : '';
    setDueDate(nextDate);
    setDueTime(nextTime);
    if (nextDate) {
      promoteToNextIfNeeded();
    }
    if (nextDate && nextTime) {
      setReminderEnabled(true);
      requestNotificationPermissionQuietly();
    }
  };

  const requestNotificationPermissionQuietly = () => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  };

  const handleToggleReminder = () => {
    const next = !reminderEnabled;
    setReminderEnabled(next);
    if (next) {
      requestNotificationPermissionQuietly();
    }
  };

  const handleOpenPicker = () => {
    const el = dateTimeInputRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === 'function') {
        el.showPicker();
      } else {
        el.focus();
      }
    } catch {
      el.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const finalDueDate =
      bucket === 'next' ? dueDate || todayStr : dueDate || null;
    const finalDueTime = finalDueDate && dueTime ? dueTime : null;
    onSave({
      ...task,
      title: title.trim(),
      notes,
      bucket,
      projectId: projectId || null,
      waitingFor: bucket === 'waiting' ? waitingFor.trim() : '',
      dueDate: finalDueDate,
      dueTime: finalDueTime,
      repeatRule,
      reminderEnabled: Boolean(finalDueDate && finalDueTime && reminderEnabled),
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="absolute inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/30 backdrop-blur-[1px] p-0 sm:p-4">
      <div className="w-full sm:max-w-md max-h-[92%] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-800">编辑任务</h3>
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
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="任务名称"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">清单分类</label>
            <div className="grid grid-cols-4 gap-1.5">
              {(['inbox', 'next', 'waiting', 'someday'] as GtdBucket[]).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => {
                    setBucket(b);
                    if (b === 'next' && !dueDate) {
                      setDueDate(todayStr);
                    }
                  }}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                    bucket === b
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {BUCKET_META[b].shortLabel}
                </button>
              ))}
            </div>
          </div>

          {bucket === 'waiting' && (
            <div>
              <input
                type="text"
                value={waitingFor}
                onChange={(e) => setWaitingFor(e.target.value)}
                placeholder="等待谁或什么事（可选）"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {/* Unified Schedule Button */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-400">计划时间</label>
              {dueDate && (
                <button
                  type="button"
                  onClick={() => {
                    setDueDate('');
                    setDueTime('');
                    setReminderEnabled(false);
                    setRepeatRule('none');
                    if (bucket === 'next') {
                      setBucket('someday');
                    }
                  }}
                  className="text-[11px] text-slate-400 hover:text-rose-500"
                >
                  {bucket === 'next' ? '清除并移至将来' : '清除时间'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: '今天', value: todayStr },
                { label: '明天', value: tomorrowStr },
                { label: '下周一', value: nextMondayStr },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setDueDate(preset.value);
                    promoteToNextIfNeeded();
                  }}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                    dueDate === preset.value
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div
              onClick={handleOpenPicker}
              className="relative flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs hover:border-indigo-400 transition-colors cursor-pointer"
            >
              <span
                className={`flex items-center gap-2 ${
                  dueDate ? 'text-slate-800 font-medium' : 'text-slate-400'
                }`}
              >
                <CalendarClock className="h-4 w-4 text-indigo-500" />
                {scheduleDisplayText}
              </span>
              <span className="text-[11px] text-indigo-600 font-medium">
                {dueDate ? '修改' : '设置'}
              </span>
              <input
                ref={dateTimeInputRef}
                type="datetime-local"
                aria-label="选择日期与时间"
                value={dateTimeValue}
                onChange={(e) => handleDateTimeChange(e.target.value)}
                className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
              />
            </div>

            {/* Reminder Toggle (enabled when a specific time is set) */}
            {dueDate && dueTime && (
              <button
                type="button"
                onClick={handleToggleReminder}
                className="w-full flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs transition-colors hover:bg-slate-100/70"
              >
                <span className="flex items-center gap-2 text-slate-700">
                  <Bell
                    className={`h-3.5 w-3.5 ${
                      reminderEnabled ? 'text-indigo-600' : 'text-slate-400'
                    }`}
                  />
                  到点提醒（{dueTime}）
                </span>
                <span
                  className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                    reminderEnabled ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                      reminderEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            )}
          </div>

          {/* Repeat Rule */}
          <div>
            <label className="flex items-center gap-1 text-xs text-slate-400 mb-1.5">
              <Repeat className="h-3 w-3" />
              重复周期
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {REPEAT_OPTIONS.map((rule) => (
                <button
                  key={rule}
                  type="button"
                  onClick={() => {
                    setRepeatRule(rule);
                    if (rule !== 'none') {
                      if (!dueDate) setDueDate(todayStr);
                      promoteToNextIfNeeded();
                    }
                  }}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                    repeatRule === rule
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {REPEAT_LABELS[rule]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">所属项目</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">无（独立任务）</option>
              {activeProjects.map((proj) => (
                <option key={proj.id} value={proj.id}>
                  {proj.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="备注（可选）"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                onDelete(task.id);
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
              删除
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                保存
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
