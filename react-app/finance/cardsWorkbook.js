import { readFile } from 'node:fs/promises';
import XLSX from 'xlsx';
import { describeInstallments } from './installments.js';

const purchaseMonths = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const text = (value) => value == null ? '' : String(value).trim();
export const cardMerchantKey = (merchant) => merchant.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const formatDate = (year, month, day) => {
    const formatted = [year, month, day].map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-');
    const time = Date.parse(formatted);
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== formatted) {
        throw new Error('A aba BTG contém uma data inválida.');
    }
    return formatted;
};

function workbookDate(value, date1904) {
    if (typeof value === 'number') {
        const parsed = XLSX.SSF.parse_date_code(value, { date1904 });
        if (parsed) return formatDate(parsed.y, parsed.m, parsed.d);
    }
    const match = text(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    if (match) {
        const [, day, month, year] = match;
        return formatDate(Number(year.length === 2 ? `20${year}` : year), Number(month), Number(day));
    }
    throw new Error('A aba BTG contém uma data inválida.');
}

function purchaseDate(value, date1904) {
    const label = text(value);
    if (!label || label === '-' || purchaseMonths.includes(label.toLocaleLowerCase('pt-BR'))) {
        return { purchaseDate: null, purchaseLabel: label };
    }
    return { purchaseDate: workbookDate(value, date1904), purchaseLabel: '' };
}

function summaryBlocks(rows, date1904) {
    const blocks = [];
    let current;
    for (const [index, row] of rows.entries()) {
        const name = row[13];
        if (name === 'Grupo' && typeof row[14] === 'number') {
            const periods = Array.from({ length: 20 }, (_, offset) => row[offset + 14])
                .map((value) => value == null ? null : workbookDate(value, date1904).slice(0, 7));
            current = { kind: blocks.length ? 'share' : 'amount', periods, rows: [] };
            blocks.push(current);
            continue;
        }
        if (!current || !current.periods.some((period, offset) => period && row[offset + 14] != null)) continue;
        const values = Object.fromEntries(current.periods.flatMap((period, offset) =>
            period ? [[period, row[offset + 14] ?? null]] : []));
        current.rows.push({ row: index + 1, group: text(name), values });
        if (name === 'Total') current = null;
    }
    return blocks;
}

export function readBtgWorkbook(workbook) {
    const sheet = workbook.Sheets.BTG;
    if (!sheet) throw new Error('A planilha não contém a aba BTG.');
    const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, blankrows: true });
    const classifications = rows.slice(1).flatMap((row) => {
        const merchant = text(row[10]);
        const group = text(row[11]);
        return merchant && group ? [{ merchant, group }] : [];
    });
    const groups = new Map();
    for (const { merchant, group } of classifications) {
        const key = merchant.toLocaleLowerCase('pt-BR');
        if (!groups.has(key)) groups.set(key, group);
    }
    const entries = rows.flatMap((row, index) => {
        if (index === 0 || !text(row[2]) || !Number.isFinite(row[3])) return [];
        const merchant = text(row[2]);
        const formattedMerchant = text(row[5]) || merchant;
        const specialGroup = text(row[7]);
        const bypass = row[8] === true;
        const invoice = workbookDate(row[0], date1904).slice(0, 7);
        return [{
            row: index + 1, invoice, ...purchaseDate(row[1], date1904), merchant,
            amount: row[3], card: text(row[4]), formattedMerchant, specialGroup, bypass,
            group: specialGroup || (bypass ? 'Bypass' : groups.get(formattedMerchant.toLocaleLowerCase('pt-BR')) ?? '-'),
            installment: describeInstallments(merchant),
        }];
    });
    const summaries = summaryBlocks(rows, date1904);
    const periods = [...new Set([...entries.map(({ invoice }) => invoice),
        ...summaries.flatMap((block) => block.periods.filter(Boolean))])].sort().reverse();
    return { periods, entries, classifications, summaries };
}

export async function loadBtgWorkbook(path = new URL('../../Contas.xlsx', import.meta.url)) {
    return readBtgWorkbook(XLSX.read(await readFile(path), { type: 'buffer' }));
}

export function cardCategoryList(classifications, preferences) {
    const byMerchant = new Map();
    for (const { merchant, group } of classifications) {
        const key = cardMerchantKey(merchant);
        if (!byMerchant.has(key)) byMerchant.set(key, { key, merchant, group });
    }
    for (const mapping of preferences) byMerchant.set(mapping.key, mapping);
    return [...byMerchant.values()].sort((a, b) => a.merchant.localeCompare(b.merchant, 'pt-BR'));
}

function applySummaryChanges(summaries, changes) {
    const amounts = summaries.find((summary) => summary.kind === 'amount');
    if (!amounts || !changes.size) return summaries;
    const share = summaries.find((summary) => summary.kind === 'share');
    const total = amounts.rows.find(({ group }) => group === 'Total');
    const pairs = amounts.rows.map((row, index) => ({ amount: row, share: share?.rows[index] }));
    const named = new Map(pairs.filter(({ amount }) => amount.group).map((pair) => [pair.amount.group, pair]));
    for (const [period, deltas] of changes) {
        if (!amounts.periods.includes(period)) continue;
        for (const [group, delta] of deltas) {
            if (Math.abs(delta) < 1e-9) continue;
            if (!named.has(group)) {
                const extra = {
                    amount: { row: `amount:${group}`, group, values: {} },
                    share: { row: `share:${group}`, group, values: {} },
                };
                pairs.splice(total ? pairs.findIndex(({ amount }) => amount.row === total.row) : pairs.length, 0, extra);
                named.set(group, extra);
            }
            const pair = named.get(group);
            const oldValue = pair.amount.values[period];
            const sum = (typeof oldValue === 'number' ? oldValue : 0) + delta;
            const value = Math.abs(sum) < 1e-9 ? 0 : sum;
            pair.amount = { ...pair.amount, values: { ...pair.amount.values, [period]: value } };
            if (share) {
                pair.share = {
                    row: pair.share?.row ?? `share:${group}`, group,
                    values: { ...pair.share?.values, [period]: total?.values[period] ? value / total.values[period] : null },
                };
            }
        }
    }
    return summaries.map((summary) => {
        if (summary === amounts) return { ...summary, rows: pairs.map((pair) => pair.amount) };
        if (summary === share) return { ...summary, rows: pairs.map(({ amount, share }) =>
            share ?? { row: `share:${amount.row}`, group: amount.group, values: {} }) };
        return summary;
    });
}

export function applyCardCategories(dataset, preferences) {
    if (!preferences.length) return dataset;
    const byMerchant = new Map(preferences.map(({ key, group }) => [key, group]));
    const changes = new Map();
    const entries = dataset.entries.map((entry) => {
        const group = byMerchant.get(cardMerchantKey(entry.formattedMerchant));
        if (!group || group === entry.group || entry.specialGroup || entry.bypass) return entry;
        const deltas = changes.get(entry.invoice) ?? new Map();
        deltas.set(entry.group, (deltas.get(entry.group) ?? 0) - entry.amount);
        deltas.set(group, (deltas.get(group) ?? 0) + entry.amount);
        changes.set(entry.invoice, deltas);
        return { ...entry, group };
    });
    return {
        ...dataset, entries,
        classifications: cardCategoryList(dataset.classifications, preferences),
        summaries: applySummaryChanges(dataset.summaries, changes),
    };
}
