import { app, type HttpRequest, type HttpResponseInit } from '@azure/functions';

const pluggyApi = 'https://api.pluggy.ai/';
const noStore = { 'Cache-Control': 'no-store' };

export function errorResponse(status: number, error: string): HttpResponseInit {
    return { status, headers: noStore, jsonBody: { error } };
}

export function readPrincipal(request: HttpRequest) {
    const header = request.headers.get('x-ms-client-principal');
    if (!header) return null;
    try {
        const principal: { userId?: unknown; userRoles?: unknown } | null =
            JSON.parse(Buffer.from(header, 'base64').toString('utf8'));
        return typeof principal?.userId === 'string' && principal.userId.trim()
            ? { userId: principal.userId, roles: Array.isArray(principal.userRoles) ? principal.userRoles : [] }
            : null;
    } catch {
        return null;
    }
}

async function post(path: string, body: object, apiKey?: string): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers['X-API-KEY'] = apiKey;
    const response = await fetch(new URL(path, pluggyApi), {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Pluggy retornou HTTP ${response.status}.`);
    return await response.json() as Record<string, unknown>;
}

app.http('PluggyConnectToken', {
    methods: ['POST'], authLevel: 'anonymous', route: 'connect-token',
    handler: async (request) => {
        const principal = readPrincipal(request);
        if (!principal) return errorResponse(401, 'Entre no aplicativo para conectar uma conta.');
        if (!principal.roles.includes('finance_owner'))
            return errorResponse(403, 'Sua conta não pode conectar contas bancárias.');
        if (request.headers.get('Sec-Fetch-Site') === 'cross-site')
            return errorResponse(403, 'Abra a conexão pelo aplicativo.');

        const { CLIENT_ID: clientId, CLIENT_SECRET: clientSecret } = process.env;
        if (!clientId?.trim() || !clientSecret?.trim())
            return errorResponse(503, 'Configure CLIENT_ID e CLIENT_SECRET no servidor.');

        try {
            const { apiKey } = await post('auth', { clientId, clientSecret });
            if (typeof apiKey !== 'string' || !apiKey.trim()) throw new Error('API key ausente.');
            const { accessToken } = await post('connect_token', { options: { clientUserId: principal.userId } }, apiKey);
            if (typeof accessToken !== 'string' || !accessToken.trim()) throw new Error('Connect Token ausente.');
            return { headers: noStore, jsonBody: { accessToken } };
        } catch {
            return errorResponse(502, 'Não foi possível iniciar a conexão com a Pluggy.');
        }
    },
});
