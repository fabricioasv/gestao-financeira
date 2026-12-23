import { createHmac, timingSafeEqual } from 'node:crypto';
import { app, type HttpRequest } from '@azure/functions';

const maxBodyBytes = 64 * 1024;
const timestampToleranceSeconds = 300;
const eventTypes = new Set(['item/created', 'item/updated', 'item/error']);
const identifier = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function readSignature(header: string | null) {
    if (!header || header.length > 256) return null;
    const parts = header.split(',').map((part) => part.trim());
    const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2);
    const hash = parts.find((part) => part.startsWith('v1='))?.slice(3);
    if (!timestamp || !/^\d+$/.test(timestamp) || !hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - Number(timestamp)) > timestampToleranceSeconds) return null;
    return { timestamp, hash: Buffer.from(hash, 'hex') };
}

export async function readBody(request: HttpRequest) {
    if (Number(request.headers.get('Content-Length')) > maxBodyBytes) return null;
    const reader = request.body?.getReader();
    if (!reader) return Buffer.alloc(0);
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
        while (true) {
            const chunk = await reader.read();
            if (chunk.done) return Buffer.concat(chunks, size);
            size += chunk.value.length;
            if (size > maxBodyBytes) {
                await reader.cancel();
                return null;
            }
            chunks.push(chunk.value);
        }
    } finally {
        reader.releaseLock();
    }
}

interface PluggyEvent {
    event?: unknown;
    eventId?: unknown;
    itemId?: unknown;
    error?: { code?: unknown } | null;
}

app.http('PluggyWebhook', {
    methods: ['POST'], authLevel: 'anonymous', route: 'webhooks/pluggy',
    handler: async (request, context) => {
        const secret = process.env.PLUGGY_WEBHOOK_SIGNING_SECRET;
        if (!secret?.trim()) return { status: 503 };
        const signature = readSignature(request.headers.get('X-Pluggy-Signature'));
        if (!signature) return { status: 401 };

        const body = await readBody(request);
        if (!body) return { status: 413 };
        const hash = createHmac('sha256', secret).update(`${signature.timestamp}.`).update(body).digest();
        if (!timingSafeEqual(hash, signature.hash)) return { status: 401 };

        let notification: PluggyEvent | null;
        try {
            notification = JSON.parse(body.toString('utf8')) as PluggyEvent | null;
        } catch {
            return { status: 400 };
        }
        const { event, eventId, itemId, error } = notification ?? {};
        if (typeof event !== 'string' || !event.trim() || typeof eventId !== 'string' || !identifier.test(eventId))
            return { status: 400 };

        if (eventTypes.has(event)) {
            if (typeof itemId !== 'string' || !identifier.test(itemId)) return { status: 400 };
            if (event === 'item/error') {
                const code = typeof error?.code === 'string' && /^[a-z0-9_]{1,80}$/i.test(error.code)
                    ? error.code : 'UNSPECIFIED';
                context.warn('Pluggy webhook %s %s for item %s: %s', event, eventId, itemId, code);
            } else {
                context.log('Pluggy webhook %s %s for item %s', event, eventId, itemId);
            }
        }
        return { jsonBody: { received: true } };
    },
});
