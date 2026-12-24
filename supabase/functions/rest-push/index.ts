// Chamada pelo pg_cron. Não recebe destino nem texto: só envia o que já venceu na tabela,
// por isso não exige login (verify_jwt = false).
const url = Deno.env.get('SUPABASE_URL')!;
const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const jwk = JSON.parse(Deno.env.get('VAPID_JWK')!);

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const raw = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const json = (o: unknown) => b64(new TextEncoder().encode(JSON.stringify(o)));
const publicKey = b64(new Uint8Array([4, ...raw(jwk.x), ...raw(jwk.y)]));
const signer = crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);

async function vapid(endpoint: string) {
  const data = json({ typ: 'JWT', alg: 'ES256' }) + '.' + json({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 3600,
    sub: 'https://meu-treino-txnf.onrender.com',
  });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await signer, new TextEncoder().encode(data));
  return `vapid t=${data}.${b64(new Uint8Array(sig))}, k=${publicKey}`;
}

async function db(query: string, init: RequestInit = {}) {
  const res = await fetch(`${url}/rest/v1/rest_push?${query}`, {
    ...init,
    headers: { apikey: key, ...(key.startsWith('eyJ') && { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json', Prefer: 'return=representation' },
  });
  if (!res.ok) throw Error(await res.text());
  return res.json();
}

async function deliver({ endpoint, end_at }: { endpoint: string; end_at: string }) {
  await new Promise((r) => setTimeout(r, Math.max(0, Date.parse(end_at) - Date.now())));
  const row = `endpoint=eq.${encodeURIComponent(endpoint)}`;
  // Reivindica a linha: pulado, ajustado ou já enviado por outra chamada não volta nada.
  const claimed = await db(`${row}&end_at=eq.${encodeURIComponent(end_at)}`, { method: 'PATCH', body: '{"end_at":null}' });
  if (!claimed.length) return;
  // Sem corpo: o texto é fixo no sw.js, então não há o que cifrar.
  const res = await fetch(endpoint, { method: 'POST', headers: { Authorization: await vapid(endpoint), TTL: '60', Urgency: 'high' } });
  if (res.status === 404 || res.status === 410) await db(row, { method: 'DELETE' });
  else if (!res.ok) console.error('push recusado', res.status, await res.text());
}

Deno.serve(async () => {
  const soon = new Date(Date.now() + 6000).toISOString();
  const due = await db(`select=endpoint,end_at&end_at=lte.${encodeURIComponent(soon)}&limit=50`);
  const results = await Promise.allSettled(due.map(deliver));
  for (const r of results) if (r.status === 'rejected') console.error(r.reason);
  return Response.json({ due: due.length });
});
