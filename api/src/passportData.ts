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

function records(body: unknown): Record<string, unknown>[] {
    const results = (body as { results?: unknown })?.results;
    if (!Array.isArray(results)) throw new Error('Resposta inesperada do Passport.');
    return results.filter((item): item is Record<string, unknown> =>
        item !== null && typeof item === 'object' && !Array.isArray(item));
}

async function request(path: string, options: RequestInit): Promise<unknown> {
    const response = await fetch(new URL(path, api), {
        ...options, redirect: 'error', signal: AbortSignal.timeout(9_000),
    });
    if (!response.ok) throw new Error(`Passport HTTP ${response.status}.`);
    return response.json();
}

export async function fetchPassportSnapshot(itemId: string): Promise<PassportSnapshot> {
    const { CLIENT_ID: clientId, CLIENT_SECRET: clientSecret } = process.env;
    const auth = await request('auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, clientSecret }),
    }) as { apiKey?: unknown };
    if (typeof auth?.apiKey !== 'string' || !auth.apiKey) throw new Error('Chave do Passport ausente.');
    const headers = { 'X-API-KEY': auth.apiKey };
    const accountRows = records(await request(`accounts?${new URLSearchParams({ itemId })}`, { headers }));
    const accounts = await Promise.all(accountRows.flatMap((row) => {
        if (typeof row.id !== 'string' || !row.id) return [];
        const account: Account = {
            id: row.id,
            name: typeof row.name === 'string' ? row.name : 'Conta',
            type: typeof row.type === 'string' ? row.type : '',
            balance: typeof row.balance === 'number' && Number.isFinite(row.balance) ? row.balance : null,
            currencyCode: typeof row.currencyCode === 'string' ? row.currencyCode : 'BRL',
        };
        return [request(`v2/transactions?${new URLSearchParams({ accountId: account.id })}`, { headers })
            .then((body) => {
                const transactions = new Map<string, Transaction>();
                for (const tx of records(body)) {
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
