import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bar } from 'react-chartjs-2';

ChartJS.register(BarElement, CategoryScale, Legend, LinearScale, Tooltip);

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });
const timeFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
const monthKeyFormat = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', timeZone: 'America/Sao_Paulo' });
const monthLabelFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const sheetUrl = '/api/pluggy/passport/sincronizar-planilha';
const pageSize = 25;
const statusGroups = [
    { id: 'POSTED', label: 'Confirmado', color: '#128249' },
    { id: 'PENDING', label: 'Pendente', color: '#be730b' },
    { id: 'OTHER', label: 'Outros status', color: '#738094' },
];
const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: { x: { stacked: true }, y: { stacked: true, ticks: { precision: 0 } } },
    plugins: { legend: { position: 'bottom' } },
};

function statusGroup(status) {
    return status === 'POSTED' || status === 'PENDING' ? status : 'OTHER';
}

function money(amount, currency) {
    if (amount === null) return '—';
    return amount.toLocaleString('pt-BR', { style: 'currency', currency: /^[A-Z]{3}$/.test(currency) ? currency : 'BRL' });
}

function MonthlyCashFlow({ account }) {
    const currentMonth = monthKeyFormat.format(new Date());
    const [selectedMonth, setSelectedMonth] = useState(currentMonth);
    const [selectedCurrency, setSelectedCurrency] = useState(account.currencyCode);
    const months = [...new Set([currentMonth, ...account.transactions.map(({ date }) => date.slice(0, 7))])].sort().reverse();
    const month = months.includes(selectedMonth) ? selectedMonth : currentMonth;
    const movements = account.transactions.filter(({ date }) => date.startsWith(month));
    const currencies = [...new Set(movements.map(({ currencyCode }) => currencyCode))].sort();
    const currency = currencies.includes(selectedCurrency) ? selectedCurrency : currencies[0] ?? account.currencyCode;
    const totals = { DEBIT: 0, CREDIT: 0 };
    for (const transaction of movements) {
        if (transaction.currencyCode !== currency) continue;
        // O valor positivo representa débito no cartão e crédito na conta bancária.
        const isDebit = account.type === 'CREDIT' ? transaction.amount > 0 : transaction.amount < 0;
        const direction = transaction.direction ?? (isDebit ? 'DEBIT' : 'CREDIT');
        totals[direction] += Math.abs(transaction.amount);
    }
    const data = {
        labels: ['Débitos', 'Créditos'],
        datasets: [{ data: [totals.DEBIT, totals.CREDIT], backgroundColor: ['#b64140', '#128249'], borderRadius: 5, maxBarThickness: 84 }],
    };
    const options = {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, ticks: { callback: (value) => money(value, currency) } } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: ({ parsed }) => money(parsed.y, currency) } } },
    };
    return (
        <section className="passport-chart" aria-labelledby="passport-cash-flow-title">
            <div className="panel-header">
                <h3 id="passport-cash-flow-title">Débitos e créditos no mês</h3>
                <div className="passport-actions">
                    <label>Mês{' '}
                        <select className="select" value={month} onChange={(event) => setSelectedMonth(event.target.value)}>
                            {months.map((key) => <option key={key} value={key}>{monthLabelFormat.format(new Date(`${key}-01`))}</option>)}
                        </select>
                    </label>
                    {currencies.length > 1 && (
                        <label>Moeda{' '}
                            <select className="select" value={currency} onChange={(event) => setSelectedCurrency(event.target.value)}>
                                {currencies.map((code) => <option key={code} value={code}>{code}</option>)}
                            </select>
                        </label>
                    )}
                </div>
            </div>
            {movements.length === 0 ? <p className="muted small">Nenhum lançamento nesse mês.</p> : (
                <>
                    <p className="muted small">Débitos <strong>{money(totals.DEBIT, currency)}</strong>
                        {' · '}Créditos <strong>{money(totals.CREDIT, currency)}</strong></p>
                    <div className="passport-chart-canvas">
                        <Bar data={data} options={options} aria-label="Totais mensais de débitos e créditos" />
                    </div>
                </>
            )}
        </section>
    );
}

function AccountTransactions({ account }) {
    const [filter, setFilter] = useState('');
    const [page, setPage] = useState(0);
    const { transactions } = account;
    const { counts, chart } = useMemo(() => {
        const counts = { POSTED: 0, PENDING: 0, OTHER: 0 };
        const periods = new Map();
        for (const transaction of transactions) {
            const month = transaction.date.slice(0, 7);
            const group = statusGroup(transaction.status);
            counts[group]++;
            const monthCounts = periods.get(month) ?? { POSTED: 0, PENDING: 0, OTHER: 0 };
            monthCounts[group]++;
            periods.set(month, monthCounts);
        }
        const months = [...periods.keys()].sort().slice(-12);
        return {
            counts,
            chart: {
                labels: months.map((month) => `${month.slice(5)}/${month.slice(0, 4)}`),
                datasets: statusGroups.filter(({ id }) => months.some((month) => periods.get(month)[id]))
                    .map(({ id, label, color }) => ({
                        label, backgroundColor: color, data: months.map((month) => periods.get(month)[id]),
                    })),
            },
        };
    }, [transactions]);
    const filtered = filter ? transactions.filter((entry) => statusGroup(entry.status) === filter) : transactions;
    const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
    const start = currentPage * pageSize;
    return (
        <>
            <div className="passport-metrics">
                <div className="metric-card"><span>Saldo informado</span><strong>{money(account.balance, account.currencyCode)}</strong></div>
                <div className="metric-card"><span>Lançamentos confirmados</span><strong>{counts.POSTED}</strong></div>
                <div className="metric-card"><span>Lançamentos pendentes</span><strong>{counts.PENDING}</strong></div>
            </div>
            <MonthlyCashFlow account={account} />
            {transactions.length > 0 && (
                <section className="passport-chart" aria-labelledby="passport-chart-title">
                    <h3 id="passport-chart-title">Lançamentos por mês</h3>
                    <p className="muted small">Quantidade por status nos últimos 12 meses com lançamentos.</p>
                    <div className="passport-chart-canvas">
                        <Bar data={chart} options={chartOptions} aria-label="Quantidade de lançamentos por mês e status"
                            fallbackContent="Os lançamentos por status estão disponíveis na tabela abaixo." />
                    </div>
                </section>
            )}
            <div className="panel-header passport-table-heading">
                <h3>Lançamentos da conta</h3>
                <label>
                    Status{' '}
                    <select className="select" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0); }}>
                        <option value="">Todos</option>
                        {statusGroups.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                    </select>
                </label>
            </div>
            {filtered.length === 0 ? <p>Nenhum lançamento para este filtro.</p> : (
                <>
                    <div className="table-wrapper">
                        <table aria-label="Lançamentos da conta">
                            <thead><tr><th scope="col">Data</th><th scope="col">Descrição</th><th scope="col">Categoria</th>
                                <th scope="col">Status</th><th scope="col">Valor</th></tr></thead>
                            <tbody>
                                {filtered.slice(start, start + pageSize).map((transaction) => (
                                    <tr key={transaction.id}>
                                        <td>{dateFormat.format(new Date(transaction.date))}</td>
                                        <td>{transaction.description}</td>
                                        <td>{transaction.category || '—'}</td>
                                        <td><span className={`passport-status ${statusGroup(transaction.status).toLowerCase()}`}>
                                            {statusGroups.find(({ id }) => id === transaction.status)?.label || transaction.status || 'Sem status'}
                                        </span></td>
                                        <td>{money(transaction.amount, transaction.currencyCode)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {filtered.length > pageSize && (
                        <div className="passport-pagination">
                            <button type="button" className="btn outline" disabled={currentPage === 0}
                                onClick={() => setPage(currentPage - 1)}>Anterior</button>
                            <span className="muted small">{start + 1}–{Math.min(start + pageSize, filtered.length)} de {filtered.length}</span>
                            <button type="button" className="btn outline" disabled={start + pageSize >= filtered.length}
                                onClick={() => setPage(currentPage + 1)}>Próxima</button>
                        </div>
                    )}
                </>
            )}
        </>
    );
}

export function PassportOverview() {
    const [data, setData] = useState(null);
    const [selected, setSelected] = useState('');
    const [status, setStatus] = useState({ loading: true });
    const [sync, setSync] = useState(null);
    const [sheetStatus, setSheetStatus] = useState(null);
    const request = useRef(null);

    const load = useCallback(async (method) => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setStatus({ loading: true });
        try {
            const response = await fetch('/api/pluggy/passport', { method, signal: controller.signal });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'Não foi possível carregar o Passport.');
            if (controller.signal.aborted) return;
            setData(result);
            setSelected((current) => result.accounts.some((account) => account.id === current)
                ? current : result.accounts[0]?.id ?? '');
            setStatus({ loading: false });
        } catch (error) {
            if (!controller.signal.aborted) setStatus({ loading: false, error: error.message });
        }
    }, []);

    useEffect(() => {
        load('GET');
        return () => request.current?.abort();
    }, [load]);

    useEffect(() => {
        const controller = new AbortController();
        async function loadSyncStatus() {
            try {
                const response = await fetch(sheetUrl, { signal: controller.signal });
                if (!response.ok) throw new Error();
                const result = await response.json();
                if (!controller.signal.aborted) setSheetStatus((current) => current?.lastSyncedAt ? current : result);
            } catch {
                if (!controller.signal.aborted) setSheetStatus((current) => current ?? { unavailable: true });
            }
        }
        loadSyncStatus();
        return () => controller.abort();
    }, []);

    async function syncSheet() {
        if (sync?.loading) return;
        setSync({ loading: true });
        try {
            const response = await fetch(sheetUrl, { method: 'POST' });
            const result = await response.json().catch(() => null);
            if (!response.ok || !result) {
                setSync({ error: result?.error || 'Não foi possível sincronizar a planilha.', code: result?.code });
                return;
            }
            setSync({ result });
            if (result.lastSyncedAt) setSheetStatus({ lastSyncedAt: result.lastSyncedAt });
            load('GET');
        } catch (error) {
            setSync({ error: error.message });
        }
    }

    const account = data?.accounts.find((entry) => entry.id === selected);
    return (
        <section className="panel" aria-labelledby="passport-title">
            <div className="panel-header">
                <div>
                    <h1 id="passport-title">Open Finance</h1>
                    {data && <p className="muted small">Consultado em {timeFormat.format(new Date(data.updatedAt))}</p>}
                    <p className="muted small">
                        {sheetStatus?.lastSyncedAt
                            ? <>Última sincronização com a planilha em <time dateTime={sheetStatus.lastSyncedAt}>
                                {timeFormat.format(new Date(sheetStatus.lastSyncedAt))}
                            </time></>
                            : !sheetStatus ? 'Consultando a última sincronização com a planilha…'
                                : sheetStatus.unavailable ? 'Data da última sincronização indisponível.'
                                    : 'Nenhuma sincronização registrada com a planilha.'}
                    </p>
                </div>
                <div className="passport-actions">
                    <button type="button" className="btn outline" disabled={status.loading} onClick={() => load('POST')}>
                        {status.loading ? 'Consultando…' : 'Atualizar do Passport'}
                    </button>
                    <button type="button" className="btn primary" disabled={sync?.loading} onClick={syncSheet}>
                        {sync?.loading ? 'Sincronizando…' : 'Sincronizar com a planilha'}
                    </button>
                </div>
            </div>
            {status.error && <p role="alert">{status.error}</p>}
            {sync?.error && <p role="alert">{sync.error}{sync.code && <> Código <code>{sync.code}</code>.</>}</p>}
            {sync?.result && (
                <p role="status">
                    {sync.result.inserted} novos, {sync.result.updated} atualizados e {sync.result.unchanged} sem alterações.
                </p>
            )}
            {data && !account && <p>Nenhuma conta disponível para essa conexão.</p>}
            {account && (
                <>
                    <label>
                        Conta{' '}
                        <select className="select" value={selected} onChange={(event) => setSelected(event.target.value)}>
                            {data.accounts.map((entry) => (
                                <option key={entry.id} value={entry.id}>{entry.name} · {entry.type === 'CREDIT' ? 'Cartão' : 'Conta'}</option>
                            ))}
                        </select>
                    </label>
                    <AccountTransactions key={account.id} account={account} />
                </>
            )}
        </section>
    );
}
