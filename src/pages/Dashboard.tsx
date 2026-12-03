import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, CreditCard, PiggyBank, Send, UserPlus, Wallet, Zap } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../app/auth';
import { useDocumentTitle, useLoad } from '../app/hooks';
import type { Account, PublicCard, Txn } from '../backend/types';
import { usd, maskAccount } from '../backend/money';
import { HexBadge, HexLattice, SpendBars, Sparkline } from '../components/Visuals';
import { Alert, Button, EmptyState, Skeleton, StatusBadge } from '../components/ui';
import { TxnRow } from './shared';

type Dash = {
  accounts: (Account & { monthIn: number; monthOut: number })[]; recent: Txn[]; upcoming: any[]; cards: PublicCard[]; total: number;
  trend: { date: string; balance: number }[]; spend: { category: string; amount: number }[]; moneyIn: number; moneyOut: number;
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation() as { state?: { welcome?: boolean } };
  const { data, error, loading, reload } = useLoad(() => api<Dash>('GET', '/dashboard'));
  const first = user?.name.split(' ')[0];
  const trend = data?.trend || [];
  const change = trend.length ? trend[trend.length - 1].balance - trend[0].balance : 0;

  return (
    <div className="stack-lg">
      {loc.state?.welcome && <Alert tone="success" title="Your account is open" testId="welcome-alert">Welcome to Bank of Bugs, {first}. Your checking account and debit card are ready.</Alert>}
      {error && <Alert tone="error" title="We couldn’t load your dashboard" actions={[{ label: 'Try again', onClick: () => reload(), testId: 'dashboard-retry' }]} testId="dashboard-error">{error.message}</Alert>}

      <section className="hero2" aria-labelledby="total-label" data-testid="dashboard-hero">
        <HexLattice className="hero2__lattice" color="rgba(255,255,255,0.06)" size={26} />
        <div className="hero2__main">
          <div>
            <p className="hero2__greet">{greeting()}, {first}</p>
            <p className="hero2__greet" id="total-label" style={{ marginTop: 14 }}>Total balance</p>
            {loading && !data ? <span className="bob-skel" style={{ height: 44, width: 260, display: 'block', opacity: .2, marginTop: 8 }} />
              : <div className="hero2__amount" data-testid="dashboard-total">{usd(data?.total || 0)}</div>}
          </div>
          <div className="hero2__flows" data-testid="dashboard-flows">
            <span>In, last 30 days <strong>+{usd(data?.moneyIn || 0)}</strong></span>
            <span>Out <strong>{'−'}{usd(data?.moneyOut || 0)}</strong></span>
          </div>
        </div>
        <div className="hero2__chart">
          {trend.length > 1 && <>
            <p className="hero2__chart-label">{change >= 0 ? 'Up' : 'Down'} {usd(Math.abs(change))} in the last 30 days</p>
            <Sparkline points={trend.map((t) => t.balance)} height={120} color="#FFFFFF" fill="rgba(122,167,255,0.16)" label={`Balance over the last 30 days, now ${usd(data?.total || 0)}`} />
          </>}
        </div>
      </section>

      <nav className="quick2" aria-label="Quick actions">
        <Link to="/transfer" data-testid="quick-send"><HexBadge icon={Send} tone="blue" size={40} /><span>Send money<small>To a recipient or your accounts</small></span></Link>
        <Link to="/bills" data-testid="quick-pay-bill"><HexBadge icon={Zap} tone="teal" size={40} /><span>Pay a bill<small>Electric, phone, internet</small></span></Link>
        <Link to="/recipients?add=1" data-testid="quick-add-recipient"><HexBadge icon={UserPlus} tone="violet" size={40} /><span>Add a recipient<small>Verify with a code</small></span></Link>
        <Link to="/cards" data-testid="quick-cards"><HexBadge icon={CreditCard} tone="slate" size={40} /><span>Manage cards<small>Freeze, limits, details</small></span></Link>
      </nav>

      <section aria-labelledby="accounts-h">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 id="accounts-h" style={{ font: '600 20px/28px var(--font-sans)' }}>Your accounts</h2>
          <Link to="/accounts" data-testid="dashboard-all-accounts">View all</Link>
        </div>
        {loading && !data ? <div className="tiles"><Skeleton variant="rect" height="120px" /><Skeleton variant="rect" height="120px" /></div> : (
          <div className="tiles">
            {data?.accounts.map((a) => (
              <Link key={a.id} to={`/accounts/${a.id}`} className="acct2" data-testid={`account-tile-${a.type}`}>
                <HexBadge icon={a.type === 'savings' ? PiggyBank : Wallet} tone={a.type === 'savings' ? 'teal' : 'blue'} size={44} />
                <div className="grow">
                  <div className="row-between"><span className="acct2__name">{a.name}</span><span className="small text-2 bob-num">{maskAccount(a.number)}</span></div>
                  <div className="acct2__bal" data-testid={`account-balance-${a.type}`}>{usd(a.balance)}</div>
                  <div className="acct2__meta"><span>In <span className="text-success">+{usd(a.monthIn)}</span></span><span>Out {'−'}{usd(a.monthOut)}</span>{a.status !== 'active' && <StatusBadge status={a.status} />}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="grid-12" style={{ alignItems: 'start' }}>
        <section className="list-card span-7" aria-labelledby="recent-h" data-testid="recent-transactions">
          <div className="list-head"><h2 id="recent-h">Recent activity</h2><Link to="/transactions" data-testid="dashboard-all-transactions">See all</Link></div>
          {loading && !data ? <div style={{ padding: '0 24px 16px' }}><Skeleton variant="row" count={4} /></div>
            : data && data.recent.length === 0 ? (
              <EmptyState icon={ArrowLeftRight} title="No transactions yet" message="Money you send and receive will show up here." actions={<Button onClick={() => navigate('/transfer')} testId="empty-send-money">Send money</Button>} testId="recent-empty" />
            ) : data?.recent.map((t) => <TxnRow key={t.id} t={t} onClick={() => navigate(`/transactions?open=${t.id}`)} />)}
        </section>

        <div className="span-5 stack-lg">
          <section className="list-card" aria-labelledby="spend-h" data-testid="dashboard-spending">
            <div className="list-head"><h2 id="spend-h">Spending, last 30 days</h2><span className="bob-num text-2" style={{ fontWeight: 600 }}>{usd(data?.moneyOut || 0)}</span></div>
            {loading && !data ? <div style={{ padding: '0 24px 16px' }}><Skeleton variant="text" lines={4} /></div>
              : data && data.spend.length === 0 ? <p className="text-2" style={{ padding: '0 24px 20px' }} data-testid="spend-empty">No spending in the last 30 days.</p>
              : <SpendBars rows={data?.spend || []} limit={5} />}
          </section>
          <section className="list-card" aria-labelledby="upcoming-h" data-testid="upcoming-payments">
            <div className="list-head"><h2 id="upcoming-h">Upcoming payments</h2><Link to="/bills?tab=scheduled" data-testid="dashboard-scheduled">Manage</Link></div>
            {loading && !data ? <div style={{ padding: '0 24px 16px' }}><Skeleton variant="text" lines={2} /></div>
              : data && data.upcoming.length === 0 ? <p className="text-2" style={{ padding: '0 24px 20px' }} data-testid="upcoming-empty">No scheduled payments.</p>
              : (
                <ul style={{ listStyle: 'none', margin: 0, padding: '0 24px 16px' }}>
                  {data?.upcoming.map((p) => (
                    <li key={p.id} className="row-between" style={{ padding: '10px 0', borderTop: '1px solid var(--border)', flexWrap: 'nowrap' }} data-testid={`upcoming-${p.id}`}>
                      <div className="row" style={{ flexWrap: 'nowrap' }}><HexBadge icon={Zap} tone="teal" size={32} /><div><strong>{p.nickname}</strong><div className="small text-2">{p.billerName}, {new Date(p.scheduledFor + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div></div></div>
                      <span className="bob-num" style={{ fontWeight: 600 }}>{usd(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
          </section>
          <section className="list-card" aria-labelledby="cards-h" data-testid="dashboard-cards">
            <div className="list-head"><h2 id="cards-h">Cards</h2><Link to="/cards" data-testid="dashboard-manage-cards">Manage</Link></div>
            <ul style={{ listStyle: 'none', margin: 0, padding: '0 24px 16px' }}>
              {(data?.cards || []).map((c) => (
                <li key={c.id} className="row-between" style={{ padding: '10px 0', borderTop: '1px solid var(--border)' }}>
                  <div className="row" style={{ flexWrap: 'nowrap' }}><HexBadge icon={CreditCard} tone={c.kind === 'credit' ? 'indigo' : 'blue'} size={32} /><div><strong>{c.network} {c.kind}</strong><div className="small text-2 bob-num">Ending {c.last4}, expires {c.expiry}</div></div></div>
                  <StatusBadge status={c.status} testId={`dashboard-card-${c.last4}-status`} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <p className="small text-2">Bank of Bugs is a simulated bank for testing. Balances aren&rsquo;t real money.</p>
    </div>
  );
}
