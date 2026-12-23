import type { PassportSheetRow } from './passportData.js';

export function sheetWriter() {
    const url = process.env.PLUGGY_SHEETS_WRITE_URL?.trim();
    const secret = process.env.PLUGGY_SHEETS_WRITE_SECRET?.trim();
    if (!url || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || !secret || secret.length < 32)
        return null;
    return async (rows: PassportSheetRow[], deadline: AbortSignal) => {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret, rows }),
            signal: deadline,
        });
        const result = await response.json().catch(() => null);
        const counts = ['inserted', 'updated', 'unchanged'] as const;
        if (!response.ok || result?.ok !== true ||
            !counts.every((key) => Number.isSafeInteger(result[key]) && result[key] >= 0) ||
            counts.reduce((sum, key) => sum + result[key], 0) !== rows.length)
            throw new Error('Gravação na Consolidado indisponível.');
        return { inserted: result.inserted, updated: result.updated, unchanged: result.unchanged };
    };
}
