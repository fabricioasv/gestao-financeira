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
}

export interface PassportSnapshot {
    itemId: string;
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

async function request(stage: Stage, path: string, options: RequestInit): Promise<unknown> {
    let response: Response;
    try {
        response = await fetch(new URL(path, api), {
            ...options, redirect: 'error', signal: AbortSignal.timeout(9_000),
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

export async function fetchPassportSnapshot(itemId: string): Promise<PassportSnapshot> {
    const clientId = process.env.CLIENT_ID?.trim();
    const clientSecret = process.env.CLIENT_SECRET?.trim();
    const auth = await request('autenticação', 'auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, clientSecret }),
    }) as { apiKey?: unknown };
    if (typeof auth?.apiKey !== 'string' || !auth.apiKey)
        throw new PassportRequestError('autenticação', 200, 'API_KEY_AUSENTE');
    const headers = { 'X-API-KEY': auth.apiKey };
    const accountRows = records(await request('contas', `accounts?${new URLSearchParams({ itemId })}`, { headers }), 'contas');
    const accounts = await Promise.all(accountRows.flatMap((row) => {
        if (typeof row.id !== 'string' || !row.id) return [];
        const account: Account = {
            id: row.id,
            name: typeof row.name === 'string' ? row.name : 'Conta',
            type: typeof row.type === 'string' ? row.type : '',
            balance: typeof row.balance === 'number' && Number.isFinite(row.balance) ? row.balance : null,
            currencyCode: typeof row.currencyCode === 'string' ? row.currencyCode : 'BRL',
        };
        return [request('lançamentos', `v2/transactions?${new URLSearchParams({ accountId: account.id })}`, { headers })
            .then((body) => {
                const transactions = new Map<string, Transaction>();
                for (const tx of records(body, 'lançamentos')) {
                    if (typeof tx.id !== 'string' || typeof tx.date !== 'string' || Number.isNaN(Date.parse(tx.date)) ||
                        typeof tx.amount !== 'number' || !Number.isFinite(tx.amount)) continue;
                    transactions.set(tx.id, {
                        id: tx.id, date: tx.date, amount: tx.amount,
                        description: typeof tx.description === 'string' ? tx.description : 'Lançamento',
                        currencyCode: typeof tx.currencyCode === 'string' ? tx.currencyCode : account.currencyCode,
                    });
                }
                return { ...account, transactions: [...transactions.values()]
                    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, maxTransactions) };
            })];
    }));
    return { itemId, updatedAt: new Date().toISOString(), accounts };
}
