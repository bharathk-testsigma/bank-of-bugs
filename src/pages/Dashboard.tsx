import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, CreditCard, Send, UserPlus, Zap } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../app/auth';
import { relDay, useDocumentTitle, useLoad } from '../app/hooks';
import type { Account, PublicCard, Txn } from '../backend/types';
import { inr, maskAccount } from '../backend/money';
import { Alert, Button, EmptyState, Skeleton, StatusBadge } from '../components/ui';
import { TxnRow } from './shared';

type Dash = { accounts: (Account & { monthIn: number; monthOut: number })[]; recent: Txn[]; upcoming: any[]; cards: PublicCard[]; total: number };
const I = { size: 18, strokeWidth: 1.75, 'aria-hidden': true } as const;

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

  return (
    <div className="stack-lg">
      {loc.state?.welcome && <Alert tone="success" title="Your account is open" testId="welcome-alert">Welcome to Bank of Bugs, {first}. Your savings account and debit card are ready.</Alert>}
      {error && <Alert tone="error" title="We couldn’t load your dashboard" actions={[{ label: 'Try again', onClick: () => reload(), testId: 'dashboard-retry' }]} testId="dashboard-error">{error.message}</Alert>}

      <section className="hero" aria-labelledby="total-label" data-testid="dashboard-hero">
        <div>
          <p className="label" id="total-label">{greeting()}, {first}. Total balance</p>
          {loading && !data ? <div style={{ width: 240, marginTop: 10 }}><span className="bob-skel" style={{ height: 36, display: 'block', opacity: .25 }} /></div>
            : <div className="hero__amount" data-testid="dashboard-total">{inr(data?.total || 0)}</div>}
          <p className="hero__meta">Across {data?.accounts.length ?? '…'} {data?.accounts.length === 1 ? 'account' : 'accounts'}</p>
        </div>
        <nav className="quick" aria-label="Quick actions">
          <Link to="/transfer" data-testid="quick-send"><Send {...I} />Send money</Link>
          <Link to="/bills" data-testid="quick-pay-bill"><Zap {...I} />Pay a bill</Link>
          <Link to="/beneficiaries?add=1" data-testid="quick-add-beneficiary"><UserPlus {...I} />Add beneficiary</Link>
          <Link to="/cards" data-testid="quick-cards"><CreditCard {...I} />Cards</Link>
        </nav>
      </section>

      <section aria-labelledby="accounts-h">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 id="accounts-h" style={{ font: '600 20px/28px var(--font-sans)' }}>Your accounts</h2>
          <Link to="/accounts" data-testid="dashboard-all-accounts">View all</Link>
        </div>
        {loading && !data ? <div className="tiles"><Skeleton variant="rect" height="132px" /><Skeleton variant="rect" height="132px" /></div> : (
          <div className="tiles">
            {data?.accounts.map((a) => (
              <Link key={a.id} to={`/accounts/${a.id}`} className="acct-tile" data-testid={`account-tile-${a.type}`}>
                <div className="row-between"><span className="label">{a.name}</span><span className="small text-2 bob-num">{maskAccount(a.number)}</span></div>
                <div className="acct-tile__bal" data-testid={`account-balance-${a.type}`}>{inr(a.balance)}</div>
                <div className="small text-2">Available balance{a.status !== 'active' && <> &middot; <StatusBadge status={a.status} /></>}</div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="grid-12">
        <section className="list-card span-7" aria-labelledby="recent-h" data-testid="recent-transactions">
          <div className="list-head"><h2 id="recent-h">Recent activity</h2><Link to="/transactions" data-testid="dashboard-all-transactions">See all</Link></div>
          {loading && !data ? <div style={{ padding: '0 24px 16px' }}><Skeleton variant="row" count={4} /></div>
            : data && data.recent.length === 0 ? (
              <EmptyState icon={ArrowLeftRight} title="No transactions yet" message="Money you send and receive will show up here." actions={<Button onClick={() => navigate('/transfer')} testId="empty-send-money">Send money</Button>} testId="recent-empty" />
            ) : data?.recent.map((t) => <TxnRow key={t.id} t={t} onClick={() => navigate(`/transactions?open=${t.id}`)} />)}
        </section>

        <div className="span-5 stack-lg">
          <section className="list-card" aria-labelledby="upcoming-h" data-testid="upcoming-payments">
            <div className="list-head"><h2 id="upcoming-h">Upcoming payments</h2><Link to="/bills?tab=scheduled" data-testid="dashboard-scheduled">Manage</Link></div>
            {loading && !data ? <div style={{ padding: '0 24px 16px' }}><Skeleton variant="text" lines={2} /></div>
              : data && data.upcoming.length === 0 ? <p className="text-2" style={{ padding: '0 24px 20px' }} data-testid="upcoming-empty">No scheduled payments.</p>
              : (
                <ul style={{ listStyle: 'none', margin: 0, padding: '0 24px 16px' }}>
                  {data?.upcoming.map((p) => (
                    <li key={p.id} className="row-between" style={{ padding: '10px 0', borderTop: '1px solid var(--border)' }} data-testid={`upcoming-${p.id}`}>
                      <div><strong>{p.nickname}</strong><div className="small text-2">{p.billerName} &middot; {new Date(p.scheduledFor + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div></div>
                      <span className="bob-num" style={{ fontWeight: 600 }}>{inr(p.amount)}</span>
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
                  <div><strong>{c.network} {c.kind}</strong><div className="small text-2 bob-num">&middot;&middot;&middot;&middot; {c.last4} &middot; exp {c.expiry}</div></div>
                  <StatusBadge status={c.status} testId={`dashboard-card-${c.last4}-status`} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <p className="small text-2">Updated {relDay(Date.now())}. This is a simulated bank for testing; balances aren&rsquo;t real money.</p>
    </div>
  );
}
