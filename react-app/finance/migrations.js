import { readFile } from 'node:fs/promises';

const migrations = [
    { version: 1, script: new URL('./schema.sql', import.meta.url) },
    { version: 3, script: new URL('./migrations/003-card-categories.sql', import.meta.url) },
    { version: 4, script: new URL('./migrations/004-entry-deletion.sql', import.meta.url) },
];

export async function prepareFinanceDatabase(pool) {
    const transaction = pool.transaction();
    await transaction.begin();
    try {
        await transaction.request().batch(`
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock @Resource = 'finance-import', @LockMode = 'Exclusive', @LockTimeout = 10000;
            IF @result < 0 THROW 50001, 'Não foi possível obter o bloqueio do esquema financeiro.', 1;

            IF OBJECT_ID('dbo.finance_schema_migration', 'U') IS NULL
                CREATE TABLE dbo.finance_schema_migration (
                    version int NOT NULL PRIMARY KEY,
                    appliedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
                );
        `);
        const { recordset } = await transaction.request().query('SELECT version FROM dbo.finance_schema_migration');
        const applied = new Set(recordset.map(({ version }) => version));
        for (const { version, script } of migrations) {
            if (applied.has(version)) continue;
            await transaction.request().batch(await readFile(script, 'utf8'));
            await transaction.request().input('version', version)
                .query('INSERT INTO dbo.finance_schema_migration (version) VALUES (@version)');
        }
        await transaction.commit();
    } catch (error) {
        await transaction.rollback().catch(() => {});
        throw error;
    }
}
