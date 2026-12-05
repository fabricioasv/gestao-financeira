import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import XLSX from 'xlsx';
import { readBtgWorkbook } from './cardsWorkbook.js';

function supplementaryTotal(workbook, formula) {
    const match = formula?.match(/^SUMIF\('([^']+)'!([A-Z]+):\2,"([^"]+)",'\1'!([A-Z]+):\4\)$/i);
    if (!match) return null;
    const [, name, criteriaColumn, criterion, amountColumn] = match;
    const source = workbook.Sheets[name];
    const range = XLSX.utils.decode_range(source['!ref']);
    let total = 0;
    for (let index = range.s.r + 1; index <= range.e.r + 1; index++) {
        const value = source[`${criteriaColumn}${index}`]?.v;
        const amount = source[`${amountColumn}${index}`]?.v;
        if (typeof amount === 'number' && String(value).toLowerCase() === criterion.toLowerCase()) total += amount;
    }
    return total;
}

test('confere lançamentos, classificação e resumo com a aba BTG de Contas.xlsx', async () => {
    const bytes = await readFile(new URL('../../Contas.xlsx', import.meta.url)).catch((error) => {
        if (error.code === 'ENOENT') throw new Error('Contas.xlsx precisa estar na raiz do repositório para conferir a aba BTG.');
        throw error;
    });
    const workbook = XLSX.read(bytes, { type: 'buffer' });
    const sheet = workbook.Sheets.BTG;
    const { entries, classifications, summaries } = readBtgWorkbook(workbook);
    assert.equal(entries.length, 2749);
    assert.equal(classifications.length, 206);
    assert.equal(summaries.length, 2);

    const totals = new Map();
    let sourceDifferences = 0;
    for (const entry of entries) {
        const amount = sheet[`D${entry.row}`].v;
        if (entry.amount !== amount || entry.group !== sheet[`G${entry.row}`].v) sourceDifferences++;
        const groups = totals.get(entry.invoice) ?? new Map();
        groups.set(entry.group, (groups.get(entry.group) ?? 0) + amount);
        totals.set(entry.invoice, groups);
    }
    assert.equal(sourceDifferences, 0, 'Lançamentos divergentes da fonte');

    const [amounts, share] = summaries;
    let checked = 0;
    let differences = 0;
    for (const [offset, period] of amounts.periods.entries()) {
        if (!period) continue;
        const groups = totals.get(period) ?? new Map();
        const column = XLSX.utils.encode_col(14 + offset);
        const expectedAmounts = amounts.rows.map(({ row, group }) =>
            supplementaryTotal(workbook, sheet[`${column}${row}`]?.f) ?? (groups.get(group) ?? 0));
        const sum = amounts.rows.reduce((value, { group }, index) =>
            group === 'Total' ? value : value + expectedAmounts[index], 0);
        for (const [index, row] of amounts.rows.entries()) {
            const expected = row.group === 'Total' ? sum : expectedAmounts[index];
            const actual = row.values[period];
            if (typeof actual === 'number') {
                checked++;
                if (Math.abs(actual - expected) > 0.01) differences++;
            }
            const fraction = share.rows[index]?.values[period];
            if (typeof fraction === 'number' && sum) {
                checked++;
                if (Math.abs(fraction - expected / sum) > 0.000001) differences++;
            }
        }
    }
    assert.ok(checked >= 780, 'Cobertura insuficiente de células do resumo');
    assert.equal(differences, 0, 'Células divergentes no resumo');
    console.log(`${entries.length} lançamentos, ${classifications.length} classificações e ${checked} células conferidos.`);
});
