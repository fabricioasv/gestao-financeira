import { expect, test } from '@playwright/test';
import { calculateMonths } from '../finance/monthRules.js';
import { describeInstallments } from '../finance/installments.js';
import { applyCardCategories, cardCategoryList, cardMerchantKey } from '../finance/cardsWorkbook.js';

test('navega, cadastra contas e usa o catálogo em Gestão', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const sheets = new Set();
    await page.route('**/api/sheets/*', (route) => {
        sheets.add(new URL(route.request().url()).pathname);
        return route.fulfill({ json: [] });
    });
    const accounts = ['DES01', 'DES02'].map((code) => ({
        code, name: code === 'DES01' ? 'Despesas gerais' : 'Conta legada de despesas',
        accountGroup: code === 'DES01' ? 'Despesas' : 'Casa', active: code === 'DES01',
    }));
    let failNextEdit = true;
    const months = ['2026-11', '2026-10'].map((period, index) => ({
        period, bankBalance: index === 0 ? 100 : 0, adjustment: 0,
    }));
    const entries = Array.from({ length: 43 }, (_, index) => ({
        id: index + 1, period: '2026-11', direction: index % 2 === 0 ? 'credit' : 'debit',
        accountCode: null, entryDate: '2026-11-01', description: `Lançamento importado ${index + 1}`,
        planned: 10, actual: null, includedInCard: false, revision: '0000000000000001',
    }));
    const longDescription = 'Descrição extensa para conferir a quebra de linha na tabela de lançamentos';
    Object.assign(entries[0], { description: longDescription, planned: 1234567890.12, actual: 1234567890.12 });
    entries[2].entryDate = null;
    Object.assign(entries[1], { accountCode: 'DES01', description: 'Débito recente', entryDate: '2026-11-20' });
    Object.assign(entries[3], { accountCode: 'DES01', description: 'Débito anterior', entryDate: '2026-11-05' });
    Object.assign(entries[5], { accountCode: 'DES01', description: 'Débito do mesmo dia', entryDate: '2026-11-05' });
    entries[6].description = 'Geladeira Pai. (2/10)';
    Object.assign(entries[7], { accountCode: 'DES02', description: 'Conta homônima' });
    entries.push({ ...entries[1], id: 44, period: '2026-10', entryDate: null,
        description: 'Fatura de outubro', includedInCard: true });
    await page.route(/\/api\/finance(?:\/|$)/, async (route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (path === '/api/finance' && request.method() === 'GET') {
            return route.fulfill({ json: { accounts, months, entries } });
        }
        if (path === '/api/finance/cards/btg') {
            return route.fulfill({ json: { periods: [], entries: [], classifications: [], summaries: [] } });
        }
        const payload = request.postDataJSON();
        if (path === '/api/finance/accounts' && request.method() === 'POST') {
            const account = { ...payload, active: true };
            accounts.push(account);
            return route.fulfill({ status: 201, json: account });
        }
        if (path === '/api/finance/entries' && request.method() === 'POST') {
            const id = entries.length + 1;
            entries.push({ ...payload, id, planned: Number(payload.planned), revision: '0000000000000001' });
            return route.fulfill({ status: 201, json: { id } });
        }
        if (path === '/api/finance/entries/45' && request.method() === 'PUT') {
            expect(payload.revision).toBe('0000000000000001');
            if (failNextEdit) {
                failNextEdit = false;
                return route.fulfill({ status: 409, json: { message: 'Não foi possível salvar a edição.' } });
            }
            entries[44] = { ...entries[44], ...payload, planned: Number(payload.planned) };
            return route.fulfill({ json: { id: 45 } });
        }
        if (path.startsWith('/api/finance/entries/') && request.method() === 'DELETE') {
            const id = Number(path.split('/').at(-1));
            const index = entries.findIndex((item) => item.id === id);
            expect(payload).toEqual({ period: '2026-10', revision: '0000000000000001' });
            expect(entries[index].description).toBe('Movimento debit');
            entries.splice(index, 1);
            return route.fulfill({ json: { id } });
        }
        return route.abort();
    });

    await page.goto('/');
    const header = page.getByRole('banner');
    const menu = header.getByRole('navigation', { name: 'Seções da carteira' });
    const main = page.getByRole('main');
    const menuLabels = ['Resumo', 'Gestão', 'Cartões', 'Posições', 'Proventos', 'Patrimônio', 'Rentabilidade',
        'Lançamentos', 'Configuração', 'Pendências'];
    await expect(header.getByRole('heading', { name: 'Gestão Financeira' })).toBeVisible();
    await expect(menu.getByRole('button')).toHaveText(menuLabels);
    await expect(menu.getByRole('button', { name: 'Resumo' })).toHaveAttribute('aria-current', 'page');
    await expect.poll(() => sheets.has('/api/sheets/consolidado') && sheets.has('/api/sheets/proventos')).toBe(true);
    await expect(page.getByText('Dados carregados da API.', { exact: false })).toBeVisible();
    const menuStyles = await menu.getByRole('button').evaluateAll((buttons) => buttons.map((button) => ({
        top: button.getBoundingClientRect().top, weight: Number(getComputedStyle(button).fontWeight),
    })));
    expect(new Set(menuStyles.map(({ top }) => top)).size).toBe(1);
    expect(menuStyles.every(({ weight }) => weight >= 400 && weight <= 500)).toBe(true);
    await expect(page.locator('.wallet-hero, .wallet-total, .metric-card')).toHaveCount(0);

    for (const width of [1920, 1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        for (const label of menuLabels) {
            await menu.getByRole('button', { name: label, exact: true }).click();
            await expect(menu.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
            if (label === 'Gestão') {
                await expect(main.getByRole('combobox', { name: 'Competência' })).toBeVisible();
                await expect(main.getByRole('heading', { name: 'Gestão', exact: true })).toHaveCount(0);
                await expect(main.getByRole('region', { name: 'Débitos', exact: true }).getByRole('columnheader'))
                    .toHaveText(['Conta', 'Conta Desc.', 'Data', 'Desc.', 'Previsto', 'Realizado', 'Ações']);
                await expect(main.getByRole('row').filter({ hasText: 'Conta homônima' }).getByRole('cell').nth(1))
                    .toHaveText('Conta legada de despesas');
            }
            const gap = await main.evaluate((content) => {
                window.scrollTo(0, 0);
                const first = content.firstElementChild;
                const block = first.matches('.finance-view') || content.dataset.section === 'lancamentos'
                    ? first.firstElementChild : first;
                const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
                return block.getBoundingClientRect().top - headerBottom;
            });
            expect(gap, `${label} a ${width} px`).toBeGreaterThanOrEqual(0);
            expect(gap, `${label} a ${width} px`).toBeLessThanOrEqual(12);
            const margin = width === 390 ? 10 : 16;
            for (const container of [header.locator('.site-header-inner'), main, main.locator(':scope > :first-child')]) {
                const box = await container.boundingBox();
                expect(Math.abs(box.x - margin)).toBeLessThanOrEqual(1);
                expect(Math.abs(box.x + box.width - (width - margin))).toBeLessThanOrEqual(1);
            }
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await menu.getByRole('button', { name: 'Gestão' }).click();
    await expect(main.locator('.finance-entry-table tbody tr')).toHaveCount(43);
    await expect(main.locator('.metric-card')).toHaveCount(0);
    const credits = main.getByRole('region', { name: 'Créditos', exact: true });
    const debits = main.getByRole('region', { name: 'Débitos', exact: true });
    const credit = await credits.boundingBox();
    const debit = await debits.boundingBox();
    expect(credit.y).toBe(debit.y);
    expect(credit.x + credit.width).toBeLessThan(debit.x);
    expect(credit.x).toBe(16);
    expect(debit.x + debit.width).toBe(1424);
    for (const panel of [credits, debits]) {
        await expect(panel.getByRole('columnheader')).toHaveText(['Conta', 'Conta Desc.', 'Data', 'Desc.', 'Previsto', 'Realizado', 'Ações']);
        await expect(panel.getByRole('row').nth(1).getByRole('cell').first()).toHaveCSS('font-size', '12px');
        await expect(panel.getByRole('columnheader', { name: 'Realizado' })).toHaveCSS('text-align', 'right');
    }
    const gaps = await main.locator('.finance-management').evaluate((view) => {
        const blocks = [...view.children].map((block) => block.getBoundingClientRect());
        return blocks.slice(1).map((block, index) => block.top - blocks[index].bottom);
    });
    expect(gaps).toHaveLength(2);
    for (const gap of gaps) expect(gap).toBeLessThanOrEqual(8);
    const unclassified = credits.getByRole('row').nth(1);
    await expect(unclassified.getByRole('cell', { name: '01/11/2026', exact: true })).toBeVisible();
    await expect(unclassified.locator('time')).toHaveAttribute('datetime', '2026-11-01');
    await expect(credits.getByRole('cell', { name: 'Sem data' })).toHaveText('—');
    await expect(unclassified.getByRole('cell', { name: 'A classificar' })).toHaveText('—');
    await expect(unclassified.getByRole('cell').nth(1)).toHaveText('—');
    await expect(unclassified.getByRole('button')).toHaveCount(3);
    await expect(unclassified).not.toHaveClass(/finance-entry-incomplete/);
    await expect(credits.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Sem data', exact: true }) }))
        .toHaveClass(/finance-entry-incomplete/);
    const pendingDebit = debits.getByRole('row').filter({ hasText: 'Débito recente' });
    await expect(pendingDebit).toHaveClass(/finance-entry-incomplete/);
    await expect(pendingDebit.getByRole('cell').first()).toHaveCSS('background-color', 'rgb(255, 241, 240)');
    const check = pendingDebit.getByRole('button', { name: 'Marcar como realizado: Débito recente' });
    const pencil = pendingDebit.getByRole('button', { name: 'Editar Débito recente' });
    expect((await check.boundingBox()).x).toBeLessThan((await pencil.boundingBox()).x);
    const today = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
    await check.click();
    const checkDialog = main.getByRole('dialog', { name: 'Editar lançamento' });
    await expect(checkDialog.getByLabel('Data', { exact: true })).toHaveValue(today);
    await expect(checkDialog.getByLabel('Previsto (R$)')).toHaveValue('10');
    await expect(checkDialog.getByLabel('Realizado (R$)')).toHaveValue('10');
    await checkDialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(check).toBeFocused();
    const editDescription = unclassified.getByRole('button', { name: `Editar ${longDescription}` });
    const descriptionCell = unclassified.locator('.finance-description');
    await expect(descriptionCell).toHaveText(longDescription);
    await descriptionCell.click();
    await expect(main.getByRole('dialog', { name: 'Editar lançamento' })).toHaveCount(0);
    await editDescription.press('Enter');
    const editor = main.getByRole('dialog', { name: 'Editar lançamento' });
    await expect(editor.getByLabel('Data', { exact: true })).toHaveValue('2026-11-01');
    await editor.getByLabel('Descrição').fill('Alteração cancelada');
    await editor.getByRole('button', { name: 'Cancelar' }).click();
    await expect(editDescription).toBeFocused();
    await expect(descriptionCell).toHaveText(longDescription);
    const legacy = credits.getByRole('button', { name: 'Editar Geladeira Pai. (2/10)' });
    await expect(credits.getByRole('row').filter({ has: page.getByRole('button', { name: 'Editar Geladeira Pai. (2/10)' }) }))
        .toContainText('2/10 · 8 restantes');
    await legacy.click();
    await expect(editor.getByLabel('Descrição')).toHaveValue('Geladeira Pai. (2/10)');
    await expect(editor.getByLabel('Parcela atual')).toHaveValue('2');
    await expect(editor.getByLabel('Total de parcelas')).toHaveValue('10');
    await page.keyboard.press('Escape');

    const accountTrigger = debits.getByRole('row').filter({ hasText: 'Débito recente' })
        .getByRole('button', { name: 'DES01', exact: true });
    await expect(accountTrigger).toHaveText('DES01');
    await accountTrigger.click();
    const history = page.getByRole('dialog', { name: 'DES01 · Despesas gerais' });
    await expect(history.getByRole('row').nth(1)).toContainText('Débito recente');
    await expect(history.getByRole('row').nth(2)).toContainText('Débito do mesmo dia');
    await expect(history.getByRole('row').nth(3)).toContainText('Débito anterior');
    await expect(history.getByRole('row').nth(4)).toContainText('10/2026');
    await expect(history.getByRole('row').nth(4)).toContainText('Fatura de outubro');
    await expect(history.getByRole('row').nth(4)).toContainText('Incluído na fatura');
    await expect(history.getByRole('row')).toHaveCount(5);
    await expect(history.getByRole('button')).toHaveCount(1);
    const closeHistory = history.getByRole('button', { name: 'Fechar' });
    await expect(closeHistory).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(history.locator('[tabindex="0"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(closeHistory).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(history).toHaveCount(0);
    await expect(accountTrigger).toBeFocused();
    await expect(page.getByRole('combobox', { name: 'Competência' })).toHaveValue('2026-11');
    const competence = page.getByRole('combobox', { name: 'Competência' });
    await competence.selectOption('2026-10');
    await expect(credits.getByRole('cell', { name: 'Nenhum lançamento nesta competência.' })).toHaveAttribute('colspan', '7');
    await competence.selectOption('2026-11');
    await expect(main.locator('.finance-entry-table tbody tr')).toHaveCount(43);

    for (const width of [768, 640]) {
        await page.setViewportSize({ width, height: 900 });
        const narrowCredit = await credits.boundingBox();
        const narrowDebit = await debits.boundingBox();
        expect(narrowCredit.y).toBe(narrowDebit.y);
        expect(narrowCredit.x + narrowCredit.width).toBeLessThan(narrowDebit.x);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileCredit = await credits.boundingBox();
    const mobileDebit = await debits.boundingBox();
    expect(mobileCredit.x).toBe(mobileDebit.x);
    expect(mobileCredit.y).toBeLessThan(mobileDebit.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const scroll = await credits.locator('.finance-entry-table').evaluate((table) => {
        table.scrollLeft = table.scrollWidth;
        return table.scrollLeft;
    });
    expect(scroll).toBeGreaterThan(0);
    const totals = page.getByRole('group', { name: 'Totalizadores da competência' });
    for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        const cardTops = await totals.locator('.finance-total-card').evaluateAll((cards) =>
            cards.map((card) => card.getBoundingClientRect().top));
        expect(cardTops).toHaveLength(5);
        expect(new Set(cardTops).size).toBe(1);
        await expect(totals.locator('.finance-total-card').first()).toContainText('100,00');
        const selector = await competence.boundingBox();
        const cards = await totals.boundingBox();
        expect(selector.x + selector.width).toBeLessThan(cards.x);
        expect(selector.y).toBeLessThan(cards.y + cards.height);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await menu.getByRole('button', { name: 'Resumo' }).focus();
    for (const label of menuLabels.slice(1)) {
        await page.keyboard.press('Tab');
        await expect(menu.getByRole('button', { name: label, exact: true })).toBeFocused();
    }
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(main.getByRole('heading', { name: 'Configuração' })).toBeVisible();
    await expect(menu.getByRole('button', { name: 'Contábil' })).toHaveCount(0);
    const accountingTrigger = main.getByRole('button', { name: 'Contábil' });
    await accountingTrigger.click();
    const accounting = page.getByRole('dialog', { name: 'Contábil' });
    await expect(accounting.getByRole('cell', { name: 'DES01' })).toBeVisible();
    await accounting.getByLabel('Código').fill('E2E01');
    await accounting.getByLabel('Nome', { exact: true }).fill('Receitas diversas');
    await accounting.getByLabel('Grupo').fill('Receitas');
    await expect(accounting.getByRole('columnheader')).toHaveText(['Código', 'Nome', 'Grupo']);
    const register = accounting.getByRole('button', { name: 'Cadastrar conta' });
    await expect(register).toHaveCSS('font-weight', '500');
    await register.click();
    await expect(accounting.getByRole('status')).toHaveText('Conta cadastrada.');
    await accounting.getByRole('button', { name: 'Fechar' }).click();
    await expect(accountingTrigger).toBeFocused();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await menu.getByRole('button', { name: 'Configuração' }).click();
    await accountingTrigger.click();
    await expect(accounting.getByRole('cell', { name: 'Receitas diversas' })).toBeVisible();
    await page.keyboard.press('Escape');

    await menu.getByRole('button', { name: 'Gestão' }).click();
    const newEntry = page.getByRole('button', { name: 'Novo lançamento' });
    await newEntry.click();
    const creator = page.getByRole('dialog', { name: 'Novo lançamento' });
    await expect(creator.getByLabel('Descrição')).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(newEntry).toBeFocused();
    await newEntry.click();
    const selector = page.getByRole('combobox', { name: 'Conta contábil' });
    const direction = page.getByRole('combobox', { name: 'Tipo', exact: true });
    await direction.selectOption('debit');
    await selector.selectOption('E2E01');
    await direction.selectOption('credit');
    await expect(selector).toHaveValue('E2E01');
    await creator.getByLabel('Descrição').fill('Novo crédito');
    await creator.getByLabel('Previsto (R$)').fill('25');
    await creator.getByLabel('Parcela atual').fill('2');
    await creator.getByLabel('Total de parcelas').fill('10');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await page.getByRole('button', { name: 'Editar Novo crédito' }).click();
    await expect(selector).toHaveValue('E2E01');
    await expect(editor.getByLabel('Parcela atual')).toHaveValue('2');
    await expect(editor.getByLabel('Total de parcelas')).toHaveValue('10');
    await editor.getByLabel('Descrição').fill('Crédito editado');
    await editor.getByLabel('Parcela atual').fill('3');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(editor.getByRole('alert')).toHaveText('Não foi possível salvar a edição.');
    await expect(editor.getByLabel('Descrição')).toHaveValue('Crédito editado');
    await editor.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Editar Crédito editado' })).toBeVisible();
    await expect(credits.getByRole('row').filter({ hasText: 'Crédito editado' })).toContainText('3/10 · 7 restantes');
    await page.getByRole('button', { name: 'Editar Crédito editado' }).click();
    await expect(editor.getByLabel('Parcela atual')).toHaveValue('3');
    await expect(editor.getByLabel('Total de parcelas')).toHaveValue('10');
    await page.keyboard.press('Escape');
    await expect(credits.getByRole('row').filter({ hasText: 'Crédito editado' })).toContainText('R$ 25,00');
    await newEntry.click();
    await direction.selectOption('debit');
    await selector.selectOption('E2E01');
    await creator.getByLabel('Descrição').fill('Débito da mesma conta');
    await creator.getByLabel('Previsto (R$)').fill('30');
    await creator.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(debits.getByRole('row').filter({ hasText: 'Débito da mesma conta' })).toContainText('-R$ 30,00');
    await page.getByRole('button', { name: 'Visão contábil' }).click();
    await expect(page.getByRole('cell', { name: 'E2E01 · Receitas diversas' })).toHaveCount(2);

    await page.getByRole('button', { name: 'Lançamentos', exact: true }).last().click();
    await competence.selectOption('2026-10');
    for (const [kind, amount] of [['credit', '100'], ['debit', '30']]) {
        await newEntry.click();
        await direction.selectOption(kind);
        await selector.selectOption('E2E01');
        await creator.getByLabel('Descrição').fill(`Movimento ${kind}`);
        await creator.getByLabel('Previsto (R$)').fill(amount);
        await creator.getByRole('button', { name: 'Salvar', exact: true }).click();
        await expect(creator).toHaveCount(0);
    }
    await expect(debits.getByText('Fatura de outubro')).toBeVisible();
    await expect(totals.locator('.finance-total-card').filter({ hasText: 'Total disponível no mês' })).toContainText('70,00');
    const trash = debits.getByRole('button', { name: 'Excluir Movimento debit' });
    const confirm = page.getByRole('alertdialog', { name: 'Excluir lançamento' });
    await trash.click();
    await expect(confirm).toContainText('10/2026');
    await expect(confirm.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trash).toBeFocused();
    await trash.click();
    await confirm.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(trash).toHaveCount(0);
    await expect(totals.locator('.finance-total-card').filter({ hasText: 'Total disponível no mês' })).toContainText('100,00');
    await expect(competence).toBeFocused();
});

test('lista as pendências contábeis de todas as competências', async ({ page }) => {
    const newest = '2026-11';
    const oldest = '2026-10';
    const months = [{ period: newest, rules: { previousBalanceEntryId: 8, overrides: { 3: { planned: 30 } } } }, { period: oldest }];
    const accounts = [{ code: 'ATIVA', name: 'Conta ativa', accountGroup: 'Grupo', active: true },
        { code: 'LEGADA', name: 'Conta antiga', accountGroup: 'Grupo', active: false }];
    let entries = [
        { id: 1, period: oldest, entryDate: '2026-10-31', description: 'Crédito antigo', direction: 'credit', planned: 10 },
        { id: 2, period: newest, entryDate: null, description: 'Sem data', direction: 'credit', actual: 15 },
        { id: 3, period: newest, entryDate: '2026-10-15', description: 'Débito da fatura', direction: 'debit',
            planned: 20, actual: 10, includedInCard: true },
        { id: 4, period: newest, entryDate: '2026-10-15', description: 'Crédito mais novo', direction: 'credit', planned: 20 },
        { id: 5, period: newest, accountCode: 'ATIVA', description: 'Com conta ativa', direction: 'credit' },
        { id: 6, period: newest, accountCode: 'LEGADA', description: 'Com conta legada', direction: 'debit' },
        { id: 7, period: newest, description: 'Mês Ant.', direction: 'credit' },
        { id: 8, period: newest, description: 'Saldo renomeado', direction: 'credit' },
    ].map((entry) => ({ accountCode: null, planned: null, actual: null, ...entry }));
    let state = 'filled';
    await page.route('**/api/sheets/*', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/finance', (route) => state === 'error'
        ? route.fulfill({ status: 503, json: { message: 'Banco indisponível.' } })
        : route.fulfill({ json: { months, accounts, entries: state === 'filled' ? entries : entries.filter((entry) => entry.accountCode) } }));
    let attempts = 0;
    await page.route('**/api/finance/entries/1', (route) => {
        const payload = route.request().postDataJSON();
        expect(route.request().method()).toBe('PUT');
        expect(payload.period).toBe(oldest);
        expect(payload.accountCode).toBe('ATIVA');
        if (++attempts === 1) return route.fulfill({ status: 409, json: { message: 'Conflito ao salvar.' } });
        entries.find(({ id }) => id === 1).accountCode = payload.accountCode;
        return route.fulfill({ json: { id: 1 } });
    });
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Seções da carteira' });
    const pending = nav.getByRole('button', { name: 'Pendências' });
    const summary = nav.getByRole('button', { name: 'Resumo' });
    const labels = await nav.getByRole('button').allTextContents();
    expect(labels.slice(-2)).toEqual(['Configuração', 'Pendências']);
    await pending.click();
    await expect(pending).toHaveAttribute('aria-current', 'page');
    const table = page.getByRole('table', { name: 'Lançamentos sem conta contábil' });
    await expect(table.getByRole('columnheader')).toHaveText(['Competência', 'Tipo', 'Data', 'Descrição', 'Previsto', 'Realizado', 'Ações']);
    const rows = await table.locator('tbody tr').evaluateAll((items) =>
        items.map((row) => [...row.cells].slice(0, -1).map((cell) => cell.textContent)));
    expect(rows).toEqual([
        ['11/2026', 'Crédito', '15/10/2026', 'Crédito mais novo', 'R$ 20,00', '—'],
        ['11/2026', 'Débito', '15/10/2026', 'Débito da fatura', '-R$ 30,00', '-R$ 10,00'],
        ['11/2026', 'Crédito', '—', 'Sem data', '—', 'R$ 15,00'],
        ['10/2026', 'Crédito', '31/10/2026', 'Crédito antigo', 'R$ 10,00', '—'],
    ]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const scroll = await page.getByRole('group', { name: 'Lançamentos sem conta contábil' }).evaluate((panel) => {
        panel.scrollLeft = panel.scrollWidth;
        return panel.scrollLeft;
    });
    expect(scroll).toBeGreaterThan(0);
    const calculated = table.getByRole('button', { name: 'Editar Débito da fatura' });
    await calculated.click();
    const editor = page.getByRole('dialog', { name: 'Editar lançamento' });
    await expect(editor.getByLabel('Previsto (R$)')).toBeDisabled();
    await editor.getByRole('button', { name: 'Cancelar' }).click();
    await expect(calculated).toBeFocused();
    const oldCredit = table.getByRole('button', { name: 'Editar Crédito antigo' });
    await oldCredit.click();
    await editor.getByLabel('Conta contábil').selectOption('ATIVA');
    const save = editor.getByRole('button', { name: 'Salvar', exact: true });
    await save.click();
    await expect(editor.getByRole('alert')).toHaveText('Conflito ao salvar.');
    await expect(editor.getByLabel('Conta contábil')).toHaveValue('ATIVA');
    await save.click();
    await expect(editor).toHaveCount(0);
    await expect(oldCredit).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('status')).toHaveText('Lançamento salvo.');
    let deletions = 0;
    await page.route('**/api/finance/entries/2', (route) => {
        expect(route.request().method()).toBe('DELETE');
        expect(route.request().postDataJSON().period).toBe(newest);
        if (++deletions === 1) return route.fulfill({ status: 409, json: { message: 'Conflito ao excluir.' } });
        entries = entries.filter((entry) => entry.id !== 2);
        return route.fulfill({ json: { id: 2 } });
    });
    const trash = table.getByRole('button', { name: 'Excluir Sem data' });
    const confirmation = page.getByRole('alertdialog', { name: 'Excluir lançamento' });
    await trash.click();
    await confirmation.getByRole('button', { name: 'Cancelar' }).click();
    await expect(trash).toBeFocused();
    expect(deletions).toBe(0);
    await trash.click();
    await confirmation.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(confirmation.getByRole('alert')).toHaveText('Conflito ao excluir.');
    await expect(trash).toHaveCount(1);
    await confirmation.getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(trash).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Pendências' })).toBeFocused();
    await summary.click();
    state = 'empty';
    await pending.click();
    await expect(page.getByText('Nenhum lançamento sem conta contábil.')).toBeVisible();
    await summary.click();
    state = 'error';
    await pending.click();
    await expect(page.getByRole('main').getByRole('alert')).toHaveText('Banco indisponível.');
});

test('salva parâmetros por mês e reflete valores sem duplicar as linhas', async ({ page }) => {
    const period = '2026-11';
    const months = [
        {
            period, bankBalance: 100, adjustment: 0,
            source: {
                settings: { loadFactor: 10 },
                references: { cardPlan: 120, taxes: 25 },
                rows: { salary: 4, investment: 4, card: 17, cardClosing: 16, taxes: 19 },
                investmentRows: [4],
            },
        },
        { period: '2026-10', bankBalance: 25, adjustment: 0 },
    ];
    const entries = [
        [1, 'credit', 4, 'Salário', 1000, 800, null],
        [2, 'debit', 4, 'Investimento', 999, 0, null],
        [3, 'debit', 16, '[Banco] Exemplo', 80, null, null],
        [4, 'debit', 17, 'Meta cartão', 10, null, null],
        [5, 'debit', 19, 'Impostos', 25, null, '2026-11-23'],
        [6, 'credit', 6, 'Mês Anterior', 50, null, null],
    ].map(([id, direction, sourceRow, description, planned, actual, entryDate]) => ({
        id, period, direction, sourceDirection: direction, sourceRow, description, planned, actual, entryDate,
        includedInCard: id === 3, accountCode: null,
    }));
    await page.route('**/api/sheets/*', (route) => route.fulfill({ json: [] }));
    await page.route(/\/api\/finance(?:\/|$)/, async (route) => {
        const request = route.request();
        if (request.method() === 'GET') {
            const computed = calculateMonths(months, entries, '2026-11-30');
            return route.fulfill({ json: { entries, accounts: [], months: months.map((month) => ({
                ...month, rulesEditable: true, rules: computed.get(month.period),
            })) } });
        }
        if (request.method() === 'PUT' && new URL(request.url()).pathname === `/api/finance/months/${period}/rules`) {
            months[0].settings = Object.fromEntries(Object.entries(request.postDataJSON()).map(([key, value]) =>
                [key, value === null ? null : Number(value)]));
            return route.fulfill({ json: { period } });
        }
        return route.abort();
    });
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Seções da carteira' }).getByRole('button', { name: 'Gestão' }).click();
    const main = page.getByRole('main');
    const row = (name) => main.getByRole('row').filter({ has: page.getByRole('button', { name: `Editar ${name}`, exact: true }) });
    await expect(row('Investimento')).toContainText('100,00');
    await expect(row('Meta cartão')).toContainText('40,00');
    await expect(main.locator('.finance-total-card').filter({ hasText: 'Data de fechamento' })).toContainText('23/11/2026');
    const available = main.locator('.finance-total-card').filter({ hasText: 'Total disponível no mês' });
    await expect(available).toContainText('160,00');
    await expect(main.locator('.finance-total-card').filter({ hasText: 'Disponível do mês anterior' })).toContainText('25,00');
    await expect(main.getByRole('button', { name: 'Editar Mês Anterior' })).toHaveCount(0);
    const parameters = main.getByRole('region', { name: 'Parâmetros mensais' });
    await expect(parameters.getByRole('button', { name: 'Salvar parâmetros' })).toBeVisible();
    await expect(parameters.locator('summary')).toHaveCount(0);
    await main.getByLabel('Load Factory Bypass (R$)', { exact: true }).fill('0');
    await main.getByLabel('Ajuste da meta do cartão (R$)').fill('10');
    await main.getByLabel('Impostos Bypass (R$)').fill('5');
    await main.getByLabel('Mês anterior (R$)', { exact: true }).fill('40');
    await main.getByRole('button', { name: 'Salvar parâmetros' }).click();
    await expect(main.getByRole('status').filter({ hasText: 'Parâmetros salvos.' })).toBeVisible();
    await expect(row('Investimento').getByRole('cell').nth(4)).toContainText('0,00');
    await expect(row('Meta cartão').getByRole('cell').nth(4)).toContainText('50,00');
    await expect(row('Impostos').getByRole('cell').nth(4)).toContainText('5,00');
    await expect(available).toContainText('285,00');
    await expect(main.locator('.finance-total-card').filter({ hasText: 'Disponível do mês anterior' })).toContainText('40,00');
    await expect(main.locator('.finance-total-card').filter({ hasText: 'Resgate Invest. pendente' })).toContainText('0,00');
    await expect(main.locator('.finance-entry-table tbody tr')).toHaveCount(5);
    const competence = main.getByRole('combobox', { name: 'Competência' });
    await competence.selectOption('2026-10');
    await expect(main.getByText('Load Factory sem referência completa.', { exact: false })).toBeVisible();
    await expect(main.getByText('Disponível do mês anterior', { exact: true })).toHaveCount(0);
    await competence.selectOption(period);
    await expect(main.getByLabel('Load Factory Bypass (R$)', { exact: true })).toHaveValue('0');
    const previous = main.getByLabel('Mês anterior (R$)', { exact: true });
    await expect(previous).toHaveValue('40');
    await previous.fill('');
    await main.getByRole('button', { name: 'Salvar parâmetros' }).click();
    await expect(available).toContainText('270,00');
});

test('consulta faturas do BTG, resumo de grupos e classificação', async ({ page }) => {
    const periods = ['2026-12', '2026-11', '2026-10'];
    const entries = [
        { row: 2, invoice: periods[0], purchaseDate: '2026-11-23', merchant: 'Geladeira Pai. (2/10)',
            amount: 150, card: 'Físico', formattedMerchant: 'Geladeira Pai.', group: 'Compras',
            specialGroup: '', bypass: false, installment: describeInstallments('Geladeira Pai. (2/10)') },
        { row: 3, invoice: periods[1], purchaseLabel: 'Outubro', merchant: 'Estorno',
            amount: -30, card: 'Virtual', formattedMerchant: 'Estorno', group: 'Compras', specialGroup: '', bypass: false },
    ];
    const chartPeriods = [periods[0], periods[2], periods[1]];
    const values = { [periods[0]]: 150, [periods[1]]: -30, [periods[2]]: 0 };
    const shares = { [periods[0]]: 1, [periods[1]]: 1, [periods[2]]: '-' };
    const summaries = [
        { kind: 'amount', periods: chartPeriods, rows: [{ row: 2, group: 'Compras', values },
            { row: 3, group: 'Total', values }] },
        { kind: 'share', periods: chartPeriods, rows: [{ row: 25, group: 'Compras', values: shares },
            { row: 26, group: 'Total', values: shares }] },
    ];
    const classifications = [{ merchant: 'Geladeira Pai.', group: 'Compras' }];
    await page.route('**/api/sheets/*', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/finance/cards/btg', (route) => route.fulfill({ json: { periods, entries, summaries, classifications } }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: 'Seções da carteira' });
    const labels = await menu.getByRole('button').allTextContents();
    expect(labels[labels.indexOf('Gestão') + 1]).toBe('Cartões');
    await menu.getByRole('button', { name: 'Cartões' }).click();
    await expect(page.getByRole('heading', { name: 'Cartões · BTG' })).toHaveCount(0);
    await expect(page.getByRole('combobox', { name: 'Fatura' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Gráfico de valores por grupo e mês de fatura' })).toBeVisible();
    await page.getByText('Dados da evolução mensal', { exact: true }).click();
    const evolution = page.getByRole('table', { name: 'Dados da evolução mensal' });
    const valuesInChart = () => evolution.locator('tbody tr').evaluateAll((rows) =>
        rows.map((row) => [...row.cells].map((cell) => cell.textContent)));
    const checkedSeries = [
        ['10/2026', 'Compras', 'R$ 0,00', '—'], ['10/2026', 'Total', 'R$ 0,00', '—'],
        ['11/2026', 'Compras', '-R$ 30,00', '100%'], ['11/2026', 'Total', '-R$ 30,00', '100%'],
        ['12/2026', 'Compras', 'R$ 150,00', '100%'], ['12/2026', 'Total', 'R$ 150,00', '100%'],
    ];
    expect(await valuesInChart()).toEqual(checkedSeries);
    const table = page.getByRole('table', { name: 'Lançamentos da fatura' });
    await expect(table.getByRole('row').nth(1)).toContainText('23/11/2026');
    await expect(table.getByRole('row').nth(1)).toContainText('Geladeira Pai.');
    await expect(table.getByRole('row').nth(1)).toContainText('R$ 150,00');
    await expect(table.getByRole('row').nth(1)).toContainText('2/10 · 8 restantes');
    const group = page.getByRole('table', { name: 'Resumo por grupo' });
    await expect(group.getByRole('row').nth(1)).toContainText('R$ 150,00');
    await page.getByRole('combobox', { name: 'Fatura' }).selectOption(periods[1]);
    await expect(table.getByRole('row').nth(1)).toContainText('Outubro');
    await expect(table.getByRole('row').nth(1)).toContainText('-R$ 30,00');
    await expect(group.getByRole('row').nth(1)).toContainText('-R$ 30,00');
    expect(await valuesInChart()).toEqual(checkedSeries);
    await page.getByText('Classificação por estabelecimento', { exact: true }).click();
    await expect(page.getByRole('table', { name: 'Classificação por estabelecimento' }).getByRole('row').nth(1))
        .toContainText('Geladeira Pai.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('cria uma competência zerada e clona a origem selecionada', async ({ page }) => {
    const months = [];
    const submissions = [];
    await page.route('**/api/sheets/*', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/finance', (route) => route.fulfill({ json: { months, accounts: [], entries: [] } }));
    await page.route('**/api/finance/months', async (route) => {
        const fields = route.request().postDataJSON();
        submissions.push(fields);
        months.unshift({ period: fields.period, bankBalance: 0, adjustment: 0, rulesEditable: true });
        return route.fulfill({ status: 201, json: { period: fields.period } });
    });
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Seções da carteira' }).getByRole('button', { name: 'Gestão' }).click();
    const trigger = page.getByRole('button', { name: 'Nova competência' });
    await expect(trigger).toHaveText('+');
    const selector = page.getByRole('combobox', { name: 'Competência', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Nova competência' });
    const mode = dialog.getByLabel('Tipo de criação');
    const origin = dialog.getByLabel('Competência de origem');
    const destination = dialog.getByLabel('Mês de destino');
    await expect(selector).toBeDisabled();
    await trigger.click();
    await expect(mode.locator('option')).toHaveText(['Zerada']);
    await expect(destination).toHaveValue(/^\d{4}-\d{2}$/);
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(trigger).toBeFocused();
    expect(submissions).toHaveLength(0);

    for (const period of ['2026-11', '2026-12']) {
        await trigger.click();
        await destination.fill(period);
        await dialog.getByRole('button', { name: 'Criar competência' }).click();
        await expect(selector).toHaveValue(period);
        await expect(page.getByRole('button', { name: 'Novo lançamento' })).toBeEnabled();
        await expect(page.getByRole('region', { name: 'Parâmetros mensais' })).toBeVisible();
    }
    await selector.selectOption('2026-11');
    await trigger.click();
    await mode.selectOption('clone');
    await expect(origin).toHaveValue('2026-12');
    await expect(destination).toHaveValue('2027-01');
    await origin.selectOption('2026-11');
    await dialog.getByRole('button', { name: 'Criar competência' }).click();
    await expect(selector).toHaveValue('2027-01');
    expect(submissions).toEqual([
        { period: '2026-11', sourcePeriod: null },
        { period: '2026-12', sourcePeriod: null },
        { period: '2027-01', sourcePeriod: '2026-11' },
    ]);
});

test('configura categorias de Cartões e as aplica à fatura e ao gráfico', async ({ page }) => {
    const invoice = '2026-12';
    const source = {
        periods: [invoice],
        classifications: [{ merchant: 'Loja Original', group: 'Compras' }],
        entries: [{ row: 2, invoice, merchant: 'Loja Original', formattedMerchant: 'Loja Original', group: 'Compras', amount: 100 }],
        summaries: ['amount', 'share'].map((kind) => ({
            kind, periods: [invoice], rows: ['Compras', 'Total'].map((group, row) =>
                ({ row, group, values: { [invoice]: kind === 'amount' ? 100 : 1 } })),
        })),
    };
    const preferences = new Map();
    await page.route('**/api/sheets/*', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/finance', (route) => route.fulfill({ json: { months: [], accounts: [], entries: [] } }));
    await page.route('**/api/finance/cards/btg', (route) =>
        route.fulfill({ json: applyCardCategories(source, [...preferences.values()]) }));
    await page.route('**/api/finance/cards/categories', (route) => {
        if (route.request().method() === 'GET') {
            return route.fulfill({ json: cardCategoryList(source.classifications, [...preferences.values()]) });
        }
        const input = route.request().postDataJSON();
        const row = { key: cardMerchantKey(input.merchant), ...input };
        preferences.set(row.key, row);
        return route.fulfill({ json: row });
    });
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Seções da carteira' });
    const config = navigation.getByRole('button', { name: 'Configuração' });
    await config.click();
    await expect(page.getByRole('button', { name: 'Contábil' })).toBeVisible();
    const trigger = page.getByRole('button', { name: 'Categoria Cartões' });
    await trigger.click();
    const dialogue = page.getByRole('dialog', { name: 'Categoria Cartões' });
    const classifications = dialogue.getByRole('table', { name: 'Classificações de Cartões' });
    await expect(classifications.getByRole('row').filter({ hasText: 'Loja Original' })).toContainText('Compras');
    await dialogue.getByLabel('Estabelecimento').fill('Livraria');
    await dialogue.getByLabel('Grupo').fill('Livros');
    const save = dialogue.getByRole('button', { name: 'Salvar classificação' });
    await save.click();
    await expect(classifications.getByRole('row').filter({ hasText: 'Livraria' })).toContainText('Livros');
    await dialogue.getByRole('button', { name: 'Editar Loja Original' }).click();
    await expect(dialogue.getByLabel('Estabelecimento')).toHaveValue('Loja Original');
    await dialogue.getByLabel('Grupo').fill('Casa');
    await save.click();
    await expect(classifications.getByRole('row').filter({ hasText: 'Loja Original' })).toContainText('Casa');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();

    await page.reload();
    await config.click();
    await trigger.click();
    await expect(classifications.getByRole('row').filter({ hasText: 'Loja Original' })).toContainText('Casa');
    await expect(classifications.getByRole('row').filter({ hasText: 'Livraria' })).toContainText('Livros');
    await page.keyboard.press('Escape');
    await navigation.getByRole('button', { name: 'Cartões' }).click();
    await expect(page.getByRole('table', { name: 'Lançamentos da fatura' }).getByRole('row')
        .filter({ hasText: 'Loja Original' })).toContainText('Casa');
    await expect(page.getByRole('table', { name: 'Resumo por grupo' }).getByRole('row')
        .filter({ hasText: 'Casa' })).toContainText('R$ 100,00');
    await page.getByText('Dados da evolução mensal', { exact: true }).click();
    await expect(page.getByRole('table', { name: 'Dados da evolução mensal' }).getByRole('row')
        .filter({ hasText: 'Casa' })).toContainText('100%');
});
