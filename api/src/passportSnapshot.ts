import type { PassportSnapshot } from './passportData.js';

interface State {
    snapshot: PassportSnapshot | null;
    dirty: boolean;
    etag?: string;
}

function blobUrl() {
    const value = process.env.PLUGGY_SNAPSHOT_BLOB_URL;
    if (!value) return null;
    const url = new URL(value);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.blob.core.windows.net'))
        throw new Error('URL do armazenamento do Passport inválida.');
    return url;
}

function storageSignal(deadline?: AbortSignal) {
    const timeout = AbortSignal.timeout(2_500);
    return deadline ? AbortSignal.any([timeout, deadline]) : timeout;
}

export async function readSnapshot(deadline?: AbortSignal): Promise<State | null> {
    const url = blobUrl();
    if (!url) return null;
    const response = await fetch(url, { redirect: 'error', signal: storageSignal(deadline) });
    if (response.status === 404) return { snapshot: null, dirty: true };
    if (!response.ok) throw new Error(`Armazenamento HTTP ${response.status}.`);
    const { snapshot, dirty } = await response.json() as State;
    const etag = response.headers.get('etag');
    if (!etag) throw new Error('Versão do snapshot ausente.');
    return { snapshot, dirty, etag };
}

export async function writeSnapshot(previous: State, snapshot: PassportSnapshot | null, dirty: boolean, deadline?: AbortSignal) {
    const url = blobUrl();
    if (!url) return true;
    const response = await fetch(url, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'x-ms-blob-type': 'BlockBlob',
            ...(previous.etag ? { 'If-Match': previous.etag } : { 'If-None-Match': '*' }),
        },
        body: JSON.stringify({ snapshot, dirty }),
        redirect: 'error',
        signal: storageSignal(deadline),
    });
    if (response.status === 409 || response.status === 412) return false;
    if (!response.ok) throw new Error(`Armazenamento HTTP ${response.status}.`);
    return true;
}
