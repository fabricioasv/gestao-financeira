import { useEffect, useId, useRef } from 'react';

export function FinanceDialog({ title, trigger, onDismiss, children }) {
    const ref = useRef(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => {
            dialog.close();
            trigger?.focus({ preventScroll: true });
        };
    }, [trigger]);

    function keepFocus(event) {
        if (event.key !== 'Tab') return;
        const controls = ref.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]');
        const first = controls[0];
        const last = controls[controls.length - 1];
        const edge = event.shiftKey ? first : last;
        if (document.activeElement === edge) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
        }
    }

    return (
        <dialog ref={ref} className="finance-dialog" aria-labelledby={titleId} onKeyDown={keepFocus} onCancel={(event) => {
            event.preventDefault();
            onDismiss();
        }}>
            <header className="finance-dialog-header">
                <h2 id={titleId}>{title}</h2>
                <button type="button" className="text-action" onClick={onDismiss}>Fechar</button>
            </header>
            <div className="finance-dialog-body" tabIndex={0}>{children}</div>
        </dialog>
    );
}
