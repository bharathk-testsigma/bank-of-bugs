// Regression checks for the red-team findings (Dec 2026). Run: npx tsx scripts/redteam-regressions.ts
import { handle, luhnComplete } from '../src/backend/server';
let token: string | null = null;
const BASE = process.env.API_BASE;
const SANDBOX = process.env.API_SANDBOX || 'rt_' + Date.now().toString(36);
const call = async (method: string, path: string, body?: any, query: Record<string, string> = {}) => {
  if (BASE) {
    const q = new URLSearchParams(query).toString();
    const res = await fetch(BASE + '/api' + path + (q ? '?' + q : ''), {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Sandbox': SANDBOX, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload: any = await res.json().catch(() => null);
    return { status: res.status, data: payload?.data, error: payload?.error };
  }
  const r = await handle({ method, path, query, body, token });
  return { status: r.status, data: r.body?.data, error: r.body?.error };
};
let fails = 0, passes = 0;
const check = (n: string, ok: boolean, x?: any) => { if (ok) passes++; else { fails++; console.log('FAIL', n, JSON.stringify(x ?? '').slice(0, 260)); } };
const login = async (email: string) => { const a = await call('POST', '/auth/login', { email, password: 'Test@1234' }); const b = await call('POST', '/auth/login/verify', { challengeId: a.data.challenge.id, code: '123456' }); token = b.data.token; };
const luhnOk = (n: string) => luhnComplete(n.slice(0, -1)) === n;
(async () => {
  await call('POST', '/playground/reset');
  // Bill retry can't pay twice; retry after biller removal is refused
  await login('paige@bugsyndicate.test');
  await call('PUT', '/playground/config', { billOutcome: 'failed' });
  const billers = (await call('GET', '/billers')).data.billers;
  const ub = billers[0];
  const acct = (await call('GET', '/accounts')).data.accounts[0];
  let r = await call('POST', '/bills/pay', { userBillerId: ub.id, accountId: acct.id, amount: '50' });
  r = await call('POST', '/bills/confirm', { challengeId: r.data.challenge.id, code: '123456' });
  const payId = r.error?.data?.payment?.id;
  check('first bill attempt fails', r.error?.code === 'PAYMENT_FAILED' && !!payId, r);
  await call('PUT', '/playground/config', { billOutcome: 'auto' });
  const a1 = await call('POST', `/bills/payments/${payId}/retry`), a2 = await call('POST', `/bills/payments/${payId}/retry`);
  const before = (await call('GET', '/accounts')).data.accounts[0].balance;
  const c1 = await call('POST', '/bills/confirm', { challengeId: a1.data.challenge.id, code: '123456' });
  const c2 = await call('POST', '/bills/confirm', { challengeId: a2.data.challenge.id, code: '123456' });
  const after = (await call('GET', '/accounts')).data.accounts[0].balance;
  check('retry in two tabs pays once', !!c1.data && c2.error?.code === 'NOT_RETRYABLE' && before - after === 5000, { c1: c1.error, c2: c2.error, d: before - after });
  r = await call('GET', `/billers/${ub.id}/bill`);
  check('paid bill no longer due', r.data?.bill === null && /paid/i.test(r.data?.message), r.data);
  // Reset token is not guessable
  token = null;
  r = await call('POST', '/auth/forgot', { email: 'avery@bugsyndicate.test' });
  const v = await call('POST', '/auth/forgot/verify', { challengeId: r.data.challenge.id, code: '123456' });
  check('reset token is long and random', typeof v.data?.resetToken === 'string' && v.data.resetToken.length >= 32 && !v.data.resetToken.startsWith('chl_'), v.data);
  const guess = await call('POST', '/auth/reset', { resetToken: 'chl_' + (Number(String(r.data.challenge.id).split('_')[1]) + 2), password: 'Hacked@999' });
  check('guessed reset token refused', guess.status === 410, guess);
  // Duplicate check holds at confirm time
  await login('avery@bugsyndicate.test');
  const rec = (await call('GET', '/recipients')).data.recipients.find((x: any) => x.verified);
  const from = (await call('GET', '/accounts')).data.accounts[0];
  const p1 = await call('POST', '/transfers', { fromAccountId: from.id, toType: 'recipient', recipientId: rec.id, amount: '25', mode: 'Instant' });
  const p2 = await call('POST', '/transfers', { fromAccountId: from.id, toType: 'recipient', recipientId: rec.id, amount: '25', mode: 'Instant' });
  const t1 = await call('POST', '/transfers/confirm', { challengeId: p1.data.challenge.id, code: '123456' });
  const t2 = await call('POST', '/transfers/confirm', { challengeId: p2.data.challenge.id, code: '123456' });
  check('second identical transfer needs confirmation', !!t1.data && t2.error?.code === 'DUPLICATE_TRANSFER', { t1: t1.error, t2: t2.error });
  // Strict amounts and routing
  for (const bad of ['1,0,0,0', '10.005', '-5', '0x10']) { const x = await call('POST', '/transfers', { fromAccountId: from.id, toType: 'recipient', recipientId: rec.id, amount: bad }); check(`amount "${bad}" rejected`, x.error?.code === 'INVALID_AMOUNT' || x.error?.code === 'AMOUNT_TOO_SMALL', x.error); }
  const arr = await call('POST', '/transfers', { fromAccountId: from.id, toType: 'recipient', recipientId: rec.id, amount: [5] });
  check('array amount rejected', !!arr.error, arr);
  const z = await call('POST', '/recipients', { name: 'Zero Bank', accountNumber: '123456789012', confirmAccountNumber: '123456789012', routing: '000000000' });
  check('routing 000000000 rejected', !!z.error, z);
  const acc = await call('POST', '/recipients', { name: 'José Álvarez', accountNumber: '123456789013', confirmAccountNumber: '123456789013', routing: '221000423' });
  check('accented name accepted', !!acc.data, acc.error);
  // Cards pass Luhn after replacement
  const card = (await call('GET', '/cards')).data.cards.find((c: any) => c.status === 'active');
  await call('POST', `/cards/${card.id}/report`, { reason: 'stolen' });
  const cards = (await call('GET', '/cards')).data.cards;
  const fresh = cards.find((c: any) => c.status === 'active' && c.network === card.network && c.id !== card.id);
  const rs = await call('POST', `/cards/${fresh.id}/reveal`); const rv = await call('POST', '/cards/reveal/verify', { challengeId: rs.data.challenge.id, code: '123456' });
  check('replacement card passes Luhn', luhnOk(rv.data?.number || ''), rv.data);
  // Bad dates
  const st = await call('GET', `/statements/${from.id}/2026-13`);
  check('month 13 rejected', st.status === 400, st);
  // Seeded history never overdraws
  for (const email of ['owen', 'avery', 'paige', 'nina']) {
    await login(`${email}@bugsyndicate.test`);
    const d = (await call('GET', '/dashboard')).data;
    const low = Math.min(...d.trend.map((p: any) => p.balance));
    check(`${email}: 30-day trend never negative`, low >= 0, low);
  }
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
