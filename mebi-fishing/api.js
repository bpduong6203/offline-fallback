import { getMeritIdentity } from '../src/mebi-merit-api.js';
import { dispatch } from '../src/bank-store.js';

export async function fishingApi(request, env) {
  const origin = request.headers.get('origin');
  if (
    request.method !== 'POST' ||
    (origin && origin !== new URL(request.url).origin) ||
    !request.headers.get('content-type')?.startsWith('application/json')
  )
    return new Response(null, { status: 403 });
  if (!env?.MERIT) return Response.json({ error: 'Chưa kết nối ví' }, { status: 503 });
  const raw = await request.text();
  if (raw.length > 4096) return new Response(null, { status: 413 });
  let b;
  try {
    b = JSON.parse(raw);
  } catch {}
  const token = (s) => typeof s === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(s);
  if (!token(b?.tab) || !token(b?.key) || typeof b.op !== 'string')
    return Response.json({ error: 'Lệnh không hợp lệ' }, { status: 400 });
  const { id, cookie } = await getMeritIdentity(request, env);
  const source = env.MERIT.idFromName(id);
  // The first request follows the same profile enrollment route as Bank overview.
  const res =
    b.op === 'home'
      ? await env.MERIT.get(source).fetch(
          new Request('https://merit.internal/bank/fishing', {
            method: 'POST',
            body: raw,
            headers: { 'X-Bank-Method': 'POST' },
          }),
        )
      : await dispatch(env, { source: source.toString(), path: '/bank/fishing', body: b, method: 'POST' });
  const response = new Response(res.body, res);
  if (cookie) response.headers.set('Set-Cookie', cookie);
  return response;
}
