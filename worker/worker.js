// BODY COACH sync backend (Cloudflare Worker + KV).
// Stores only client-side-encrypted blobs, keyed by an unguessable
// SHA-256 id derived from the user's passphrase. No listing endpoint.
const ALLOWED_ORIGINS = [
  'https://nakacy0919-git.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];
const MAX_BYTES = 512 * 1024;

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const match = url.pathname.match(/^\/sync\/([0-9a-f]{64})$/);
    if (!match) {
      return new Response('Not found', { status: 404, headers });
    }
    const key = 'sync:' + match[1];

    if (request.method === 'GET') {
      const value = await env.SYNC_KV.get(key);
      if (value === null) return new Response('Not found', { status: 404, headers });
      return new Response(value, {
        headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    if (request.method === 'PUT') {
      const body = await request.text();
      if (body.length > MAX_BYTES) {
        return new Response('Too large', { status: 413, headers });
      }
      let parsed;
      try { parsed = JSON.parse(body); } catch {
        return new Response('Bad JSON', { status: 400, headers });
      }
      if (!parsed || typeof parsed.iv !== 'string' || typeof parsed.data !== 'string') {
        return new Response('Bad payload', { status: 400, headers });
      }
      await env.SYNC_KV.put(key, body);
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    return new Response('Method not allowed', { status: 405, headers });
  },
};
