import { useEffect, useState } from 'react';
import { fetchProventosRecebidos } from '../services/api.js';
import { formatNumber } from '../utils/formatting.js';
import { parseExcelDate } from '../utils/parsing.js';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const valueFormat = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 8 });

function ProventosRecebidos({ year, month, monthLabels, onMonthChange }) {
    const [rows, setRows] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        fetchProventosRecebidos({ signal: controller.signal })
            .then((data) => {
                if (!Array.isArray(data)) throw new Error('Resposta inválida');
                setRows(data.flatMap((row, index) => {
                    const ticker = String(row?.Ticker ?? '').trim();
                    const date = parseExcelDate(row?.Pagamento);
                    if (!ticker || !date) return [];
                    return [{
                        index,
                        ticker,
                        date,
                        year: Number(row.Referencia) || date.getUTCFullYear(),
                        month: Number(row['Mês']) || date.getUTCMonth() + 1,
                        value: row.Valor,
                        total: row['Valor Total'],
                    }];
                }).sort((a, b) => b.date - a.date || a.ticker.localeCompare(b.ticker)));
            })
            .catch((err) => {
                if (!controller.signal.aborted) setError(err.message);
            });
        return () => controller.abort();
    }, []);

    const payments = rows?.filter((row) => row.year === Number(year) && (!month || row.month === Number(month)));
    let status;
    if (!year) status = 'Selecione um ano no gráfico para ver os pagamentos.';
    else if (error) status = 'Não foi possível carregar os detalhes dos proventos.';
    else if (!payments) status = 'Carregando pagamentos…';
    else if (!payments.length) status = 'Nenhum pagamento no período.';

    return (
        <section className="panel" aria-labelledby="proventos-recebidos-title">
            <div className="panel-header">
                <h3 id="proventos-recebidos-title">Detalhes dos proventos recebidos</h3>
                {year && (
                    <select className="select" aria-label="Mês de referência" value={month}
                        onChange={(event) => onMonthChange(event.target.value)}>
                        <option value="">Todos os meses de {year}</option>
                        {monthLabels.map((label, index) => (
                            <option key={label} value={index + 1}>{label} de {year}</option>
                        ))}
                    </select>
                )}
            </div>
            {status ? <p role={year && error ? 'alert' : 'status'}>{status}</p> : (
                <div className="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th scope="col">Pagamento</th>
                                <th scope="col">Ticker</th>
                                <th scope="col">Valor (R$)</th>
                                <th scope="col">Valor total (R$)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {payments.map((payment) => (
                                <tr key={payment.index}>
                                    <td>{dateFormat.format(payment.date)}</td>
                                    <td>{payment.ticker}</td>
                                    <td>{payment.value === null || payment.value === '' || payment.value === undefined
                                        ? '–' : valueFormat.format(payment.value)}</td>
                                    <td>{formatNumber(payment.total)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

export { ProventosRecebidos };
