import { useEffect, useMemo, useState } from 'react';
import { fetchProventosAReceber, fetchProventosRadar, fetchProventosRecebidos } from '../services/api.js';
import { findAnnualProjection, summarizeProventos } from '../utils/proventos.js';
import { DividendCalendar } from './DividendCalendar.jsx';
import { ProventosChart } from './ProventosChart.jsx';
import { RendaProjetivaView } from './RendaProjetivaView.jsx';

const yearFormat = new Intl.DateTimeFormat('pt-BR', { year: 'numeric', timeZone: 'America/Sao_Paulo' });

async function loadRows(fetchRows, signal) {
    const rows = await fetchRows({ signal });
    if (!Array.isArray(rows)) throw new Error('A aba não retornou uma lista de proventos.');
    return rows;
}

export function ProventosView({ proventos, rendaProjetiva, stocks }) {
    const [received, setReceived] = useState(null);
    const [forecast, setForecast] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        const receivedRequest = loadRows(fetchProventosRecebidos, signal);
        receivedRequest.then(
            (rows) => { if (!signal.aborted) setReceived({ rows }); },
            () => { if (!signal.aborted) setReceived({ error: true }); },
        );
        Promise.all([
            receivedRequest,
            loadRows(fetchProventosAReceber, signal),
            loadRows(fetchProventosRadar, signal),
        ]).then(
            ([received, upcoming, radar]) => { if (!signal.aborted) setForecast({ received, upcoming, radar }); },
            () => { if (!signal.aborted) setForecast({ error: true }); },
        );
        return () => controller.abort();
    }, []);

    const totals = useMemo(() => forecast && !forecast.error ? summarizeProventos(forecast) : null, [forecast]);
    const nextYear = Number(yearFormat.format(new Date())) + 1;
    const nextYearTotals = totals?.get(nextYear);
    const expectedIncome = totals
        ? (nextYearTotals?.received ?? 0) + (nextYearTotals?.upcoming ?? 0) + (nextYearTotals?.radar ?? 0)
        : null;
    const nextYearProjection = findAnnualProjection(rendaProjetiva, nextYear);

    return (
        <>
            <ProventosChart {...proventos} received={received} totals={totals}
                nextYear={nextYear} nextYearProjection={nextYearProjection} />
            <DividendCalendar rows={stocks} />
            <RendaProjetivaView data={rendaProjetiva} acoesCarteira={stocks}
                projectionYear={nextYear} expectedIncome={expectedIncome} projectionError={forecast?.error} />
        </>
    );
}
