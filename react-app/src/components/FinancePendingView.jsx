import { useEffect, useRef, useState } from 'react';
import { isPreviousBalanceEntry } from '../../finance/monthRules.js';
import { FinanceDialog } from './FinanceDialog.jsx';
import { FinanceEntryActions } from './FinanceEntryActions.jsx';
import { deleteFinanceEntry, entryDraft, EntryForm, request, saveFinanceEntry } from './FinanceView.jsx';
import './FinanceView.css';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateLabel = (value) => value?.split('-').reverse().join('/') ?? '—';

function formatAmount(value, direction) {
    if (value == null) return '—';
    return currency.format(direction === 'debit' && value !== 0 ? -value : value);
}

function pendingEntries({ entries, months }) {
    const rules = new Map(months.map(({ period, rules }) => [period, rules]));
    return entries.filter((entry) => entry.accountCode == null &&
            !isPreviousBalanceEntry(entry, rules.get(entry.period)?.previousBalanceEntryId))
        .map((entry) => ({ ...entry, ...rules.get(entry.period)?.overrides?.[entry.id] }))
        .sort((a, b) => b.period.localeCompare(a.period) ||
            (b.entryDate ?? '').localeCompare(a.entryDate ?? '') || b.id - a.id);
}

export function FinancePendingView() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [editor, setEditor] = useState(null);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');
    const heading = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            try {
                const result = await request('', { signal: controller.signal });
                if (!controller.signal.aborted) setData(result);
            } catch (failure) {
                if (!controller.signal.aborted) setError(failure.message || 'Não foi possível carregar as pendências.');
            }
        }
        load();
        return () => controller.abort();
    }, []);

    const entries = data ? pendingEntries(data) : null;
    const dismiss = () => {
        if (saving) return;
        setEditor(null);
        setError('');
    };

    async function save(fields) {
        setSaving(true);
        setError('');
        try {
            await saveFinanceEntry(fields, editor.original, editor.original.period);
        } catch (failure) {
            setError(failure.message);
            setSaving(false);
            return;
        }
        setEditor(null);
        setNotice('Lançamento salvo.');
        try {
            setData(await request());
            if (fields.accountCode) requestAnimationFrame(() => heading.current?.focus());
        } catch (failure) {
            setData(null);
            setError(`Lançamento salvo. ${failure.message}`);
        } finally {
            setSaving(false);
        }
    }

    function edit(entry, trigger) {
        const original = data.entries.find((item) => item.id === entry.id);
        const rules = data.months.find((month) => month.period === entry.period)?.rules;
        setNotice('');
        setEditor({ original, trigger, entry: entryDraft(entry, rules?.overrides?.[entry.id]) });
    }

    async function remove(entry) {
        setError('');
        setNotice('');
        await deleteFinanceEntry(entry);
        try {
            setData(await request());
            setNotice('Lançamento excluído.');
            requestAnimationFrame(() => heading.current?.focus());
        } catch (failure) {
            setData(null);
            setError(`Lançamento excluído. ${failure.message}`);
        }
    }

    return <section className="finance-view" aria-labelledby="finance-pending-title">
        <h2 id="finance-pending-title" ref={heading} tabIndex={-1}>Pendências</h2>
        {error && !editor && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {!error && !entries && <p role="status">Carregando pendências…</p>}
        {entries?.length === 0 && <p role="status">Nenhum lançamento sem conta contábil.</p>}
        {entries?.length > 0 && <div className="table-wrapper finance-pending-table" tabIndex={0} role="group"
            aria-label="Lançamentos sem conta contábil">
            <table aria-label="Lançamentos sem conta contábil">
                <thead><tr>
                    <th scope="col">Competência</th><th scope="col">Tipo</th><th scope="col">Data</th>
                    <th scope="col">Descrição</th><th scope="col">Previsto</th><th scope="col">Realizado</th><th scope="col">Ações</th>
                </tr></thead>
                <tbody>{entries.map((entry) => <tr key={entry.id}>
                    <td><time dateTime={entry.period}>{dateLabel(entry.period)}</time></td>
                    <td>{entry.direction === 'debit' ? 'Débito' : 'Crédito'}</td>
                    <td>{entry.entryDate ? <time dateTime={entry.entryDate}>{dateLabel(entry.entryDate)}</time> : '—'}</td>
                    <td>{entry.description}</td>
                    <td>{formatAmount(entry.planned, entry.direction)}</td>
                    <td>{formatAmount(entry.actual, entry.direction)}</td>
                    <td><FinanceEntryActions entry={entry} onEdit={edit} onDelete={remove} disabled={saving} /></td>
                </tr>)}</tbody>
            </table>
        </div>}
        {editor && <FinanceDialog title="Editar lançamento" trigger={editor.trigger} onDismiss={dismiss}>
            {error && <p role="alert">{error}</p>}
            <EntryForm entry={editor.entry} accounts={data.accounts} onSave={save} onCancel={dismiss} saving={saving} />
        </FinanceDialog>}
    </section>;
}
