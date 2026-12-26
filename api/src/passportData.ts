const api = 'https://api.pluggy.ai/';
const maxTransactions = 30;

interface Account {
    id: string;
    name: string;
    type: string;
    balance: number | null;
    currencyCode: string;
}

interface Transaction {
    id: string;
    description: string;
    date: string;
    amount: number;
    currencyCode: string;
    direction?: 'DEBIT' | 'CREDIT';
    status?: string;
    category?: string;
}

export interface PassportSnapshot {
    itemId?: string;
    itemIds?: string[];
    updatedAt: string;
    accounts: Array<Account & { transactions: Transaction[] }>;
}

type Stage = 'autenticação' | 'contas' | 'lançamentos';

export class PassportRequestError extends Error {
    constructor(readonly stage: Stage, readonly status?: number, readonly code?: string) {
        const detail = status === undefined ? 'sem resposta' : `HTTP ${status}`;
        super(`O Passport falhou na etapa de ${stage} (${detail}${code ? `, ${code}` : ''}).`);
    }
}

function records(body: unknown, stage: Stage): Record<string, unknown>[] {
    const results = (body as { results?: unknown })?.results;
    if (!Array.isArray(results)) throw new PassportRequestError(stage, 200, 'RESPOSTA_INVALIDA');
    return results.filter((item): item is Record<string, unknown> =>
        item !== null && typeof item === 'object' && !Array.isArray(item));
}

async function request(stage: Stage, path: string, options: RequestInit, deadline?: AbortSignal): Promise<unknown> {
    let response: Response;
    try {
        const timeout = AbortSignal.timeout(9_000);
        response = await fetch(new URL(path, api), {
            ...options, redirect: 'error', signal: deadline ? AbortSignal.any([timeout, deadline]) : timeout,
        });
    } catch {
        throw new PassportRequestError(stage);
    }
    if (!response.ok) {
        const body = await response.json().catch(() => null) as { code?: unknown; codeDescription?: unknown } | null;
        const value = body?.codeDescription ?? body?.code;
        const code = typeof value === 'string' && /^[A-Z0-9_]{1,80}$/.test(value) ? value : undefined;
        throw new PassportRequestError(stage, response.status, code);
    }
    try {
        return await response.json();
    } catch {
        throw new PassportRequestError(stage, response.status, 'RESPOSTA_INVALIDA');
    }
}

async function passportHeaders(deadline?: AbortSignal) {
    const clientId = process.env.CLIENT_ID?.trim();
    const clientSecret = process.env.CLIENT_SECRET?.trim();
    const auth = await request('autenticação', 'auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, clientSecret }),
    }, deadline) as { apiKey?: unknown };
    if (typeof auth?.apiKey !== 'string' || !auth.apiKey)
        throw new PassportRequestError('autenticação', 200, 'API_KEY_AUSENTE');
    return { 'X-API-KEY': auth.apiKey };
}

export async function fetchPassportSnapshot(itemIds: string[]): Promise<PassportSnapshot> {
    const deadline = AbortSignal.timeout(20_000);
    const headers = await passportHeaders(deadline);
    const accountRows = await fetchPassportAccounts(itemIds, headers, deadline);
    const accounts = await Promise.all([...accountRows].map(([id, row]) => {
        const account: Account = {
            id,
            name: typeof row.name === 'string' ? row.name : 'Conta',
            type: typeof row.type === 'string' ? row.type : '',
            balance: typeof row.balance === 'number' && Number.isFinite(row.balance) ? row.balance : null,
            currencyCode: typeof row.currencyCode === 'string' ? row.currencyCode : 'BRL',
        };
        return request('lançamentos', `v2/transactions?${new URLSearchParams({ accountId: account.id })}`, { headers }, deadline)
            .then((body) => {
                const transactions = new Map<string, Transaction>();
                for (const tx of records(body, 'lançamentos')) {
                    if (typeof tx.id !== 'string' || typeof tx.date !== 'string' || Number.isNaN(Date.parse(tx.date)) ||
                        typeof tx.amount !== 'number' || !Number.isFinite(tx.amount)) continue;
                    transactions.set(tx.id, {
                        id: tx.id, date: tx.date, amount: tx.amount,
                        description: typeof tx.description === 'string' ? tx.description : 'Lançamento',
                        currencyCode: typeof tx.currencyCode === 'string' ? tx.currencyCode : account.currencyCode,
                        direction: tx.type === 'DEBIT' || tx.type === 'CREDIT' ? tx.type : undefined,
                        status: text(tx.status),
                        category: text(tx.category),
                    });
                }
                return { ...account, transactions: [...transactions.values()]
                    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, maxTransactions) };
            });
    }));
    return { itemIds, updatedAt: new Date().toISOString(), accounts };
}

export type PassportSheetRow = [
    date: string, account: string, description: string, amount: number, currency: string,
    category: string, status: string, source: string, accountId: string, transactionId: string, updatedAt: string,
];
const maxImportRows = 20_000;

export async function fetchPassportArchive(itemIds: string[], deadline: AbortSignal): Promise<PassportSheetRow[]> {
    const headers = await passportHeaders(deadline);
    const accounts = await fetchPassportAccounts(itemIds, headers, deadline);
    const archive = new Map<string, PassportSheetRow>();
    await Promise.all([...accounts].map(([accountId, account]) =>
        collectAccountTransactions(account, accountId, headers, deadline, archive)));
    return [...archive.values()].sort((left, right) => right[0].localeCompare(left[0]) ||
        left[8].localeCompare(right[8]) || left[9].localeCompare(right[9]));
}

async function fetchPassportAccounts(itemIds: string[], headers: Record<string, string>, deadline: AbortSignal) {
    const results = await Promise.all(itemIds.map((itemId) => fetchItemAccounts(itemId, headers, deadline)));
    return new Map(results.flatMap((accounts) => [...accounts]));
}

async function fetchItemAccounts(itemId: string, headers: Record<string, string>, deadline: AbortSignal) {
    const accounts = new Map<string, Record<string, unknown>>();
    let accountPage = 1;
    let totalPages = 1;
    do {
        const params = new URLSearchParams({ itemId });
        if (accountPage > 1) params.set('page', String(accountPage));
        const body = await request('contas', `accounts?${params}`, { headers }, deadline) as { totalPages?: unknown };
        if (typeof body?.totalPages === 'number' && Number.isSafeInteger(body.totalPages))
            totalPages = body.totalPages;
        for (const account of records(body, 'contas')) {
            if (typeof account.id !== 'string' || !account.id)
                throw new PassportRequestError('contas', 200, 'ID_AUSENTE');
            accounts.set(account.id, account);
        }
        accountPage++;
    } while (accountPage <= totalPages);
    return accounts;
}

async function collectAccountTransactions(
    account: Record<string, unknown>, accountId: string, headers: Record<string, string>, deadline: AbortSignal,
    archive: Map<string, PassportSheetRow>,
) {
    const cursors = new Set<string>();
    const params = new URLSearchParams({ accountId });
    do {
        const body = await request('lançamentos', `v2/transactions?${params}`, { headers }, deadline) as { next?: unknown };
        for (const tx of records(body, 'lançamentos')) {
            if (typeof tx.id !== 'string' || !tx.id || typeof tx.date !== 'string' ||
                !/^\d{4}-\d{2}-\d{2}/.test(tx.date) || Number.isNaN(Date.parse(tx.date)) ||
                typeof tx.amount !== 'number' || !Number.isFinite(tx.amount))
                throw new PassportRequestError('lançamentos', 200, 'TRANSACAO_INVALIDA');
            const updatedAt = typeof tx.updatedAt === 'string' && !Number.isNaN(Date.parse(tx.updatedAt))
                ? new Date(tx.updatedAt).toISOString() : '';
            const row: PassportSheetRow = [
                tx.date.slice(0, 10), text(account.name, 'Conta'), text(tx.description, 'Lançamento'), tx.amount,
                text(tx.currencyCode, text(account.currencyCode, 'BRL')), text(tx.category), text(tx.status),
                'Pluggy Passport', accountId, tx.id, updatedAt,
            ];
            const key = JSON.stringify([accountId, tx.id]);
            const previous = archive.get(key);
            if (!previous || row[10] >= previous[10]) archive.set(key, row);
            if (archive.size > maxImportRows)
                throw new PassportRequestError('lançamentos', 200, 'LIMITE_POR_SINCRONIZACAO');
        }
        if (body.next === null) return;
        const cursor = typeof body.next === 'string' && body.next.startsWith('?')
            ? new URLSearchParams(body.next).get('after') : null;
        if (!cursor || cursors.has(cursor))
            throw new PassportRequestError('lançamentos', 200, 'PAGINACAO_INVALIDA');
        cursors.add(cursor);
        params.set('after', cursor);
    } while (true);
}

function text(value: unknown, fallback = '') {
    return typeof value === 'string' ? value : fallback;
}
