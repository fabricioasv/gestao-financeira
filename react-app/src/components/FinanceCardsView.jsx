import { useEffect, useState } from 'react';
import { FinanceCardsChart } from './FinanceCardsChart.jsx';
import './FinanceView.css';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 });
const dateLabel = (date) => date.split('-').reverse().join('/');

function CardSummary({ summaries, period }) {
    const amounts = summaries.find((summary) => summary.kind === 'amount' && summary.periods.includes(period));
    const share = summaries.find((summary) => summary.kind === 'share' && summary.periods.includes(period));
    if (!amounts) return null;
    return <section className="finance-section" aria-labelledby="btg-summary">
        <h3 id="btg-summary">Resumo por grupo</h3>
        <div className="table-wrapper" tabIndex={0}>
            <table aria-labelledby="btg-summary">
                <thead><tr><th>Grupo</th><th>Valor</th>{share && <th>Participação</th>}</tr></thead>
                <tbody>{amounts.rows.map((row, index) => {
                    const amount = row.values[period];
                    const fraction = share?.rows[index]?.values[period];
                    if (!row.group && !amount && !fraction) return null;
                    return <tr key={row.row}>
                        <th scope="row">{row.group || '—'}</th>
                        <td>{typeof amount === 'number' ? currency.format(amount) : amount ?? '—'}</td>
                        {share && <td>{typeof fraction === 'number' ? percent.format(fraction) : fraction ?? '—'}</td>}
                    </tr>;
                })}</tbody>
            </table>
        </div>
    </section>;
}

export function FinanceCardsView() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [selection, setSelection] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            try {
                const response = await fetch('/api/finance/cards/btg', { signal: controller.signal });
                if (!response.ok) throw new Error('Não foi possível carregar a aba BTG de Contas.xlsx.');
                const payload = await response.json();
                if (!controller.signal.aborted) setData(payload);
            } catch {
                if (!controller.signal.aborted) setError('Não foi possível carregar a aba BTG de Contas.xlsx.');
            }
        }
        load();
        return () => controller.abort();
    }, []);

    const period = selection || data?.periods[0];
    const entries = data?.entries.filter((entry) => entry.invoice === period) ?? [];
    return <section className="finance-view">
        <div className="finance-toolbar">
            {period && <label>Fatura<select value={period} onChange={(event) => setSelection(event.target.value)}>
                {data.periods.map((invoice) => <option key={invoice} value={invoice}>{dateLabel(invoice)}</option>)}
            </select></label>}
        </div>
        {error && <p role="alert">{error}</p>}
        {!error && !data && <p role="status">Carregando faturas…</p>}
        {data && <>
            <FinanceCardsChart summaries={data.summaries} />
            <section className="finance-section" aria-labelledby="btg-entries">
                <h3 id="btg-entries">Lançamentos da fatura</h3>
                <div className="table-wrapper" tabIndex={0}>
                    <table aria-labelledby="btg-entries">
                        <thead><tr>{['Fatura', 'Data da compra', 'Estabelecimento', 'Valor', 'Cartão',
                            'Estabelecimento formatado', 'Grupo', 'Grupo especial', 'Bypass'].map((label) =>
                            <th key={label} scope="col">{label}</th>)}</tr></thead>
                        <tbody>{entries.length ? entries.map((entry) => <tr key={entry.row}>
                            <td>{dateLabel(entry.invoice)}</td>
                            <td>{entry.purchaseDate ? <time dateTime={entry.purchaseDate}>{dateLabel(entry.purchaseDate)}</time> : entry.purchaseLabel || '—'}</td>
                            <td>{entry.installment?.description ?? entry.merchant}
                                {entry.installment && <small className="finance-note">
                                    <span>{entry.installment.current}/{entry.installment.total}</span>
                                    {' · '}{entry.installment.remaining} restantes
                                </small>}
                            </td>
                            <td>{currency.format(entry.amount)}</td><td>{entry.card || '—'}</td>
                            <td>{entry.formattedMerchant}</td><td>{entry.group}</td><td>{entry.specialGroup || '—'}</td>
                            <td>{entry.bypass ? 'Sim' : 'Não'}</td>
                        </tr>) : <tr><td colSpan={9}>Nenhum lançamento nesta fatura.</td></tr>}</tbody>
                    </table>
                </div>
            </section>
            <CardSummary summaries={data.summaries} period={period} />
            <details className="finance-section">
                <summary>Classificação por estabelecimento</summary>
                <div className="table-wrapper" tabIndex={0}>
                    <table aria-label="Classificação por estabelecimento">
                        <thead><tr><th>Estabelecimento</th><th>Grupo</th></tr></thead>
                        <tbody>{data.classifications.map(({ merchant, group }, index) =>
                            <tr key={index}><td>{merchant}</td><td>{group}</td></tr>)}</tbody>
                    </table>
                </div>
            </details>
        </>}
    </section>;
}
