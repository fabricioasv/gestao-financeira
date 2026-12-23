import { app, type HttpResponseInit, type InvocationContext } from '@azure/functions';

export const sheetRoutes = [
    ['GetConsolidado', 'consolidado', 'Consolidado'],
    ['GetProventos', 'proventos', 'Proventos'],
    ['GetCartaoPrevisao', 'cartao-previsao', 'Cartão-Previsão'],
    ['GetCartaoDetalhe', 'cartao-detalhe', 'Cartão-Detalhe'],
    ['GetCartaoForecast', 'cartao-forecast', 'Cartão-Forecast'],
    ['GetAcoesCarteira', 'acoes-carteira', 'Ações-Carteira'],
    ['GetRendaProjetiva', 'renda-projetiva', 'Renda-Projetiva'],
    ['GetProventosRecebidos', 'proventos-recebidos', 'Proventos-Recebidos'],
    ['GetProventosAReceber', 'proventos-a-receber', 'Proventos-A-Receber'],
    ['GetNetoInvest', 'neto-invest', 'Neto-Invest'],
    ['GetFollowUp', 'follow-up', 'Follow-Up'],
    ['GetAtual', 'atual', 'Atual'],
] as const;

const availableSheets = sheetRoutes.map(([, , sheet]) => sheet);
const jsonHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'private, no-store',
};
const decimalColumns = new Set([
    'R$ Alvo Neto', 'R$ Alvo 12%', 'R$ Base p/ PT', 'Desvio PL Proj.', 'Div. Proj.', 'Luc. x Cotação',
]);

export function isBypassed(value: unknown) {
    return value === true || (typeof value === 'string' && value.trim().toUpperCase() === 'TRUE');
}

export async function readSheet(sheet: string) {
    const base = process.env.PLUGGY_SHEETS_READ_URL?.trim() || process.env.GoogleAppsScriptUrl?.trim();
    if (!base) throw new Error('PLUGGY_SHEETS_READ_URL não configurada.');
    const url = new URL(base);
    url.searchParams.set('sheet', sheet);
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`Google Apps Script retornou HTTP ${response.status}.`);
    const body = await response.text();
    try {
        return { body, data: JSON.parse(body) as unknown };
    } catch {
        throw new Error('O Google Apps Script retornou uma resposta que não é JSON.');
    }
}

function visibleRows(data: unknown) {
    return Array.isArray(data) ? data.filter((row) => !isBypassed(row?.Bypass)) : data;
}

function visibleBody(body: string, data: unknown, visible: unknown) {
    return Array.isArray(data) && Array.isArray(visible) && data.length !== visible.length ? JSON.stringify(visible) : body;
}

function formatDecimal(value: unknown): unknown {
    const number = typeof value === 'string' && value.trim() ? Number(value.replaceAll(',', '.')) : value;
    if (typeof number !== 'number' || !Number.isFinite(number) || Math.abs(number) >= 1e16) return value;
    const scaled = Math.abs(number) * 100;
    const lower = Math.floor(scaled);
    const rounded = scaled - lower === 0.5 ? lower + (lower % 2) : Math.round(scaled);
    return Math.sign(number) * rounded / 100;
}

function formatDate(value: unknown): unknown {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return value;
    if (typeof value === 'string') {
        const trimmed = value.trim();
        const brazilian = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\b|$)/.exec(trimmed);
        if (brazilian) {
            const [, day, month, year] = brazilian;
            return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year.slice(-2)}`;
        }
        const iso = /^(\d{4})-(\d{2})-(\d{2})(?:T|\s|$)/.exec(trimmed);
        if (iso) return `${iso[3]}/${iso[2]}/${iso[1].slice(-2)}`;
    }
    const date = typeof value === 'number'
        ? new Date(Date.UTC(1899, 11, 30) + (Math.trunc(value) + Math.abs(value % 1)) * 86_400_000)
        : new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCFullYear()).slice(-2)}`;
}

function formatStocks(data: unknown) {
    if (!Array.isArray(data)) {
        if (data === null) return null;
        throw new Error('A aba Ações-Carteira não retornou uma lista.');
    }
    return data.map((row: Record<string, unknown>) => Object.fromEntries(
        Object.entries(row).map(([key, value]) => [
            key,
            decimalColumns.has(key) ? formatDecimal(value)
                : key === 'Última Atual.' ? formatDate(value)
                    : value && typeof value === 'object' ? JSON.stringify(value) : value,
        ]),
    ));
}

function sheetError(error: unknown, context: InvocationContext, sheet: string) {
    const message = error instanceof Error ? error.message : 'Erro ao consultar a planilha.';
    context.warn('Falha ao ler a aba %s: %s', sheet, message);
    return { error: true, message };
}

async function getSheet(sheet: string, context: InvocationContext, format = false): Promise<HttpResponseInit> {
    try {
        const { body, data } = await readSheet(sheet);
        const visible = visibleRows(data);
        return { headers: jsonHeaders, body: format ? JSON.stringify(formatStocks(visible)) : visibleBody(body, data, visible) };
    } catch (error) {
        return { status: 500, headers: jsonHeaders, jsonBody: sheetError(error, context, sheet) };
    }
}

for (const [name, route, sheet] of sheetRoutes) {
    app.http(name, {
        methods: ['GET'], authLevel: 'anonymous', route: `sheets/${route}`,
        handler: (_, context) => getSheet(sheet, context, route === 'acoes-carteira'),
    });
}

app.http('GetSheetByName', {
    methods: ['GET'], authLevel: 'anonymous', route: 'sheets/{sheetName}',
    handler: (request, context) => getSheet(request.params.sheetName, context),
});

app.http('GetAvailableSheets', {
    methods: ['GET'], authLevel: 'anonymous', route: 'sheets-list',
    handler: () => ({ headers: jsonHeaders, jsonBody: availableSheets }),
});

app.http('GetAllSheets', {
    methods: ['GET'], authLevel: 'anonymous', route: 'sheets',
    handler: async (_, context) => {
        const entries: string[] = [];
        for (const sheet of availableSheets) {
            const body = await readSheet(sheet).then(
                ({ body, data }) => visibleBody(body, data, visibleRows(data)),
                (error: unknown) => JSON.stringify(sheetError(error, context, sheet)),
            );
            entries.push(`${JSON.stringify(sheet)}:${body}`);
        }
        return { headers: jsonHeaders, body: `{${entries.join(',')}}` };
    },
});
