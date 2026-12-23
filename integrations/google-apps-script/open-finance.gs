const TAB = 'Open Finance';
const LABELS = ['Data', 'Conta', 'Descrição', 'Valor', 'Moeda', 'Categoria', 'Status',
  'Origem', 'ID da conta', 'ID da transação', 'Atualizado na Pluggy'];
const ACCOUNT_ID = 8;
const TRANSACTION_ID = 9;
const UPDATED_AT = 10;
const LAST_SYNC = 'OPEN_FINANCE_LAST_SYNC';

function doPost(request) {
  const properties = PropertiesService.getScriptProperties();
  const secret = properties.getProperty('PLUGGY_SHEETS_WRITE_SECRET');
  const spreadsheetId = properties.getProperty('CONSOLIDADO_SPREADSHEET_ID');
  let body;
  try {
    body = JSON.parse(request.postData.contents);
  } catch {
    return reply({ ok: false, code: 'invalid_request' });
  }
  if (!secret || secret.length < 32 || !spreadsheetId || !matchesSecret(secret, body?.secret))
    return reply({ ok: false, code: 'unauthorized' });
  if (body.action === 'status') {
    try {
      const metadata = lastSyncMetadata(openFinanceSheet(spreadsheetId));
      return reply({ ok: true, lastSyncedAt: metadata?.getValue() ?? null });
    } catch {
      return reply({ ok: false, code: 'sheet_error' });
    }
  }
  if (!Array.isArray(body.rows) || body.rows.length > 20000 || !body.rows.every(validRow))
    return reply({ ok: false, code: 'invalid_rows' });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return reply({ ok: false, code: 'busy' });
  try {
    return reply({ ok: true, ...syncSheet(spreadsheetId, body.rows) });
  } catch {
    return reply({ ok: false, code: 'sheet_error' });
  } finally {
    lock.releaseLock();
  }
}

function matchesSecret(expected, supplied) {
  if (typeof supplied !== 'string' || supplied.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index++)
    difference |= expected.charCodeAt(index) ^ supplied.charCodeAt(index);
  return difference === 0;
}

function validRow(row) {
  return Array.isArray(row) && row.length === LABELS.length &&
    row.every((value, index) => index === 3 ? Number.isFinite(value) :
      typeof value === 'string' && value.length <= 10000) &&
    /^\d{4}-\d{2}-\d{2}$/.test(row[0]) && row[7] === 'Pluggy Passport' &&
    row[ACCOUNT_ID].length > 0 && row[TRANSACTION_ID].length > 0 &&
    (row[UPDATED_AT] === '' || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(row[UPDATED_AT]));
}

function rowKey(row) {
  return JSON.stringify([row[ACCOUNT_ID], row[TRANSACTION_ID]]);
}

function openFinanceSheet(spreadsheetId) {
  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(TAB);
  if (!sheet) throw new Error('Aba Open Finance ausente.');
  return sheet;
}

function lastSyncMetadata(sheet) {
  return sheet.getDeveloperMetadata().find((entry) => entry.getKey() === LAST_SYNC);
}

function syncSheet(spreadsheetId, incoming) {
  const sheet = openFinanceSheet(spreadsheetId);
  const lastRow = sheet.getLastRow();
  const values = sheet.getRange(1, 1, Math.max(1, lastRow), LABELS.length).getValues();
  const [header, ...existing] = values;
  if (!LABELS.every((label, index) => label === header[index])) throw new Error('Cabeçalho incompatível.');

  const byKey = new Map();
  existing.forEach((row, index) => {
    if (row.every((cell) => cell === '')) return;
    if (!row[ACCOUNT_ID] || !row[TRANSACTION_ID]) throw new Error('Linha sem identificador.');
    const key = rowKey(row);
    if (byKey.has(key)) throw new Error('A aba contém chaves duplicadas.');
    byKey.set(key, { index: index + 1, row });
  });

  const writes = new Map();
  const result = { inserted: 0, updated: 0, unchanged: 0 };
  let nextRow = lastRow;
  for (const row of incoming) {
    const key = rowKey(row);
    const saved = byKey.get(key);
    if (!saved) {
      writes.set(nextRow, row);
      byKey.set(key, { index: nextRow, row });
      nextRow++;
      result.inserted++;
    } else if (String(saved.row[UPDATED_AT]) > row[UPDATED_AT] ||
        row.every((value, index) => value === saved.row[index])) {
      result.unchanged++;
    } else {
      writes.set(saved.index, row);
      byKey.set(key, { index: saved.index, row });
      result.updated++;
    }
  }
  const sheetId = sheet.getSheetId();
  const requests = [];
  if (nextRow > sheet.getMaxRows()) {
    requests.push({ appendDimension: { sheetId, dimension: 'ROWS', length: nextRow - sheet.getMaxRows() } });
  }
  let block;
  let previous = -2;
  for (const [index, row] of [...writes.entries()].sort((a, b) => a[0] - b[0])) {
    if (index !== previous + 1) {
      block = { start: { sheetId, rowIndex: index, columnIndex: 0 }, rows: [], fields: 'userEnteredValue' };
      requests.push({ updateCells: block });
    }
    block.rows.push({ values: row.map((value) => ({
      userEnteredValue: typeof value === 'number' ? { numberValue: value } : { stringValue: value },
    })) });
    previous = index;
  }
  const metadata = lastSyncMetadata(sheet);
  const lastSyncedAt = new Date().toISOString();
  if (metadata) {
    requests.push({ updateDeveloperMetadata: {
      dataFilters: [{ developerMetadataLookup: { metadataId: metadata.getId() } }],
      developerMetadata: { metadataValue: lastSyncedAt }, fields: 'metadataValue',
    } });
  } else {
    requests.push({ createDeveloperMetadata: { developerMetadata: {
      metadataKey: LAST_SYNC, metadataValue: lastSyncedAt, location: { sheetId }, visibility: 'DOCUMENT',
    } } });
  }
  Sheets.Spreadsheets.batchUpdate({ requests }, spreadsheetId);
  return { ...result, lastSyncedAt };
}

function reply(payload) {
  if (!payload.ok) console.warn('Open Finance: ' + payload.code);
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
