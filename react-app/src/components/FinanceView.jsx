import { useEffect, useRef, useState } from 'react';
import { FinanceAccountsView } from './FinanceAccountsView.jsx';
import { FinanceDialog } from './FinanceDialog.jsx';
import { FinanceEntryActions } from './FinanceEntryActions.jsx';
import { FinanceMonthDialog } from './FinanceMonthDialog.jsx';
import { FinanceCardCategoriesView } from './FinanceCardCategoriesView.jsx';
import { describeInstallments } from '../../finance/installments.js';
import { isPreviousBalanceEntry } from '../../finance/monthRules.js';
import './FinanceView.css';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (value) => value == null ? '—' : currency.format(value);
const signedAmount = (value, direction) => value == null ? null : direction === 'debit' && value !== 0 ? -value : value;
const displayDate = (value) => value?.split('-').reverse().join('/') ?? '—';
const directionNames = { credit: 'Créditos', debit: 'Débitos' };
const monthlyFields = {
    bankBalance: 'Conta corrente (R$)',
    previousBypass: 'Mês anterior (R$)',
    loadFactor: 'Load Factory (%)',
    loadBypass: 'Load Factory Bypass (R$)',
    cardAdjustment: 'Ajuste da meta do cartão (R$)',
    taxBypass: 'Impostos Bypass (R$)',
    royaltyBypass: '[CK] Royalties Bypass (R$)',
    apartmentBypass: 'Apto. 7L Bypass (R$)',
};
const emptyEntry = {
    direction: 'credit', accountCode: '', entryDate: '', description: '',
    planned: '', actual: '', includedInCard: false, installmentCurrent: '', installmentTotal: '',
};

const decimal = (value) => value.trim().replace(',', '.') || null;

function MonthRuleForm({ month, onSave }) {
    const [fields, setFields] = useState(() => Object.fromEntries(
        Object.keys(monthlyFields).map((key) => [key, String(month.rules?.settings[key] ?? '')]),
    ));
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);

    async function save(event) {
        event.preventDefault();
        setMessage(null);
        setSaving(true);
        try {
            const adjustment = String(month.rules?.settings.balanceAdjustment ?? '');
            await onSave(Object.fromEntries(Object.entries({ ...fields, balanceAdjustment: adjustment })
                .map(([key, value]) => [key, decimal(value)])));
            setMessage({ text: 'Parâmetros salvos.' });
        } catch (error) {
            setMessage({ text: error.message, error: true });
        } finally {
            setSaving(false);
        }
    }

    return <section className="finance-section finance-month-parameters" aria-labelledby="finance-month-parameters">
        <h3 id="finance-month-parameters">Parâmetros mensais</h3>
        <form onSubmit={save}>
            <p className="muted">Load Factory usa o salário previsto como base. Campo vazio usa a referência padrão, quando disponível.</p>
            <fieldset className="finance-fields" disabled={saving}>
                {Object.entries(monthlyFields).map(([key, label]) => <label key={key}>{label}
                    <input inputMode="decimal" value={fields[key]} onChange={(event) =>
                        setFields((current) => ({ ...current, [key]: event.target.value }))} />
                </label>)}
            </fieldset>
            <button className="btn primary" disabled={saving}>Salvar parâmetros</button>
            {message && <p role={message.error ? 'alert' : 'status'}>{message.text}</p>}
        </form>
    </section>;
}

export async function request(path = '', options) {
    const response = await fetch(`/api/finance${path}`, options);
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload) {
        throw new Error(payload?.message || 'A API do controle financeiro local está indisponível.');
    }
    return payload;
}

const loadCardCategories = (signal) => request('/cards/categories', { signal });
const saveCardCategory = (fields) => request('/cards/categories', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
});

export function saveFinanceEntry(fields, original, period) {
    const { calculated, ...values } = fields;
    const stored = Object.fromEntries(Object.keys(calculated ?? {}).map((key) => [key, original[key]?.toString() ?? null]));
    return request(fields.id ? `/entries/${fields.id}` : '/entries', {
        method: fields.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, ...stored, period }),
    });
}

export function deleteFinanceEntry({ id, period, revision }) {
    return request(`/entries/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period, revision }),
    });
}

export function entryDraft(item, calculated) {
    const installment = describeInstallments(item.description, item.installmentCurrent, item.installmentTotal);
    return { ...item, calculated, accountCode: item.accountCode ?? '', entryDate: item.entryDate ?? '',
        planned: item.planned?.toString() ?? '', actual: item.actual?.toString() ?? '',
        installmentCurrent: installment?.current.toString() ?? '', installmentTotal: installment?.total.toString() ?? '' };
}

export function EntryForm({ entry, accounts, onSave, onCancel, saving }) {
    const [fields, setFields] = useState(entry);
    const change = (key, value) => setFields((current) => ({ ...current, [key]: value }));
    const hasInstallments = fields.installmentCurrent !== '' || fields.installmentTotal !== '';
    return (
        <form className="finance-form" onSubmit={(event) => {
            event.preventDefault();
            onSave({
                ...fields,
                accountCode: fields.accountCode || null,
                entryDate: fields.entryDate || null,
                planned: decimal(fields.planned),
                actual: decimal(fields.actual),
                installmentCurrent: fields.installmentCurrent === '' ? null : Number(fields.installmentCurrent),
                installmentTotal: fields.installmentTotal === '' ? null : Number(fields.installmentTotal),
            });
        }}>
            <div className="finance-fields">
                <label>Tipo<select value={fields.direction} disabled={saving} onChange={(event) => {
                    const direction = event.target.value;
                    setFields({ ...fields, direction, includedInCard: false });
                }}>
                    <option value="credit">Crédito</option><option value="debit">Débito</option>
                </select></label>
                <label>Descrição<input required maxLength={200} value={fields.description}
                    onChange={(event) => change('description', event.target.value)} /></label>
                <label>Conta contábil<select value={fields.accountCode} onChange={(event) => change('accountCode', event.target.value)}>
                    <option value="">A classificar</option>
                    {accounts.filter((account) => account.active || account.code === entry.accountCode).map((account) => (
                        <option key={account.code} value={account.code}>{account.name} · {account.accountGroup} ({account.code})</option>
                    ))}
                </select></label>
                <label>Data<input type="date" value={fields.entryDate} onChange={(event) => change('entryDate', event.target.value)} /></label>
                <label>Previsto (R$)<input inputMode="decimal" value={fields.planned} disabled={Object.hasOwn(entry.calculated ?? {}, 'planned')}
                    onChange={(event) => change('planned', event.target.value)} /></label>
                <label>Realizado (R$)<input inputMode="decimal" value={fields.actual} disabled={Object.hasOwn(entry.calculated ?? {}, 'actual')}
                    onChange={(event) => change('actual', event.target.value)} /></label>
                <label>Parcela atual<input type="number" min="1" max={fields.installmentTotal || 2147483647}
                    required={hasInstallments} value={fields.installmentCurrent}
                    onChange={(event) => change('installmentCurrent', event.target.value)} /></label>
                <label>Total de parcelas<input type="number" min={fields.installmentCurrent || 1} max="2147483647"
                    required={hasInstallments} value={fields.installmentTotal}
                    onChange={(event) => change('installmentTotal', event.target.value)} /></label>
            </div>
            {entry.calculated && <p className="muted">Os campos desativados são calculados pelos parâmetros da competência.</p>}
            {fields.direction === 'debit' && (
                <label className="finance-checkbox"><input type="checkbox" checked={fields.includedInCard}
                    onChange={(event) => change('includedInCard', event.target.checked)} /> Já incluído na fatura do cartão</label>
            )}
            <div className="finance-actions">
                <button className="btn primary" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
                <button className="text-action" type="button" onClick={onCancel} disabled={saving}>Cancelar</button>
            </div>
        </form>
    );
}

function EntryDescription({ entry }) {
    const installment = describeInstallments(entry.description, entry.installmentCurrent, entry.installmentTotal);
    if (!installment) return entry.description;
    return <>
        {installment.description}
        <small className="finance-note">
            <span>{installment.current}/{installment.total}</span>{' · '}{installment.remaining} restantes
        </small>
    </>;
}

function EntryTable({ entries, accounts, headingId, onCheck, onEdit, onDelete, onAccount }) {
    return <div className="table-wrapper finance-entry-table" role="group" aria-labelledby={headingId} tabIndex={0}>
        <table aria-labelledby={headingId}>
            <thead><tr>
                <th scope="col">Conta</th>
                <th scope="col" className="finance-account-name">Conta Desc.</th>
                <th scope="col">Data</th>
                <th scope="col">Desc.</th>
                <th scope="col" className="finance-amount">Previsto</th>
                <th scope="col" className="finance-amount">Realizado</th>
                <th scope="col">Ações</th>
            </tr></thead>
            <tbody>{entries.length ? entries.map((entry) => {
                const account = accounts.get(entry.accountCode);
                return <tr key={entry.id} className={!entry.entryDate || entry.actual == null ? 'finance-entry-incomplete' : undefined}>
                    <td aria-label={account ? undefined : 'A classificar'}>
                        {account ? (
                            <button type="button" className="text-action" aria-haspopup="dialog"
                                onClick={(event) => onAccount({ account, trigger: event.currentTarget })}>
                                {account.code}
                            </button>
                        ) : '—'}
                    </td>
                    <td className="finance-account-name">{account?.name ?? '—'}</td>
                    <td aria-label={entry.entryDate ? undefined : 'Sem data'}>
                        {entry.entryDate ? <time dateTime={entry.entryDate}>{displayDate(entry.entryDate)}</time> : '—'}
                    </td>
                    <td className="finance-description"><EntryDescription entry={entry} /></td>
                    <td className="finance-amount">{money(signedAmount(entry.planned, entry.direction))}</td>
                    <td className="finance-amount">{money(signedAmount(entry.actual, entry.direction))}</td>
                    <td><FinanceEntryActions entry={entry} onCheck={onCheck} onEdit={onEdit} onDelete={onDelete} /></td>
                </tr>;
            }) : <tr><td colSpan={7}>Nenhum lançamento nesta competência.</td></tr>}</tbody>
        </table>
    </div>;
}

function AccountHistory({ account, entries, trigger, onDismiss }) {
    const rows = entries.filter((entry) => entry.accountCode === account.code).sort((a, b) =>
        b.period.localeCompare(a.period) || (b.entryDate ?? '').localeCompare(a.entryDate ?? '') || b.id - a.id);

    return <FinanceDialog title={`${account.code} · ${account.name}`} trigger={trigger} onDismiss={onDismiss}>
        <div className="table-wrapper"><table aria-label="Lançamentos da conta">
            <thead><tr><th>Competência</th><th>Data</th><th>Descrição</th><th>Previsto</th><th>Realizado</th></tr></thead>
            <tbody>{rows.map((entry) => <tr key={entry.id}>
                <td>{displayDate(entry.period)}</td>
                <td>{displayDate(entry.entryDate)}</td>
                <td><EntryDescription entry={entry} />{entry.includedInCard && <small className="finance-note">Incluído na fatura</small>}</td>
                <td>{money(signedAmount(entry.planned, entry.direction))}</td><td>{money(signedAmount(entry.actual, entry.direction))}</td>
            </tr>)}</tbody>
        </table></div>
    </FinanceDialog>;
}

function totals(entries) {
    return entries.reduce((sum, entry) => ({
        planned: sum.planned + (signedAmount(entry.planned, entry.direction) ?? 0),
        actual: sum.actual + (signedAmount(entry.actual, entry.direction) ?? 0),
    }), { planned: 0, actual: 0 });
}

function AccountingView({ entries, accounts }) {
    const groups = groupBy(entries, (entry) => {
        const account = accounts.get(entry.accountCode);
        return `${directionNames[entry.direction]} · ${account?.accountGroup ?? 'A classificar'}`;
    });
    return (
        <>
            <p className="muted">Totais por grupo e conta. Valores já incluídos em faturas ficam fora dos totais.</p>
            {[...groups].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([group, rows]) => (
                <details className="finance-section" key={group} open>
                    <summary>{group}</summary>
                    <div className="table-wrapper"><table>
                        <thead><tr><th>Conta</th><th>Previsto</th><th>Realizado</th></tr></thead>
                        <tbody>{[...groupBy(rows, (entry) => entry.accountCode)].map(([code, accountEntries]) => {
                            const account = accounts.get(code);
                            const amounts = totals(accountEntries);
                            return <tr key={code}><td>{account ? `${code} · ${account.name}` : 'A classificar'}</td>
                                <td>{money(amounts.planned)}</td><td>{money(amounts.actual)}</td></tr>;
                        })}</tbody>
                        <tfoot><tr><th>Total do grupo</th>
                            <td>{money(totals(rows).planned)}</td>
                            <td>{money(totals(rows).actual)}</td>
                        </tr></tfoot>
                    </table></div>
                </details>
            ))}
        </>
    );
}

function groupBy(items, keyFor) {
    const groups = new Map();
    for (const item of items) {
        const key = keyFor(item);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    }
    return groups;
}

function TotalCard({ label, value }) {
    return <div className="finance-total-card"><span>{label}</span><strong>{value}</strong></div>;
}

export function FinanceView({ accountingConfig = false }) {
    const periodSelect = useRef(null);
    const [data, setData] = useState(null);
    const [accountsTrigger, setAccountsTrigger] = useState(null);
    const [cardCategoriesTrigger, setCardCategoriesTrigger] = useState(null);
    const [accountHistory, setAccountHistory] = useState(null);
    const [period, setPeriod] = useState('');
    const [monthTrigger, setMonthTrigger] = useState(null);
    const [mode, setMode] = useState('entries');
    const [entry, setEntry] = useState(null);
    const [entryTrigger, setEntryTrigger] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    useEffect(() => {
        let active = true;
        request().then((result) => {
            if (active) setData(result);
        }).catch((failure) => {
            if (active) setError(failure.message);
        });
        return () => { active = false; };
    }, []);

    const periodId = period || data?.months[0]?.period;
    const month = data?.months.find((item) => item.period === periodId);

    async function save(fields) {
        setSaving(true);
        setError('');
        setNotice('');
        try {
            const original = data.entries.find((item) => item.id === fields.id);
            await saveFinanceEntry(fields, original, periodId);
            setEntry(null);
            setNotice('Lançamento salvo.');
            setData(await request());
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSaving(false);
        }
    }

    async function saveRules(fields) {
        await request(`/months/${periodId}/rules`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fields),
        });
        setData(await request());
    }

    async function remove(item) {
        setError('');
        setNotice('');
        await deleteFinanceEntry(item);
        try {
            setData(await request());
            setNotice('Lançamento excluído.');
            requestAnimationFrame(() => periodSelect.current?.focus());
        } catch (failure) {
            setData(null);
            setError(`Lançamento excluído. ${failure.message}`);
        }
    }

    async function createMonth(fields) {
        const created = await request('/months', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fields),
        });
        setMonthTrigger(null);
        try {
            setData(await request());
            setPeriod(created.period);
            setMode('entries');
            setError('');
            setNotice('Competência criada.');
        } catch (failure) {
            setError(`Competência criada. ${failure.message}`);
        }
    }

    async function saveAccount(fields) {
        const account = await request('/accounts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fields),
        });
        setData((current) => ({
            ...current,
            accounts: [...current.accounts, account].sort((a, b) =>
                a.accountGroup.localeCompare(b.accountGroup, 'pt-BR') || a.code.localeCompare(b.code, 'pt-BR')),
        }));
    }

    if (accountingConfig) return <section className="finance-view">
        <h2>Configuração</h2>
        <div className="finance-settings">
            <button className="text-action" type="button" aria-haspopup="dialog"
                onClick={(event) => setAccountsTrigger(event.currentTarget)}>
                Contábil
            </button>
            <p className="muted">Consulte e cadastre contas para classificar créditos e débitos.</p>
        </div>
        <div className="finance-settings">
            <button className="text-action" type="button" aria-haspopup="dialog"
                onClick={(event) => setCardCategoriesTrigger(event.currentTarget)}>
                Categoria Cartões
            </button>
            <p className="muted">Classifique os estabelecimentos das faturas BTG.</p>
        </div>
        {accountsTrigger && <FinanceDialog title="Contábil" trigger={accountsTrigger} onDismiss={() => setAccountsTrigger(null)}>
            {data ? <FinanceAccountsView accounts={data.accounts.filter((account) => account.active)} onSave={saveAccount} /> :
                <p role={error ? 'alert' : 'status'}>{error || 'Carregando contas…'}</p>}
        </FinanceDialog>}
        {cardCategoriesTrigger && <FinanceDialog title="Categoria Cartões" trigger={cardCategoriesTrigger}
            onDismiss={() => setCardCategoriesTrigger(null)}>
            <FinanceCardCategoriesView load={loadCardCategories} save={saveCardCategory} />
        </FinanceDialog>}
    </section>;
    if (!data) return <p role={error ? 'alert' : 'status'}>{error || 'Carregando dados financeiros…'}</p>;
    const periodControls = <div className="finance-toolbar finance-period-controls">
        <select ref={periodSelect} aria-label="Competência" value={periodId ?? ''} disabled={!month || Boolean(entry) || saving} onChange={(event) => {
            setPeriod(event.target.value);
            setNotice('');
            setError('');
        }}>
            {!month && <option value="">Sem competências</option>}
            {data.months.map(({ period: id }) => <option key={id} value={id}>{displayDate(id)}</option>)}
        </select>
        <button className="btn primary finance-new-period" type="button" aria-haspopup="dialog" aria-label="Nova competência" onClick={(event) => {
            setNotice('');
            setError('');
            setMonthTrigger(event.currentTarget);
        }}>+</button>
        {monthTrigger && <FinanceMonthDialog months={data.months} trigger={monthTrigger} onSave={createMonth}
            onDismiss={() => setMonthTrigger(null)} />}
    </div>;
    if (!month) return <section className="finance-view finance-management">
        {periodControls}
        {error && <p role="alert">{error}</p>}
    </section>;

    const accounts = new Map(data.accounts.map((account) => [account.code, account]));
    const rulesByPeriod = new Map(data.months.map((item) => [item.period, item.rules]));
    const effectiveEntries = data.entries.filter((item) => !isPreviousBalanceEntry(item, rulesByPeriod.get(item.period)?.previousBalanceEntryId))
        .map((item) => ({ ...item, ...rulesByPeriod.get(item.period)?.overrides[item.id] }));
    const entries = effectiveEntries.filter((item) => item.period === periodId);
    const cash = entries.filter((item) => !item.includedInCard);
    const credit = totals(cash.filter((item) => item.direction === 'credit'));
    const debit = totals(cash.filter((item) => item.direction === 'debit'));
    const bankBalance = month.rules?.bankBalance ?? month.bankBalance;
    const creditPending = month.rules?.creditPending ?? credit.planned - credit.actual;
    const debitPending = month.rules?.debitPending ?? debit.actual - debit.planned;
    const projected = bankBalance + (month.rules?.previousBalance ?? 0) + creditPending - debitPending;
    const edit = (item, trigger, markAsRealized = false) => {
        setNotice('');
        setError('');
        setEntryTrigger(trigger);
        const draft = entryDraft(item, month.rules?.overrides[item.id]);
        if (markAsRealized) {
            draft.entryDate = new Intl.DateTimeFormat('sv-SE', {
                timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
            }).format(new Date());
            draft.actual = draft.planned;
        }
        setEntry(draft);
    };
    const dismissEntry = () => {
        if (saving) return;
        setEntry(null);
        setError('');
    };

    return <section className="finance-view finance-management">
        <div className="finance-month-summary">
            <div className="finance-month-heading">
                {periodControls}
                <div className="finance-totals" role="group" aria-label="Totalizadores da competência" tabIndex={0}>
                    <TotalCard label="Conta corrente" value={money(bankBalance)} />
                    <TotalCard label="Créditos" value={money(creditPending)} />
                    <TotalCard label="Débitos" value={money(debitPending)} />
                    <TotalCard label="Total disponível no mês" value={money(projected)} />
                    {month.rules?.previousBalance != null && <TotalCard label="Disponível do mês anterior" value={money(month.rules.previousBalance)} />}
                    <TotalCard label="Total semana" value={money(projected * 7 / 31)} />
                    {month.rules && <>
                        <TotalCard label="Load Factory" value={month.rules.settings.loadFactor == null ? '—' : `${month.rules.settings.loadFactor.toLocaleString('pt-BR')}%`} />
                        <TotalCard label="Load Factory Bypass" value={money(month.rules.settings.loadBypass)} />
                        <TotalCard label="Meta cartão" value={money(month.rules.cardTarget)} />
                        <TotalCard label="Ajuste da meta" value={money(month.rules.settings.cardAdjustment)} />
                        <TotalCard label="Cartão atual" value={money(month.rules.cardCurrent)} />
                        <TotalCard label="Resgate Invest. pendente" value={money(month.rules.redemption)} />
                        <TotalCard label="Data de fechamento" value={displayDate(month.rules.closingDate)} />
                    </>}
                </div>
            </div>
            {month.rules?.notes.length > 0 && <p className="muted">{month.rules.notes.join(' ')}</p>}
            {month.rulesEditable && <MonthRuleForm key={periodId} month={month} onSave={saveRules} />}
        </div>
        <div className="finance-toolbar">
            <nav className="wallet-tabs" aria-label="Visões de Gestão">
                {[['entries', 'Lançamentos'], ['accounting', 'Visão contábil']].map(([id, title]) => (
                    <button key={id} type="button" className={`wallet-tab ${mode === id ? 'active' : ''}`}
                        aria-pressed={mode === id} disabled={Boolean(entry) || saving} onClick={() => setMode(id)}>{title}</button>
                ))}
            </nav>
            {mode === 'entries' && <button className="btn primary" type="button" aria-haspopup="dialog"
                onClick={(event) => {
                    setError('');
                    setNotice('');
                    setEntryTrigger(event.currentTarget);
                    setEntry(emptyEntry);
                }}>Novo lançamento</button>}
        </div>
        {!entry && error && <p role="alert" className="finance-feedback">{error}</p>}
        {notice && <p role="status" className="finance-feedback">{notice}</p>}
        {entry && <FinanceDialog title={entry.id ? 'Editar lançamento' : 'Novo lançamento'}
            trigger={entryTrigger} onDismiss={dismissEntry}>
            {error && <p role="alert" className="finance-feedback">{error}</p>}
            <EntryForm key={entry.id ?? 'new'} entry={entry} accounts={data.accounts}
                onSave={save} onCancel={dismissEntry} saving={saving} />
        </FinanceDialog>}
        {mode === 'accounting' ? <AccountingView entries={cash} accounts={accounts} /> : (
            <div className="finance-directions">{Object.entries(directionNames).map(([direction, title]) => (
                <section className="finance-section" key={direction} aria-labelledby={`entries-${direction}`}>
                    <h3 id={`entries-${direction}`}>{title}</h3>
                    <div className="finance-totals" role="group" aria-label={`Totalizadores de ${title.toLowerCase()}`} tabIndex={0}>
                        <TotalCard label="Previsto" value={money(direction === 'credit' ? credit.planned : debit.planned)} />
                        <TotalCard label="Realizado" value={money(direction === 'credit' ? credit.actual : debit.actual)} />
                    </div>
                    <EntryTable entries={entries.filter((item) => item.direction === direction)} headingId={`entries-${direction}`}
                        accounts={accounts} onAccount={setAccountHistory} onEdit={edit} onDelete={remove}
                        onCheck={(item, trigger) => edit(item, trigger, true)} />
                </section>
            ))}</div>
        )}
        {accountHistory && <AccountHistory account={accountHistory.account} trigger={accountHistory.trigger}
            entries={effectiveEntries} onDismiss={() => setAccountHistory(null)} />}
    </section>;
}
