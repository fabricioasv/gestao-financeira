import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import sql from 'mssql';
import XLSX from 'xlsx';
import { importFinanceWorkbook } from './import.js';

test('preserva lançamentos, vínculos e parâmetros ao reimportar a planilha piloto', async () => {
    const config = JSON.parse(process.env.FINANCE_TEST_SQL_CONFIG || 'null');
    assert.match(config?.database || '', /^finance[_-]test[_-]/i, 'Informe um banco isolado finance_test_*.');
    const workbook = XLSX.readFile(fileURLToPath(new URL('../../Contas.xlsx', import.meta.url)));
    const pool = await new sql.ConnectionPool(config).connect();
    const transaction = pool.transaction();
    try {
        await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        // Keep both imports inside the rollback-only SQL transaction owned by this test.
        const database = { transaction: () => ({
            begin: async () => {},
            commit: async () => {},
            rollback: async () => {},
            request: () => transaction.request(),
        }) };
        const read = async () => (await transaction.request().batch(`
            SELECT * FROM dbo.finance_entry ORDER BY id;
            SELECT * FROM dbo.finance_account ORDER BY code;
            SELECT * FROM dbo.finance_month_rules ORDER BY period;
        `)).recordsets;

        const initial = await importFinanceWorkbook(database, workbook);
        assert.equal(initial.inserted, 43);
        const [entries, accounts, rules] = await read();
        assert.equal(entries.length, 43);
        assert.equal(accounts.filter((account) => account.active).length, 43);
        assert.ok(entries.some((entry) => entry.accountCode === '10101' && entry.sourceDirection === 'credit'));
        assert.ok(entries.some((entry) => entry.accountCode === '20504' && entry.sourceDirection === 'debit'));
        assert.equal(rules.length, 1);

        const repeated = await importFinanceWorkbook(database, workbook);
        assert.equal(repeated.inserted, 0);
        assert.deepEqual(await read(), [entries, accounts, rules]);
    } finally {
        await transaction.rollback().catch(() => {});
        await pool.close();
    }
});
