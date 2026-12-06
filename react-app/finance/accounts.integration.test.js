import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import sql from 'mssql';
import { financeApi } from './api.js';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const spec = readFileSync(new URL(
    '../../.plan-build-qa/specs/spec-261205-6f2c-melhorias-gestao-cartoes/spec.md', import.meta.url,
), 'utf8');
const expectedCatalogue = spec.split('## Anexo A')[1].split(/\r?\n/).slice(4)
    .filter((line) => line.startsWith('| '))
    .map((line) => line.split('|').slice(1, 3).map((part) => part.trim()).join('|'))
    .sort();

function assertCatalogue(accounts) {
    assert.equal(expectedCatalogue.length, 43);
    assert.deepEqual(accounts.filter((account) => account.active)
        .map(({ name, accountGroup }) => `${name}|${accountGroup}`).sort(), expectedCatalogue);
}

async function openIsolatedDatabase(t) {
    assert.ok(process.env.FINANCE_TEST_SQL_CONFIG,
        'Configure FINANCE_TEST_SQL_CONFIG para um banco SQL Server de testes com o esquema financeiro existente.');
    const config = JSON.parse(process.env.FINANCE_TEST_SQL_CONFIG);
    assert.ok(config.database, 'Informe o banco isolado de testes.');
    assert.notEqual(config.database.toLowerCase(), 'gestao-financeira-db-dev');
    const pool = await new sql.ConnectionPool(config).connect();
    let transaction;
    t.after(async () => {
        try {
            if (transaction) await transaction.rollback();
        } finally {
            await pool.close();
        }
    });
    const { recordset } = await pool.request().query('SELECT DB_NAME() AS databaseName');
    assert.equal(recordset[0].databaseName.toLowerCase(), config.database.toLowerCase());
    assert.match(config.database, /^finance[_-]test[_-]/i, 'Use um banco isolado finance_test_*.');

    const pendingTransaction = pool.transaction();
    await pendingTransaction.begin();
    transaction = pendingTransaction;
    return transaction;
}

test('instala o catálogo e grava crédito e débito para a mesma conta', async (t) => {
    const transaction = await openIsolatedDatabase(t);
    await transaction.request().batch(schema);
    await transaction.request().batch(readFileSync(new URL('./migrations/004-entry-deletion.sql', import.meta.url), 'utf8'));
    const app = express();
    app.use('/api/finance', financeApi(async () => transaction));
    const server = app.listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/finance`;
    const post = (path, data) => fetch(base + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    const period = '2099-12';
    await transaction.request().query(`
        IF NOT EXISTS (SELECT 1 FROM dbo.finance_month WHERE period = '2099-12')
        INSERT INTO dbo.finance_month (period, bankBalance, adjustment) VALUES ('2099-12', 0, 0)
    `);
    const account = {
        code: 'T' + randomBytes(5).toString('hex').toUpperCase(),
        name: 'Conta de integração',
        accountGroup: 'Receitas',
    };
    const created = await post('/accounts', { ...account, code: account.code.toLowerCase() });
    assert.equal(created.status, 201);
    assert.deepEqual(await created.json(), { ...account, active: true });
    assert.equal((await post('/accounts', { ...account, name: 'Sobrescrita' })).status, 409);
    assert.equal((await post('/accounts', { ...account, code: 'OUTRO' })).status, 409);
    for (const invalid of [{ code: 'A-1' }, { name: ' ' }, { accountGroup: 'x'.repeat(121) }]) {
        assert.equal((await post('/accounts', { ...account, ...invalid })).status, 400);
    }
    const entry = {
        period, direction: 'credit', accountCode: account.code, description: 'Receita de teste',
        entryDate: null, planned: '10', actual: null, includedInCard: false,
    };
    const saved = await post('/entries', entry);
    assert.equal(saved.status, 201);
    const { id } = await saved.json();
    const debit = await post('/entries', { ...entry, direction: 'debit', description: 'Despesa de teste' });
    assert.equal(debit.status, 201);
    const debitId = (await debit.json()).id;
    const reloaded = await fetch(base);
    assert.equal(reloaded.status, 200);
    const { accounts, entries } = await reloaded.json();
    assertCatalogue(accounts.filter((item) => item.code !== account.code));
    assert.deepEqual(accounts.find((item) => item.code === account.code), { ...account, active: true });
    assert.equal(entries.find((item) => item.id === id)?.accountCode, account.code);
    assert.equal(entries.find((item) => item.id === debitId)?.accountCode, account.code);
    const original = entries.find((item) => item.id === id);
    const edited = await fetch(`${base}/entries/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...entry, direction: 'debit', revision: original.revision }),
    });
    assert.equal(edited.status, 200);
});

test('migra o vínculo composto sem alterar a origem e mantém o catálogo na reexecução', async (t) => {
    const transaction = await openIsolatedDatabase(t);
    await transaction.request().batch(`
        CREATE TABLE dbo.finance_account (
            code varchar(12) NOT NULL PRIMARY KEY, name nvarchar(120) NOT NULL, accountGroup nvarchar(120) NOT NULL,
            direction varchar(7) NOT NULL CHECK (direction IN ('debit', 'credit')), UNIQUE(code, direction)
        );
        CREATE TABLE dbo.finance_month (
            period char(7) NOT NULL PRIMARY KEY, bankBalance decimal(18,6) NOT NULL, adjustment decimal(18,6) NOT NULL
        );
        CREATE TABLE dbo.finance_entry (
            id int IDENTITY PRIMARY KEY, period char(7) NOT NULL REFERENCES dbo.finance_month(period),
            direction varchar(7) NOT NULL, accountCode varchar(12) NULL, entryDate date NULL,
            description nvarchar(200) NOT NULL, planned decimal(18,6) NULL, actual decimal(18,6) NULL,
            includedInCard bit NOT NULL, sourceRow int NULL, sourceDirection varchar(7) NULL, revision rowversion NOT NULL,
            FOREIGN KEY(accountCode, direction) REFERENCES dbo.finance_account(code, direction)
        );
        INSERT dbo.finance_account VALUES ('ANTIGO', N'Conta histórica', N'Legado', 'debit'), ('SAL', N'Salário', N'Fabrício', 'credit');
        INSERT dbo.finance_month VALUES ('2026-11', 100, 0);
        INSERT dbo.finance_entry (period, direction, accountCode, entryDate, description, planned, actual, includedInCard, sourceRow, sourceDirection)
        VALUES ('2026-11', 'debit', 'ANTIGO', '2026-11-10', N'Original', 30, 20, 0, 5, 'debit');
        CREATE TABLE dbo.finance_month_rules (
            period char(7) NOT NULL PRIMARY KEY REFERENCES dbo.finance_month(period),
            sourceJson nvarchar(max) NULL, settingsJson nvarchar(max) NULL
        );
        INSERT dbo.finance_month_rules VALUES ('2026-11', N'{"references":{"taxes":25}}', N'{"loadFactor":10}');
    `);
    const history = async () => (await transaction.request().query(`
        SELECT id, period, direction, accountCode, entryDate, description, planned, actual,
               includedInCard, sourceRow, sourceDirection, revision
        FROM dbo.finance_entry
        ORDER BY id
    `)).recordset;
    const rules = async () => (await transaction.request().query('SELECT * FROM dbo.finance_month_rules ORDER BY period')).recordset;
    const original = await history();
    const originalRules = await rules();
    await transaction.request().batch(schema);
    const { recordset: installments } = await transaction.request().query(`
        SELECT installmentCurrent, installmentTotal
        FROM dbo.finance_entry
        ORDER BY id
    `);
    assert.deepEqual(installments, original.map(() => ({ installmentCurrent: null, installmentTotal: null })));
    const catalogue = async () => (await transaction.request().query('SELECT * FROM dbo.finance_account ORDER BY code')).recordset;
    const first = await catalogue();
    assertCatalogue(first);
    assert.equal(first.find((account) => account.code === 'SAL').active, true);
    assert.equal(first.find((account) => account.code === 'ANTIGO').active, false);
    assert.deepEqual(await history(), original);
    assert.deepEqual(await rules(), originalRules);
    await transaction.request().batch(schema);
    assert.deepEqual(await catalogue(), first);
    assert.deepEqual(await history(), original);
    assert.deepEqual(await rules(), originalRules);
});
