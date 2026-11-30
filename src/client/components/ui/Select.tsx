import type { SelectHTMLAttributes } from 'react';

export interface Option<V extends string | number = number> {
  value: V;
  label: string;
  /** Options sharing a group are rendered in one <optgroup>. */
  group?: string;
}

export interface SelectProps<V extends string | number>
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> {
  value: V | undefined;
  options: Option<V>[];
  onChange: (value: V | undefined) => void;
  /** Label of the empty choice. */
  placeholder?: string;
}

function groupOptions<V extends string | number>(options: Option<V>[]) {
  const groups = new Map<string, Option<V>[]>();
  for (const option of options) {
    const key = option.group ?? '';
    groups.set(key, [...(groups.get(key) ?? []), option]);
  }
  return [...groups];
}

/** Typed <select>: values keep their type (numbers stay numbers). */
export function Select<V extends string | number>({
  value,
  options,
  onChange,
  placeholder = 'Select…',
  ...rest
}: SelectProps<V>) {
  const render = (o: Option<V>) => (
    <option key={String(o.value)} value={String(o.value)}>
      {o.label}
    </option>
  );
  return (
    <select
      {...rest}
      value={value === undefined ? '' : String(value)}
      onChange={(e) => onChange(options.find((o) => String(o.value) === e.target.value)?.value)}
    >
      <option value="">{placeholder}</option>
      {groupOptions(options).map(([group, items]) =>
        group ? (
          <optgroup key={group} label={group}>
            {items.map(render)}
          </optgroup>
        ) : (
          items.map(render)
        ),
      )}
    </select>
  );
}
