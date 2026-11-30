import { useMemo } from 'react';
import { useData } from '../state/DataProvider';
import { Select, type Option, type SelectProps } from './ui/Select';

/** Every task as an option, grouped by "Client / Project". */
export function useTaskOptions(): Option<number>[] {
  const { taskPaths } = useData();
  return useMemo(
    () => taskPaths.map((p) => ({ value: p.task.id, label: p.task.name, group: p.group })),
    [taskPaths],
  );
}

type TaskSelectProps = Omit<SelectProps<number>, 'options'>;

export function TaskSelect({ placeholder, ...rest }: TaskSelectProps) {
  const options = useTaskOptions();
  return (
    <Select
      {...rest}
      options={options}
      placeholder={placeholder ?? (options.length ? 'Choose a task…' : 'No tasks yet: add one under Tasks')}
    />
  );
}
