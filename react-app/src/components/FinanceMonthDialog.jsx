import { useState } from 'react';
import { FinanceDialog } from './FinanceDialog.jsx';

const monthLabel = (period) => period.split('-').reverse().join('/');

function defaultDestination(origin) {
    if (!origin) return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo',
        year: 'numeric', month: '2-digit' }).format(new Date());
    if (origin === '9999-12') return '';
    const [year, month] = origin.split('-').map(Number);
    return month === 12 ? `${String(year + 1).padStart(4, '0')}-01` : `${origin.slice(0, 5)}${String(month + 1).padStart(2, '0')}`;
}

export function FinanceMonthDialog({ months, trigger, onSave, onDismiss }) {
    const options = months.map(({ period }) => period).sort().reverse();
    const [period, setPeriod] = useState(() => defaultDestination(options[0]));
    const [origin, setOrigin] = useState(options[0] ?? '');
    const [mode, setMode] = useState('empty');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const dismiss = () => { if (!saving) onDismiss(); };

    async function submit(event) {
        event.preventDefault();
        setError('');
        setSaving(true);
        try {
            await onSave({ period, sourcePeriod: mode === 'clone' ? origin : null });
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSaving(false);
        }
    }

    return <FinanceDialog title="Nova competência" trigger={trigger} onDismiss={dismiss}>
        <form className="finance-form" onSubmit={submit}>
            <fieldset className="finance-fields" disabled={saving}>
                <label>Mês de destino<input type="month" min="0001-01" max="9999-12" required
                    value={period} onChange={(event) => setPeriod(event.target.value)} /></label>
                <label>Tipo de criação<select value={mode} onChange={(event) => setMode(event.target.value)}>
                    <option value="empty">Zerada</option>
                    {options.length > 0 && <option value="clone">Clonar</option>}
                </select></label>
                {mode === 'clone' && <label>Competência de origem<select value={origin} required
                    onChange={(event) => setOrigin(event.target.value)}>
                    {options.map((value) => <option key={value} value={value}>{monthLabel(value)}</option>)}
                </select></label>}
            </fieldset>
            {mode === 'clone' && <p className="muted">Copia o planejamento. O novo mês começa sem lançamentos realizados.</p>}
            {error && <p role="alert">{error}</p>}
            <div className="finance-actions">
                <button className="btn primary" disabled={saving}>Criar competência</button>
                <button className="text-action" type="button" onClick={dismiss} disabled={saving}>Cancelar</button>
            </div>
        </form>
    </FinanceDialog>;
}
