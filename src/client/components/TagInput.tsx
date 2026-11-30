import { useId, useState, type KeyboardEvent } from 'react';
import { cx } from '../lib/cx';
import styles from './TagInput.module.css';

export interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  /** Previously used tags offered as autocomplete. */
  suggestions?: string[];
  id?: string;
  placeholder?: string;
  className?: string;
}

const MAX_TAG = 40;

/** Chips input: Enter or comma adds a tag, Backspace on empty input removes the last. */
export function TagInput({ value, onChange, suggestions = [], id, placeholder = 'Add tag…', className }: TagInputProps) {
  const [draft, setDraft] = useState('');
  const listId = useId();

  const add = (raw: string) => {
    const tag = raw.trim().slice(0, MAX_TAG);
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setDraft('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && draft.trim()) {
      e.preventDefault();
      add(draft);
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className={cx(styles.box, className)}>
      {value.map((tag) => (
        <span key={tag} className={styles.chip}>
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}>
            ×
          </button>
        </span>
      ))}
      <input
        id={id}
        className={styles.input}
        value={draft}
        list={listId}
        placeholder={value.length ? '' : placeholder}
        onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value.slice(0, -1)) : setDraft(e.target.value))}
        onKeyDown={onKeyDown}
        onBlur={() => draft.trim() && add(draft)}
      />
      <datalist id={listId}>
        {suggestions
          .filter((s) => !value.includes(s))
          .map((s) => (
            <option key={s} value={s} />
          ))}
      </datalist>
    </div>
  );
}

/** Read-only tag list. */
export function Tags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <span className={styles.list}>
      {tags.map((t) => (
        <span key={t} className={styles.chip}>
          {t}
        </span>
      ))}
    </span>
  );
}
