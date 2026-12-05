const civilDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});

export const monthlyFields = [
    'bankBalance', 'balanceAdjustment', 'loadFactor', 'loadBypass', 'cardAdjustment',
    'previousBypass', 'taxBypass', 'royaltyBypass', 'apartmentBypass',
];

function previousPeriod(period) {
    const [year, month] = period.split('-').map(Number);
    return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}

const sum = (entries, key) => entries.reduce((total, entry) => total + (entry[key] ?? 0), 0);
const comparable = (text) => text.trim().toLocaleLowerCase('pt-BR');

export function isPreviousBalanceEntry(entry, referenceId) {
    return entry.direction === 'credit' && (entry.id === referenceId ||
        /^mes\s+(?:ant\.?|anterior\.?)$/.test(comparable(entry.description).normalize('NFD').replace(/\p{M}/gu, '')));
}

export function shiftEntryDate(date, origin, destination) {
    if (!date) return null;
    const monthIndex = (period) => Number(period.slice(0, 4)) * 12 + Number(period.slice(5, 7)) - 1;
    const targetMonth = monthIndex(date) + monthIndex(destination) - monthIndex(origin);
    const year = Math.floor(targetMonth / 12);
    if (year < 1 || year > 9999) throw new RangeError('A data do lançamento ficaria fora do intervalo.');
    const month = targetMonth % 12 + 1;
    const end = new Date(0);
    end.setUTCFullYear(year, month, 0);
    return [year, month, Math.min(Number(date.slice(8, 10)), end.getUTCDate())]
        .map((part, i) => String(part).padStart(i === 0 ? 4 : 2, '0')).join('-');
}

function roleEntry(entries, source, role, direction) {
    if (source.roleEntryIds) {
        return entries.find((entry) => entry.id === source.roleEntryIds[role] && entry.direction === direction);
    }
    return entries.find((entry) => entry.sourceDirection === direction && entry.direction === direction &&
        entry.sourceRow === source.rows?.[role]);
}

function investmentEntries(entries, source) {
    if (!source.investmentEntryIds && !source.investmentRows) return null;
    return entries.filter((entry) => entry.direction === 'debit' && (source.investmentEntryIds
        ? source.investmentEntryIds.includes(entry.id)
        : entry.sourceDirection === 'debit' && source.investmentRows.includes(entry.sourceRow)));
}

export function cloneMonthPlanning(source, settings, entries) {
    const roles = {
        salary: 'credit', investment: 'debit', card: 'debit', cardClosing: 'debit',
        previousBalance: 'credit', taxes: 'debit', royaltyExpense: 'debit',
        royaltyCredit: 'credit', apartment: 'debit',
    };
    const roleEntryIds = Object.fromEntries(Object.entries(roles).flatMap(([role, direction]) => {
        const entry = roleEntry(entries, source, role, direction);
        return entry ? [[role, entry.id]] : [];
    }));
    const { bankBalance: _balance, balanceAdjustment: _adjustment, previousBypass: _previous, ...planningSettings } =
        { ...source.settings, ...settings };
    return {
        settings: planningSettings, roleEntryIds,
        investmentEntryIds: investmentEntries(entries, source)?.map(({ id }) => id) ?? [],
    };
}

export function calculateMonths(months, entries, asOf = civilDate.format(new Date())) {
    const byPeriod = new Map();
    for (const entry of entries) {
        if (!byPeriod.has(entry.period)) byPeriod.set(entry.period, []);
        byPeriod.get(entry.period).push(entry);
    }
    const results = new Map();
    for (const month of [...months].sort((a, b) => a.period.localeCompare(b.period))) {
        const originals = byPeriod.get(month.period) ?? [];
        const overrides = {};
        const notes = new Set();
        const source = month.source ?? {};
        const references = source.references ?? {};
        const settings = { ...source.settings, ...month.settings };
        const locate = (role, direction) => roleEntry(originals, source, role, direction);
        const apply = (entry, field, value) => {
            if (entry && value !== undefined) (overrides[entry.id] ??= {})[field] = value;
        };

        const bankBalance = settings.bankBalance ?? month.bankBalance;
        const salary = locate('salary', 'credit')?.planned;
        const investment = locate('investment', 'debit');
        const investmentPlanned = settings.loadBypass ?? (
            settings.loadFactor != null && salary != null ? settings.loadFactor / 100 * salary : null
        );
        apply(investment, 'planned', investmentPlanned ?? undefined);
        if (!investment || investmentPlanned == null) notes.add('Load Factory sem referência completa.');

        const debitEntries = originals.filter((entry) => entry.direction === 'debit');
        const cardLine = locate('card', 'debit');
        const cardClosing = locate('cardClosing', 'debit');
        const cardCurrent = sum(debitEntries.filter((entry) =>
            entry !== cardLine && comparable(entry.description).includes('[banco]')), 'planned');
        const cardBase = asOf.slice(0, 7) > month.period ? cardCurrent : references.cardPlan;
        const cardTarget = cardBase == null ? null : cardBase + (settings.cardAdjustment ?? 0);
        if (cardClosing && (cardClosing.entryDate || cardTarget != null)) {
            apply(cardLine, 'planned', cardClosing.entryDate ? 0 : Math.max(0, cardTarget - cardCurrent));
        }
        if (!cardLine || !cardClosing || cardTarget == null) notes.add('Meta do cartão sem referência completa.');

        const previousBalanceRow = locate('previousBalance', 'credit') ?? originals.find((entry) => isPreviousBalanceEntry(entry));
        const previousBalance = month.settings?.previousBypass ?? results.get(previousPeriod(month.period))?.available ?? null;
        const taxes = settings.taxBypass ?? references.taxes;
        const apartment = settings.apartmentBypass ?? references.apartment;
        const royaltyExpense = locate('royaltyExpense', 'debit');
        const royaltyCredit = locate('royaltyCredit', 'credit');
        apply(locate('taxes', 'debit'), 'planned', taxes ?? undefined);
        apply(locate('apartment', 'debit'), 'planned', apartment ?? undefined);
        apply(royaltyCredit, 'planned', settings.royaltyBypass ?? royaltyExpense?.planned);
        apply(royaltyCredit, 'actual', settings.royaltyBypass ?? royaltyExpense?.actual);
        if ((source.rows || source.roleEntryIds) && (taxes == null || apartment == null || !royaltyExpense)) {
            notes.add('Um ou mais bypasses estão sem referência de origem.');
        }

        const effective = originals.map((entry) => ({ ...entry, ...overrides[entry.id] }));
        const credits = effective.filter((entry) => entry.direction === 'credit' && !isPreviousBalanceEntry(entry, previousBalanceRow?.id));
        const debits = effective.filter((entry) => entry.direction === 'debit' && !entry.includedInCard);
        const creditPending = sum(credits, 'planned') - sum(credits, 'actual');
        const debitPending = sum(debits, 'planned') - sum(debits, 'actual');
        const available = bankBalance + (previousBalance ?? 0) + creditPending - debitPending;
        const investments = investmentEntries(effective, source);
        const redemption = investments ? sum(investments, 'planned') -
            sum(credits.filter((entry) => comparable(entry.description).includes('resgate invest.')), 'planned') : null;
        const closingDate = effective.reduce((latest, entry) =>
            entry.entryDate && (!latest || entry.entryDate > latest) ? entry.entryDate : latest, null);
        results.set(month.period, {
            settings, overrides, notes: [...notes], bankBalance, creditPending, debitPending,
            previousBalance, previousBalanceEntryId: previousBalanceRow?.id ?? null,
            available, weekly: available * 7 / 31, cardTarget, cardCurrent, redemption, closingDate,
        });
    }
    return results;
}
