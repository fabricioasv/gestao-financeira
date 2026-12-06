import { useId, useRef, useState } from 'react';
import { FinanceDialog } from './FinanceDialog.jsx';

function ActionIcon({ edit }) {
    return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {edit
            ? <path d="m15 5 4 4M4 20l4-.8L20 7a2.8 2.8 0 0 0-4-4L4.8 15.2 4 20Z" />
            : <path d="M3 6h18M8 6V3h8v3m3 0-1 15H6L5 6m5 4v7m4-7v7" />}
    </svg>;
}

export function FinanceEntryActions({ entry, onCheck, onEdit, onDelete, disabled }) {
    const [trigger, setTrigger] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const confirming = useRef(false);
    const cancelButton = useRef(null);
    const descriptionId = useId();
    const dismiss = () => { if (!confirming.current) setTrigger(null); };

    async function confirm() {
        if (confirming.current) return;
        confirming.current = true;
        setBusy(true);
        setError('');
        try {
            await onDelete(entry);
            setTrigger(null);
        } catch (failure) {
            setError(failure.message);
        } finally {
            confirming.current = false;
            setBusy(false);
        }
    }

    return <div className="finance-entry-actions">
        {onCheck && <button type="button" className="text-action finance-icon-action" disabled={disabled}
            aria-label={`Marcar como realizado: ${entry.description}`} aria-haspopup="dialog"
            onClick={(event) => onCheck(entry, event.currentTarget)}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 4 4L19 6" />
            </svg>
        </button>}
        <button type="button" className="text-action finance-icon-action" disabled={disabled}
            aria-label={`Editar ${entry.description}`} aria-haspopup="dialog" onClick={(event) => onEdit(entry, event.currentTarget)}>
            <ActionIcon edit />
        </button>
        <button type="button" className="text-action finance-icon-action finance-delete-action" disabled={disabled}
            aria-label={`Excluir ${entry.description}`} aria-haspopup="dialog" onClick={(event) => {
                setError('');
                setTrigger(event.currentTarget);
            }}>
            <ActionIcon />
        </button>
        {trigger && <FinanceDialog title="Excluir lançamento" trigger={trigger} onDismiss={dismiss}
            alert descriptionId={descriptionId} initialFocus={cancelButton}>
            <p id={descriptionId}>Excluir <strong>{entry.description}</strong> da competência {entry.period.split('-').reverse().join('/')}?</p>
            {error && <p role="alert">{error}</p>}
            <div className="finance-actions finance-delete-controls">
                <button type="button" className="btn" onClick={dismiss} ref={cancelButton} disabled={busy}>Cancelar</button>
                <button type="button" className="btn finance-delete-confirm" onClick={confirm} disabled={busy}>
                    {busy ? 'Excluindo…' : 'Excluir'}
                </button>
            </div>
        </FinanceDialog>}
    </div>;
}
