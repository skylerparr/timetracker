import { useId, useState, type FormEvent } from 'react';
import type { z } from 'zod';
import { RpcError, type ValidationIssue } from '@shared/errors';
import { fromLocalInput, toLocalInput } from '../lib/time';
import { TagInput } from './TagInput';
import { Button } from './ui/Button';
import { ErrorMessage } from './ui/Feedback';
import { Field } from './ui/Field';
import { Select, type Option } from './ui/Select';
import styles from './EntityForm.module.css';

export type FieldKind = 'text' | 'textarea' | 'color' | 'select' | 'datetime' | 'tags';

export interface FieldDef<V> {
  name: keyof V & string;
  label: string;
  kind?: FieldKind;
  placeholder?: string;
  hint?: string;
  /** Choices for `select` fields. */
  options?: Option<number | string>[];
  /** Autocomplete values for `tags` fields. */
  suggestions?: string[];
  autoFocus?: boolean;
  /** Spans both grid columns (default for textarea/tags). */
  wide?: boolean;
}

export interface EntityFormProps<V> {
  fields: FieldDef<V>[];
  initial: V;
  /** Shared Zod schema: the same rules the server applies, checked before sending. */
  schema?: z.ZodType;
  onSubmit: (values: V) => Promise<unknown>;
  onCancel?: () => void;
  submitLabel?: string;
}

type Errors = Record<string, string>;

/** Maps issues to the first error per top-level field; returns leftovers separately. */
function splitIssues(issues: ValidationIssue[], names: string[]) {
  const errors: Errors = {};
  const rest: ValidationIssue[] = [];
  for (const issue of issues) {
    const field = String(issue.path[0] ?? '');
    if (!names.includes(field)) rest.push(issue);
    else errors[field] ??= issue.code === 'invalid_type' ? 'Required' : issue.message;
  }
  return { errors, rest };
}

/**
 * Declarative form for any entity: describe the fields, pass the shared
 * schema, and get client-side validation plus server error mapping.
 */
export function EntityForm<V extends Record<string, unknown>>({
  fields,
  initial,
  schema,
  onSubmit,
  onCancel,
  submitLabel = 'Save',
}: EntityFormProps<V>) {
  const formId = useId();
  const [values, setValues] = useState<V>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const names = fields.map((f) => f.name);

  const set = (name: string, value: unknown) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors(({ [name]: _removed, ...rest }) => rest);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (schema) {
      const parsed = schema.safeParse(values);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => ({ ...i, path: i.path.map(String) }));
        setErrors(splitIssues(issues, names).errors);
        return;
      }
    }
    setPending(true);
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      const { errors: mapped, rest } = splitIssues(err instanceof RpcError ? err.issues : [], names);
      setErrors(mapped);
      if (Object.keys(mapped).length === 0 || rest.length > 0) setFormError(err);
    } finally {
      setPending(false);
    }
  };

  const control = (f: FieldDef<V>, id: string) => {
    const value = values[f.name];
    const common = { id, autoFocus: f.autoFocus, 'aria-invalid': errors[f.name] ? true : undefined };
    switch (f.kind ?? 'text') {
      case 'textarea':
        return (
          <textarea {...common} value={String(value ?? '')} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} />
        );
      case 'color':
        return (
          <div className={styles.color}>
            <input {...common} type="color" value={String(value)} onChange={(e) => set(f.name, e.target.value)} />
            <code>{String(value)}</code>
          </div>
        );
      case 'select':
        return (
          <Select
            {...common}
            value={value as number | string | undefined}
            options={f.options ?? []}
            placeholder={f.placeholder}
            onChange={(v) => set(f.name, v)}
          />
        );
      case 'datetime':
        return (
          <input
            {...common}
            type="datetime-local"
            value={toLocalInput(value as string | undefined)}
            onChange={(e) => set(f.name, fromLocalInput(e.target.value))}
          />
        );
      case 'tags':
        return <TagInput id={id} value={(value as string[]) ?? []} suggestions={f.suggestions} onChange={(v) => set(f.name, v)} />;
      default:
        return (
          <input {...common} type="text" value={String(value ?? '')} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} />
        );
    }
  };

  return (
    <form onSubmit={submit} noValidate className={styles.form}>
      <div className={styles.grid}>
        {fields.map((f) => {
          const id = `${formId}-${f.name}`;
          const wide = f.wide ?? (f.kind === 'textarea' || f.kind === 'tags' || f.kind === undefined || f.kind === 'text');
          return (
            <Field key={f.name} label={f.label} htmlFor={id} error={errors[f.name]} hint={f.hint} className={wide ? styles.wide : undefined}>
              {control(f, id)}
            </Field>
          );
        })}
      </div>
      {formError != null && <ErrorMessage error={formError} />}
      <div className={styles.actions}>
        {onCancel && (
          <Button onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="primary" loading={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
