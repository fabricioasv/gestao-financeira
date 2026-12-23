import { useCallback, useEffect, useRef, useState } from 'react';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });
const timeFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });

function money(amount, currency) {
    if (amount === null) return '—';
    return amount.toLocaleString('pt-BR', { style: 'currency', currency: /^[A-Z]{3}$/.test(currency) ? currency : 'BRL' });
}

export function PassportOverview() {
    const [data, setData] = useState(null);
    const [selected, setSelected] = useState('');
    const [status, setStatus] = useState({ loading: true });
    const [sync, setSync] = useState(null);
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

    async function syncSheet() {
        if (sync?.loading) return;
        setSync({ loading: true });
        try {
            const response = await fetch('/api/pluggy/passport/sincronizar-planilha', { method: 'POST' });
            const result = await response.json().catch(() => null);
            if (!response.ok || !result) throw new Error(result?.error || 'Não foi possível sincronizar a planilha.');
            setSync({ result });
        } catch (error) {
            setSync({ error: error.message });
        }
    }

    const account = data?.accounts.find((entry) => entry.id === selected);
    return (
        <section className="panel" aria-labelledby="passport-title">
            <div className="panel-header">
                <div>
                    <h3 id="passport-title">Open Finance</h3>
                    {data && <p className="muted small">Consultado em {timeFormat.format(new Date(data.updatedAt))}</p>}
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
            {sync?.error && <p role="alert">{sync.error}</p>}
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
                    <p>Saldo informado <strong>{money(account.balance, account.currencyCode)}</strong></p>
                    {account.transactions.length === 0 ? <p>Nenhum lançamento disponível.</p> : (
                        <div className="table-wrapper">
                            <table>
                                <caption>Até 30 lançamentos recentes da conta</caption>
                                <thead><tr><th scope="col">Data</th><th scope="col">Descrição</th><th scope="col">Valor</th></tr></thead>
                                <tbody>
                                    {account.transactions.map((transaction) => (
                                        <tr key={transaction.id}>
                                            <td>{dateFormat.format(new Date(transaction.date))}</td>
                                            <td>{transaction.description}</td>
                                            <td>{money(transaction.amount, transaction.currencyCode)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
