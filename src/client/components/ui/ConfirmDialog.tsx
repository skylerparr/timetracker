import type { ReactNode } from 'react';
import { useAction } from '../../hooks/useRpc';
import { Button } from './Button';
import { ErrorMessage } from './Feedback';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
  open: boolean;
  title: ReactNode;
  children: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}

/** Confirmation modal that runs an async action and shows its error. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Confirm',
  danger = true,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const action = useAction(onConfirm);
  const close = () => {
    action.reset();
    onClose();
  };
  return (
    <Modal
      open={open}
      title={title}
      onClose={close}
      footer={
        <>
          <Button onClick={close} disabled={action.pending}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={action.pending} onClick={() => void action.run()}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {action.error != null && (
        <div style={{ marginTop: '1rem' }}>
          <ErrorMessage error={action.error} />
        </div>
      )}
    </Modal>
  );
}
