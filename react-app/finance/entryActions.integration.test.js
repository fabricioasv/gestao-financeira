import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import sql from 'mssql';
import XLSX from 'xlsx';
import { financeApi } from './api.js';
import { importFinanceWorkbook } from './import.js';
import { prepareFinanceDatabase } from './migrations.js';

const period = '2026-11';
const fixture = () => ({
    Sheets: {
        '26-11': {
            B2: { t: 'n', v: (Date.UTC(2026, 10, 1) - Date.UTC(1899, 11, 30)) / 86400000 },
            C4: { t: 'n', v: 50 },
            F4: { t: 's', v: 'Salário' }, H4: { t: 'n', v: 100 }, H38: { t: 'n', v: 100 },
            M4: { t: 's', v: 'Compra' }, O4: { t: 'n', v: 30 }, Q38: { t: 'n', v: 30 },
        },
        Contabil: XLSX.utils.aoa_to_sheet([[0, 10101, 'Salário', '-', '', 'Crédito']], { origin: 'A13' }),
    },
});

test('exclui por revisão, recalcula valores e preserva a identidade importada', async (t) => {
    const config = JSON.parse(process.env.FINANCE_TEST_SQL_CONFIG || 'null');
    assert.match(config?.database || '', /^finance[_-]test[_-]/i, 'Informe um banco isolado finance_test_*.');
    const db = await new sql.ConnectionPool(config).connect();
    t.after(() => db.close());
    const workbook = fixture();
    assert.equal((await importFinanceWorkbook(db, workbook)).inserted, 2);
    await prepareFinanceDatabase(db);
    await prepareFinanceDatabase(db);
    const migration = await db.request().query('SELECT version FROM dbo.finance_schema_migration WHERE version = 4');
    assert.deepEqual(migration.recordset, [{ version: 4 }]);
    const app = express();
    app.use('/api/finance', financeApi(async () => db));
    const server = app.listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/finance`;
    const load = async () => {
        const response = await fetch(base);
        assert.equal(response.status, 200);
        return response.json();
    };
    const send = (path, method, body) => fetch(`${base}${path}`, {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const before = await load();
    assert.equal(before.entries.length, 2);
    assert.equal(before.months[0].rules.available, 120);
    const entry = before.entries.find(({ direction }) => direction === 'credit');
    const path = `/entries/${entry.id}`;
    assert.equal((await send('/entries/x', 'DELETE', entry)).status, 400);
    assert.equal((await send(path, 'DELETE', { ...entry, period: '2026-13' })).status, 400);
    assert.equal((await send(path, 'DELETE', { ...entry, revision: 'sem revisão' })).status, 400);
    const update = { ...entry, planned: '110' };
    assert.equal((await send(path, 'PUT', update)).status, 200);
    assert.equal((await send(path, 'DELETE', entry)).status, 409);
    const { revision } = (await load()).entries.find(({ id }) => id === entry.id);
    const competing = await Promise.all([
        send(path, 'DELETE', { period, revision }), send(path, 'DELETE', { period, revision }),
    ]);
    assert.deepEqual(competing.map(({ status }) => status).sort(), [200, 409]);
    assert.equal((await send(path, 'PUT', { ...update, revision })).status, 409);

    const after = await load();
    assert.deepEqual(after.entries.map(({ direction }) => direction), ['debit']);
    assert.equal(after.months[0].rules.available, 20);
    const clonePeriod = '2026-12';
    assert.equal((await send('/months', 'POST', { period: clonePeriod, sourcePeriod: period })).status, 201);
    assert.deepEqual((await load()).entries.filter((item) => item.period === clonePeriod)
        .map(({ direction }) => direction), ['debit']);
    assert.equal((await importFinanceWorkbook(db, workbook)).inserted, 0);
    assert.equal((await importFinanceWorkbook(db, workbook, { referencesOnly: true })).inserted, 0);
    assert.ok(!(await load()).entries.some(({ id }) => id === entry.id));
    const deleted = (await db.request().input('id', sql.Int, entry.id).query(`
        SELECT sourceRow, sourceDirection, deletedAt FROM dbo.finance_entry WHERE id = @id
    `)).recordset[0];
    assert.deepEqual([deleted.sourceRow, deleted.sourceDirection], [4, 'credit']);
    assert.ok(deleted.deletedAt instanceof Date);
});
