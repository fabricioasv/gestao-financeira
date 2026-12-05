import assert from 'node:assert/strict';
import { test } from 'node:test';
import XLSX from 'xlsx';
import { applyCardCategories, cardMerchantKey, readBtgWorkbook } from './cardsWorkbook.js';

test('interpreta as regiões de BTG e preserva fatura, data, valor e precedência do grupo', () => {
    const rows = [
        ['Fatura', 'Mês', 'Estabelecimento', 'Valor', 'Cartão', 'Estabelecimento Fmt', 'Grupo',
            'Grupo Esp.', 'Grupo Bypass', null, 'Estabelecimento', 'Grupo', null, 'Grupo', 46357],
        [46357, '29/11/26', 'Loja (2/10)', 72.15, 'Físico', 'Loja', null,
            null, false, null, 'Loja', 'Compras', null, 'Compras', 72.15],
        [46357, 'Novembro', 'Estorno', -12, 'Virtual', null, null,
            'Estorno', true, null, null, null, null, 'Estorno', -12],
        [46357, null, 'Ajuste', 0, 'Virtual', null, null,
            null, true, null, null, null, null, 'Bypass', 0],
        [null, null, null, null, null, null, '-', null, null, null, 'Outro', 'Casa', null, 'Total', 60.15],
    ];
    const workbook = { Sheets: { BTG: XLSX.utils.aoa_to_sheet(rows) } };
    const actual = readBtgWorkbook(workbook);
    assert.deepEqual(actual.periods, ['2026-12']);
    assert.equal(actual.entries.length, 3);
    assert.deepEqual(actual.entries.map(({ invoice, purchaseDate, purchaseLabel, amount, group }) =>
        [invoice, purchaseDate, purchaseLabel, amount, group]), [
        ['2026-12', '2026-11-29', '', 72.15, 'Compras'],
        ['2026-12', null, 'Novembro', -12, 'Estorno'],
        ['2026-12', null, '', 0, 'Bypass'],
    ]);
    assert.deepEqual(actual.classifications, [{ merchant: 'Loja', group: 'Compras' }, { merchant: 'Outro', group: 'Casa' }]);
    assert.deepEqual(actual.entries[0].installment, { description: 'Loja', current: 2, total: 10, remaining: 8 });
    assert.equal(actual.summaries[0].rows.at(-1).values['2026-12'], 60.15);
    assert.deepEqual(readBtgWorkbook(workbook), actual);
});

test('rejeita aba ausente, fatura inválida e datas locais impossíveis', () => {
    assert.throws(() => readBtgWorkbook({ Sheets: {} }), /aba BTG/);
    for (const [invoice, purchase] of [['x', '01/11/26'], [46357, '31/02/26']]) {
        const workbook = { Sheets: { BTG: XLSX.utils.aoa_to_sheet([['Fatura'], [invoice, purchase, 'Loja', 10]]) } };
        assert.throws(() => readBtgWorkbook(workbook), /data inválida/);
    }
});

test('reclassifica compras com preferência local e conserva suplementos, total e precedência', () => {
    const invoice = '2026-12';
    const periods = [invoice];
    const summary = (kind, groups) => ({
        kind, periods, rows: groups.map(([group, value], row) => ({ group, row, values: { [invoice]: value } })),
    });
    const base = {
        periods, classifications: [{ merchant: 'Loja Ágil', group: 'Compras' }],
        entries: [
            { invoice, formattedMerchant: 'Loja Ágil', group: 'Compras', amount: 100 },
            { invoice, formattedMerchant: 'Loja Ágil', group: 'Compras', amount: -20 },
            { invoice, formattedMerchant: 'Loja Ágil', group: 'Especial', specialGroup: 'Especial', amount: 30 },
            { invoice, formattedMerchant: 'Loja Ágil', group: 'Bypass', bypass: true, amount: 40 },
        ],
        summaries: [
            summary('amount', [['Compras', 80], ['Especial', 30], ['Bypass', 40], ['', 10], ['Total', 160]]),
            summary('share', [['Compras', .5], ['Especial', .1875], ['Bypass', .25], ['', .0625], ['Total', 1]]),
        ],
    };
    assert.equal(applyCardCategories(base, []), base);
    assert.equal(cardMerchantKey('  LOJA A\u0301GIL '), 'loja ágil');
    const result = applyCardCategories(base, [{ key: 'loja ágil', merchant: 'Loja Ágil', group: 'Casa' }]);
    assert.deepEqual(result.entries.map(({ group }) => group), ['Casa', 'Casa', 'Especial', 'Bypass']);
    assert.deepEqual(result.classifications, [{ key: 'loja ágil', merchant: 'Loja Ágil', group: 'Casa' }]);
    const values = (block) => Object.fromEntries(block.rows.map(({ group, values }) => [group, values[invoice]]));
    assert.deepEqual(values(result.summaries[0]), { Compras: 0, Especial: 30, Bypass: 40, '': 10, Casa: 80, Total: 160 });
    assert.deepEqual(values(result.summaries[1]), { Compras: 0, Especial: .1875, Bypass: .25, '': .0625, Casa: .5, Total: 1 });
    assert.equal(values(base.summaries[0]).Compras, 80);
});
