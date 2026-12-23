import { createHash, timingSafeEqual } from 'node:crypto';
import { app, type HttpRequest, type InvocationContext } from '@azure/functions';
import { errorResponse, readPrincipal } from './pluggy.js';
import { readBody } from './pluggyWebhook.js';
import { fetchPassportArchive, fetchPassportSnapshot, PassportRequestError, type PassportSnapshot } from './passportData.js';
import { readSnapshot, writeSnapshot } from './passportSnapshot.js';
import { PassportSheetError, sheetWriter } from './passportSheets.js';
import { isBypassed, readSheet } from './sheets.js';

const itemPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const refreshEvents = new Set(['item/created', 'item/updated', 'item/error', 'item/deleted',
    'transactions/created', 'transactions/updated', 'transactions/deleted']);
const maxSnapshotAge = 5 * 60 * 1_000;

function response({ updatedAt, accounts }: PassportSnapshot, rows: Record<string, unknown>[]) {
    const bypassed = new Map<string, Set<string>>();
    const aliases = new Map<string, string>();
    for (const row of rows) {
        const accountId = row['ID da conta'];
        const transactionId = row['ID da transação'];
        if (typeof accountId !== 'string') continue;
        if (isBypassed(row.Bypass)) {
            if (typeof transactionId === 'string') {
                const ids = bypassed.get(accountId) ?? new Set<string>();
                ids.add(transactionId);
                bypassed.set(accountId, ids);
            }
            continue;
        }
        const alias = row['Apelido da conta'];
        if (typeof alias === 'string' && alias.trim() && !aliases.has(accountId))
            aliases.set(accountId, alias.trim());
    }
    return { headers: { 'Cache-Control': 'no-store' }, jsonBody: { updatedAt, accounts: accounts.map((account) => ({
        ...account,
        name: aliases.get(account.id) ?? account.name,
        transactions: account.transactions.filter(({ id }) => !bypassed.get(account.id)?.has(id)),
    })) } };
}

function passportAccessError(request: HttpRequest) {
    const principal = readPrincipal(request);
    if (!principal) return errorResponse(401, 'Entre para consultar o Open Finance.');
    if (!principal.roles.includes('finance_owner'))
        return errorResponse(403, 'Sua conta não tem acesso ao Open Finance.');
    if (request.headers.get('Sec-Fetch-Site') === 'cross-site')
        return errorResponse(403, 'Abra o Open Finance pelo aplicativo.');
}

function configuredItem() {
    const itemId = process.env.PLUGGY_ITEM_ID?.trim();
    if (!itemId || !itemPattern.test(itemId) || !process.env.CLIENT_ID?.trim() || !process.env.CLIENT_SECRET?.trim())
        return null;
    return itemId;
}

async function servePassport(request: HttpRequest, context: InvocationContext) {
    const accessError = passportAccessError(request);
    if (accessError) return accessError;
    const itemId = configuredItem();
    if (!itemId) return errorResponse(503, 'Configure CLIENT_ID, CLIENT_SECRET e PLUGGY_ITEM_ID do Passport no servidor.');
    let sheetRows: Record<string, unknown>[];
    try {
        const { data } = await readSheet('Open Finance');
        if (!Array.isArray(data) || data.some((row) => !row || typeof row !== 'object' || Array.isArray(row)))
            throw new Error('Formato inválido da aba Open Finance.');
        sheetRows = data;
    } catch {
        context.warn('Não foi possível consultar as exclusões da aba Open Finance.');
        return errorResponse(502, 'Não foi possível consultar os lançamentos marcados como Bypass na Consolidado.');
    }
    try {
        const saved = await readSnapshot().catch(() => {
            context.warn('Armazenamento do Passport indisponível. Consultando a Pluggy diretamente.');
            return null;
        });
        const snapshot = saved?.snapshot;
        const age = snapshot ? Date.now() - Date.parse(snapshot.updatedAt) : Infinity;
        if (request.method === 'GET' && saved && !saved.dirty && snapshot?.itemId === itemId && age < maxSnapshotAge)
            return response(snapshot, sheetRows);

        const updated = await fetchPassportSnapshot(itemId);
        if (saved) await writeSnapshot(saved, updated, false).catch(() => {
            context.warn('Não foi possível salvar a cópia do Passport.');
        });
        return response(updated, sheetRows);
    } catch (error) {
        if (error instanceof PassportRequestError) {
            context.warn(error.message);
            return errorResponse(502, error.message);
        }
        context.warn('Falha inesperada ao consultar o Passport.');
        return errorResponse(502, 'Não foi possível consultar o Pluggy Passport. Confira a conexão no Passport e tente novamente.');
    }
}

app.http('GetPassportData', {
    methods: ['GET', 'POST'], authLevel: 'anonymous', route: 'pluggy/passport',
    handler: servePassport,
});

app.http('SyncPassportSheet', {
    methods: ['GET', 'POST'], authLevel: 'anonymous', route: 'pluggy/passport/sincronizar-planilha',
    handler: async (request, context) => {
        const accessError = passportAccessError(request);
        if (accessError) return accessError;
        const sheet = sheetWriter();
        if (!sheet) return errorResponse(503, 'Configure a gravação na aba Open Finance da Consolidado.');
        if (request.method === 'GET') {
            try {
                const status = await sheet.status(AbortSignal.timeout(8_000));
                return { headers: { 'Cache-Control': 'no-store' }, jsonBody: status };
            } catch {
                return errorResponse(502, 'Não foi possível consultar a última sincronização.');
            }
        }
        const itemId = configuredItem();
        if (!itemId) return errorResponse(503, 'Configure o acesso do Passport no servidor.');

        try {
            const deadline = AbortSignal.timeout(38_000);
            const rows = await fetchPassportArchive(itemId, deadline);
            const result = await sheet.sync(rows, deadline);
            return { headers: { 'Cache-Control': 'no-store' }, jsonBody: result };
        } catch (error) {
            if (error instanceof PassportRequestError) {
                context.warn(error.message);
                return errorResponse(502, error.message);
            }
            if (error instanceof PassportSheetError) {
                context.warn(error.code);
                return { status: 502, headers: { 'Cache-Control': 'no-store' },
                    jsonBody: { error: error.message, code: error.code } };
            }
            context.warn('A sincronização da aba Open Finance não foi confirmada.');
            return errorResponse(502, 'Não foi possível confirmar a sincronização da planilha. Você pode tentar novamente sem duplicar linhas.');
        }
    },
});

function tokenMatches(received: string | undefined, expected: string) {
    if (!received || received.length > 128) return false;
    const hash = (value: string) => createHash('sha256').update(value).digest();
    return timingSafeEqual(hash(received), hash(expected));
}

app.http('PassportWebhook', {
    methods: ['POST'], authLevel: 'anonymous', route: 'webhooks/passport/{token}',
    handler: async (request) => {
        const token = process.env.PLUGGY_PASSPORT_WEBHOOK_TOKEN;
        const item = process.env.PLUGGY_ITEM_ID;
        if (!token || token.length < 32 || !item || !itemPattern.test(item)) return { status: 503 };
        if (!tokenMatches(request.params.token, token)) return { status: 401 };
        const body = await readBody(request);
        if (!body) return { status: 413 };
        let notification: { event?: unknown; itemId?: unknown } | null;
        try {
            notification = JSON.parse(body.toString('utf8'));
        } catch {
            return { status: 400 };
        }
        if (!notification || typeof notification.event !== 'string') return { status: 400 };
        if (notification.itemId === item && refreshEvents.has(notification.event)) {
            // Record only that the next protected read must refresh. Never trust data in the notification.
            const deadline = AbortSignal.timeout(4_000);
            try {
                for (let attempt = 0; attempt < 3 && !deadline.aborted; attempt++) {
                    const saved = await readSnapshot(deadline);
                    if (!saved || await writeSnapshot(saved, null, true, deadline)) return { jsonBody: { received: true } };
                }
            } catch {
                // An error asks Pluggy to retry instead of acknowledging a lost update.
            }
            return { status: 503 };
        }
        return { jsonBody: { received: true } };
    },
});
