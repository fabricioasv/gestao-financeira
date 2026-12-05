import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';
import { calculateMonths, cloneMonthPlanning, shiftEntryDate } from './monthRules.js';
import { readWorkbookMonthRules } from './import.js';

const period = '2026-11';
const record = (id, direction, sourceRow, planned, fields = {}) => ({
    id, period, direction, sourceDirection: direction, sourceRow, planned, actual: null, description: '', ...fields,
});

test('totais pendentes, fatura e precedência dos parâmetros mensais', () => {
    const periodInput = {
        period, bankBalance: 200, adjustment: 5,
        source: {
            settings: { loadFactor: 10, cardAdjustment: 20 },
            references: { cardPlan: 120, creditFooter: -2, debitFooter: 3 },
            rows: { salary: 4, investment: 4, card: 17, cardClosing: 16 },
        },
    };
    const entries = [
        record(1, 'credit', 4, 1000, { actual: 800 }),
        record(2, 'debit', 4, 90, { actual: 10 }),
        record(3, 'debit', 16, 60, { description: '[BANCO] Exemplo', includedInCard: true }),
        record(4, 'debit', 17, 15),
    ];
    const calculate = (setting, asOf, sourceEntries = entries) =>
        calculateMonths([{ ...periodInput, settings: setting }], sourceEntries, asOf).get(period);
    const open = calculate({}, '2026-11-30');
    assert.deepEqual(open.overrides, { 2: { planned: 100 }, 4: { planned: 80 } });
    assert.equal(open.cardCurrent, 60);
    assert.equal(open.cardTarget, 140);
    assert.equal(open.creditPending, 200);
    assert.equal(open.debitPending, 170);
    assert.equal(open.available, 230);
    assert.equal(open.weekly, 230 * 7 / 31);
    const closed = calculate({ loadBypass: 0 }, '2026-12-01');
    assert.deepEqual(closed.overrides, { 2: { planned: 0 }, 4: { planned: 20 } });
    const dated = entries.map((item) => item.id === 3 ? { ...item, entryDate: '2026-11-01' } : item);
    assert.equal(calculate({ loadBypass: 35 }, '2026-11-30', dated).overrides[4].planned, 0);
    assert.equal(calculate({ cardAdjustment: -500 }, '2026-11-30').overrides[4].planned, 0);
    const missing = calculateMonths([{ ...periodInput, source: null }], entries, '2026-11-01').get(period);
    assert.deepEqual(missing.overrides, {});
    assert.ok(missing.notes.length);
});

test('bypasses complementares, virada do ano, resgate e data de fechamento', () => {
    const previous = { period: '2025-12', bankBalance: 75, adjustment: 0 };
    const month = {
        period: '2026-01', bankBalance: 0, adjustment: 0,
        source: {
            references: { previousAvailable: 55, taxes: 25, apartment: 30 },
            rows: { previousBalance: 6, taxes: 19, apartment: 21, royaltyCredit: 20, royaltyExpense: 11 },
            investmentRows: [19, 21],
        },
    };
    const entries = [
        record(1, 'credit', 6, 5), record(2, 'debit', 19, 10),
        record(3, 'debit', 21, 15, { entryDate: '2026-01-29', actual: 14, includedInCard: true }),
        record(4, 'credit', 20, 25, { actual: 24 }),
        record(5, 'debit', 11, 60, { actual: null }),
        record(6, 'credit', 22, 70, { description: 'Segundo Resgate Invest.' }),
    ].map((entry) => ({ ...entry, period: month.period }));
    const defaults = calculateMonths([month, previous], entries, '2026-01-01').get(month.period);
    assert.deepEqual(defaults.overrides, {
        2: { planned: 25 }, 3: { planned: 30 }, 4: { planned: 60, actual: null },
    });
    assert.equal(defaults.previousBalance, 75);
    assert.equal(defaults.creditPending, 130);
    assert.equal(defaults.available, 120);
    assert.equal(defaults.redemption, -15);
    assert.equal(defaults.closingDate, '2026-01-29');
    assert.equal(calculateMonths([month], entries).get(month.period).previousBalance, null);
    const override = { ...month, settings: { previousBypass: 0, taxBypass: 15, apartmentBypass: 0, royaltyBypass: 0 } };
    const manually = calculateMonths([override, previous], entries).get(month.period);
    assert.deepEqual(manually.overrides, {
        2: { planned: 15 }, 3: { planned: 0 }, 4: { planned: 0, actual: 0 },
    });
    assert.equal(manually.redemption, -55);
    assert.equal(manually.previousBalance, 0);
    assert.equal(calculateMonths([override], entries).get(month.period).previousBalance, 0);
    const manualOnly = calculateMonths([{ ...month, settings: { previousBypass: -10 } }], entries).get(month.period);
    assert.equal(manualOnly.previousBalance, -10);
    assert.equal(manualOnly.available, 35);
    assert.equal(calculateMonths([month], []).get(month.period).closingDate, null);
});

const workbookPath = fileURLToPath(new URL('../../Contas.xlsx', import.meta.url));
test('paridade com 26-11 de Contas.xlsx, somente leitura', { skip: !existsSync(workbookPath) }, () => {
    const workbook = XLSX.readFile(workbookPath);
    const sheet = workbook.Sheets['26-11'];
    const value = (address) => sheet[address]?.t === 'n' ? sheet[address].v : null;
    const date = (address) => {
        const serial = value(address);
        if (serial == null || serial === 0) return null;
        const { y, m, d } = XLSX.SSF.parse_date_code(serial);
        return [y, m, d].map((part) => String(part).padStart(2, '0')).join('-');
    };
    const entries = [];
    for (const [direction, name, day, planned, actual] of [
        ['credit', 'F', 'E', 'H', 'I'], ['debit', 'M', 'K', 'O', 'S'],
    ]) {
        for (let row = 4; row <= 35; row++) {
            const description = sheet[name + row]?.v;
            if (!description || description === '-') continue;
            entries.push(record(entries.length + 1, direction, row, value(planned + row), {
                description, entryDate: date(day + row), actual: value(actual + row),
                includedInCard: direction === 'debit' && sheet['N' + row]?.v === 'S',
            }));
        }
    }
    const source = readWorkbookMonthRules(workbook, entries);
    const month = { period, bankBalance: value('C4'), adjustment: value('C14'), source };
    const closed = value('C10') === value('C12') + (value('C11') ?? 0);
    const rules = calculateMonths([month], entries, closed ? '2026-12-01' : '2026-11-30').get(period);
    const matches = (actual, expected, field) => {
        if (actual == null || expected == null) assert.equal(actual, expected, field);
        else assert.ok(Math.abs(actual - expected) < 0.01, `${field} deve coincidir com a planilha`);
    };
    for (const [field, address] of Object.entries({
        cardTarget: 'C10', cardCurrent: 'C12', redemption: 'C29',
    })) matches(rules[field], value(address), address);
    for (const [direction, row, field, address] of [
        ['debit', 4, 'planned', 'O4'], ['debit', 17, 'planned', 'O17'], ['credit', 6, 'planned', 'H6'],
        ['debit', 19, 'planned', 'O19'], ['credit', 20, 'planned', 'H20'], ['credit', 20, 'actual', 'I20'],
        ['debit', 21, 'planned', 'O21'],
    ]) {
        const entry = entries.find((item) => item.direction === direction && item.sourceRow === row);
        matches({ ...entry, ...rules.overrides[entry.id] }[field], value(address), address);
    }
    const previous = entries.find((entry) => entry.id === rules.previousBalanceEntryId);
    assert.ok(previous);
    assert.equal(rules.previousBalance, null);
    const credits = value('C5') - (source.references.creditFooter ?? 0) - (value('H6') ?? 0) + (previous.actual ?? 0);
    const debits = value('C6') - (source.references.debitFooter ?? 0);
    matches(rules.creditPending, credits, 'créditos sem mês anterior ou rodapé');
    matches(rules.debitPending, debits, 'débitos sem rodapé');
    matches(rules.available, value('C4') + credits - debits, 'disponível');
    assert.equal(rules.closingDate, date('C35'));
    assert.equal(entries.length, 43);
});
test('desloca datas no calendário e limita o dia ao último dia válido', () => {
    assert.equal(shiftEntryDate('2026-01-31', '2026-01', '2026-02'), '2026-02-28');
    assert.equal(shiftEntryDate('2026-10-31', '2026-11', '2028-03'), '2028-02-29');
    assert.equal(shiftEntryDate(null, '2026-11', '2026-12'), null);
    assert.throws(() => shiftEntryDate('0001-01-01', '0001-02', '0001-01'), RangeError);
});

test('copia apenas parâmetros de planejamento e resolve papéis de ambas as origens', () => {
    const entries = [
        { id: 91, direction: 'credit', sourceDirection: 'credit', sourceRow: 4 },
        { id: 92, direction: 'debit', sourceDirection: 'debit', sourceRow: 4, installmentCurrent: 2, installmentTotal: 10 },
        { id: 93, direction: 'credit', sourceDirection: 'debit', sourceRow: 19 },
    ];
    const prior = { rows: { salary: 4, investment: 4, taxes: 19 }, investmentRows: [4],
        references: { taxes: 200 }, settings: { bankBalance: 300, loadFactor: 3 } };
    const planning = cloneMonthPlanning(prior, { balanceAdjustment: 100, previousBypass: 50, loadFactor: 4 }, entries);
    assert.deepEqual(planning, {
        settings: { loadFactor: 4 }, roleEntryIds: { salary: 91, investment: 92 }, investmentEntryIds: [92],
    });
    assert.deepEqual(cloneMonthPlanning(planning, {}, entries), planning);
    assert.equal(entries[1].installmentCurrent, 2);
});
