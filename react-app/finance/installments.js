export function validInstallments(current, total) {
    return Number.isSafeInteger(current) && Number.isSafeInteger(total) &&
        current >= 1 && current <= total && total <= 2147483647;
}

export function describeInstallments(description, current, total) {
    const suffix = description.match(/^(.+?)\s*\((\d+)\/(\d+)\)\s*$/);
    const fromSuffix = suffix && validInstallments(Number(suffix[2]), Number(suffix[3]));
    const base = fromSuffix ? suffix[1].trim() : description;
    if (validInstallments(current, total)) {
        return { description: base, current, total, remaining: total - current };
    }
    if (!fromSuffix) return null;
    current = Number(suffix[2]);
    total = Number(suffix[3]);
    return { description: base, current, total, remaining: total - current };
}
