function readYear(value) {
    const year = Number(value);
    return Number.isInteger(year) && year >= 1900 && year <= 9999 ? year : null;
}

function readAmount(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
    const amount = Number(normalized);
    return Number.isFinite(amount) ? amount : null;
}

export function summarizeProventos({ received, upcoming, radar }) {
    const years = new Map();
    const sources = [
        { rows: received, field: 'Valor Total', type: 'received' },
        { rows: upcoming, field: 'Valor Total', type: 'upcoming' },
        { rows: radar, field: 'Valor', type: 'radar' },
    ];
    for (const { rows, field, type } of sources) {
        for (const row of rows) {
            if (!String(row?.Ticker ?? '').trim()) continue;
            const reference = readYear(row.Referencia);
            const year = type === 'received' ? reference : readYear(row['Ano Resultado']) ?? reference;
            if (year === null) continue;
            const totals = years.get(year) ?? { received: 0, upcoming: 0, radar: 0 };
            totals[type] += readAmount(row[field]) ?? 0;
            years.set(year, totals);
        }
    }
    return years;
}

export function findAnnualProjection(rows, year) {
    const row = rows.find((item) => readYear(item?.Ano) === year);
    return readAmount(row?.['Renda Anual']);
}
