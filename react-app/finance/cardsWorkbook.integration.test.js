import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import express from 'express';
import XLSX from 'xlsx';
import { financeApi } from './api.js';
import { loadBtgWorkbook } from './cardsWorkbook.js';

test('entrega dados BTG da planilha local e informa fonte indisponível ou inválida', async (t) => {
    const directory = await mkdtemp(join(tmpdir(), 'finance-btg-test-'));
    const source = join(directory, 'Contas.xlsx');
    t.after(() => rm(directory, { recursive: true, force: true }));

    const app = express();
    const preferencesDb = { request: () => ({ query: async () => ({ recordset: [] }) }) };
    app.use('/api/finance', financeApi(async () => preferencesDb, () => loadBtgWorkbook(source)));
    const server = app.listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
    await once(server, 'listening');
    const request = () => fetch(`http://127.0.0.1:${server.address().port}/api/finance/cards/btg`);
    const writeFixture = (name, invoice) => {
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook,
            XLSX.utils.aoa_to_sheet([['Fatura', 'Mês', 'Estabelecimento', 'Valor'], [invoice, '29/11/26', 'Loja', 10]]),
            name);
        XLSX.writeFile(workbook, source);
    };

    for (const [name, invoice] of [['Outra', 46357], ['BTG', 'inválida']]) {
        const unavailable = await request();
        assert.equal(unavailable.status, 503);
        assert.match((await unavailable.json()).message, /BTG/);
        writeFixture(name, invoice);
    }
    assert.equal((await request()).status, 503);
    writeFixture('BTG', 46357);
    const first = await request();
    assert.equal(first.status, 200);
    const data = await first.json();
    assert.equal(data.entries[0].amount, 10);
    assert.deepEqual(await (await request()).json(), data);
});
