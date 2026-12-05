import sql from 'mssql';
import { env, loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { prepareFinanceDatabase } from './migrations.js';

const localConfig = new URL('./.env.finance.local', import.meta.url);
if (existsSync(localConfig)) loadEnvFile(localConfig);

export async function connect() {
    if (!env.FINANCE_DB_PASSWORD) throw new Error('Configure FINANCE_DB_PASSWORD.');
    const pool = await new sql.ConnectionPool({
        server: '127.0.0.1',
        port: Number(env.FINANCE_DB_PORT || 1433),
        database: 'gestao-financeira-db-dev',
        user: 'gestao-financeira-db-dev',
        password: env.FINANCE_DB_PASSWORD,
        options: { encrypt: true, trustServerCertificate: true },
    }).connect();
    try {
        await prepareFinanceDatabase(pool);
        return pool;
    } catch (error) {
        await pool.close().catch(() => {});
        throw error;
    }
}
