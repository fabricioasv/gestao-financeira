import express from 'express';
import sql from 'mssql';
import { connect } from './db.js';
import { calculateMonths, cloneMonthPlanning, monthlyFields, shiftEntryDate } from './monthRules.js';
import { applyCardCategories, cardCategoryList, cardMerchantKey, loadBtgWorkbook } from './cardsWorkbook.js';
import { validInstallments } from './installments.js';

const columns = `id, period, direction, accountCode, CONVERT(char(10), entryDate, 23) AS entryDate,
    description, planned, actual, includedInCard, installmentCurrent, installmentTotal,
    CONVERT(char(16), CAST(revision AS binary(8)), 2) AS revision`;

export function financeApi(connectToDatabase = connect, readCards = loadBtgWorkbook) {
    const router = express.Router();
    let connection;
    const pool = () => connection ??= connectToDatabase().catch((error) => {
        connection = undefined;
        throw error;
    });
    async function cardPreferences() {
        const db = await pool();
        const { recordset } = await db.request()
            .query('SELECT merchantKey AS [key], merchant, category AS [group] FROM dbo.finance_card_category');
        return recordset;
    }

    router.use(express.json());
    router.use((req, res, next) => {
        const localHosts = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
        if (!localHosts.includes(req.socket.remoteAddress) || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host || '')) {
            return res.status(403).json({ message: 'Acesso disponível no computador local.' });
        }
        next();
    });
    router.get('/cards/btg', async (_req, res, next) => {
        try {
            const source = await readCards().catch(() => null);
            if (source) return res.json(applyCardCategories(source, await cardPreferences()));
            return res.status(503).json({ message: 'A aba BTG de Contas.xlsx está indisponível ou contém dados inválidos.' });
        } catch (error) {
            return next(error);
        }
    });
    router.get('/cards/categories', async (_req, res, next) => {
        try {
            const source = await readCards().catch(() => null);
            if (!source) return res.status(503).json({ message: 'A aba BTG de Contas.xlsx está indisponível ou contém dados inválidos.' });
            const preferences = await cardPreferences();
            return res.json(cardCategoryList(source.classifications, preferences));
        } catch (error) {
            return next(error);
        }
    });
    router.put('/cards/categories', async (req, res, next) => {
        if (!req.is('application/json')) return res.status(415).json({ message: 'Envie os dados em JSON.' });
        const merchant = typeof req.body?.merchant === 'string' ? req.body.merchant.trim() : '';
        const group = typeof req.body?.group === 'string' ? req.body.group.trim() : '';
        const key = cardMerchantKey(merchant);
        if (!merchant || merchant.length > 250 || key.length > 250 || !group || group.length > 120 || cardMerchantKey(group) === 'total') {
            return res.status(400).json({ message: 'Informe o estabelecimento e um grupo válido. “Total” é reservado para a soma da fatura.' });
        }
        try {
            const db = await pool();
            const { recordset } = await db.request()
                .input('key', sql.NVarChar(250), key).input('merchant', sql.NVarChar(250), merchant)
                .input('category', sql.NVarChar(120), group).query(`
                    MERGE dbo.finance_card_category WITH (HOLDLOCK) AS category
                    USING (SELECT @key AS merchantKey) AS incoming ON category.merchantKey = incoming.merchantKey
                    WHEN MATCHED THEN UPDATE SET merchant = @merchant, category = @category
                    WHEN NOT MATCHED THEN INSERT (merchantKey, merchant, category) VALUES (@key, @merchant, @category)
                    OUTPUT inserted.merchantKey AS [key], inserted.merchant, inserted.category AS [group];
                `);
            return res.json(recordset[0]);
        } catch (error) {
            return next(error);
        }
    });
    router.get('/', async (_req, res, next) => {
        try {
            const db = await pool();
            const result = await db.request().batch(`
                SELECT period, bankBalance, adjustment FROM dbo.finance_month ORDER BY period DESC;
                SELECT code, name, accountGroup, active FROM dbo.finance_account ORDER BY accountGroup, code;
                SELECT ${columns}, sourceRow, sourceDirection FROM dbo.finance_entry WHERE deletedAt IS NULL ORDER BY id;
                IF OBJECT_ID('dbo.finance_month_rules', 'U') IS NOT NULL
                    EXEC('SELECT period, sourceJson, settingsJson FROM dbo.finance_month_rules');
            `);
            const [months, accounts, entries, metadata] = result.recordsets;
            const rulesByPeriod = new Map((metadata ?? []).map((row) => [row.period, row]));
            const configured = months.map((month) => {
                const rules = rulesByPeriod.get(month.period);
                return { ...month, source: JSON.parse(rules?.sourceJson ?? 'null'), settings: JSON.parse(rules?.settingsJson ?? 'null') };
            });
            const calculations = calculateMonths(configured, entries);
            res.json({
                months: months.map((month) => ({ ...month, rules: calculations.get(month.period), rulesEditable: Boolean(metadata) })),
                accounts,
                entries: entries.map(({ sourceRow: _sourceRow, sourceDirection: _sourceDirection, ...entry }) => entry),
            });
        } catch (error) {
            next(error);
        }
    });

    router.post('/accounts', async (req, res, next) => {
        if (!req.is('application/json')) return res.status(415).json({ message: 'Envie os dados em JSON.' });
        const clean = (value) => typeof value === 'string' ? value.trim() : '';
        const code = clean(req.body?.code);
        const name = clean(req.body?.name);
        const accountGroup = clean(req.body?.accountGroup);
        if (!/^[A-Za-z0-9]{1,12}$/.test(code) || !name || name.length > 120 ||
            !accountGroup || accountGroup.length > 120) {
            return res.status(400).json({ message: 'Confira o código, o nome e o grupo da conta.' });
        }
        try {
            const db = await pool();
            const { recordset } = await db.request()
                .input('code', sql.VarChar(12), code.toUpperCase())
                .input('name', sql.NVarChar(120), name)
                .input('accountGroup', sql.NVarChar(120), accountGroup)
                .query(`
                    INSERT INTO dbo.finance_account (code, name, accountGroup, active)
                    OUTPUT inserted.code, inserted.name, inserted.accountGroup, inserted.active
                    VALUES (@code, @name, @accountGroup, 1)
                `);
            return res.status(201).json(recordset[0]);
        } catch (error) {
            if ([2601, 2627].includes(error.number)) {
                return res.status(409).json({ message: 'Já existe uma conta com esse código ou com esse nome no mesmo grupo.' });
            }
            next(error);
        }
    });

    const money = (value) => value === null || (
        typeof value === 'string' && /^-?\d{1,12}(\.\d{1,6})?$/.test(value)
    );
    const date = (value) => value === null || (
        typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
    );

    router.post('/months', async (req, res, next) => {
        if (!req.is('application/json')) return res.status(415).json({ message: 'Envie os dados em JSON.' });
        const { period, sourcePeriod = null } = req.body ?? {};
        const validPeriod = (value) => typeof value === 'string' && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
        if (!validPeriod(period) || (sourcePeriod !== null && !validPeriod(sourcePeriod))) {
            return res.status(400).json({ message: 'Informe uma competência válida.' });
        }
        let transaction;
        try {
            const db = await pool();
            transaction = db.transaction();
            await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
            const request = () => transaction.request();
            const source = sourcePeriod === null ? null : (await request().input('origin', sql.Char(7), sourcePeriod).query(`
                SELECT rules.sourceJson, rules.settingsJson FROM dbo.finance_month AS month
                LEFT JOIN dbo.finance_month_rules AS rules ON rules.period = month.period
                WHERE month.period = @origin
            `)).recordset[0];
            if (sourcePeriod !== null && !source) {
                await transaction.rollback();
                return res.status(404).json({ message: 'A competência de origem não existe.' });
            }
            await request().input('period', sql.Char(7), period)
                .query('INSERT INTO dbo.finance_month (period, bankBalance, adjustment) VALUES (@period, 0, 0)');
            if (source) {
                const { recordset: originals } = await request().input('origin', sql.Char(7), sourcePeriod).query(`
                    SELECT id, direction, sourceRow, sourceDirection, CONVERT(char(10), entryDate, 23) AS entryDate
                    FROM dbo.finance_entry WHERE period = @origin AND deletedAt IS NULL ORDER BY id
                `);
                const planning = cloneMonthPlanning(JSON.parse(source.sourceJson ?? '{}') ?? {},
                    JSON.parse(source.settingsJson ?? '{}'), originals);
                const newIds = new Map();
                for (const original of originals) {
                    const entryDate = original.id === planning.roleEntryIds.cardClosing
                        ? null : shiftEntryDate(original.entryDate, sourcePeriod, period);
                    const inserted = await request().input('period', sql.Char(7), period)
                        .input('id', sql.Int, original.id).input('entryDate', sql.Date, entryDate).query(`
                            INSERT INTO dbo.finance_entry (period, direction, accountCode, entryDate, description, planned,
                                includedInCard, installmentCurrent, installmentTotal)
                            OUTPUT inserted.id
                            SELECT @period, direction, accountCode, @entryDate, description, planned,
                                includedInCard, installmentCurrent, installmentTotal
                            FROM dbo.finance_entry WHERE id = @id
                        `);
                    newIds.set(original.id, inserted.recordset[0].id);
                }
                const roleEntryIds = Object.fromEntries(Object.entries(planning.roleEntryIds)
                    .map(([role, id]) => [role, newIds.get(id)]));
                const investmentEntryIds = planning.investmentEntryIds.map((id) => newIds.get(id));
                await request().input('period', sql.Char(7), period)
                    .input('source', sql.NVarChar(sql.MAX), JSON.stringify({ roleEntryIds, investmentEntryIds }))
                    .input('settings', sql.NVarChar(sql.MAX), JSON.stringify(planning.settings))
                    .query(`INSERT INTO dbo.finance_month_rules (period, sourceJson, settingsJson)
                        VALUES (@period, @source, @settings)`);
            }
            await transaction.commit();
            return res.status(201).json({ period });
        } catch (error) {
            await transaction?.rollback().catch(() => {});
            if ([2601, 2627].includes(error.number)) {
                return res.status(409).json({ message: 'Essa competência já existe.' });
            }
            if (error instanceof RangeError) return res.status(400).json({ message: error.message });
            return next(error);
        }
    });

    router.put('/months/:period/rules', async (req, res, next) => {
        if (!req.is('application/json')) return res.status(415).json({ message: 'Envie os dados em JSON.' });
        const { period } = req.params;
        const fields = req.body;
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period) || !fields || typeof fields !== 'object' ||
            Array.isArray(fields) || Object.keys(fields).length !== monthlyFields.length ||
            Object.entries(fields).some(([key, value]) => !monthlyFields.includes(key) || !money(value))) {
            return res.status(400).json({ message: 'Confira os parâmetros da competência.' });
        }
        const settings = Object.fromEntries(Object.entries(fields).map(([key, value]) =>
            [key, value === null ? null : Number(value)]));
        try {
            const db = await pool();
            const { recordset } = await db.request().query(
                "SELECT OBJECT_ID('dbo.finance_month_rules', 'U') AS rulesTable");
            if (!recordset[0].rulesTable) return res.status(409).json({ message: 'A estrutura de parâmetros ainda não foi instalada.' });
            const result = await db.request().input('period', sql.Char(7), period)
                .input('settings', sql.NVarChar(sql.MAX), JSON.stringify(settings)).query(`
                    MERGE dbo.finance_month_rules WITH (HOLDLOCK) AS target
                    USING (SELECT period FROM dbo.finance_month WHERE period = @period) AS source
                    ON target.period = source.period
                    WHEN MATCHED THEN UPDATE SET settingsJson = @settings
                    WHEN NOT MATCHED THEN INSERT (period, settingsJson) VALUES (source.period, @settings);
                `);
            if (!result.rowsAffected[0]) return res.status(404).json({ message: 'Competência não encontrada.' });
            return res.json({ period });
        } catch (error) {
            next(error);
        }
    });

    async function save(req, res) {
        if (!req.is('application/json')) return res.status(415).json({ message: 'Envie os dados em JSON.' });
        const { period, direction, accountCode, entryDate, planned, actual, includedInCard, revision } = req.body ?? {};
        const { installmentCurrent = null, installmentTotal = null } = req.body ?? {};
        const updateInstallments = Object.hasOwn(req.body ?? {}, 'installmentCurrent') || Object.hasOwn(req.body ?? {}, 'installmentTotal');
        const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
        const id = req.params.id === undefined ? null : Number(req.params.id);
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period) || !['credit', 'debit'].includes(direction) ||
            !description || description.length > 200 || !date(entryDate) || !money(planned) || !money(actual) ||
            (id === null && planned === null && actual === null) || typeof includedInCard !== 'boolean' ||
            (direction === 'credit' && includedInCard) ||
            (accountCode !== null && !/^[A-Z0-9]{1,12}$/.test(accountCode)) ||
            (id !== null && (!Number.isInteger(id) || id < 1 || id > 2147483647 || !/^[0-9A-F]{16}$/i.test(revision)))) {
            return res.status(400).json({ message: 'Confira a data, a conta e os valores do lançamento.' });
        }
        if ((installmentCurrent !== null || installmentTotal !== null) && !validInstallments(installmentCurrent, installmentTotal)) {
            return res.status(400).json({ message: 'Informe a parcela atual e o total, com a parcela atual entre 1 e o total.' });
        }

        const db = await pool();
        const request = db.request()
            .input('period', sql.Char(7), period)
            .input('direction', sql.VarChar(7), direction)
            .input('accountCode', sql.VarChar(12), accountCode)
            .input('entryDate', sql.Date, entryDate)
            .input('description', sql.NVarChar(200), description)
            .input('planned', sql.Decimal(18, 6), planned)
            .input('actual', sql.Decimal(18, 6), actual)
            .input('includedInCard', sql.Bit, includedInCard)
            .input('installmentCurrent', sql.Int, installmentCurrent)
            .input('installmentTotal', sql.Int, installmentTotal);
        const output = 'OUTPUT inserted.id';
        const result = id === null
            ? await request.query(`
                INSERT INTO dbo.finance_entry (period, direction, accountCode, entryDate, description, planned, actual,
                    includedInCard, installmentCurrent, installmentTotal)
                ${output} VALUES (@period, @direction, @accountCode, @entryDate, @description, @planned, @actual,
                    @includedInCard, @installmentCurrent, @installmentTotal)`)
            : await request.input('id', sql.Int, id).input('revision', sql.VarChar(16), revision)
                .input('updateInstallments', sql.Bit, updateInstallments).query(`
                UPDATE dbo.finance_entry SET direction = @direction, accountCode = @accountCode, entryDate = @entryDate,
                    description = @description, planned = @planned, actual = @actual, includedInCard = @includedInCard,
                    installmentCurrent = CASE WHEN @updateInstallments = 1 THEN @installmentCurrent ELSE installmentCurrent END,
                    installmentTotal = CASE WHEN @updateInstallments = 1 THEN @installmentTotal ELSE installmentTotal END
                ${output} WHERE id = @id AND period = @period AND deletedAt IS NULL AND revision = CONVERT(binary(8), @revision, 2)`);
        if (!result.recordset.length) return res.status(409).json({ message: 'O lançamento mudou. Recarregue a tela para editar a versão atual.' });
        res.status(id === null ? 201 : 200).json(result.recordset[0]);
    }

    const handleSave = (req, res, next) => save(req, res).catch(next);
    router.post('/entries', handleSave);
    router.put('/entries/:id', handleSave);
    router.delete('/entries/:id', async (req, res, next) => {
        if (!req.is('application/json')) return res.status(415).json({ message: 'Envie os dados em JSON.' });
        const id = Number(req.params.id);
        const { period, revision } = req.body ?? {};
        if (!/^\d+$/.test(req.params.id) || !Number.isInteger(id) || id < 1 || id > 2147483647 ||
            typeof period !== 'string' || !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(period) ||
            typeof revision !== 'string' || !/^[0-9A-F]{16}$/i.test(revision)) {
            return res.status(400).json({ message: 'Confira o lançamento e a competência antes de excluir.' });
        }
        try {
            const db = await pool();
            const result = await db.request().input('id', sql.Int, id).input('period', sql.Char(7), period)
                .input('revision', sql.VarChar(16), revision).query(`
                    UPDATE dbo.finance_entry SET deletedAt = SYSUTCDATETIME()
                    OUTPUT inserted.id
                    WHERE id = @id AND period = @period AND deletedAt IS NULL
                        AND revision = CONVERT(binary(8), @revision, 2)
                `);
            if (!result.recordset.length) {
                return res.status(409).json({ message: 'O lançamento mudou ou já foi excluído. Recarregue a tela.' });
            }
            return res.json(result.recordset[0]);
        } catch (error) {
            return next(error);
        }
    });
    router.use((error, _req, res, next) => {
        if (res.headersSent) return next(error);
        if (error.number === 547) return res.status(400).json({ message: 'Competência ou conta incompatível com o lançamento.' });
        if (error.status === 400) return res.status(400).json({ message: 'JSON inválido.' });
        console.error('Controle financeiro:', error.message);
        res.status(503).json({ message: 'Não foi possível acessar o banco financeiro local.' });
    });
    return router;
}
