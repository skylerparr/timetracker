/** Formatting and range helpers. All inputs are ISO strings or epoch ms. */

const pad = (n: number) => String(n).padStart(2, '0');

/** 1h 05m style for totals; `clock` gives 1:05:09 for live timers. */
export function formatDuration(ms: number, style: 'short' | 'clock' = 'short'): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (style === 'clock') return `${h}:${pad(m)}:${pad(s)}`;
  if (h === 0) return `${m}m`;
  return `${h}h ${pad(m)}m`;
}

export const formatHours = (ms: number) => (ms / 3_600_000).toFixed(2);

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export const formatDay = (date: Date) =>
  date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Local calendar key, YYYY-MM-DD. */
export function dayKey(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses a YYYY-MM-DD key as a local date. */
export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

/** ISO → value for <input type="datetime-local">. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value → ISO (or undefined when empty/invalid). */
export function fromLocalInput(value: string): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export const utcOffsetMinutes = () => -new Date().getTimezoneOffset();

export interface DateRange {
  from: string;
  to: string;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const RANGE_PRESETS = ['today', 'yesterday', 'thisWeek', 'lastWeek', 'last7', 'thisMonth', 'last30'] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export const presetLabels: Record<RangePreset, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  thisWeek: 'This week',
  lastWeek: 'Last week',
  last7: 'Last 7 days',
  thisMonth: 'This month',
  last30: 'Last 30 days',
};

/** Local-time range for a preset; weeks start on Monday. */
export function presetRange(preset: RangePreset, now = new Date()): DateRange {
  const today = startOfDay(now);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const [from, to] = ((): [Date, Date] => {
    switch (preset) {
      case 'today':
        return [today, addDays(today, 1)];
      case 'yesterday':
        return [addDays(today, -1), today];
      case 'thisWeek':
        return [monday, addDays(monday, 7)];
      case 'lastWeek':
        return [addDays(monday, -7), monday];
      case 'last7':
        return [addDays(today, -6), addDays(today, 1)];
      case 'thisMonth':
        return [new Date(today.getFullYear(), today.getMonth(), 1), new Date(today.getFullYear(), today.getMonth() + 1, 1)];
      case 'last30':
        return [addDays(today, -29), addDays(today, 1)];
    }
  })();
  return { from: from.toISOString(), to: to.toISOString() };
}

/** Same overlap rule the server uses for `timeEntries.list`. */
export function overlaps(entry: { startedAt: string; endedAt: string | null }, range: DateRange): boolean {
  return entry.startedAt < range.to && (entry.endedAt === null || entry.endedAt > range.from);
}

/** Elapsed ms of an entry; running entries count up to `now`. */
export const entryDuration = (e: { startedAt: string; endedAt: string | null }, now: number) =>
  (e.endedAt ? Date.parse(e.endedAt) : now) - Date.parse(e.startedAt);
