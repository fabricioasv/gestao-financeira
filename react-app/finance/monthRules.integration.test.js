import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import express from 'express';
import sql from 'mssql';
import XLSX from 'xlsx';
import { financeApi } from './api.js';
import { importFinanceWorkbook } from './import.js';
import { monthlyFields } from './monthRules.js';

const period = '2026-11';

function fixture() {
    const month = { '!ref': 'B2:S38' };
    const values = {
        B2: (Date.UTC(2026, 10, 1) - Date.UTC(1899, 11, 30)) / 86400000,
        C4: 200, C16: 0.1, F4: 'Salário', H4: 1000, I4: 800, F6: 'Mês Ant.', H6: 10,
        L4: 'S', M4: 'Investimento', O4: 100, S4: 12,
        M16: '[Banco] Teste', O16: 50, M17: 'Meta cartão', O17: 20, M19: 'Impostos', O19: 25,
        H38: 1010, I38: 800, Q38: 195, R38: 12,
    };
    for (const [address, value] of Object.entries(values)) {
        month[address] = { t: typeof value === 'number' ? 'n' : 's', v: value };
    }
    month.O17.f = 'IF(K16="",20,0)';
    return { Sheets: {
        '26-11': month,
        '26-10': { C7: { t: 'n', v: 10 } },
        Contabil: XLSX.utils.aoa_to_sheet([
            [0, 10101, 'Salário', '-', '', 'Crédito'],
            [0, 10200, 'Saldos anteriores', '-', '', 'Crédito'],
        ], { origin: 'A13' }),
        'Cartão': { '!ref': 'A1:A27', A1: { t: 's', v: '26-11' }, A27: { t: 'n', v: 70 } },
        'Desp. Anuais': { '!ref': 'A1:A40', A1: { t: 's', v: '26-11' }, A40: { t: 'n', v: 25 } },
    } };
}

test('migra esquema legado, persiste parâmetros e reimporta referências sem duplicar', async (t) => {
    assert.ok(process.env.FINANCE_TEST_SQL_CONFIG, 'Configure FINANCE_TEST_SQL_CONFIG para um SQL Server isolado.');
    const config = JSON.parse(process.env.FINANCE_TEST_SQL_CONFIG);
    assert.match(config.database ?? '', /test/i);
    assert.notEqual(config.database.toLowerCase(), 'gestao-financeira-db-dev');
    const db = await new sql.ConnectionPool(config).connect();
    let server;
    t.after(async () => {
        try {
            if (server?.listening) await new Promise((resolve) => server.close(resolve));
        } finally {
            await db.close();
        }
    });
    const check = await db.request().query(`
        SELECT DB_NAME() AS name, OBJECT_ID('dbo.finance_month') AS financeMonth
    `);
    assert.equal(check.recordset[0].name.toLowerCase(), config.database.toLowerCase());
    assert.equal(check.recordset[0].financeMonth, null, 'O teste precisa começar em banco descartável vazio.');
    const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
    await db.request().batch(schema.split("IF OBJECT_ID('dbo.finance_month_rules'")[0]);
    await db.request().batch(readFileSync(new URL('./migrations/004-entry-deletion.sql', import.meta.url), 'utf8'));
    await db.request().query("INSERT INTO dbo.finance_month VALUES ('2026-11', 200, 0)");
    const app = express();
    app.use('/api/finance', financeApi(async () => db));
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/finance`;
    async function get() {
        const response = await fetch(base);
        assert.equal(response.status, 200);
        return response.json();
    }
    const settings = Object.fromEntries(monthlyFields.map((key) => [key, null]));
    const save = (values) => fetch(`${base}/months/${period}/rules`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values),
    });
    assert.equal((await get()).months[0].rulesEditable, false);
    assert.equal((await save(settings)).status, 409);
    const workbook = fixture();
    assert.equal((await importFinanceWorkbook(db, workbook)).inserted, 6);
    const before = await get();
    assert.equal(before.months[0].rulesEditable, true);
    const investment = before.entries.find((entry) => entry.description === 'Investimento');
    const tax = before.entries.find((entry) => entry.description === 'Impostos');
    const prior = before.entries.find((entry) => entry.description === 'Mês Ant.');
    assert.equal(before.months[0].rules.overrides[investment.id].planned, 100);
    assert.equal((await save({ ...settings, invalid: '1' })).status, 400);
    assert.equal((await save({ ...settings, loadBypass: '0', taxBypass: '30', previousBypass: '13' })).status, 200);
    assert.equal((await importFinanceWorkbook(db, workbook)).inserted, 0);
    assert.equal((await importFinanceWorkbook(db, workbook, { referencesOnly: true })).inserted, 0);
    const after = await get();
    assert.deepEqual(after.entries, before.entries);
    assert.equal(investment.actual, 12);
    assert.equal(after.months[0].rules.settings.loadBypass, 0);
    assert.equal(after.months[0].rules.overrides[investment.id].planned, 0);
    assert.equal(after.months[0].rules.overrides[tax.id].planned, 30);
    assert.equal(after.months[0].rules.previousBalanceEntryId, prior.id);
    assert.equal(after.months[0].rules.previousBalance, 13);
    assert.equal(after.months[0].rules.creditPending, 200);
    assert.equal(after.months[0].rules.redemption, 0);

    await db.request().query(`
        UPDATE dbo.finance_entry SET entryDate = '2026-10-31', installmentCurrent = 2, installmentTotal = 10
        WHERE description = N'Impostos';
        UPDATE dbo.finance_entry SET entryDate = '2026-11-22' WHERE description = N'[Banco] Teste';
    `);
    const sourceBefore = (await get()).entries.filter((entry) => entry.period === period);
    const create = (destination, sourcePeriod = null) => fetch(`${base}/months`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period: destination, sourcePeriod }),
    });
    assert.equal((await create('2027-13')).status, 400);
    assert.equal((await create('2027-04', '2026-01')).status, 404);
    const concurrent = await Promise.all([create('2027-04'), create('2027-04')]);
    assert.deepEqual(concurrent.map(({ status }) => status).sort(), [201, 409]);
    assert.equal((await get()).months.find((month) => month.period === '2027-04').rules.available, 0);
    assert.equal((await create('2027-03', period)).status, 201);
    const cloned = await get();
    const zero = cloned.months.find((month) => month.period === '2027-04');
    assert.equal(zero.rulesEditable, true);
    assert.equal(cloned.entries.filter((entry) => entry.period === zero.period).length, 0);
    const copy = cloned.months.find((month) => month.period === '2027-03');
    assert.equal(zero.bankBalance, 0);
    assert.equal(zero.rules.available, copy.rules.available);
    const copies = cloned.entries.filter((entry) => entry.period === copy.period);
    assert.equal(copies.length, sourceBefore.length);
    assert.equal(copy.bankBalance, 0);
    assert.equal(copy.adjustment, 0);
    assert.equal(copy.rules.overrides[copies.find((entry) => entry.description === 'Investimento').id].planned, 0);
    assert.equal(copy.rules.overrides[copies.find((entry) => entry.description === 'Impostos').id].planned, 30);
    const copiedTax = copies.find((entry) => entry.description === 'Impostos');
    assert.equal(copiedTax.entryDate, '2027-02-28');
    assert.deepEqual([copiedTax.installmentCurrent, copiedTax.installmentTotal], [2, 10]);
    assert.equal(copies.find((entry) => entry.description === '[Banco] Teste').entryDate, null);
    assert.ok(copies.every((entry) => entry.actual === null));
    assert.equal((await db.request().query(`
        SELECT COUNT(*) AS imported FROM dbo.finance_entry
        WHERE period = '2027-03' AND (sourceRow IS NOT NULL OR sourceDirection IS NOT NULL)
    `)).recordset[0].imported, 0);
    assert.deepEqual(cloned.entries.filter((entry) => entry.period === period), sourceBefore);

    await db.request().query(`
        ALTER TABLE dbo.finance_entry ADD CONSTRAINT finance_test_clone_failure CHECK (period <> '2027-05')
    `);
    assert.equal((await create('2027-05', period)).status, 400);
    assert.ok(!(await get()).months.some((month) => month.period === '2027-05'));
});
