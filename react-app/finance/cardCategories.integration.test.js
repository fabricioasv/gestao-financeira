import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import sql from 'mssql';
import { financeApi } from './api.js';
import { prepareFinanceDatabase } from './migrations.js';

test('persiste a classificação BTG, aplica ajustes e evita duplicidade concorrente', async (t) => {
    const config = JSON.parse(process.env.FINANCE_TEST_SQL_CONFIG || 'null');
    assert.match(config?.database || '', /^finance[_-]test[_-]/i, 'Informe um banco isolado finance_test_*.');
    const db = await new sql.ConnectionPool(config).connect();
    t.after(() => db.close());
    await prepareFinanceDatabase(db);
    await prepareFinanceDatabase(db);
    const { recordset } = await db.request().query('SELECT version FROM dbo.finance_schema_migration ORDER BY version');
    assert.deepEqual(recordset.map(({ version }) => version), [1, 3, 4]);

    const source = {
        classifications: [{ merchant: 'Loja Ágil', group: 'Compras' }],
        periods: ['2026-12'], summaries: [],
        entries: [{ invoice: '2026-12', formattedMerchant: 'Loja Ágil', group: 'Compras', amount: 100 }],
    };
    const start = async () => {
        const app = express();
        app.use('/api/finance', financeApi(async () => db, async () => source));
        const server = app.listen(0, '127.0.0.1');
        t.after(() => new Promise((resolve) => server.close(resolve)));
        await once(server, 'listening');
        return `http://127.0.0.1:${server.address().port}/api/finance/cards`;
    };
    const base = await start();
    const save = (merchant, group) => fetch(`${base}/categories`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ merchant, group }),
    });
    const list = async (url = base) => (await fetch(`${url}/categories`)).json();
    assert.deepEqual(await list(), [{ key: 'loja ágil', merchant: 'Loja Ágil', group: 'Compras' }]);
    assert.equal((await save('', 'Casa')).status, 400);
    assert.equal((await save('Loja Ágil', ' ')).status, 400);
    assert.equal((await save('Loja Ágil', 'Total')).status, 400);

    const concurrent = await Promise.all([save('  LOJA ÁGIL  ', 'Casa'), save('loja ágil', 'Casa')]);
    assert.deepEqual(concurrent.map(({ status }) => status), [200, 200]);
    assert.equal((await save('Livraria', 'Livros')).status, 200);
    const reopened = await start();
    const mappings = await list(reopened);
    assert.equal(mappings.length, 2);
    assert.equal(mappings.find(({ key }) => key === 'loja ágil').group, 'Casa');
    assert.equal(mappings.find(({ key }) => key === 'livraria').group, 'Livros');
    const view = await fetch(`${reopened}/btg`);
    assert.equal(view.status, 200);
    assert.equal((await view.json()).entries[0].group, 'Casa');
    assert.equal(source.entries[0].group, 'Compras');
});
