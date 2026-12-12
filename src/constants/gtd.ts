import { GtdBucket, ProjectColor } from '../types/gtd';

export const BUCKET_META: Record<
  GtdBucket,
  {
    label: string;
    shortLabel: string;
    emptyTitle: string;
  }
> = {
  inbox: {
    label: '收集箱',
    shortLabel: '收集箱',
    emptyTitle: '收集箱是空的',
  },
  next: {
    label: '下一步行动',
    shortLabel: '行动',
    emptyTitle: '暂无下一步行动',
  },
  waiting: {
    label: '等待中',
    shortLabel: '等待',
    emptyTitle: '没有等待中的事项',
  },
  someday: {
    label: '将来 / 也许',
    shortLabel: '将来',
    emptyTitle: '暂无将来/也许事项',
  },
};

export const PROJECT_COLORS: Record<
  ProjectColor,
  { label: string; dot: string; text: string; bar: string }
> = {
  indigo: {
    label: '靛蓝',
    dot: 'bg-indigo-500',
    text: 'text-indigo-600',
    bar: 'bg-indigo-500',
  },
  emerald: {
    label: '翠绿',
    dot: 'bg-emerald-500',
    text: 'text-emerald-600',
    bar: 'bg-emerald-500',
  },
  amber: {
    label: '琥珀',
    dot: 'bg-amber-500',
    text: 'text-amber-600',
    bar: 'bg-amber-500',
  },
  rose: {
    label: '玫红',
    dot: 'bg-rose-500',
    text: 'text-rose-600',
    bar: 'bg-rose-500',
  },
  sky: {
    label: '天蓝',
    dot: 'bg-sky-500',
    text: 'text-sky-600',
    bar: 'bg-sky-500',
  },
};
