import { memo } from 'react';
import { Bar } from 'react-chartjs-2';
import { BarController, BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale,
    LineController, LineElement, PointElement, Tooltip } from 'chart.js';

ChartJS.register(BarController, BarElement, CategoryScale, Legend, LinearScale,
    LineController, LineElement, PointElement, Tooltip);

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const percentage = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 });
const colors = ['#2563eb', '#0f766e', '#7c3aed', '#ea580c', '#be185d', '#4d7c0f', '#0891b2', '#b45309'];
const monthLabel = (period) => period.split('-').reverse().join('/');
const amount = (value) => typeof value === 'number' ? currency.format(value) : '—';
const share = (value) => typeof value === 'number' ? percentage.format(value) : '—';

export const FinanceCardsChart = memo(function FinanceCardsChart({ summaries }) {
    const amounts = summaries.find((summary) => summary.kind === 'amount');
    const shares = summaries.find((summary) => summary.kind === 'share');
    if (!amounts?.rows.length) return null;

    const periods = [...new Set(amounts.periods.filter(Boolean))].sort();
    const total = amounts.rows.find((row) => row.group === 'Total');
    const series = amounts.rows.flatMap((row, index) => {
        if (row.group === 'Total' && row !== total) return [];
        if (!row.group && !periods.some((period) => row.values[period])) return [];
        return [{
            key: row.row,
            label: row.group || 'Complemento',
            data: periods.map((period) => typeof row.values[period] === 'number' ? row.values[period] : null),
            shares: periods.map((period) => total?.values[period] ? shares?.rows[index]?.values[period] : null),
            isTotal: row === total,
        }];
    });
    const datasets = series.map(({ key, label, data, isTotal }, index) => ({
        id: key, label, data,
        type: isTotal ? 'line' : 'bar',
        stack: isTotal ? 'total' : 'groups',
        order: isTotal ? 0 : 1,
        backgroundColor: isTotal ? '#111827' : colors[index % colors.length],
        borderColor: isTotal ? '#111827' : colors[index % colors.length],
        borderWidth: isTotal ? 2 : 0,
        borderRadius: isTotal ? 0 : 2,
        pointRadius: isTotal ? 2 : 0,
    }));

    return <section className="finance-section finance-card-evolution" aria-labelledby="btg-evolution">
        <h3 id="btg-evolution">Evolução mensal</h3>
        <div className="finance-card-chart">
            <Bar aria-label="Gráfico de valores por grupo e mês de fatura" role="img" datasetIdKey="id"
                data={{ labels: periods.map(monthLabel), datasets }}
                options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    interaction: { mode: 'index', intersect: false },
                    scales: {
                        x: { stacked: true, title: { display: true, text: 'Fatura' } },
                        y: { stacked: true, ticks: { callback: amount } },
                    },
                    plugins: {
                        legend: { position: 'bottom' },
                        tooltip: { callbacks: {
                            label: (item) => {
                                const fraction = series[item.datasetIndex].shares[item.dataIndex];
                                return `${item.dataset.label}: ${amount(item.parsed.y)}${typeof fraction === 'number' ? ` (${share(fraction)})` : ''}`;
                            },
                        } },
                    },
                }} />
        </div>
        <details>
            <summary>Dados da evolução mensal</summary>
            <div className="table-wrapper" tabIndex={0}>
                <table aria-label="Dados da evolução mensal">
                    <thead><tr><th scope="col">Fatura</th><th scope="col">Grupo</th>
                        <th scope="col">Valor</th><th scope="col">Participação</th></tr></thead>
                    <tbody>{periods.flatMap((period, index) => series.map((item) => <tr key={`${period}-${item.key}`}>
                        <td>{monthLabel(period)}</td><th scope="row">{item.label}</th>
                        <td>{amount(item.data[index])}</td><td>{share(item.shares[index])}</td>
                    </tr>))}</tbody>
                </table>
            </div>
        </details>
    </section>;
});
