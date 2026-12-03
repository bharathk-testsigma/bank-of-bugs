// Bank of Bugs — data model shared by the simulated backend and the app.
// All money is stored in paise (integers) to avoid floating-point errors.

export type TxnStatus = 'success' | 'pending' | 'failed' | 'reversed';
export type Direction = 'debit' | 'credit';

export interface Prefs {
  theme: 'light' | 'dark' | 'system';
  emailAlerts: boolean;
  smsAlerts: boolean;
  marketing: boolean;
  loginOtp: boolean;
}

export interface User {
  id: string;
  email: string;
  password: string;
  name: string;
  phone: string;
  dob: string;
  pan: string;
  address: string;
  failedLogins: number;
  lockedUntil: number;
  perTxnLimit: number;
  dailyLimit: number;
  prefs: Prefs;
  createdAt: number;
}
export type PublicUser = Omit<User, 'password'>;

export interface Account {
  id: string;
  userId: string;
  type: 'savings' | 'current';
  name: string;
  number: string;
  ifsc: string;
  branch: string;
  balance: number;
  status: 'active' | 'frozen';
  openedAt: number;
}

export interface Txn {
  id: string;
  userId: string;
  accountId: string;
  direction: Direction;
  amount: number;
  counterparty: string;
  category: string;
  method: string;
  status: TxnStatus;
  remarks: string;
  createdAt: number;
  settleAt?: number;
  reverseAt?: number;
  failureReason?: string;
  beneficiaryId?: string;
  balanceAfter?: number;
}

export interface Beneficiary {
  id: string;
  userId: string;
  name: string;
  nickname: string;
  accountNumber: string;
  ifsc: string;
  bank: string;
  verified: boolean;
  createdAt: number;
}

export interface CardLimits { daily: number; atm: number; online: boolean; international: boolean; contactless: boolean; }

export interface Card {
  id: string;
  userId: string;
  accountId: string;
  kind: 'debit' | 'credit';
  network: 'Visa' | 'RuPay' | 'Mastercard';
  number: string;
  cvv: string;
  holder: string;
  expiry: string;
  status: 'active' | 'frozen' | 'blocked' | 'expired';
  limits: CardLimits;
  replacedBy?: string;
}
export type PublicCard = Omit<Card, 'number' | 'cvv'> & { last4: string };

export interface Biller {
  id: string;
  name: string;
  category: 'electricity' | 'mobile' | 'broadband' | 'water' | 'gas' | 'dth';
  fieldLabel: string;
  fieldPattern: string;
  fieldHint: string;
}

export interface UserBiller { id: string; userId: string; billerId: string; consumerNumber: string; nickname: string; createdAt: number; }

export interface BillPayment {
  id: string;
  userId: string;
  userBillerId: string;
  accountId: string;
  amount: number;
  status: 'scheduled' | 'paid' | 'failed' | 'cancelled';
  scheduledFor?: string;
  attempts: number;
  txnId?: string;
  createdAt: number;
  updatedAt: number;
  failureReason?: string;
}

export interface Notification {
  id: string;
  userId: string;
  kind: 'transaction' | 'security' | 'card' | 'bill' | 'support' | 'info';
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
}

export interface TicketMessage { from: 'user' | 'agent'; text: string; at: number; }
export interface Ticket {
  id: string;
  userId: string;
  subject: string;
  category: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: number;
  updatedAt: number;
  messages: TicketMessage[];
}

export interface Challenge {
  id: string;
  purpose: string;
  userId: string | null;
  payload: any;
  sentTo: string;
  expiresAt: number;
  attempts: number;
  resends: number;
  requiresOtp: boolean;
}
export interface PublicChallenge { id: string; purpose: string; sentTo: string; expiresAt: number; attemptsLeft: number; resendsLeft: number; }

export interface Session { token: string; userId: string; lastActive: number; createdAt: number; }

export type Outcome = 'auto' | 'success' | 'failed' | 'pending' | 'reversed';
export interface PlaygroundConfig {
  latencyMs: number;
  failNextCalls: number;
  failAllCalls: boolean;
  transferOutcome: Outcome;
  billOutcome: Outcome;
  idleMinutes: number;
}

export interface LogEntry { at: number; method: string; path: string; status: number; ms: number; code?: string; }

export interface DB {
  version: number;
  seq: number;
  users: User[];
  accounts: Account[];
  transactions: Txn[];
  beneficiaries: Beneficiary[];
  cards: Card[];
  userBillers: UserBiller[];
  billPayments: BillPayment[];
  notifications: Notification[];
  tickets: Ticket[];
  challenges: Challenge[];
  sessions: Session[];
  config: PlaygroundConfig;
  log: LogEntry[];
}

export interface ApiRequest { method: string; path: string; query: Record<string, string>; body: any; token: string | null; }
export interface ApiResponse { status: number; body: any; networkError?: boolean; }
