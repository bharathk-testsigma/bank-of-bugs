import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Pencil, Send, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { api } from '../api/client';
import { fmtDate, splitError, useDocumentTitle, useLoad } from '../app/hooks';
import type { Beneficiary, PublicChallenge } from '../backend/types';
import { maskAccount } from '../backend/money';
import { OtpModal } from '../components/Otp';
import { Alert, Button, Column, Drawer, EmptyState, Modal, PageHeader, SearchField, StatusBadge, Table, TextInput, useToast } from '../components/ui';
import { LoadError } from './shared';

const blank = { name: '', accountNumber: '', confirmAccountNumber: '', ifsc: '', nickname: '' };

export function BeneficiariesPage() {
  useDocumentTitle('Beneficiaries');
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useLoad(() => api<{ beneficiaries: Beneficiary[] }>('GET', '/beneficiaries'));
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(params.get('add') === '1');
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [bank, setBank] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verify, setVerify] = useState<{ challenge: PublicChallenge; name: string } | null>(null);
  const [del, setDel] = useState<Beneficiary | null>(null);
  const [edit, setEdit] = useState<Beneficiary | null>(null);
  const [nick, setNick] = useState('');

  useEffect(() => { if (params.get('add') === '1') { setAdding(true); params.delete('add'); setParams(params, { replace: true }); } }, [params, setParams]);

  const rows = (data?.beneficiaries || []).filter((b) => !q || [b.name, b.nickname, b.bank, b.accountNumber].some((v) => v.toLowerCase().includes(q.toLowerCase())));
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: k === 'ifsc' ? e.target.value.toUpperCase() : e.target.value }); setErrors((x) => ({ ...x, [k]: '' })); };

  async function lookupIfsc() {
    setBank(null);
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifsc)) { if (form.ifsc) setErrors((x) => ({ ...x, ifsc: 'Enter a valid IFSC, like BOBX0001337.' })); return; }
    try { const r = await api<{ bank: string; branch: string }>('GET', `/ifsc/${form.ifsc}`); setBank(`${r.bank}, ${r.branch}`); } catch { /* shown on submit */ }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault(); setFormError(null);
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Enter the account holder’s name.';
    if (!/^\d{8,18}$/.test(form.accountNumber.replace(/\s/g, ''))) errs.accountNumber = 'Enter a valid account number. It has 8 to 18 digits.';
    if (form.confirmAccountNumber.replace(/\s/g, '') !== form.accountNumber.replace(/\s/g, '')) errs.confirmAccountNumber = 'The account numbers don’t match.';
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifsc)) errs.ifsc = 'Enter a valid IFSC, like BOBX0001337.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const r = await api<{ beneficiary: Beneficiary; challenge: PublicChallenge }>('POST', '/beneficiaries', form);
      setAdding(false); setForm(blank); setBank(null);
      setVerify({ challenge: r.challenge, name: r.beneficiary.name });
      reload(true);
    } catch (err) {
      const s = splitError(err);
      if (s.field && s.field in blank) setErrors({ [s.field]: s.message }); else setFormError(s.message);
    } finally { setBusy(false); }
  }

  async function startVerify(b: Beneficiary) {
    try { const r = await api<{ challenge: PublicChallenge }>('POST', `/beneficiaries/${b.id}/verify`); setVerify({ challenge: r.challenge, name: b.name }); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t start verification', message: splitError(e).message }); }
  }
  async function remove() {
    if (!del) return;
    setBusy(true);
    try { await api('DELETE', `/beneficiaries/${del.id}`); toast({ tone: 'success', title: `${del.name} removed` }); setDel(null); reload(true); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t remove beneficiary', message: splitError(e).message }); }
    finally { setBusy(false); }
  }
  async function saveNick() {
    if (!edit) return;
    setBusy(true);
    try { await api('PATCH', `/beneficiaries/${edit.id}`, { nickname: nick }); toast({ tone: 'success', title: 'Nickname saved' }); setEdit(null); reload(true); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t save', message: splitError(e).message }); }
    finally { setBusy(false); }
  }

  const cols: Column<Beneficiary>[] = [
    { key: 'name', label: 'Name', render: (b) => <div><strong>{b.name}</strong>{b.nickname && <div className="small text-2">{b.nickname}</div>}</div> },
    { key: 'bank', label: 'Bank', render: (b) => <div>{b.bank}<div className="small text-2 bob-num">{maskAccount(b.accountNumber)} &middot; {b.ifsc}</div></div> },
    { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.verified ? 'verified' : 'unverified'} testId={`beneficiary-${b.id}-status`} /> },
    { key: 'added', label: 'Added', render: (b) => fmtDate(b.createdAt) },
    {
      key: 'actions', label: 'Actions', render: (b) => (
        <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
          <Button size="sm" icon={Send} onClick={() => navigate(`/transfer?to=${b.id}`)} testId={`beneficiary-${b.id}-send`}>Send</Button>
          {!b.verified && <Button size="sm" variant="secondary" icon={ShieldCheck} onClick={() => startVerify(b)} testId={`beneficiary-${b.id}-verify`}>Verify</Button>}
          <button type="button" className="icon-btn" aria-label={`Edit nickname for ${b.name}`} onClick={() => { setEdit(b); setNick(b.nickname); }} data-testid={`beneficiary-${b.id}-edit`}><Pencil size={18} strokeWidth={1.75} aria-hidden /></button>
          <button type="button" className="icon-btn" aria-label={`Remove ${b.name}`} onClick={() => setDel(b)} data-testid={`beneficiary-${b.id}-delete`}><Trash2 size={18} strokeWidth={1.75} aria-hidden /></button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Beneficiaries" subtitle="People and accounts you can send money to." actions={<Button icon={UserPlus} onClick={() => setAdding(true)} testId="beneficiary-add">Add beneficiary</Button>} />
      {error && <LoadError message={error.message} onRetry={reload} testId="beneficiaries-error" />}
      <div className="stack">
        {(data?.beneficiaries.length || 0) > 0 && <SearchField value={q} onChange={setQ} placeholder="Search by name, nickname or bank" testId="beneficiary-search" />}
        <Table caption="Beneficiaries" columns={cols} rows={rows} rowKey={(b) => b.id} loading={loading && !data} testId="beneficiaries-table"
          empty={q
            ? <EmptyState icon={Users} title={`No beneficiaries match “${q}”`} message="Check the spelling or clear the search." actions={<Button variant="secondary" onClick={() => setQ('')} testId="beneficiary-clear-search">Clear search</Button>} testId="beneficiaries-no-results" />
            : <EmptyState icon={Users} title="No beneficiaries yet" message="Add someone to start sending money." actions={<Button onClick={() => setAdding(true)} testId="beneficiary-add-empty">Add beneficiary</Button>} testId="beneficiaries-empty" />} />
      </div>

      <Drawer open={adding} title="Add a beneficiary" onClose={() => { setAdding(false); setErrors({}); setFormError(null); }} testId="beneficiary-form-drawer"
        footer={<><Button variant="secondary" onClick={() => setAdding(false)} testId="beneficiary-form-cancel">Cancel</Button><Button type="submit" form="ben-form" loading={busy} testId="beneficiary-form-submit">Add and verify</Button></>}>
        <form id="ben-form" className="stack" onSubmit={add} noValidate data-testid="beneficiary-form">
          <p className="text-2">We&rsquo;ll check the account and send you a code to confirm. Demo: account <span className="code-chip">00000000</span> is always &ldquo;not found&rdquo;.</p>
          {formError && <Alert tone="error" testId="beneficiary-form-error">{formError}</Alert>}
          <TextInput label="Account holder&rsquo;s name" value={form.name} onChange={set('name')} error={errors.name} testId="beneficiary-name" required />
          <TextInput label="Account number" inputMode="numeric" value={form.accountNumber} onChange={set('accountNumber')} error={errors.accountNumber} testId="beneficiary-account" required autoComplete="off" />
          <TextInput label="Confirm account number" inputMode="numeric" value={form.confirmAccountNumber} onChange={set('confirmAccountNumber')} error={errors.confirmAccountNumber} testId="beneficiary-confirm-account" required autoComplete="off" onPaste={(e) => e.preventDefault()} hint="Type it again. Pasting is turned off to avoid mistakes." />
          <TextInput label="IFSC" value={form.ifsc} onChange={set('ifsc')} onBlur={lookupIfsc} error={errors.ifsc} success={bank} maxLength={11} hint="11 characters, like BOBX0001337." testId="beneficiary-ifsc" required />
          <TextInput label="Nickname (optional)" value={form.nickname} onChange={set('nickname')} error={errors.nickname} maxLength={20} testId="beneficiary-nickname" />
        </form>
      </Drawer>

      {verify && (
        <OtpModal open title={`Verify ${verify.name}`} challenge={verify.challenge} testId="beneficiary-otp" confirmLabel="Verify beneficiary"
          onVerify={async (code) => {
            await api('POST', '/beneficiaries/verify', { challengeId: verify.challenge.id, code });
            toast({ tone: 'success', title: `${verify.name} is verified`, message: 'You can now send up to ₹50,000.00 per transfer.' });
            setVerify(null); reload(true);
          }}
          onAbort={(m) => { setVerify(null); toast({ tone: 'error', title: 'Verification cancelled', message: m }); reload(true); }}
          onCancel={() => { setVerify(null); toast({ tone: 'info', title: 'Saved as unverified', message: 'You can send up to ₹10,000.00 until you verify.' }); reload(true); }} />
      )}

      <Modal open={!!del} destructive title={`Remove ${del?.name}?`} onClose={() => setDel(null)} testId="beneficiary-delete-modal"
        footer={<><Button variant="secondary" onClick={() => setDel(null)} testId="beneficiary-delete-cancel">Keep</Button><Button variant="danger" loading={busy} onClick={remove} testId="beneficiary-delete-confirm">Remove</Button></>}>
        You won&rsquo;t be able to send money to this account until you add it again. Past transactions stay in your history.
      </Modal>

      <Modal open={!!edit} title="Edit nickname" onClose={() => setEdit(null)} testId="beneficiary-edit-modal"
        footer={<><Button variant="secondary" onClick={() => setEdit(null)} testId="beneficiary-edit-cancel">Cancel</Button><Button loading={busy} onClick={saveNick} testId="beneficiary-edit-save">Save</Button></>}>
        <TextInput label="Nickname" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} hint="Up to 20 characters." testId="beneficiary-edit-nickname" data-autofocus />
      </Modal>
    </>
  );
}
