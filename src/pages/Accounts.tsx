import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftRight, Copy, Eye, EyeOff, FileText, Send } from 'lucide-react';
import { api } from '../api/client';
import { fmtDate, useDocumentTitle, useLoad } from '../app/hooks';
import type { Account, Txn } from '../backend/types';
import { usd, maskAccount } from '../backend/money';
import { Button, Card, EmptyState, PageHeader, Skeleton, StatusBadge, useToast } from '../components/ui';
import { LoadError, TxnDrawer, TxnRow } from './shared';
import { Figure } from '../components/Visuals';

type Acct = Account & { monthIn: number; monthOut: number };

export function AccountsPage() {
  useDocumentTitle('Accounts');
  const { data, error, loading, reload } = useLoad(() => api<{ accounts: Acct[] }>('GET', '/accounts'));
  return (
    <>
      <PageHeader title="Accounts" subtitle="Your balances and account details." />
      {error && <LoadError message={error.message} onRetry={reload} testId="accounts-error" />}
      {loading && !data ? <div className="tiles"><Skeleton variant="rect" height="200px" /><Skeleton variant="rect" height="200px" /></div> : (
        <div className="acct-list" data-testid="accounts-list">
          {data?.accounts.map((a) => (
            <section key={a.id} className="sheet acct-row" style={{ position: 'relative' }} aria-labelledby={`acct-${a.id}`} data-testid={`account-card-${a.type}`}>
              {(a.monthIn || a.monthOut) ? <span className={`tag${a.monthIn - a.monthOut < 0 ? ' tag--coral' : ''}`} data-testid={`account-net-${a.type}`}>{a.monthIn - a.monthOut < 0 ? '\u2193 ' : '\u2191 '}{usd(Math.abs(a.monthIn - a.monthOut))} this month</span> : null}
              <div className="acct-row__id">
                <h2 id={`acct-${a.id}`}>{a.name}</h2>
                <p className="small text-2 bob-num">{maskAccount(a.number)}, routing {a.routing}</p>
                <p className="small text-2">{a.branch}</p>
                {a.status !== 'active' && <StatusBadge status={a.status} />}
              </div>
              <div className="acct-row__bal">
                <span className="small text-2">Available balance</span>
                <Figure cents={a.balance} size="lg" testId={`account-${a.type}-balance`} />
              </div>
              <dl className="acct-row__month">
                <div><dt>In this month</dt><dd className="bob-num credit">{a.monthIn ? '+' + usd(a.monthIn) : '\u2014'}</dd></div>
                <div><dt>Out this month</dt><dd className="bob-num">{a.monthOut ? '\u2212' + usd(a.monthOut) : '\u2014'}</dd></div>
              </dl>
              <div className="acct-row__act">
                <Link to={`/transfer?from=${a.id}`} className="act act--primary" data-testid={`account-send-${a.type}`}>Send money</Link>
                <Link to={`/accounts/${a.id}`} className="act" data-testid={`account-details-${a.type}`}>Details</Link>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

export function AccountDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [reveal, setReveal] = useState(false);
  const [openTxn, setOpenTxn] = useState<string | null>(null);
  const { data, error, loading, reload } = useLoad(() => api<{ account: Account; recent: Txn[] }>('GET', `/accounts/${id}`), [id]);
  const a = data?.account;
  useDocumentTitle(a ? a.name : 'Account');

  if (error) return <><PageHeader title="Account" crumbs={[{ label: 'Accounts', to: '/accounts' }, { label: 'Account' }]} /><LoadError message={error.message} onRetry={reload} testId="account-error" /></>;
  if (loading || !a) return <Skeleton variant="rect" height="320px" />;

  const copy = (text: string, what: string) => { navigator.clipboard?.writeText(text).catch(() => {}); toast({ tone: 'success', title: `${what} copied` }); };
  return (
    <>
      <PageHeader title={a.name} crumbs={[{ label: 'Accounts', to: '/accounts' }, { label: a.name }]}
        actions={<>
          <Button variant="secondary" icon={FileText} onClick={() => navigate(`/statements?account=${a.id}`)} testId="account-statements">Statements</Button>
          <Button icon={Send} onClick={() => navigate(`/transfer?from=${a.id}`)} testId="account-send">Send money</Button>
        </>}
      />
      <div className="grid-12">
        <div className="span-5 stack-lg">
          <Card title="Balance" testId="account-balance-card">
            <div className="acct-tile__bal" style={{ fontSize: 36, lineHeight: '44px' }} data-testid="account-balance">{usd(a.balance)}</div>
            <p className="small text-2">Available now <StatusBadge status={a.status} testId="account-status" /></p>
          </Card>
          <Card title="Account details" testId="account-details">
            <dl className="kv">
              <dt>Account number</dt>
              <dd className="row" style={{ gap: 4 }}>
                <span className="bob-num" data-testid="account-number">{reveal ? a.number : maskAccount(a.number).padStart(12, '•')}</span>
                <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} aria-label={reveal ? 'Hide account number' : 'Show account number'} aria-pressed={reveal} onClick={() => setReveal((r) => !r)} data-testid="account-number-toggle">
                  {reveal ? <EyeOff size={16} strokeWidth={1.75} aria-hidden /> : <Eye size={16} strokeWidth={1.75} aria-hidden />}
                </button>
                <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Copy account number" onClick={() => copy(a.number, 'Account number')} data-testid="account-number-copy"><Copy size={16} strokeWidth={1.75} aria-hidden /></button>
              </dd>
              <dt>Routing number</dt><dd className="row" style={{ gap: 4 }}><span className="bob-num" data-testid="account-routing">{a.routing}</span>
                <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Copy routing number" onClick={() => copy(a.routing, 'Routing number')} data-testid="account-routing-copy"><Copy size={16} strokeWidth={1.75} aria-hidden /></button></dd>
              <dt>Type</dt><dd style={{ textTransform: 'capitalize' }}>{a.type}</dd>
              <dt>Branch</dt><dd>{a.branch}</dd>
              <dt>Opened</dt><dd>{fmtDate(a.openedAt)}</dd>
            </dl>
          </Card>
        </div>
        <section className="list-card span-7" aria-labelledby="acct-recent" data-testid="account-recent">
          <div className="list-head"><h2 id="acct-recent">Recent transactions</h2><Link to={`/transactions?accountId=${a.id}`} data-testid="account-all-transactions">See all</Link></div>
          {data!.recent.length === 0
            ? <EmptyState icon={ArrowLeftRight} title="No transactions yet" message="Transactions on this account will show up here." testId="account-recent-empty" />
            : data!.recent.map((t) => <TxnRow key={t.id} t={t} onClick={() => setOpenTxn(t.id)} />)}
        </section>
      </div>
      <TxnDrawer id={openTxn} onClose={() => setOpenTxn(null)} />
    </>
  );
}
