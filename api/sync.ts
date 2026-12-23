import { get, put } from '@vercel/blob';
import { metric } from '@vercel/functions';

const BLOB_PATHNAME = 'ironlog/sync-state.json';
const MAX_PAYLOAD_BYTES = 4 * 1024 * 1024; // 4 MB safety guard

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

async function readStreamToString(
  stream: ReadableStream<Uint8Array>
): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let result = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    result += decoder.decode(value, { stream: true });
  }
  result += decoder.decode();
  return result;
}

export async function GET(): Promise<Response> {
  const startedAt = performance.now();

  try {
    const blobResult = await get(BLOB_PATHNAME, {
      access: 'private',
      useCache: false,
    });

    if (!blobResult || blobResult.statusCode !== 200 || !blobResult.stream) {
      metric('ironlog.sync.pull', 1, { outcome: 'empty' });
      return jsonResponse({ snapshot: null, exists: false }, 200);
    }

    const rawText = await readStreamToString(blobResult.stream);
    const snapshot = JSON.parse(rawText);

    metric('ironlog.sync.pull', 1, { outcome: 'success' });
    return jsonResponse({ snapshot, exists: true }, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    // Treat missing blob cleanly as empty initial state
    if (
      message.toLowerCase().includes('not found') ||
      message.includes('404') ||
      message.includes('BlobNotFoundError')
    ) {
      metric('ironlog.sync.pull', 1, { outcome: 'empty' });
      return jsonResponse({ snapshot: null, exists: false }, 200);
    }

    console.error('[api/sync] GET failed:', err);
    metric('ironlog.sync.pull', 1, { outcome: 'error' });
    return jsonResponse(
      { error: 'Failed to load cloud sync snapshot.' },
      500
    );
  } finally {
    metric(
      'ironlog.sync.duration_ms',
      Math.round(performance.now() - startedAt),
      { op: 'pull' }
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  const startedAt = performance.now();

  try {
    const rawBody = await request.text();
    const sizeBytes = new TextEncoder().encode(rawBody).length;

    if (sizeBytes === 0) {
      return jsonResponse({ error: 'Empty sync payload.' }, 400);
    }
    if (sizeBytes > MAX_PAYLOAD_BYTES) {
      return jsonResponse({ error: 'Sync payload exceeds 4 MB limit.' }, 413);
    }

    let parsed: { app?: string; version?: number; updatedAt?: number; data?: unknown };
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
    }

    if (parsed.app !== 'IronLog' || !parsed.data || typeof parsed.data !== 'object') {
      return jsonResponse({ error: 'Malformed IronLog sync snapshot.' }, 400);
    }

    const syncedAt = Date.now();
    const payloadToStore = JSON.stringify({
      ...parsed,
      syncedAt,
    });

    await put(BLOB_PATHNAME, payloadToStore, {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
    });

    metric('ironlog.sync.push', 1, { outcome: 'success' });
    return jsonResponse({ ok: true, syncedAt, sizeBytes }, 200);
  } catch (err) {
    console.error('[api/sync] POST failed:', err);
    metric('ironlog.sync.push', 1, { outcome: 'error' });
    return jsonResponse(
      { error: 'Failed to save cloud sync snapshot.' },
      500
    );
  } finally {
    metric(
      'ironlog.sync.duration_ms',
      Math.round(performance.now() - startedAt),
      { op: 'push' }
    );
  }
}
