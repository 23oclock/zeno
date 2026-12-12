import { RepeatRule } from '../types/gtd';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

export const REPEAT_LABELS: Record<RepeatRule, string> = {
  none: '不重复',
  daily: '每天',
  weekly: '每周',
  monthly: '每月',
};

function toLocalDateStr(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalDateString(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return toLocalDateStr(d);
}

export function getNextMondayString(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun, 1=Mon, ...
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  return getLocalDateString(daysUntilMonday);
}

export function getNextRepeatDate(
  baseDateStr: string | null,
  rule: RepeatRule
): string {
  const todayStr = getLocalDateString(0);
  const startStr = baseDateStr && baseDateStr >= todayStr ? baseDateStr : todayStr;
  const [y, m, d] = startStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);

  if (rule === 'daily') {
    dt.setDate(dt.getDate() + 1);
  } else if (rule === 'weekly') {
    dt.setDate(dt.getDate() + 7);
  } else if (rule === 'monthly') {
    const targetDay = dt.getDate();
    dt.setDate(1);
    dt.setMonth(dt.getMonth() + 1);
    const maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    dt.setDate(Math.min(targetDay, maxDay));
  }
  return toLocalDateStr(dt);
}

export function formatDateGroupHeading(dateStr: string): string {
  const today = getLocalDateString(0);
  const tomorrow = getLocalDateString(1);
  if (dateStr === today) return '今天';
  if (dateStr === tomorrow) return '明天';

  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const weekday = WEEKDAYS[dt.getDay()] ?? '';
  const currentYear = today.slice(0, 4);
  const shortDate = dateStr.startsWith(currentYear) ? dateStr.slice(5) : dateStr;
  return `${shortDate} ${weekday}`;
}

export function formatScheduleLabel(
  dueDate: string | null,
  dueTime?: string | null
): { text: string; tone: 'overdue' | 'today' | 'tomorrow' | 'future' } | null {
  if (!dueDate) return null;

  const today = getLocalDateString(0);
  const tomorrow = getLocalDateString(1);
  const timeSuffix = dueTime ? ` ${dueTime}` : '';

  if (dueDate < today) {
    return {
      text: `已过期 ${dueDate.slice(5)}${timeSuffix}`,
      tone: 'overdue',
    };
  }
  if (dueDate === today) {
    return {
      text: `今天${timeSuffix}`,
      tone: 'today',
    };
  }
  if (dueDate === tomorrow) {
    return {
      text: `明天${timeSuffix}`,
      tone: 'tomorrow',
    };
  }

  const currentYear = today.slice(0, 4);
  const dateText = dueDate.startsWith(currentYear) ? dateStrWithoutYear(dueDate) : dueDate;
  return {
    text: `${dateText}${timeSuffix}`,
    tone: 'future',
  };
}

function dateStrWithoutYear(dueDate: string): string {
  return dueDate.slice(5);
}
