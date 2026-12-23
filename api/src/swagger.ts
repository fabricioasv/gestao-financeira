import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { app, type HttpResponseInit } from '@azure/functions';
import { stringify } from 'yaml';
import { sheetRoutes } from './sheets.js';

const require = createRequire(import.meta.url);
const swaggerAssets = dirname(require.resolve('swagger-ui-dist/package.json'));
const info = {
    version: '1.0.0',
    title: 'Gestão Financeira API',
    description: 'API da planilha Consolidado e da integração com a Pluggy.',
    contact: { name: 'DTI Digital', email: 'contato@dtidigital.com.br' },
    license: { name: 'MIT' },
};

function operation(operationId: string, tag: string, summary: string) {
    return { operationId, tags: [tag], summary, responses: { '200': { description: 'Sucesso' } } };
}

function document(version: string) {
    const paths = Object.fromEntries([
        ['/health', { get: operation('HealthCheck', 'Health', 'Verifica a saúde da API') }],
        ...sheetRoutes.map(([name, route, sheet]) => [
            `/sheets/${route}`, { get: operation(name, 'Sheets', `Lê a aba ${sheet}`) },
        ]),
        ['/sheets/{sheetName}', {
            get: {
                ...operation('GetSheetByName', 'Sheets', 'Lê uma aba pelo nome'),
                parameters: [{
                    name: 'sheetName', in: 'path', required: true,
                    ...(version === 'v2' ? { type: 'string' } : { schema: { type: 'string' } }),
                }],
            },
        }],
        ['/sheets', { get: operation('GetAllSheets', 'Sheets', 'Lê as abas disponíveis') }],
        ['/sheets-list', { get: operation('GetAvailableSheets', 'Sheets', 'Lista os nomes das abas') }],
        ['/connect-token', { post: operation('PluggyConnectToken', 'Pluggy', 'Emite token para finance_owner') }],
        ['/pluggy/passport', {
            get: operation('GetPassportData', 'Pluggy', 'Consulta contas e lançamentos do Passport'),
            post: operation('RefreshPassportData', 'Pluggy', 'Reconsulta os lançamentos no Passport'),
        }],
        ['/pluggy/passport/sincronizar-planilha', {
            get: operation('GetPassportSheetSyncStatus', 'Pluggy', 'Consulta a data da última sincronização'),
            post: operation('SyncPassportSheet', 'Pluggy', 'Sincroniza os lançamentos na aba Open Finance'),
        }],
        ['/webhooks/pluggy', { post: operation('PluggyWebhook', 'Pluggy', 'Recebe uma notificação assinada') }],
    ]);
    return version === 'v2'
        ? { swagger: '2.0', info, basePath: '/api', paths }
        : { openapi: '3.0.1', info, servers: [{ url: '/api' }], paths };
}

function renderDocument(version: string, extension: string): HttpResponseInit {
    if (!['v2', 'v3'].includes(version)) return { status: 404 };
    if (extension === 'json') return { jsonBody: document(version) };
    if (extension === 'yaml' || extension === 'yml') {
        return { headers: { 'Content-Type': 'text/vnd.yaml; charset=utf-8' }, body: stringify(document(version)) };
    }
    return { status: 404 };
}

app.http('RenderSwaggerDocument', {
    methods: ['GET'], authLevel: 'anonymous', route: 'swagger.{extension}',
    handler: (request) => renderDocument('v3', request.params.extension),
});

app.http('RenderOpenApiDocument', {
    methods: ['GET'], authLevel: 'anonymous', route: 'openapi/{version}.{extension}',
    handler: (request) => renderDocument(request.params.version, request.params.extension),
});

app.http('RenderSwaggerUI', {
    methods: ['GET'], authLevel: 'anonymous', route: 'swagger/ui',
    handler: () => ({
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        body: `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gestão Financeira API</title><link rel="stylesheet" href="/api/swagger/ui/assets/swagger-ui.css"></head>
<body><div id="swagger-ui"></div><script src="/api/swagger/ui/assets/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({ url: '/api/swagger.json', dom_id: '#swagger-ui', oauth2RedirectUrl: location.origin + '/api/oauth2-redirect.html' });</script>
</body></html>`,
    }),
});

const assetTypes: ReadonlyMap<string, string> = new Map([
    ['swagger-ui.css', 'text/css'],
    ['swagger-ui-bundle.js', 'text/javascript'],
    ['oauth2-redirect.js', 'text/javascript'],
]);

app.http('RenderSwaggerAsset', {
    methods: ['GET'], authLevel: 'anonymous', route: 'swagger/ui/assets/{asset}',
    handler: async (request) => {
        const asset = request.params.asset;
        const contentType = assetTypes.get(asset);
        if (!contentType) return { status: 404 };
        return { headers: { 'Content-Type': contentType }, body: await readFile(join(swaggerAssets, asset), 'utf8') };
    },
});

app.http('RenderOAuth2Redirect', {
    methods: ['GET'], authLevel: 'anonymous', route: 'oauth2-redirect.html',
    handler: async () => ({
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        body: (await readFile(join(swaggerAssets, 'oauth2-redirect.html'), 'utf8'))
            .replace('src="oauth2-redirect.js"', 'src="/api/swagger/ui/assets/oauth2-redirect.js"'),
    }),
});
