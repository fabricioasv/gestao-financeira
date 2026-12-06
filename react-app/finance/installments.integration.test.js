import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import express from 'express';
import sql from 'mssql';
import { financeApi } from './api.js';
import { describeInstallments } from './installments.js';

test('persiste, edita e consulta parcelas e mantém a descrição legada', async (t) => {
    const config = JSON.parse(process.env.FINANCE_TEST_SQL_CONFIG || 'null');
    assert.match(config?.database || '', /^finance[_-]test[_-]/i, 'Informe um banco isolado finance_test_*.');
    const pool = await new sql.ConnectionPool(config).connect();
    const transaction = pool.transaction();
    t.after(async () => {
        try {
            await transaction.rollback();
        } finally {
            await pool.close();
        }
    });
    await transaction.begin();
    await transaction.request().batch(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    await transaction.request().batch(readFileSync(new URL('./migrations/004-entry-deletion.sql', import.meta.url), 'utf8'));
    await transaction.request().batch(`
        INSERT dbo.finance_month VALUES ('2026-11', 0, 0);
        INSERT dbo.finance_entry (period, direction, description, planned)
        VALUES ('2026-11', 'debit', N'Geladeira Pai. (2/10)', 150);
    `);
    const app = express();
    app.use('/api/finance', financeApi(async () => transaction));
    const server = app.listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/finance`;
    const loadEntries = async () => {
        const response = await fetch(base);
        assert.equal(response.status, 200);
        return (await response.json()).entries;
    };
    const save = (path, method, data) => fetch(`${base}/entries${path}`, {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    });
    const [legacy] = await loadEntries();
    assert.equal(legacy.description, 'Geladeira Pai. (2/10)');
    assert.equal(legacy.installmentCurrent, null);
    assert.equal(legacy.installmentTotal, null);
    assert.equal(describeInstallments(legacy.description).remaining, 8);

    const entry = {
        period: legacy.period, direction: 'debit', accountCode: null, description: 'Notebook',
        entryDate: null, planned: '100', actual: null, includedInCard: false,
    };
    for (const [current, total] of [[0, 10], [11, 10], [1, null], [1.5, 10], ['2', 10]]) {
        const invalid = await save('', 'POST', { ...entry, installmentCurrent: current, installmentTotal: total });
        assert.equal(invalid.status, 400);
    }
    const created = await save('', 'POST', { ...entry, installmentCurrent: 2, installmentTotal: 10 });
    assert.equal(created.status, 201);
    const { id } = await created.json();
    let saved = (await loadEntries()).find((item) => item.id === id);
    assert.deepEqual([saved.installmentCurrent, saved.installmentTotal], [2, 10]);
    assert.equal((await save(`/${id}`, 'PUT', {
        ...entry, revision: saved.revision, installmentCurrent: 3, installmentTotal: 10,
    })).status, 200);
    saved = (await loadEntries()).find((item) => item.id === id);
    assert.equal((await save(`/${id}`, 'PUT', { ...entry, revision: saved.revision })).status, 200);
    const finalEntries = await loadEntries();
    saved = finalEntries.find((item) => item.id === id);
    assert.deepEqual([saved.installmentCurrent, saved.installmentTotal, saved.planned], [3, 10, 100]);
    assert.equal(finalEntries.length, 2);
    assert.deepEqual(finalEntries.find((item) => item.id === legacy.id), legacy);
});
