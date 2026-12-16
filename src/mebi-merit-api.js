export const MERIT_CLIENT_SCRIPT = `(() => {
  let balance = 0;
  let debt = 0, wagerable = 0;
  const update = (data) => { balance = data.balance; wagerable=data.wagerable??balance; debt = data.debt || 0; };
  const notify = () => window.dispatchEvent(new CustomEvent('mebi-merit-change', { detail: balance }));
  const sendChange = async (delta, legacyImport = false) => {
    const response = await fetch('/api/merit', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta, ...(legacyImport ? { legacyImport: true } : {}) })
    });
    if (!response.ok) throw new Error('Không lưu được công đức');
    const data = await response.json();
    update(data);
    notify();
    return balance;
  };
  const sendReward = async (action) => {
    const response = await fetch('/api/merit/reward', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action })
    });
    if (!response.ok) throw new Error('Không lưu được công đức');
    const data = await response.json();
    update(data);
    notify();
    return data;
  };
  const ready = fetch('/api/merit', { credentials: 'same-origin' }).then(async (response) => {
    if (!response.ok) throw new Error('Không tải được công đức');
    const data = await response.json();
    update(data);
    if (data.canImportLegacy) {
      let legacy = 0;
      try { legacy = Math.max(0, Number.parseInt(localStorage.getItem('chua-mebi-merit-v1'), 10) || 0); }
      catch {}
      if (legacy > 0) {
        await sendChange(legacy, true);
        try { localStorage.removeItem('chua-mebi-merit-v1'); } catch {}
      }
    }
    notify();
    return balance;
  });
  let queue = Promise.resolve();
  const change = (delta) => {
    const amount = Math.trunc(Number(delta));
    if (!Number.isSafeInteger(amount) || amount > 0 || Math.abs(amount) > 100000) return Promise.reject(new Error('Chỉ dùng change() để tiêu điểm; phần thưởng cần được xác nhận bởi máy chủ'));
    const operation = queue.then(async () => {
      await ready;
      return sendChange(amount);
    });
    queue = operation.catch(() => {});
    return operation;
  };
  const reward = (action) => {
    const operation = queue.then(async () => {
      await ready;
      return sendReward(action);
    });
    queue = operation.catch(() => {});
    return operation;
  };
  const borrow = (requestId) => {
    const operation = queue.then(async () => {
      await ready;
      const response = await fetch('/api/merit', {method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'borrow',requestId})});
      const data = await response.json();
      if(!response.ok)throw new Error(data.error || 'Không vay được công đức. Vui lòng thử lại.');
      update(data);notify();return balance;
    });
    queue=operation.catch(()=>{});return operation;
  };
  const repay = (requestId, principal) => {
    const operation=queue.then(async()=>{
      await ready;
      const response=await fetch('/api/merit',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'repay',requestId,principal})});
      const data=await response.json();
      if(!response.ok){const error=new Error(data.error||'Không trả nợ được. Vui lòng thử lại.');error.definitive=response.status>=400&&response.status<500;throw error;}
      update(data);notify();return balance;
    });
    queue=operation.catch(()=>{});return operation;
  };
  const fortune = (requestId) => {
    const operation = queue.then(async () => {
      await ready;
      const response = await fetch('/api/merit/fortune', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.error || 'Không gieo được quẻ. Vui lòng thử lại.');
        error.definitive = true; error.retryAfterMs = data.retryAfterMs || 0;
        throw error;
      }
      update(data); notify(); return data;
    });
    queue = operation.catch(() => {}); return operation;
  };
  const fortuneTable = () => fetch('/api/merit/fortune', { credentials: 'same-origin' }).then(async (response) => {
    if (!response.ok) throw new Error('Không tải được bảng quẻ');
    return response.json();
  });
    const claim = (requestId, prize) => {
    const operation = queue.then(async () => {
      await ready;
      const response = await fetch('/api/merit/claim', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, prize })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Không nhận được công đức');
      update(data);
      notify();
      return balance;
    });
    queue = operation.catch(() => {});
    return operation;
  };
  window.MebiMerit = Object.freeze({ get: () => balance, getWagerable:()=>wagerable, getDebt: () => debt, getNet: () => balance-debt, ready, change, reward, borrow, repay, fortune, fortuneTable, claim });
})();`;

const MERIT_COOKIE = 'mebi_merit_id';
const encoder = new TextEncoder();

function getCookie(request, name) {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const item = part.trim();
    if (item.startsWith(name + '=')) return item.slice(name.length + 1);
  }
  return '';
}

async function signMeritId(id, secret) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode('mebi-merit:' + id)));
  let binary = '';
  for (const byte of signature) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function verifyMeritId(id, signature, secret) {
  let raw;
  try { raw = Uint8Array.from(atob(signature.replace(/-/g, '+').replace(/_/g, '/') + '='), char => char.charCodeAt(0)); }
  catch { return false; }
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, raw, encoder.encode('mebi-merit:' + id));
}

export async function getMeritIdentity(request, env) {
  const secret = env.HOME_SESSION_SECRET || '';
  const token = getCookie(request, MERIT_COOKIE);
  const [id, signature] = token.split('.');
  if (/^[0-9a-f-]{36}$/i.test(id || '')) {
    if (!secret && !signature) return { id, cookie: '' };
    if (secret && /^[A-Za-z0-9_-]{43}$/.test(signature || '')) {
      if (await verifyMeritId(id, signature, secret)) return { id, cookie: '' };
    }
  }

  const newId = crypto.randomUUID();
  const value = secret ? newId + '.' + await signMeritId(newId, secret) : newId;
  const url = new URL(request.url);
  const sharedDomain = url.hostname === 'mebidev.site' || url.hostname.endsWith('.mebidev.site');
  const cookie = MERIT_COOKIE + '=' + value + (sharedDomain ? '; Domain=mebidev.site' : '') +
    '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000' + (url.protocol === 'https:' ? '; Secure' : '');
  return { id: newId, cookie };
}

export async function handleMeritRequest(request, env) {
  const url = new URL(request.url);
  const isReward = url.pathname === '/api/merit/reward';
  const isFortune = url.pathname === '/api/merit/fortune';
  const isClaim = url.pathname === '/api/merit/claim';
  if (url.pathname !== '/api/merit' && !isReward && !isFortune && !isClaim) return new Response('Not Found', { status: 404 });
  if (!['GET', 'POST'].includes(request.method)) return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, POST' } });
  if ((isReward || isClaim) && request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
  
  const origin = request.headers.get('Origin');
  if (origin) {
    try { if (new URL(origin).origin !== url.origin) return new Response('Forbidden', { status: 403 }); }
    catch { return new Response('Forbidden', { status: 403 }); }
  }

  let body;
  if (request.method === 'POST') {
    if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) return new Response('JSON required', { status: 415 });
    const raw = await request.text();
    if (raw.length > 1024) return new Response('Payload too large', { status: 413 });
    try { body = JSON.parse(raw); } catch { return new Response('Invalid JSON', { status: 400 }); }
  }

  const identity = await getMeritIdentity(request, env);
  if (isClaim) {
    const requestId = typeof body?.requestId === 'string' ? body.requestId : '';
    const prize = Number(body?.prize);
    const VALID_PRIZES = new Set([0, 1, 2, 3, 5, 10, 15, 25, 40, 60, 100, 150, 250, 400, 600, 1000]);
    if (!/^[a-zA-Z0-9-]{16,80}$/.test(requestId) || !VALID_PRIZES.has(prize)) {
      return Response.json({ error: 'Yêu cầu nhận thưởng không hợp lệ' }, { status: 400 });
    }
    const stub = env.MERIT.get(env.MERIT.idFromName(identity.id));
    if (prize === 0) {
      const result = await stub.fetch(new Request('https://merit.internal/balance'));
      const headers = new Headers(result.headers);
      headers.set('Cache-Control', 'no-store');
      if (identity.cookie) headers.append('Set-Cookie', identity.cookie);
      return new Response(result.body, { status: result.status, headers });
    }
    const internalRequest = new Request('https://merit.internal/balance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta: prize, transactionId: 'altp:' + requestId })
    });
    const result = await stub.fetch(internalRequest);
    const headers = new Headers(result.headers);
    headers.set('Cache-Control', 'no-store');
    if (identity.cookie) headers.append('Set-Cookie', identity.cookie);
    return new Response(result.body, { status: result.status, headers });
  }
  const stub = env.MERIT.get(env.MERIT.idFromName(identity.id));
  const internalPath = isReward ? 'reward' : isFortune ? 'fortune' : 'balance';
  const internalPayload = isReward ? {action:body?.action}
    : isFortune ? {requestId:body?.requestId}
    : body?.action==='borrow' ? {action:'borrow',requestId:body.requestId}
    : body?.action==='repay' ? {action:'repay',requestId:body.requestId,principal:body.principal}
    : {delta:body?.delta,legacyImport:body?.legacyImport===true};
  const internalRequest = new Request('https://merit.internal/' + internalPath, {
    method: request.method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(internalPayload) })
  });
  const result = await stub.fetch(internalRequest);
  const headers = new Headers(result.headers);
  headers.set('Cache-Control', 'no-store');
  if (identity.cookie) headers.append('Set-Cookie', identity.cookie);
  return new Response(result.body, { status: result.status, headers });
}

