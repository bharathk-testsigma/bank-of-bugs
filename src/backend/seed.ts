// Deterministic seed data. Same input, same bank, every time: tests can hard-code these values.
import type { Account, Beneficiary, BillPayment, Biller, Card, DB, Notification, Ticket, Txn, User, UserBiller, PlaygroundConfig } from './types';

export const SEED_VERSION = 4;
/** Every seeded record is dated relative to this fixed moment: 1 Dec 2026, 10:00 IST. */
export const SEED_NOW = Date.UTC(2026, 11, 1, 4, 30, 0);
const DAY = 86_400_000;
export const DEMO_PASSWORD = 'Test@1234';

export const DEFAULT_CONFIG: PlaygroundConfig = {
  latencyMs: 0,
  failNextCalls: 0,
  failAllCalls: false,
  transferOutcome: 'auto',
  billOutcome: 'auto',
  idleMinutes: 10,
};

const r = (rupees: number) => Math.round(rupees * 100);

function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const BANKS: Record<string, string> = {
  BOBX: 'Bank of Bugs',
  NPTR: 'Null Pointer Bank',
  HSBG: 'Heisenbug Co-operative Bank',
  FLKY: 'Flaky Federal Bank',
  EDGE: 'Edge Case Bank',
};

export const BILLERS: Biller[] = [
  { id: 'volt', name: 'Volt Power Company', category: 'electricity', fieldLabel: 'Consumer number', fieldPattern: '^\\d{10}$', fieldHint: '10 digits, printed at the top of your bill.' },
  { id: 'aqua', name: 'Aqua City Water', category: 'water', fieldLabel: 'Connection ID', fieldPattern: '^\\d{8}$', fieldHint: '8 digits.' },
  { id: 'ping', name: 'Ping Mobile Postpaid', category: 'mobile', fieldLabel: 'Mobile number', fieldPattern: '^[6-9]\\d{9}$', fieldHint: '10-digit mobile number.' },
  { id: 'byte', name: 'Byte Broadband', category: 'broadband', fieldLabel: 'Account number', fieldPattern: '^BB\\d{8}$', fieldHint: 'BB followed by 8 digits, like BB12345678.' },
  { id: 'flame', name: 'FlameGas', category: 'gas', fieldLabel: 'Customer number', fieldPattern: '^\\d{12}$', fieldHint: '12 digits.' },
  { id: 'skybox', name: 'SkyBox DTH', category: 'dth', fieldLabel: 'Subscriber ID', fieldPattern: '^\\d{11}$', fieldHint: '11 digits, on your set-top box.' },
];

type Merchant = [name: string, category: string, method: string, min: number, max: number];
const SPEND: Merchant[] = [
  ['Corner Cafe', 'Food & drink', 'UPI', 80, 650],
  ['Green Grocers', 'Groceries', 'UPI', 250, 3200],
  ['Metro Card top-up', 'Transport', 'UPI', 200, 1000],
  ['City Pharmacy', 'Health', 'Card', 120, 2400],
  ['Bookworm Store', 'Shopping', 'Card', 300, 2800],
  ['Fuel Point', 'Transport', 'Card', 800, 3500],
  ['Cinema Plex', 'Entertainment', 'Card', 350, 1400],
  ['Quick Cabs', 'Transport', 'UPI', 90, 750],
  ['Home Needs Mart', 'Shopping', 'Card', 400, 5200],
  ['Spice Route Kitchen', 'Food & drink', 'Card', 450, 2600],
  ['ATM withdrawal', 'Cash', 'ATM', 500, 10000],
];

interface Profile {
  user: Omit<User, 'failedLogins' | 'lockedUntil' | 'perTxnLimit' | 'dailyLimit' | 'prefs' | 'createdAt' | 'password'> & Partial<User>;
  accounts: { type: 'savings' | 'current'; balance: number; number: string }[];
  txns: number;
  days: number;
  salary?: [string, number];
  seed: number;
  extras?: (ctx: Ctx) => void;
}

interface Ctx { db: DB; user: User; accounts: Account[]; rng: () => number; ref: () => string; id: (p: string) => string; }

const PROFILES: Profile[] = [
  {
    user: { id: 'u_aarav', email: 'aarav@bankofbugs.test', name: 'Aarav Sharma', phone: '9876543210', dob: '1991-04-12', pan: 'ABCPS1234F', address: '12, 4th Cross, Indiranagar, Bengaluru 560038' },
    accounts: [{ type: 'savings', balance: r(124500), number: '501000004217' }, { type: 'current', balance: r(58200), number: '502000008830' }],
    txns: 140, days: 180, salary: ['Salary, Acme Labs', 98000], seed: 11,
  },
  {
    user: { id: 'u_nisha', email: 'nisha@bankofbugs.test', name: 'Nisha Verma', phone: '9123456780', dob: '2001-09-23', pan: 'BXVPV5678K', address: '7, Lake View Road, Pune 411001' },
    accounts: [{ type: 'savings', balance: 0, number: '501000006104' }],
    txns: 0, days: 0, seed: 22,
  },
  {
    user: { id: 'u_leo', email: 'leo@bankofbugs.test', name: 'Leo Fernandes', phone: '9988776655', dob: '1987-02-03', pan: 'CFRPF9012L', address: '33, Church Street, Panaji 403001', lockedUntil: Date.UTC(2100, 0, 1), failedLogins: 3 },
    accounts: [{ type: 'savings', balance: r(42000), number: '501000007751' }],
    txns: 30, days: 60, salary: ['Salary, Coastline Hotels', 52000], seed: 33,
  },
  {
    user: { id: 'u_priya', email: 'priya@bankofbugs.test', name: 'Priya Nair', phone: '9445566778', dob: '1984-11-30', pan: 'DNRPN3456M', address: '501, Sea Breeze Towers, Bandra West, Mumbai 400050', dailyLimit: r(500000), perTxnLimit: r(200000) },
    accounts: [{ type: 'savings', balance: r(845000), number: '501000009902' }, { type: 'current', balance: r(312000), number: '502000003318' }],
    txns: 540, days: 365, salary: ['Salary, Northstar Capital', 285000], seed: 44,
  },
  {
    user: { id: 'u_omar', email: 'omar@bankofbugs.test', name: 'Omar Khan', phone: '9001122334', dob: '1996-06-18', pan: 'EKHPK7890N', address: '18, Old Market Lane, Hyderabad 500002' },
    accounts: [{ type: 'savings', balance: r(1250.75), number: '501000003366' }],
    txns: 40, days: 90, seed: 55,
  },
];

export function createSeed(): DB {
  const db: DB = {
    version: SEED_VERSION, seq: 1000, users: [], accounts: [], transactions: [], beneficiaries: [], cards: [],
    userBillers: [], billPayments: [], notifications: [], tickets: [], challenges: [], sessions: [],
    config: { ...DEFAULT_CONFIG }, log: [],
  };
  let refSeq = 10_000_000;
  const ref = () => 'BOB' + (refSeq++);
  const idSeq: Record<string, number> = {};
  const id = (p: string) => { idSeq[p] = (idSeq[p] || 0) + 1; return `${p}_${String(idSeq[p]).padStart(3, '0')}`; };

  for (const p of PROFILES) {
    const rng = mulberry32(p.seed);
    const user: User = {
      failedLogins: 0, lockedUntil: 0, perTxnLimit: r(50000), dailyLimit: r(100000),
      prefs: { theme: 'light', emailAlerts: true, smsAlerts: true, marketing: false, loginOtp: true },
      createdAt: SEED_NOW - (p.days + 30) * DAY, password: DEMO_PASSWORD,
      ...p.user,
    } as User;
    db.users.push(user);
    const accounts: Account[] = p.accounts.map((a) => ({
      id: id('acc'), userId: user.id, type: a.type, name: a.type === 'savings' ? 'Savings account' : 'Current account',
      number: a.number, ifsc: 'BOBX0001337', branch: 'Bank of Bugs, ' + user.address.split(',').slice(-1)[0].trim().replace(/\s\d+$/, ''),
      balance: a.balance, status: 'active', openedAt: user.createdAt,
    }));
    db.accounts.push(...accounts);
    const ctx: Ctx = { db, user, accounts, rng, ref, id };
    seedBeneficiaries(ctx);
    if (p.txns) seedTransactions(ctx, p);
    seedCards(ctx);
    seedBills(ctx);
    seedNotifications(ctx);
  }
  seedTickets(db, id);
  db.transactions.sort((a, b) => b.createdAt - a.createdAt);
  return db;
}

const BENEFS: Record<string, [string, string, string, string, boolean][]> = {
  u_aarav: [['Asha Rao', 'Asha', '601200001234', 'BOBX0001337', true], ['Rahul Mehta', 'Rahul', '330011224455', 'NPTR0000420', true], ['Kavya Iyer', 'Landlord', '778899001122', 'HSBG0000101', true]],
  u_leo: [['Maria Fernandes', 'Mum', '601200005566', 'BOBX0001337', true]],
  u_priya: [['Arjun Nair', 'Arjun', '601200007788', 'BOBX0001337', true], ['Sea Breeze Society', 'Maintenance', '440055667788', 'FLKY0000777', true], ['Dr. Leela Menon', 'Doctor', '990011223344', 'EDGE0000404', true], ['Rohan Kapoor', 'Rohan', '330099887766', 'NPTR0000420', true]],
  u_omar: [['Sunil Das', 'Sunil', '601200009911', 'BOBX0001337', true], ['Meera Pillai', 'Meera', '445566778899', 'HSBG0000101', false]],
};

function seedBeneficiaries({ db, user, id }: Ctx) {
  for (const [name, nickname, acct, ifsc, verified] of BENEFS[user.id] || []) {
    db.beneficiaries.push({ id: id('ben'), userId: user.id, name, nickname, accountNumber: acct, ifsc, bank: BANKS[ifsc.slice(0, 4)], verified, createdAt: user.createdAt + 5 * DAY });
  }
}

function seedTransactions(ctx: Ctx, p: Profile) {
  const { db, user, accounts, rng, ref } = ctx;
  const pick = <T,>(xs: T[]) => xs[Math.floor(rng() * xs.length)];
  const between = (min: number, max: number) => {
    if (min === max) return r(min);
    const v = min + rng() * (max - min);
    return min >= 500 && max >= 5000 ? r(Math.round(v / 500) * 500) : r(Math.round(v * 100) / 100);
  };
  const out: Txn[] = [];
  const benefs = db.beneficiaries.filter((b) => b.userId === user.id);
  const main = accounts[0];
  const push = (t: Omit<Txn, 'id' | 'userId' | 'remarks'> & { remarks?: string }) => out.push({ id: '', userId: user.id, remarks: '', ...t });

  // Monthly salary and rent anchors
  for (let m = 0; m * 30 < p.days; m++) {
    const at = SEED_NOW - (m * 30 + 0.6) * DAY;
    if (p.salary) push({ accountId: main.id, direction: 'credit', amount: r(p.salary[1]), counterparty: p.salary[0], category: 'Income', method: 'NEFT', status: 'success', createdAt: at, remarks: 'Monthly salary' });
    const landlord = benefs.find((b) => b.nickname === 'Landlord' || b.nickname === 'Maintenance');
    if (landlord) push({ accountId: main.id, direction: 'debit', amount: landlord.nickname === 'Landlord' ? r(32000) : r(8500), counterparty: landlord.name, category: 'Housing', method: 'IMPS', status: 'success', createdAt: at + 0.2 * DAY, beneficiaryId: landlord.id, remarks: landlord.nickname === 'Landlord' ? 'Rent' : 'Society maintenance' });
  }
  const remaining = p.txns - out.length;
  for (let i = 0; i < remaining; i++) {
    const at = SEED_NOW - Math.floor(rng() * p.days * DAY) - 3_600_000;
    const acct = accounts.length > 1 && rng() < 0.25 ? accounts[1] : main;
    const roll = rng();
    if (roll < 0.12 && benefs.length) {
      const b = pick(benefs);
      push({ accountId: acct.id, direction: 'debit', amount: between(500, 15000), counterparty: b.name, category: 'Transfer', method: rng() < 0.7 ? 'IMPS' : 'NEFT', status: 'success', createdAt: at, beneficiaryId: b.id, remarks: pick(['Dinner split', 'Trip share', 'Gift', 'Loan repayment', '']) });
    } else if (roll < 0.2) {
      push({ accountId: acct.id, direction: 'credit', amount: between(200, 6000), counterparty: pick(['Asha Rao', 'Rahul Mehta', 'Vikram Singh', 'Neha Joshi', 'Refund, Home Needs Mart']), category: rng() < 0.7 ? 'Transfer' : 'Refund', method: 'UPI', status: 'success', createdAt: at });
    } else {
      const [name, category, method, min, max] = pick(SPEND);
      push({ accountId: acct.id, direction: 'debit', amount: between(min, max), counterparty: name, category, method, status: 'success', createdAt: at });
    }
  }
  // Profile-specific edge cases
  if (user.id === 'u_omar') {
    push({ accountId: main.id, direction: 'debit', amount: r(2500), counterparty: 'Sunil Das', category: 'Transfer', method: 'IMPS', status: 'failed', createdAt: SEED_NOW - 2 * DAY, failureReason: 'Not enough balance.', remarks: 'Rent share' });
    push({ accountId: main.id, direction: 'debit', amount: r(13), counterparty: 'Meera Pillai', category: 'Transfer', method: 'IMPS', status: 'failed', createdAt: SEED_NOW - 4 * DAY, failureReason: 'The bank could not complete this transfer.' });
    push({ accountId: main.id, direction: 'debit', amount: r(666), counterparty: 'Home Needs Mart', category: 'Shopping', method: 'Card', status: 'reversed', createdAt: SEED_NOW - 6 * DAY, remarks: 'Reversed by merchant' });
    push({ accountId: main.id, direction: 'credit', amount: r(666), counterparty: 'Reversal, Home Needs Mart', category: 'Refund', method: 'Card', status: 'success', createdAt: SEED_NOW - 6 * DAY + 3_600_000 });
  }
  if (user.id === 'u_priya') {
    push({ accountId: main.id, direction: 'debit', amount: r(45000), counterparty: 'Rohan Kapoor', category: 'Transfer', method: 'NEFT', status: 'pending', createdAt: SEED_NOW - 0.2 * DAY, remarks: 'Held for review' });
    push({ accountId: main.id, direction: 'debit', amount: r(777), counterparty: 'Spice Route Kitchen', category: 'Food & drink', method: 'Card', status: 'pending', createdAt: SEED_NOW - 0.1 * DAY });
  }
  out.sort((a, b) => a.createdAt - b.createdAt);
  // Running balances: walk backwards from today's balance per account
  for (const acct of accounts) {
    let bal = acct.balance;
    const mine = out.filter((t) => t.accountId === acct.id).sort((a, b) => b.createdAt - a.createdAt);
    for (const t of mine) {
      t.balanceAfter = bal;
      if (t.status === 'success' || t.status === 'pending') bal += t.direction === 'debit' ? t.amount : -t.amount;
    }
  }
  for (const t of out) t.id = ref();
  db.transactions.push(...out);
}

function cardNo(seed: number, prefix: string) {
  const rng = mulberry32(seed);
  let s = prefix;
  while (s.length < 15) s += Math.floor(rng() * 10);
  // Luhn check digit
  let sum = 0;
  for (let i = 0; i < 15; i++) { let d = +s[14 - i]; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } sum += d; }
  return s + ((10 - (sum % 10)) % 10);
}

function seedCards({ db, user, accounts, id }: Ctx) {
  const holder = user.name.toUpperCase();
  const lim = (daily: number) => ({ daily: r(daily), atm: r(25000), online: true, international: false, contactless: true });
  const mk = (kind: Card['kind'], network: Card['network'], prefix: string, seed: number, expiry: string, status: Card['status'], acct = accounts[0]): Card => ({
    id: id('card'), userId: user.id, accountId: acct.id, kind, network, number: cardNo(seed, prefix), cvv: String(100 + (seed * 37) % 900), holder, expiry, status, limits: lim(kind === 'credit' ? 150000 : 50000),
  });
  const set: Record<string, Card[]> = {
    u_aarav: [mk('debit', 'Visa', '4111', 101, '09/29', 'active'), mk('credit', 'Mastercard', '5412', 102, '03/30', 'active', accounts[1])],
    u_nisha: [mk('debit', 'RuPay', '6521', 201, '11/31', 'active')],
    u_leo: [mk('debit', 'Visa', '4111', 301, '05/28', 'active')],
    u_priya: [mk('debit', 'Visa', '4111', 401, '12/30', 'active'), mk('debit', 'Mastercard', '5412', 402, '08/26', 'expired', accounts[1])],
    u_omar: [mk('debit', 'RuPay', '6521', 501, '02/29', 'frozen')],
  };
  db.cards.push(...(set[user.id] || []));
}

function seedBills({ db, user, accounts, id }: Ctx) {
  const regs: Record<string, [string, string, string][]> = {
    u_aarav: [['volt', '1234567890', 'Home electricity'], ['ping', '9876543210', 'My phone']],
    u_priya: [['volt', '2233445566', 'Flat 501 power'], ['byte', 'BB55667788', 'Home internet'], ['skybox', '10293847561', 'TV']],
    u_omar: [['volt', '5566778800', 'Room electricity']],
  };
  for (const [billerId, consumer, nickname] of regs[user.id] || []) {
    const ub: UserBiller = { id: id('ubl'), userId: user.id, billerId, consumerNumber: consumer, nickname, createdAt: user.createdAt + 10 * DAY };
    db.userBillers.push(ub);
  }
  if (user.id === 'u_priya') {
    const [volt, byte] = db.userBillers.filter((u) => u.userId === user.id);
    const mk = (ub: UserBiller, amount: number, date: string): BillPayment => ({ id: id('pay'), userId: user.id, userBillerId: ub.id, accountId: accounts[0].id, amount: r(amount), status: 'scheduled', scheduledFor: date, attempts: 0, createdAt: SEED_NOW, updatedAt: SEED_NOW });
    db.billPayments.push(mk(volt, 3240.5, '2027-01-05'), mk(byte, 1179, '2027-01-10'));
  }
  if (user.id === 'u_aarav') {
    const [volt] = db.userBillers.filter((u) => u.userId === user.id);
    db.billPayments.push({ id: id('pay'), userId: user.id, userBillerId: volt.id, accountId: accounts[0].id, amount: r(1840), status: 'paid', attempts: 1, createdAt: SEED_NOW - 25 * DAY, updatedAt: SEED_NOW - 25 * DAY });
  }
}

function seedNotifications({ db, user, id }: Ctx) {
  const n = (kind: Notification['kind'], title: string, body: string, daysAgo: number, read: boolean) =>
    db.notifications.push({ id: id('ntf'), userId: user.id, kind, title, body, createdAt: SEED_NOW - daysAgo * DAY, read });
  if (user.id === 'u_nisha') { n('info', 'Welcome to Bank of Bugs', 'Your savings account is ready. Add money or a beneficiary to get started.', 0.1, false); return; }
  n('security', 'New sign-in on Chrome, Windows', 'If this wasn’t you, change your password now.', 0.3, false);
  n('transaction', 'Salary credited', 'Your monthly salary has been credited to your savings account.', 0.6, false);
  n('bill', 'Electricity bill due soon', 'Your Volt Power Company bill is due in 5 days.', 2, true);
  n('info', 'Statement ready', 'Your November statement is ready to download.', 1, true);
  if (user.id === 'u_omar') {
    const card = db.cards.find((c) => c.userId === user.id);
    n('card', 'Card frozen', `Your RuPay debit card ending ${card ? card.number.slice(-4) : ''} is frozen. Unfreeze it any time from Cards.`, 3, false);
  }
}

function seedTickets(db: DB, id: (p: string) => string) {
  const t = (userId: string, subject: string, category: string, status: Ticket['status'], daysAgo: number, msgs: [Ticket['messages'][0]['from'], string][]) => {
    const at = SEED_NOW - daysAgo * DAY;
    db.tickets.push({ id: id('tkt').replace('tkt_', 'TKT-'), userId, subject, category, status, createdAt: at, updatedAt: at + DAY,
      messages: msgs.map(([from, text], i) => ({ from, text, at: at + i * 3_600_000 })) });
  };
  t('u_aarav', 'Card declined at a petrol pump', 'Cards', 'resolved', 20, [['user', 'My debit card was declined at Fuel Point even though I had balance.'], ['agent', 'The merchant’s terminal was offline. Your card is working normally. Sorry for the trouble.']]);
  t('u_aarav', 'Update my address', 'Account', 'open', 2, [['user', 'I moved recently. How do I change my communication address?'], ['agent', 'You can change it yourself in Profile. If you need proof of address updated, reply here and we’ll help.']]);
  t('u_omar', 'Transfer failed but amount shown', 'Transfers', 'in_progress', 4, [['user', 'A transfer of ₹13 to Meera failed. Will I get the money back?'], ['agent', 'Failed transfers never leave your account. We’re checking the status with the other bank.']]);
}

/** Stable bill details derived from the consumer number, so the same number always gets the same bill. */
export function billFor(consumerNumber: string, now: number) {
  let h = 0;
  for (const c of consumerNumber) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const amount = r(300 + (h % 4500) + ((h >> 7) % 100) / 100);
  const due = new Date(now + (7 + (h % 14)) * DAY);
  return { amount, dueDate: due.toISOString().slice(0, 10), billNumber: 'BL' + String(h % 100_000_000).padStart(8, '0'), period: billPeriod(now) };
}
function billPeriod(now: number) {
  const d = new Date(now);
  const m = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return m.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
}
