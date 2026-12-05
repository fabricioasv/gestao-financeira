import { readFileSync } from 'node:fs';
import { argv } from 'node:process';
import { pathToFileURL } from 'node:url';
import XLSX from 'xlsx';
import sql from 'mssql';
import { connect } from './db.js';

const period = '2026-11';
const cell = (sheet, address) => sheet?.[address]?.v;
const amounts = (value) => typeof value === 'number' ? value : null;
const cents = (value) => Math.round((value ?? 0) * 100);
const toDate = (value) => {
    if (typeof value !== 'number') return null;
    const { y, m, d } = XLSX.SSF.parse_date_code(value);
    return [y, m, d].map((part) => String(part).padStart(2, '0')).join('-');
};

function sumMatchingRow(sheet, row, key) {
    if (!sheet?.['!ref']) return null;
    const range = XLSX.utils.decode_range(sheet['!ref']);
    let total = 0;
    for (let column = range.s.c; column <= range.e.c; column++) {
        const letter = XLSX.utils.encode_col(column);
        if (cell(sheet, `${letter}1`) !== key) continue;
        const value = sheet[`${letter}${row}`];
        if (value?.t === 'n') total += value.v;
        if (value?.t === 'e') return null;
    }
    return total;
}

function sumApartment(sheet, month) {
    if (!sheet?.['!ref']) return null;
    let total = 0;
    for (let row = 2; row <= XLSX.utils.decode_range(sheet['!ref']).e.r + 1; row++) {
        if (toDate(cell(sheet, `AD${row}`))?.slice(0, 7) === month) {
            const value = sheet[`AH${row}`];
            if (value?.t === 'e') return null;
            if (value?.t === 'n') total += value.v;
        }
    }
    return total;
}

export function readWorkbookMonthRules(workbook, entries) {
    const month = workbook.Sheets['26-11'];
    const value = (address) => month[address]?.t === 'n' ? month[address].v : null;
    const find = (direction, description) => entries.find((entry) =>
        entry.direction === direction && entry.description.trim().toLowerCase() === description.toLowerCase())?.sourceRow;
    const cardRow = find('debit', 'Meta cartão');
    const closingReference = month[`O${cardRow}`]?.f?.match(/\$?K\$?(\d+)/i);
    const closingRow = closingReference ? Number(closingReference[1]) : null;
    return {
        settings: {
            loadFactor: value('C16') == null ? null : value('C16') * 100,
            loadBypass: value('C17'), cardAdjustment: value('C11'), previousBypass: value('C19'),
            taxBypass: value('C21'), royaltyBypass: value('C25'), apartmentBypass: value('C27'),
        },
        references: {
            cardPlan: sumMatchingRow(workbook.Sheets['Cartão'], 27, '26-11'),
            previousAvailable: amounts(cell(workbook.Sheets['26-10'], 'C7')),
            taxes: sumMatchingRow(workbook.Sheets['Desp. Anuais'], 40, '26-11'),
            apartment: sumApartment(workbook.Sheets.Util, period),
            creditFooter: (value('H37') ?? 0) - (value('I37') ?? 0),
            debitFooter: (value('O37') ?? 0) - (value('S37') ?? 0),
        },
        rows: {
            salary: find('credit', 'Salário'), investment: find('debit', 'Investimento'), card: cardRow,
            cardClosing: closingRow, previousBalance: find('credit', 'Mês Ant.'), taxes: find('debit', 'Impostos'),
            royaltyExpense: find('debit', '[CK] Royalties'), royaltyCredit: find('credit', '[CK] Royalties'),
            apartment: find('debit', 'Apto. 7L'),
        },
        investmentRows: entries.filter((entry) => entry.direction === 'debit' &&
            cell(month, `L${entry.sourceRow}`) === 'S').map((entry) => entry.sourceRow),
    };
}

export async function importFinanceWorkbook(db, workbook, { referencesOnly = false } = {}) {
    const month = workbook.Sheets['26-11'];
    const ledger = workbook.Sheets.Contabil;
    if (!month || !ledger || toDate(cell(month, 'B2')) !== `${period}-01`) {
        throw new Error('A planilha deve conter Contabil e a competência 26-11.');
    }

    const accounts = XLSX.utils.sheet_to_json(ledger, { header: 1, range: 12 })
        .filter((row) => typeof row[1] === 'number' && row[2] && ['Crédito', 'Débito'].includes(row[5]) && row[4] !== 'Investimento')
        .map(([, code, name, subsidiary]) => ({
            code: String(code),
            name: subsidiary && subsidiary !== '-' ? `${name} · ${subsidiary}` : name,
            group: code >= 20301 && code <= 20307 ? 'Casa Groelândia'
                : code >= 20501 && code <= 20512 ? 'Cartões'
                : code === 10101 || code === 14001 ? 'Salário'
                : code === 10104 ? '13º salário'
                : code === 10200 ? 'Saldos anteriores'
                : subsidiary === '-' ? 'Outras receitas' : subsidiary,
        }));
    accounts.push(
        { code: 'RESGATE', name: 'Resgate de investimentos', group: 'Movimentações patrimoniais' },
        { code: 'APORTE', name: 'Aporte em investimentos', group: 'Movimentações patrimoniais' },
    );

    // Specific mappings for the pilot worksheet. Ambiguous descriptions stay unclassified.
    const creditAccounts = {
        'Salário': '10101', Amanda: '14001', 'Mês Ant.': '10200', NetView: '10401',
        'Cartão dti': '10701', 'Pai Colorado': '10601', 'Geladeira Pai. (2/10)': '10602',
        '[CK] Reembolso': '10802', 'dti (Uber+99)': '10702', 'Resgate Invest.': 'RESGATE',
    };
    const debitAccounts = {
        'Apart. (30/285)': '20301', Condomínio: '20302', Luz: '20303', 'Internet - Vivo': '20304',
        'Amortização (Apt.)': '20306', '[Banco] Nubank': '20503', '[Banco] BTG': '20504',
        '[Banco] Itaú': '20507', '[Banco] Inter': '20506', '[Banco] Amz-Brad': '20509',
        Inglês: '20601', Faxineira: '21401', 'Escola Bianca': '21901', '[CK] Royalties': '22101',
        'Cartão dti': '21601', 'Pai Colorado': '20204', 'NetView - IRPF': '21701',
        '[C] Tiggo. (5/10)': '20907', 'Bolão do Emerson': '24102', Investimento: 'APORTE',
    };
    const entries = [];
    for (const [direction, fields, mapping] of [
        ['credit', ['E', 'F', 'G', 'H', 'I'], creditAccounts],
        ['debit', ['K', 'M', 'N', 'O', 'S'], debitAccounts],
    ]) {
        const [date, name, card, planned, actual] = fields;
        for (let sourceRow = 4; sourceRow <= 35; sourceRow++) {
            const description = cell(month, name + sourceRow);
            if (!description || description === '-') continue;
            entries.push({
                direction, description, sourceRow,
                accountCode: Object.hasOwn(mapping, description) ? mapping[description] : null,
                entryDate: toDate(cell(month, date + sourceRow)),
                planned: amounts(cell(month, planned + sourceRow)),
                actual: amounts(cell(month, actual + sourceRow)),
                includedInCard: direction === 'debit' && cell(month, card + sourceRow) === 'S',
            });
        }
    }
    for (const [direction, field, totalCell] of [
        ['credit', 'planned', 'H38'], ['credit', 'actual', 'I38'],
        ['debit', 'planned', 'Q38'], ['debit', 'actual', 'R38'],
    ]) {
        const total = entries.filter((entry) => entry.direction === direction && !entry.includedInCard)
            .reduce((sum, entry) => sum + (entry[field] ?? 0), 0);
        const footerCell = { H38: 'H37', I38: 'I37', Q38: 'O37', R38: 'S37' }[totalCell];
        const footer = amounts(cell(month, footerCell)) ?? 0;
        if (cents(total + footer) !== cents(cell(month, totalCell))) {
            throw new Error(`Total divergente em ${totalCell}: ${total}`);
        }
    }

    const tx = db.transaction();
    try {
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        await tx.request().query(`
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock @Resource = 'finance-import', @LockMode = 'Exclusive', @LockTimeout = 10000;
            IF @result < 0 THROW 50001, 'Não foi possível iniciar a importação.', 1;`);
        const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
        const writeReferences = () => tx.request().input('period', sql.Char(7), period)
            .input('source', sql.NVarChar(sql.MAX), JSON.stringify(readWorkbookMonthRules(workbook, entries))).query(`
                MERGE dbo.finance_month_rules WITH (HOLDLOCK) AS target
                USING (SELECT @period AS period) AS source ON target.period = source.period
                WHEN MATCHED THEN UPDATE SET sourceJson = @source
                WHEN NOT MATCHED THEN INSERT (period, sourceJson) VALUES (source.period, @source);
            `);
        if (referencesOnly) {
            const existing = await tx.request().input('period', sql.Char(7), period).query(`
                SELECT sourceDirection, sourceRow FROM dbo.finance_entry
                WHERE period = @period AND sourceRow IS NOT NULL
            `);
            const sourceKeys = new Set(existing.recordset.map((entry) => `${entry.sourceDirection}:${entry.sourceRow}`));
            if (sourceKeys.size !== entries.length || entries.some((entry) => !sourceKeys.has(`${entry.direction}:${entry.sourceRow}`))) {
                throw new Error('As linhas de origem diferem dos lançamentos já importados.');
            }
            const start = schema.indexOf("IF OBJECT_ID('dbo.finance_month_rules'");
            if (start < 0) throw new Error('Estrutura de parâmetros ausente.');
            await tx.request().batch(schema.slice(start));
            await writeReferences();
            await tx.commit();
            return { period, inserted: 0, entries: entries.length, accounts: 0 };
        }
        await tx.request().batch(schema);
        for (const account of accounts) {
            await tx.request().input('code', sql.VarChar(12), account.code)
                .input('name', sql.NVarChar(120), account.name).input('group', sql.NVarChar(120), account.group)
                .query(`
                    IF NOT EXISTS (SELECT 1 FROM dbo.finance_account WHERE code = @code)
                    INSERT INTO dbo.finance_account (code, name, accountGroup, active) VALUES (@code, @name, @group, 0)`);
        }
        await tx.request().input('period', sql.Char(7), period)
            .input('balance', sql.Decimal(18, 6), amounts(cell(month, 'C4')) ?? 0)
            .input('adjustment', sql.Decimal(18, 6), amounts(cell(month, 'C14')) ?? 0).query(`
                IF NOT EXISTS (SELECT 1 FROM dbo.finance_month WHERE period = @period)
                INSERT INTO dbo.finance_month VALUES (@period, @balance, @adjustment)`);
        await writeReferences();
        let inserted = 0;
        for (const entry of entries) {
            const result = await tx.request().input('period', sql.Char(7), period)
                .input('direction', sql.VarChar(7), entry.direction).input('sourceRow', sql.Int, entry.sourceRow)
                .input('description', sql.NVarChar(200), entry.description).input('accountCode', sql.VarChar(12), entry.accountCode)
                .input('entryDate', sql.Date, entry.entryDate).input('includedInCard', sql.Bit, entry.includedInCard)
                .input('planned', sql.Decimal(18, 6), entry.planned).input('actual', sql.Decimal(18, 6), entry.actual).query(`
                    IF NOT EXISTS (SELECT 1 FROM dbo.finance_entry WHERE period = @period AND sourceDirection = @direction AND sourceRow = @sourceRow)
                    INSERT INTO dbo.finance_entry (period, direction, sourceDirection, sourceRow, description, accountCode, entryDate, includedInCard, planned, actual)
                    VALUES (@period, @direction, @direction, @sourceRow, @description, @accountCode, @entryDate, @includedInCard, @planned, @actual)`);
            inserted += result.rowsAffected[0] ?? 0;
        }
        await tx.commit();
        return { period, inserted, entries: entries.length, accounts: accounts.length };
    } catch (error) {
        await tx.rollback().catch(() => {});
        throw error;
    }
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
    const [file] = argv.slice(2).filter((argument) => argument !== '--references-only');
    const workbook = XLSX.readFile(file || '../Contas.xlsx');
    const db = await connect();
    try {
        const result = await importFinanceWorkbook(db, workbook, { referencesOnly: argv.includes('--references-only') });
        console.log(`${result.period}: ${result.inserted} lançamentos inseridos de ${result.entries} linhas; referências mensais importadas.`);
    } finally {
        await db.close();
    }
}
