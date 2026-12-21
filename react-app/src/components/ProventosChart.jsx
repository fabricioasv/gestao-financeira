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

function ProventosChart({ years = [], months = [], valuesByYear = {}, rendaAnualEsperada = null }) {
    const [selectedYear, setSelectedYear] = useState(() =>
        years.length ? String(years[years.length - 1]) : 'agrupado',
    );
    const [selectedMonth, setSelectedMonth] = useState('');

    function selectYear(year) {
        setSelectedYear(year);
        setSelectedMonth('');
    }

    // Ano corrente para plotar a renda anual esperada
    const currentYear = new Date().getFullYear();

    const data = useMemo(() => {
        const isGrouped = selectedYear === 'agrupado';
        if (isGrouped) {
            const annualTotals = years.map((year) =>
                (valuesByYear[year] || []).reduce((sum, val) => sum + (val ?? 0), 0),
            );

            // Dataset de proventos recebidos
            const datasets = [
                {
                    label: 'Proventos Recebidos',
                    data: annualTotals,
                    backgroundColor: '#2563eb',
                    borderRadius: 6,
                    stack: 'stack1',
                },
            ];

            // Se tiver renda anual esperada, adicionar como stacked no ano corrente
            if (rendaAnualEsperada && rendaAnualEsperada > 0) {
                const currentYearIndex = years.findIndex((y) => Number(y) === currentYear);
                const rendaEsperadaData = years.map((year, idx) => {
                    if (idx === currentYearIndex) {
                        // Calcular quanto falta para atingir a renda esperada
                        const proventosRecebidos = annualTotals[idx] || 0;
                        const faltante = rendaAnualEsperada - proventosRecebidos;
                        return faltante > 0 ? faltante : 0;
                    }
                    return 0;
                });

                datasets.push({
                    label: 'Renda Anual Esperada (restante)',
                    data: rendaEsperadaData,
                    backgroundColor: 'rgba(37, 99, 235, 0.5)', // Azul com 50% transparência
                    borderRadius: 6,
                    stack: 'stack1',
                });
            }

            return {
                labels: years.map(String),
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
    }, [months, selectedYear, valuesByYear, years, rendaAnualEsperada, currentYear]);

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
            const point = elements.find((element) => element.datasetIndex === 0);
            if (!point) return;
            if (isGrouped) {
                selectYear(String(years[point.index]));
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
                        <p className="muted small">Gráfico por ano (aba Proventos).</p>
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
                year={isGrouped ? '' : selectedYear}
                month={selectedMonth}
                monthLabels={referenceMonths}
                onMonthChange={setSelectedMonth}
            />
        </>
    );
}

export { ProventosChart };

