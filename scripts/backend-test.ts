// Backend contract tests: exercises every business rule through the same handler the app uses.
import { handle } from '../src/backend/server';

let token: string | null = null;
// With API_BASE set, the same checks run over HTTP against the real server backend
// (e.g. API_BASE=http://localhost:8788 after starting scripts/serve-api.ts), in a sandbox of their own.
const BASE = process.env.API_BASE;
const SANDBOX = process.env.API_SANDBOX || 'test_' + Date.now().toString(36);
async function call(method: string, path: string, body?: any, query: Record<string, string> = {}) {
  if (BASE) {
    const q = new URLSearchParams(query).toString();
    const res = await fetch(BASE + '/api' + path + (q ? '?' + q : ''), {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Sandbox': SANDBOX, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.headers.get('x-simulated') === 'network') return { status: 0, data: undefined, error: undefined, network: true };
    const payload: any = await res.json().catch(() => null);
    return { status: res.status, data: payload?.data, error: payload?.error, network: false };
  }
  const res = await handle({ method, path, query, body, token });
  return { status: res.status, data: res.body?.data, error: res.body?.error, network: res.networkError };
}
let failures = 0, passes = 0;
function check(name: string, cond: boolean, extra?: any) {
  if (cond) passes++; else { failures++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); }
}
async function loginAs(email: string) {
  const a = await call('POST', '/auth/login', { email, password: 'Test@1234' });
  const b = await call("POST", "/auth/login/verify", { challengeId: a.data?.challenge?.id, code: "123456" });
  if (!b.data) console.log("loginAs failed", email, JSON.stringify(a).slice(0, 200), JSON.stringify(b).slice(0, 200));
  token = b.data.token;
  return b;
}

(async () => {
  await call('POST', '/playground/reset');
  // --- auth
  let r = await call('POST', '/auth/login', { email: 'avery@bugsyndicate.test', password: 'nope' });
  check('wrong password 401', r.status === 401 && r.error.message.includes('2 attempts left'), r);
  r = await call('POST', '/auth/login', { email: 'avery@bugsyndicate.test', password: 'nope' });
  check('wrong password 1 left', r.error.message.includes('1 attempt left'), r);
  r = await call('POST', '/auth/login', { email: 'avery@bugsyndicate.test', password: 'nope' });
  check('third wrong locks', r.status === 423, r);
  r = await call('POST', '/auth/login', { email: 'avery@bugsyndicate.test', password: 'Test@1234' });
  check('locked even with right password', r.status === 423, r);
  await call('POST', '/playground/lock', { userId: 'u_avery', locked: false });
  r = await call('POST', '/auth/login', { email: 'leo@bugsyndicate.test', password: 'Test@1234' });
  check('leo locked', r.status === 423 && r.error.message.includes('Contact support'), r);
  r = await call('POST', '/auth/login', { email: 'avery@bugsyndicate.test', password: 'Test@1234' });
  check('login needs otp', r.data?.otpRequired === true, r);
  const ch = r.data.challenge.id;
  r = await call('POST', '/auth/login/verify', { challengeId: ch, code: '111111' });
  check('wrong otp', r.error?.code === 'OTP_INVALID' && r.error.message.includes('2 attempts'), r);
  r = await call('POST', '/auth/login/verify', { challengeId: ch, code: '000000' });
  check('expired otp', r.error?.code === 'OTP_EXPIRED', r);
  r = await call('POST', '/auth/login/verify', { challengeId: ch, code: '123456' });
  check('expired code stays expired until resend', r.error?.code === 'OTP_EXPIRED', r);
  r = await call('POST', '/otp/resend', { challengeId: ch });
  check('resend', !!r.data?.challenge, r);
  r = await call('POST', '/auth/login/verify', { challengeId: ch, code: '123456' });
  check('right otp', !!r.data?.token, r);
  token = r.data.token;
  // --- dashboard & accounts
  r = await call('GET', '/dashboard');
  check('dashboard', r.data.accounts.length === 2 && r.data.total === 685000 + 2450000, r.data?.total);
  const [sav, cur] = r.data.accounts;
  r = await call('GET', '/transactions', undefined, { q: 'zzz' });
  check('zzz empty', r.data.total === 0, r);
  r = await call('GET', '/transactions', undefined, { pageSize: '10', page: '2', sort: 'amount', dir: 'desc' });
  check('paging', r.data.items.length === 10 && r.data.items[0].amount >= r.data.items[9].amount, r.data?.total);
  // --- transfers
  const bens = (await call('GET', '/recipients')).data.recipients;
  const jordan = bens.find((b: any) => b.name === 'Jordan Lee');
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: jordan.id, amount: '0.5' });
  check('min amount', r.error?.code === 'AMOUNT_MIN', r);
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: jordan.id, amount: '6000' });
  check('per txn limit', r.error?.code === 'LIMIT_PER_TXN', r);
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: jordan.id, amount: '7000' });
  check('insufficient', r.error?.code === 'INSUFFICIENT_FUNDS', r);
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: jordan.id, amount: '200', remarks: 'Dinner' });
  check('prepare ok', r.data?.otpRequired === true && r.data.review.amount === 20000, r);
  r = await call('POST', '/transfers/confirm', { challengeId: r.data.challenge.id, code: '123456' });
  check('confirm success', r.data?.txn?.status === 'success' && r.data.balance === 685000 - 20000, r);
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: jordan.id, amount: '200' });
  check('duplicate', r.error?.code === 'DUPLICATE_TRANSFER', r);
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: jordan.id, amount: '13' });
  r = await call('POST', '/transfers/confirm', { challengeId: r.data.challenge.id, code: '123456' });
  check('magic 13 fails', r.error?.code === 'TRANSFER_FAILED' && r.error.data.txn.status === 'failed', r);
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: jordan.id, amount: '777' });
  r = await call('POST', '/transfers/confirm', { challengeId: r.data.challenge.id, code: '123456' });
  check('magic 777 pending', r.data?.txn?.status === 'pending', r);
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'own', toAccountId: cur.id, amount: '100' });
  check('own no otp', r.data?.otpRequired === false, r);
  r = await call('POST', '/transfers/confirm', { challengeId: r.data.challenge.id });
  check('own success', r.data?.txn?.status === 'success', r);
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'own', toAccountId: sav.id, amount: '10' });
  check('same account', r.error?.code === 'SAME_ACCOUNT', r);
  await call('POST', '/playground/balance', { accountId: sav.id, amount: '50000' });
  for (let i = 0; i < 2; i++) {
    const p = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: bens[1].id, amount: String(4500 + i) });
    await call('POST', '/transfers/confirm', { challengeId: p.data.challenge.id, code: '123456' });
  }
  r = await call('POST', '/transfers', { fromAccountId: sav.id, toType: 'recipient', recipientId: bens[2].id, amount: '2000' });
  check('daily limit', r.error?.code === 'LIMIT_DAILY', r);
  // --- recipients
  r = await call('POST', '/recipients', { name: 'Test Person', accountNumber: '00000000', confirmAccountNumber: '00000000', routing: '112000134' });
  check('invalid account', r.error?.code === 'ACCOUNT_NOT_FOUND', r);
  r = await call('POST', '/recipients', { name: 'Test Person', accountNumber: '123456789', confirmAccountNumber: '123456780', routing: '112000134' });
  check('mismatch', r.error?.code === 'ACCOUNT_MISMATCH', r);
  r = await call('POST', '/recipients', { name: 'Test Person', accountNumber: '123456789', confirmAccountNumber: '123456789', routing: '123456789' });
  check('bad routing', r.error?.code === 'INVALID_ROUTING', r);
  r = await call('POST', '/recipients', { name: 'Test Person', accountNumber: '123456789', confirmAccountNumber: '123456789', routing: '221000423' });
  check('add ben', r.status === 201 && r.data.recipient.verified === false && r.data.recipient.bank === 'Null Pointer Bank', r);
  const newBen = r.data.recipient;
  r = await call('POST', '/recipients/verify', { challengeId: r.data.challenge.id, code: '123456' });
  check('verify ben', r.data?.recipient?.verified === true, r);
  // --- cards
  const cards = (await call('GET', '/cards')).data.cards;
  check('card masked', cards[0].last4.length === 4 && cards[0].number === undefined, cards[0]);
  r = await call('POST', `/cards/${cards[0].id}/freeze`);
  check('freeze', r.data?.card?.status === 'frozen', r);
  r = await call('POST', `/cards/${cards[0].id}/freeze`);
  check('freeze twice', r.error?.code === 'ALREADY_FROZEN', r);
  r = await call('POST', `/cards/${cards[0].id}/unfreeze`);
  check('unfreeze', r.data?.card?.status === 'active', r);
  r = await call('PUT', `/cards/${cards[0].id}/limits`, { daily: 50000, atm: 100000, online: true });
  check('atm over daily', r.error?.code === 'ATM_OVER_DAILY', r);
  r = await call('POST', `/cards/${cards[0].id}/reveal`);
  r = await call('POST', '/cards/reveal/verify', { challengeId: r.data.challenge.id, code: '123456' });
  check('reveal', r.data?.number?.length === 16, r);
  // --- bills
  const billers = (await call('GET', '/billers')).data.billers;
  r = await call('GET', `/billers/${billers[0].id}/bill`);
  check('fetch bill', r.data?.bill?.amount > 0, r);
  r = await call('POST', '/bills/pay', { userBillerId: billers[0].id, accountId: sav.id, amount: '13' });
  r = await call('POST', '/bills/confirm', { challengeId: r.data.challenge.id, code: '123456' });
  check('bill 13 fails', r.error?.code === 'PAYMENT_FAILED' && r.error.data.retriesLeft === 2, r);
  const failedId = r.error.data.payment.id;
  r = await call('POST', `/bills/payments/${failedId}/retry`);
  r = await call('POST', '/bills/confirm', { challengeId: r.data.challenge.id, code: '123456' });
  check('retry fails again', r.error?.code === 'PAYMENT_FAILED', r);
  r = await call('POST', '/bills/pay', { userBillerId: billers[0].id, accountId: sav.id, amount: '150' });
  r = await call('POST', '/bills/confirm', { challengeId: r.data.challenge.id, code: '123456' });
  check('bill paid', r.data?.payment?.status === 'paid', r);
  r = await call('POST', '/bills/pay', { userBillerId: billers[0].id, accountId: sav.id, amount: '150', scheduleFor: '2020-01-01' });
  check('past schedule', r.error?.code === 'INVALID_DATE', r);
  r = await call('POST', '/billers', { billerId: 'volt', consumerNumber: '1111111100' });
  if (!r.data) console.log('addBiller', JSON.stringify(r));
  r = await call('GET', `/billers/${r.data.biller.id}/bill`);
  check('biller 00 fails', r.error?.code === 'BILLER_UNAVAILABLE', r);
  // --- statements, notifications, tickets
  r = await call('GET', `/statements/${sav.id}`);
  check('statement months', r.data.months.length > 3, r.data?.months?.length);
  r = await call('GET', `/statements/${sav.id}/${r.data.months[1].month}`);
  check('statement balances', typeof r.data.opening === 'number' && r.data.rows.length > 0, { o: r.data?.opening, n: r.data?.rows?.length });
  r = await call('GET', '/notifications');
  check('notifications', r.data.unread > 0, r.data?.unread);
  r = await call('POST', '/tickets', { subject: 'Help me', category: 'Cards', message: 'My card is not working at all.' });
  check('ticket', r.status === 201 && r.data.ticket.messages.length === 2, r);
  // --- profile
  r = await call('POST', '/me/password', { current: 'wrong', next: 'Newpass@123' });
  check('wrong current pw', r.error?.code === 'WRONG_PASSWORD', r);
  r = await call('POST', '/me/password', { current: 'Test@1234', next: 'weak' });
  check('weak pw', r.error?.code === 'WEAK_PASSWORD', r);
  // --- session expiry & network
  await call('POST', '/playground/expire-session');
  r = await call('GET', '/me');
  check('session expired', r.status === 401 && r.error.code === 'SESSION_EXPIRED', r);
  await loginAs('avery@bugsyndicate.test');
  await call('PUT', '/playground/config', { failNextCalls: 1 });
  r = await call('GET', '/me');
  check('network failure', r.network === true, r);
  r = await call('GET', '/me');
  check('recovers after', r.status === 200, r);
  // --- register
  token = null;
  r = await call('POST', '/auth/register', { name: 'New Tester', dob: '2015-01-01', ssn: '123-45-6789', email: 'new@x.test', phone: '4155550100', password: 'Good@1234', acceptTerms: true });
  check('underage', r.error?.code === 'UNDERAGE', r);
  r = await call('POST', '/auth/register', { name: 'New Tester', dob: '1990-01-01', ssn: '123-45-6789', email: 'avery@bugsyndicate.test', phone: '4155550100', password: 'Good@1234', acceptTerms: true });
  check('email taken', r.error?.code === 'EMAIL_TAKEN', r);
  r = await call('POST', '/auth/register', { name: 'New Tester', dob: '1990-01-01', ssn: '123-45-6789', email: 'new@x.test', phone: '4155550100', password: 'Good@1234', confirmPassword: 'Good@1234', acceptTerms: true });
  r = await call('POST', '/auth/register/verify', { challengeId: r.data.challenge.id, code: '123456' });
  check('registered', !!r.data?.token, r);
  // New account: opening deposit, backed by a transaction, totals reconcile; sign out and back in works
  token = r.data?.token;
  let nd = await call('GET', '/dashboard');
  check('opening deposit balance', nd.data?.total === 100000, nd.data?.total);
  check('opening deposit txn', nd.data?.recent?.[0]?.remarks === 'Opening deposit' && nd.data.recent[0].amount === 100000, nd.data?.recent?.[0]);
  check('opening deposit counts as money in', nd.data?.moneyIn === 100000, nd.data?.moneyIn);
  const newAcct = (await call('GET', '/accounts')).data.accounts[0];
  await call('POST', '/playground/balance', { accountId: newAcct.id, amount: '2500' });
  nd = await call('GET', '/dashboard');
  check('set balance records deposit', nd.data?.recent?.[0]?.category === 'Deposit' && nd.data.recent[0].amount === 150000, nd.data?.recent?.[0]);
  check('money in reconciles with balance', nd.data?.moneyIn - nd.data?.moneyOut === nd.data?.total, { in: nd.data?.moneyIn, out: nd.data?.moneyOut, total: nd.data?.total });
  await call('POST', '/playground/balance', { accountId: newAcct.id, amount: '2000' });
  nd = await call('GET', '/dashboard');
  check('lowering balance records adjustment', nd.data?.recent?.[0]?.category === 'Adjustment' && nd.data.recent[0].direction === 'debit' && nd.data.recent[0].amount === 50000, nd.data?.recent?.[0]);
  await call('POST', '/playground/balance', { accountId: newAcct.id, amount: '2000' });
  nd = await call('GET', '/dashboard');
  check('same balance adds no txn', nd.data?.recent?.length === 3, nd.data?.recent?.length);
  await call('POST', '/auth/logout'); token = null;
  r = await call('POST', '/auth/login', { email: 'new@x.test', password: 'Good@1234' });
  r = await call('POST', '/auth/login/verify', { challengeId: r.data?.challenge?.id, code: '123456' });
  check('new user signs back in', !!r.data?.token, r);
  // --- forgot password
  token = null;
  r = await call('POST', '/auth/forgot', { email: 'nobody@x.test' });
  check('forgot unknown', r.error?.code === 'EMAIL_NOT_FOUND', r);
  r = await call('POST', '/auth/forgot', { email: 'nina@bugsyndicate.test' });
  r = await call('POST', '/auth/forgot/verify', { challengeId: r.data.challenge.id, code: '123456' });
  const rt = r.data.resetToken;
  r = await call('POST', '/auth/reset', { resetToken: rt, password: 'Test@1234' });
  check('reuse rejected', r.error?.code === 'PASSWORD_REUSED', r);
  r = await call('POST', '/auth/reset', { resetToken: rt, password: 'Fresh@5678' });
  check('reset ok', r.data?.ok === true, r);
  // --- seeded users sanity
  await call('POST', '/playground/reset');
  await loginAs('paige@bugsyndicate.test');
  r = await call('GET', '/transactions', undefined, { pageSize: '10' });
  check('priya 500+', r.data.total >= 500, r.data?.total);
  await loginAs('nina@bugsyndicate.test');
  r = await call('GET', '/transactions');
  check('nisha empty', r.data.total === 0, r.data?.total);
  await loginAs('owen@bugsyndicate.test');
  r = await call('GET', '/transactions', undefined, { status: 'reversed' });
  check('omar reversed', r.data.total >= 1, r.data?.total);
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
