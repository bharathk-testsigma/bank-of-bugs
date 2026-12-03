import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Download, UserPlus } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../app/auth';
import { fmtDateTime, splitError, useDocumentTitle, useLoad } from '../app/hooks';
import type { Account, Beneficiary, PublicChallenge, Txn } from '../backend/types';
import { inr, maskAccount, parseAmount } from '../backend/money';
import { OtpModal } from '../components/Otp';
import { Alert, Button, Card, EmptyState, Modal, PageHeader, RadioGroup, Select, Skeleton, TextInput } from '../components/ui';
import { downloadFile } from './shared';

type Review = { amount: number; fee: number; from: { name: string; number: string; balance: number }; to: { name: string; detail: string; bank: string }; remarks: string; mode: string };
type Stage = 'details' | 'review' | 'result';

export function TransferPage() {
  useDocumentTitle('Send money');
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const accts = useLoad(() => api<{ accounts: Account[] }>('GET', '/accounts'));
  const bens = useLoad(() => api<{ beneficiaries: Beneficiary[] }>('GET', '/beneficiaries'));

  const [stage, setStage] = useState<Stage>('details');
  const [toType, setToType] = useState<'beneficiary' | 'own'>(params.get('type') === 'own' ? 'own' : 'beneficiary');
  const [form, setForm] = useState({ fromAccountId: params.get('from') || '', beneficiaryId: params.get('to') || '', toAccountId: '', amount: params.get('amount') || '', remarks: '', mode: 'IMPS' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [challenge, setChallenge] = useState<PublicChallenge | null>(null);
  const [otpRequired, setOtpRequired] = useState(true);
  const [otpOpen, setOtpOpen] = useState(false);
  const [result, setResult] = useState<{ txn: Txn; error?: string } | null>(null);

  const accounts = accts.data?.accounts || [];
  const beneficiaries = bens.data?.beneficiaries || [];
  useEffect(() => {
    if (!form.fromAccountId && accounts.length) setForm((f) => ({ ...f, fromAccountId: accounts[0].id }));
  }, [accounts.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const from = accounts.find((a) => a.id === form.fromAccountId);
  const ben = beneficiaries.find((b) => b.id === form.beneficiaryId);
  const ownTargets = useMemo(() => accounts.filter((a) => a.id !== form.fromAccountId), [accounts, form.fromAccountId]);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setForm({ ...form, [k]: e.target.value }); setErrors((x) => ({ ...x, [k]: '' })); };

  function clientCheck() {
    const e: Record<string, string> = {};
    if (!form.fromAccountId) e.fromAccountId = 'Choose an account to send from.';
    if (toType === 'beneficiary' && !form.beneficiaryId) e.beneficiaryId = 'Choose who to send money to.';
    if (toType === 'own' && !form.toAccountId) e.toAccountId = 'Choose an account to send to.';
    if (!form.amount.trim()) e.amount = 'Enter an amount.';
    else if (isNaN(parseAmount(form.amount))) e.amount = 'Enter an amount in rupees, like 2500 or 2500.50.';
    if (form.remarks.length > 50) e.remarks = 'Keep the note to 50 characters or fewer.';
    return e;
  }

  async function prepare(confirmDuplicate = false) {
    setFormError(null);
    const e = clientCheck();
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setBusy(true);
    try {
      const body = { fromAccountId: form.fromAccountId, toType, beneficiaryId: form.beneficiaryId, toAccountId: form.toAccountId, amount: form.amount, remarks: form.remarks, mode: form.mode, confirmDuplicate };
      const r = await api<{ review: Review; challenge: PublicChallenge; otpRequired: boolean }>('POST', '/transfers', body);
      setReview(r.review); setChallenge(r.challenge); setOtpRequired(r.otpRequired); setStage('review'); setDup(null);
      window.scrollTo(0, 0);
    } catch (err) {
      const s = splitError(err);
      if (s.code === 'DUPLICATE_TRANSFER') setDup(s.message);
      else if (s.field && s.field in form) setErrors({ [s.field]: s.message });
      else setFormError(s.message);
    } finally { setBusy(false); }
  }

  async function confirm(code?: string) {
    try {
      const r = await api<{ txn: Txn; balance: number }>('POST', '/transfers/confirm', { challengeId: challenge!.id, code });
      setOtpOpen(false); setResult({ txn: r.txn }); setStage('result'); refresh();
    } catch (err) {
      const e = err as ApiError;
      if (e.code?.startsWith('OTP_') && e.code !== 'OTP_LOCKED') throw err;
      setOtpOpen(false);
      if (e.code === 'TRANSFER_FAILED') { setResult({ txn: e.data.txn, error: e.message }); setStage('result'); refresh(); return; }
      if (e.code === 'OTP_LOCKED' || e.code === 'CHALLENGE_GONE') { setStage('details'); setFormError(e.message); return; }
      setStage('details');
      if (e.field && e.field in form) setErrors({ [e.field]: e.message }); else setFormError(e.message);
    }
  }
  const [confirming, setConfirming] = useState(false);
  async function onConfirmClick() {
    if (otpRequired) { setOtpOpen(true); return; }
    setConfirming(true);
    try { await confirm(undefined); } finally { setConfirming(false); }
  }

  function reset(keep = false) {
    setStage('details'); setReview(null); setChallenge(null); setResult(null);
    if (!keep) setForm((f) => ({ ...f, amount: '', remarks: '' }));
    accts.reload(true);
  }

  if (accts.loading && !accts.data) return <><PageHeader title="Send money" /><Skeleton variant="rect" height="360px" /></>;
  if (accts.error) return <><PageHeader title="Send money" /><Alert tone="error" actions={[{ label: 'Try again', onClick: () => accts.reload() }]}>{accts.error.message}</Alert></>;

  /* ---------- result ---------- */
  if (stage === 'result' && result) {
    const t = result.txn;
    const tone = result.error ? 'failed' : t.status === 'pending' ? 'pending' : 'success';
    const Icon = tone === 'failed' ? AlertCircle : tone === 'pending' ? Clock : CheckCircle2;
    const heading = tone === 'failed' ? 'Transfer failed' : tone === 'pending' ? 'Transfer is processing' : 'Money sent';
    return (
      <>
        <PageHeader title="Send money" />
        <Card testId="transfer-result" className="transfer-result">
          <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
            <div className={`receipt-ok is-${tone}`}><Icon size={32} strokeWidth={1.75} aria-hidden /></div>
            <h2 style={{ font: '700 24px/32px var(--font-sans)' }} data-testid="transfer-result-title" role="status">{heading}</h2>
            <div className="bob-num" style={{ font: '700 36px/44px var(--font-sans)', textDecoration: tone === 'failed' ? 'line-through' : undefined }} data-testid="transfer-result-amount">{inr(t.amount)}</div>
            <p className="text-2">to <strong style={{ color: 'var(--text)' }}>{t.counterparty}</strong></p>
            {result.error && <Alert tone="error" testId="transfer-result-error">{result.error}</Alert>}
            {tone === 'pending' && <Alert tone="warning" testId="transfer-result-pending">The money has left your account and should arrive within a minute. We&rsquo;ll notify you when it completes.</Alert>}
            <dl className="kv" style={{ textAlign: 'left' }}>
              <dt>Reference</dt><dd className="bob-num" data-testid="transfer-result-ref">{t.id}</dd>
              <dt>Date</dt><dd>{fmtDateTime(t.createdAt)}</dd>
              <dt>Method</dt><dd>{t.method}</dd>
              {t.remarks && <><dt>Note</dt><dd>{t.remarks}</dd></>}
            </dl>
            <div className="row" style={{ justifyContent: 'center' }}>
              {tone !== 'failed' && <Button variant="secondary" icon={Download} testId="transfer-download-receipt" onClick={() => downloadFile(`receipt-${t.id}.txt`, `BANK OF BUGS - TRANSFER RECEIPT\n(Simulated bank. Not a real transaction.)\n\nReference: ${t.id}\nDate: ${fmtDateTime(t.createdAt)}\nTo: ${t.counterparty}\nAmount: INR ${(t.amount / 100).toFixed(2)}\nStatus: ${t.status}\nMethod: ${t.method}\n`, 'text/plain')}>Download receipt</Button>}
              {tone === 'failed' ? <Button onClick={() => reset(true)} testId="transfer-try-again">Try again</Button> : <Button variant="secondary" onClick={() => reset()} testId="transfer-send-another">Send another</Button>}
              <Button variant={tone === 'failed' ? 'secondary' : 'primary'} onClick={() => navigate('/')} testId="transfer-done">Go to dashboard</Button>
            </div>
          </div>
        </Card>
      </>
    );
  }

  /* ---------- review ---------- */
  if (stage === 'review' && review) {
    return (
      <>
        <PageHeader title="Review transfer" subtitle="Check the details before you send. You can’t cancel a transfer once it’s sent." />
        <Card testId="transfer-review">
          <div className="review">
            <div className="review__amount"><div className="label">You&rsquo;re sending</div><div className="bob-num" data-testid="review-amount">{inr(review.amount)}</div></div>
            <dl className="kv">
              <dt>To</dt><dd data-testid="review-to"><strong>{review.to.name}</strong><div className="small text-2">{review.to.bank} {review.to.detail}</div></dd>
              <dt>From</dt><dd data-testid="review-from">{review.from.name} {review.from.number}<div className="small text-2">Balance after: <span className="bob-num">{inr(review.from.balance - review.amount)}</span></div></dd>
              <dt>Transfer type</dt><dd data-testid="review-mode">{review.mode}</dd>
              <dt>Fee</dt><dd className="bob-num" data-testid="review-fee">{inr(review.fee)}</dd>
              {review.remarks && <><dt>Note</dt><dd data-testid="review-note">{review.remarks}</dd></>}
            </dl>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
            <Button variant="secondary" onClick={() => setStage('details')} testId="review-edit">Edit</Button>
            <Button size="lg" loading={confirming} onClick={onConfirmClick} testId="review-confirm">Send {inr(review.amount)}</Button>
          </div>
        </Card>
        {challenge && (
          <OtpModal
            open={otpOpen}
            title="Confirm with the code we sent you"
            challenge={challenge}
            testId="transfer-otp"
            confirmLabel={`Confirm and send ${inr(review.amount)}`}
            onVerify={(code) => confirm(code)}
            onAbort={(m) => { setOtpOpen(false); setStage('details'); setFormError(m); }}
            onCancel={() => setOtpOpen(false)}
          />
        )}
      </>
    );
  }

  /* ---------- details ---------- */
  return (
    <>
      <PageHeader title="Send money" subtitle="Transfer to a saved beneficiary or between your own accounts." />
      {formError && <div style={{ marginBottom: 16 }}><Alert tone="error" testId="transfer-error" onDismiss={() => setFormError(null)}>{formError}</Alert></div>}
      <Card testId="transfer-form-card">
        <form className="stack-lg" onSubmit={(e) => { e.preventDefault(); prepare(); }} noValidate data-testid="transfer-form">
          <Select label="From" value={form.fromAccountId} onChange={set('fromAccountId')} error={errors.fromAccountId} testId="transfer-from" required
            options={accounts.map((a) => ({ value: a.id, label: `${a.name} ${maskAccount(a.number)} · ${inr(a.balance)}` }))}
            hint={from ? `Available balance: ${inr(from.balance)}` : undefined} />

          <RadioGroup label="To" name="toType" inline value={toType} onChange={(v) => { setToType(v); setErrors({}); }} testId="transfer-to-type"
            options={[{ value: 'beneficiary', label: 'A saved beneficiary' }, { value: 'own', label: 'Between my accounts', disabled: accounts.length < 2 }]} />

          {toType === 'beneficiary' ? (
            bens.loading && !bens.data ? <Skeleton variant="text" lines={1} /> : beneficiaries.length === 0 ? (
              <EmptyState icon={UserPlus} title="No beneficiaries yet" message="Add someone before you send them money." actions={<Button onClick={() => navigate('/beneficiaries?add=1')} testId="transfer-add-beneficiary-empty">Add a beneficiary</Button>} testId="transfer-no-beneficiaries" />
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                <Select label="Beneficiary" placeholder="Choose a beneficiary" value={form.beneficiaryId} onChange={set('beneficiaryId')} error={errors.beneficiaryId} testId="transfer-beneficiary" required
                  options={beneficiaries.map((b) => ({ value: b.id, label: `${b.name}${b.nickname ? ` (${b.nickname})` : ''} · ${b.bank} ${maskAccount(b.accountNumber)}${b.verified ? '' : ' · Unverified'}` }))} />
                {ben && !ben.verified && <Alert tone="warning" testId="transfer-unverified-warning">{ben.name} isn&rsquo;t verified yet, so you can send up to ₹10,000.00. <Link to="/beneficiaries">Verify them</Link> to send more.</Alert>}
                <Link to="/beneficiaries?add=1" data-testid="transfer-add-beneficiary">+ Add a new beneficiary</Link>
              </div>
            )
          ) : (
            <Select label="To account" placeholder="Choose an account" value={form.toAccountId} onChange={set('toAccountId')} error={errors.toAccountId} testId="transfer-to-account" required
              options={ownTargets.map((a) => ({ value: a.id, label: `${a.name} ${maskAccount(a.number)} · ${inr(a.balance)}` }))} />
          )}

          <div className="form-grid">
            <TextInput label="Amount (₹)" inputMode="decimal" placeholder="0.00" value={form.amount} onChange={set('amount')} error={errors.amount} testId="transfer-amount" required
              hint={toType === 'beneficiary' ? 'Up to ₹50,000.00 per transfer and ₹1,00,000.00 a day.' : 'Moves instantly between your accounts.'} />
            <TextInput label="Note (optional)" value={form.remarks} onChange={set('remarks')} error={errors.remarks} maxLength={60} testId="transfer-note" hint={`${form.remarks.length}/50 characters`} />
          </div>

          {toType === 'beneficiary' && (
            <RadioGroup label="Transfer type" name="mode" inline value={form.mode as 'IMPS' | 'NEFT'} onChange={(v) => setForm({ ...form, mode: v })} testId="transfer-mode"
              options={[{ value: 'IMPS', label: 'IMPS', description: 'Instant, any time' }, { value: 'NEFT', label: 'NEFT', description: 'Within 2 hours' }]} />
          )}

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => navigate(-1)} testId="transfer-cancel">Cancel</Button>
            <Button type="submit" size="lg" loading={busy} testId="transfer-continue">Continue</Button>
          </div>
        </form>
      </Card>
      <Modal open={!!dup} title="Send this again?" onClose={() => setDup(null)} testId="duplicate-modal"
        footer={<><Button variant="secondary" onClick={() => setDup(null)} testId="duplicate-cancel">Don&rsquo;t send</Button><Button onClick={() => prepare(true)} loading={busy} testId="duplicate-confirm">Yes, send again</Button></>}>
        <p data-testid="duplicate-message">{dup}</p>
      </Modal>
    </>
  );
}
