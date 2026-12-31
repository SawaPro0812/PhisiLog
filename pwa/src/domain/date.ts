import type { DateStr } from './types';

const jst = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 端末の時刻設定によらず日本時間の日付を返す */
export function todayJst(now: Date = new Date()): DateStr {
  const p = Object.fromEntries(jst.formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

const DAY = 86_400_000;
const toUtc = (d: DateStr): number => Date.parse(`${d}T00:00:00Z`);
const fromUtc = (ms: number): DateStr => new Date(ms).toISOString().slice(0, 10);

export function isDateStr(v: unknown): v is DateStr {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = toUtc(v);
  return !Number.isNaN(t) && fromUtc(t) === v;
}
export const addDays = (d: DateStr, n: number): DateStr => fromUtc(toUtc(d) + n * DAY);
/** b - a(日数) */
export const diffDays = (a: DateStr, b: DateStr): number => Math.round((toUtc(b) - toUtc(a)) / DAY);
export const monthOf = (d: DateStr): string => d.slice(0, 7);
export const firstOfMonth = (d: DateStr): DateStr => `${monthOf(d)}-01`;
export const prevMonthEnd = (d: DateStr): DateStr => addDays(firstOfMonth(d), -1);

/** a の月から b の月まで、両端を含む月数 */
export function monthsInclusive(a: DateStr, b: DateStr): number {
  const n = (d: DateStr) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  return n(b) - n(a) + 1;
}

export function addMonths(month: string, n: number): string {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;
export const weekday = (d: DateStr): number => new Date(toUtc(d)).getUTCDay();
export const formatMd = (d: DateStr): string =>
  `${Number(d.slice(5, 7))}月${Number(d.slice(8, 10))}日(${WEEKDAYS[weekday(d)]})`;

/** 日曜始まりのカレンダー。月の外は null */
export function calendarCells(month: string): (DateStr | null)[] {
  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  const cells: (DateStr | null)[] = Array.from({ length: weekday(first) }, () => null);
  for (let d = first; d <= last; d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return cells;
}
