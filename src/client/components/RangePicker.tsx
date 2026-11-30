import { dayKey, fromDayKey, presetLabels, presetRange, RANGE_PRESETS, type DateRange, type RangePreset } from '../lib/time';
import styles from './common.module.css';
import { Select } from './ui/Select';

export interface RangeValue {
  preset: RangePreset | 'custom';
  range: DateRange;
}

export const rangeFromPreset = (preset: RangePreset): RangeValue => ({ preset, range: presetRange(preset) });

const options = [
  ...RANGE_PRESETS.map((p) => ({ value: p as RangeValue['preset'], label: presetLabels[p] })),
  { value: 'custom' as const, label: 'Custom…' },
];

const nextDay = (key: string) => {
  const d = fromDayKey(key);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toISOString();
};
/** Inclusive last day of a half-open range. */
const lastDayKey = (to: string) => dayKey(new Date(Date.parse(to) - 1));

/** Preset (Today, This week, …) or custom day range, in local time. */
export function RangePicker({ value, onChange }: { value: RangeValue; onChange: (v: RangeValue) => void }) {
  const fromKey = dayKey(value.range.from);
  const toKey = lastDayKey(value.range.to);

  const setCustom = (from: string, to: string) => {
    if (!from || !to || from > to) return;
    onChange({ preset: 'custom', range: { from: fromDayKey(from).toISOString(), to: nextDay(to) } });
  };

  return (
    <div className={styles.range}>
      <Select
        aria-label="Date range"
        value={value.preset}
        options={options}
        placeholder="Range…"
        onChange={(p) => {
          if (!p) return;
          if (p === 'custom') onChange({ ...value, preset: 'custom' });
          else onChange(rangeFromPreset(p));
        }}
      />
      {value.preset === 'custom' && (
        <>
          <input type="date" aria-label="From" value={fromKey} max={toKey} onChange={(e) => setCustom(e.target.value, toKey)} />
          <span>–</span>
          <input type="date" aria-label="To" value={toKey} min={fromKey} onChange={(e) => setCustom(fromKey, e.target.value)} />
        </>
      )}
    </div>
  );
}
