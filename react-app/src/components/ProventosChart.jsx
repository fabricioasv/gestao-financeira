import {
    Chart as ChartJS,
    BarElement,
    CategoryScale,
    LinearScale,
    Legend,
    Tooltip,
    Title,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useMemo, useState } from 'react';
import { formatNumber } from '../utils/formatting.js';
import { ProventosRecebidos } from './ProventosRecebidos.jsx';

ChartJS.register(BarElement, CategoryScale, LinearScale, Legend, Tooltip, Title);

const referenceMonths = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function ProventosChart({ years = [], months = [], valuesByYear = {}, received, totals, nextYear }) {
    const [selectedYear, setSelectedYear] = useState(() =>
        years.length ? String(years[years.length - 1]) : 'agrupado',
    );
    const [selectedMonth, setSelectedMonth] = useState('');

    function selectYear(year) {
        setSelectedYear(year);
        setSelectedMonth('');
    }

    const data = useMemo(() => {
        const isGrouped = selectedYear === 'agrupado';
        if (isGrouped) {
            const displayYears = [...new Set([...years.map(Number), ...(totals?.keys() ?? [])])]
                .sort((a, b) => a - b);
            const annualTotals = displayYears.map((year) => valuesByYear[year]
                ? valuesByYear[year].reduce((sum, value) => sum + (value ?? 0), 0)
                : totals?.get(year)?.received || null);
            const datasets = [
                {
                    label: 'Proventos recebidos',
                    data: annualTotals,
                    backgroundColor: '#2563eb',
                    borderRadius: 6,
                    stack: 'stack1',
                },
            ];

            const upcoming = displayYears.map((year) => year === nextYear ? null : totals?.get(year)?.upcoming || null);
            if (upcoming.some((value) => value !== null)) {
                datasets.push({
                    label: 'A receber e Radar',
                    data: upcoming,
                    backgroundColor: '#0f766e',
                    borderRadius: 6,
                    stack: 'stack1',
                });
            }
            if (totals?.get(nextYear)?.upcoming) {
                datasets.push({
                    label: `A receber e Radar · ${nextYear}`,
                    data: displayYears.map((year) => year === nextYear ? totals.get(year).upcoming : null),
                    backgroundColor: '#7c3aed',
                    borderRadius: 6,
                    stack: 'stack1',
                });
            }

            return {
                labels: displayYears.map(String),
                datasets,
            };
        }

        const values = valuesByYear[selectedYear] || [];
        return {
            labels: months,
            datasets: [
                {
                    label: `Proventos ${selectedYear || ''}`,
                    data: values,
                    backgroundColor: '#2563eb',
                    borderRadius: 6,
                },
            ],
        };
    }, [months, selectedYear, valuesByYear, years, totals, nextYear]);

    if (!months.length && selectedYear !== 'agrupado') {
        return (
            <div className="panel chart-panel">
                <div className="panel-header">
                    <div>
                        <p className="eyebrow">Investimentos</p>
                        <h3>Proventos</h3>
                        <p className="muted small">Nenhum dado encontrado. Envie a planilha.</p>
                    </div>
                </div>
            </div>
        );
    }

    const isGrouped = selectedYear === 'agrupado';
    const options = {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_event, elements) => {
            const point = elements[0];
            if (!point) return;
            if (isGrouped) {
                const year = data.labels[point.index];
                if (years.some((entry) => String(entry) === year)) selectYear(year);
            } else {
                const month = referenceMonths.indexOf(months[point.index]?.toLowerCase()) + 1;
                if (month) setSelectedMonth(String(month));
            }
        },
        interaction: {
            mode: 'index',
            intersect: false,
        },
        plugins: {
            legend: { position: 'bottom' },
            tooltip: {
                callbacks: {
                    label: (ctx) => `${ctx.dataset.label}: ${formatNumber(ctx.parsed.y ?? 0)}`,
                    footer: (items) => {
                        const total = items.reduce((sum, item) => sum + (item.parsed.y ?? 0), 0);
                        return `Total: ${formatNumber(total)}`;
                    },
                },
            },
        },
        scales: {
            y: {
                beginAtZero: true,
                stacked: isGrouped,
                ticks: { callback: (value) => formatNumber(value) },
                title: { display: false },
            },
            x: {
                stacked: isGrouped,
                ticks: isGrouped
                    ? {
                          autoSkip: false,
                          maxRotation: 0,
                          minRotation: 0,
                      }
                    : {},
                title: {
                    display: true,
                    text: isGrouped ? 'Ano' : 'Mês',
                    color: '#0f172a',
                    font: { weight: '700' },
                },
            },
        },
    };

    return (
        <>
            <div className="panel chart-panel">
                <div className="panel-header">
                    <div>
                        <p className="eyebrow">Investimentos</p>
                        <h3>Proventos</h3>
                        <p className="muted small">{isGrouped ? 'Previsões agrupadas por ano de resultado.' : 'Proventos recebidos por mês.'}</p>
                    </div>
                    <select
                        className="select"
                        aria-label="Ano dos proventos"
                        value={selectedYear ?? ''}
                        onChange={(e) => selectYear(e.target.value)}
                    >
                        <option value="agrupado">Agrupado</option>
                        {years.map((year) => (
                            <option key={year} value={String(year)}>
                                {year}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="chart-wrapper">
                    <Bar data={data} options={options} />
                </div>
            </div>
            <ProventosRecebidos
                received={received}
                year={isGrouped ? '' : selectedYear}
                month={selectedMonth}
                monthLabels={referenceMonths}
                onMonthChange={setSelectedMonth}
            />
        </>
    );
}

export { ProventosChart };

