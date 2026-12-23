import * as XLSX from 'xlsx';

const parseExcelDate = (value) => {
    if (value instanceof Date) return value;
    if (typeof value === 'number') {
        const parsed = XLSX.SSF.parse_date_code(value);
        if (parsed) {
            return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d || 1));
        }
    }
    if (typeof value === 'string') {
        const v = value.trim();
        const dmY = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
        if (dmY) {
            const day = Number(dmY[1]);
            const month = Number(dmY[2]) - 1;
            let year = Number(dmY[3]);
            if (year < 100) year = 2000 + year; // assumir século atual
            const d = new Date(Date.UTC(year, month, day));
            if (!Number.isNaN(d.getTime())) return d;
        }
        const d = new Date(v);
        if (!Number.isNaN(d.getTime())) {
            return d;
        }
    }
    return null;
};

export { parseExcelDate };
