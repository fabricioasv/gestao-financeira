import type { PassportSheetRow } from './passportData.js';

export class PassportSheetError extends Error {
    constructor(readonly code: string, message: string) {
        super(message);
    }
}

export function sheetWriter() {
    const url = process.env.PLUGGY_SHEETS_WRITE_URL?.trim();
    const secret = process.env.PLUGGY_SHEETS_WRITE_SECRET?.trim();
    if (!url || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || !secret || secret.length < 32)
        return null;
    const call = async (payload: { rows: PassportSheetRow[] } | { action: 'status' }, deadline: AbortSignal) => {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret, ...payload }),
            signal: deadline,
        }).catch(() => {
            throw new PassportSheetError(deadline.aborted ? 'SHEET_TIMEOUT' : 'SHEET_CONNECTION',
                deadline.aborted ? 'O Apps Script não respondeu dentro do prazo.' : 'A API não conseguiu se conectar ao Apps Script.');
        });
        const result = await response.json().catch(() => null);
        if (result?.code === 'unauthorized')
            throw new PassportSheetError('SHEET_UNAUTHORIZED', 'O Apps Script recusou a gravação. Confira o segredo de escrita e o ID da Consolidado nas propriedades do script.');
        if (result?.code === 'busy')
            throw new PassportSheetError('SHEET_BUSY', 'A planilha está em sincronização. Tente novamente em instantes.');
        if (result?.code === 'invalid_rows')
            throw new PassportSheetError('SHEET_INVALID_ROWS', 'O Apps Script recusou o formato dos lançamentos. Confira se a implantação usa a versão atual do script.');
        if (result?.code === 'sheet_error')
            throw new PassportSheetError('SHEET_WRITE_FAILED', 'O Apps Script não conseguiu gravar. Confira a aba Open Finance, o acesso à Consolidado e o serviço Google Sheets API.');
        if (!response.ok || result?.ok !== true)
            throw new PassportSheetError('SHEET_UNEXPECTED_RESPONSE', 'O Apps Script não confirmou a gravação. Confira a URL /exec e a implantação como aplicativo da Web.');
        return result;
    };
    return {
        async sync(rows: PassportSheetRow[], deadline: AbortSignal) {
            const result = await call({ rows }, deadline);
            const counts = ['inserted', 'updated', 'unchanged'] as const;
            if (!counts.every((key) => Number.isSafeInteger(result[key]) && result[key] >= 0) ||
                counts.reduce((sum, key) => sum + result[key], 0) !== rows.length)
                throw new PassportSheetError('SHEET_INVALID_COUNTS', 'O Apps Script retornou uma contagem incompatível com os lançamentos enviados.');
            return { inserted: result.inserted, updated: result.updated, unchanged: result.unchanged,
                lastSyncedAt: syncDate(result.lastSyncedAt) };
        },
        async status(deadline: AbortSignal) {
            const result = await call({ action: 'status' }, deadline);
            return { lastSyncedAt: syncDate(result.lastSyncedAt) };
        },
    };
}

function syncDate(value: unknown) {
    return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}
