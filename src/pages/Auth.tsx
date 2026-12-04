import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../app/auth';
import { splitError, useDocumentTitle } from '../app/hooks';
import { PHONE_RULE, validSsn } from '../backend/money';
import type { PublicChallenge, PublicUser } from '../backend/types';
import { LogoMark, Wordmark } from '../components/Logo';
import { OtpPanel } from '../components/Otp';
import { Alert, Button, Checkbox, PasswordInput, TextInput } from '../components/ui';

const TEST_USERS = [
  { id: 'avery', email: 'avery@bankofbugs.test', name: 'Avery Johnson', role: 'Everyday customer', note: 'Checking and savings, paychecks, rent, two cards' },
  { id: 'nina', email: 'nina@bankofbugs.test', name: 'Nina Brooks', role: 'Brand new', note: 'Zero balance, no history: every empty state' },
  { id: 'paige', email: 'paige@bankofbugs.test', name: 'Paige Sullivan', role: 'Power user', note: '540 transactions, high limits, an expired card' },
  { id: 'owen', email: 'owen@bankofbugs.test', name: 'Owen Carter', role: 'Low balance', note: '$84.75, failed payments, a frozen card' },
  { id: 'leo', email: 'leo@bankofbugs.test', name: 'Leo Martinez', role: 'Locked', note: 'Sign-in is refused' },
];

/** Backdrop for the sign-in panel: real Bank of Bugs components, outlined the way a test runner highlights them, each tagged with its real data-testid. Decorative only. */
function Specimens() {
  return (
    <div className="specs" aria-hidden="true">
      <div className="spec spec--otp"><span className="spec__tag">login-otp-0</span>
        <div className="sp-otp">{'123456'.split('').map((d, i) => <span key={i} className={i === 0 ? 'is-on' : ''}>{d}</span>)}</div>
      </div>
      <div className="spec spec--amount"><span className="spec__tag">transfer-amount-input</span>
        <div className="sp-field"><span className="sp-lbl">Amount ($)</span><span className="sp-input is-bad">13.00</span><span className="sp-err">This payment failed at the bank. No money left your account.</span></div>
      </div>
      <div className="spec spec--badges"><span className="spec__tag">txn-row-BOB10000142-status</span>
        <div className="sp-badges"><span className="t-ok">Completed</span><span className="t-wait">Pending</span><span className="t-bad">Failed</span><span className="t-rev">Reversed</span></div>
      </div>
      <div className="spec spec--row"><span className="spec__tag">txn-row-BOB10000139</span>
        <div className="sp-row"><span><strong>Maple Court Apartments</strong><small>Housing, 10:54 AM</small></span><b>{'\u2212'}$2,150.00</b></div>
      </div>
      <div className="spec spec--toggle"><span className="spec__tag">card-toggle-contactless</span>
        <div className="sp-toggle"><span><strong>Contactless payments</strong><small>Tap to pay at checkout.</small></span><i /></div>
      </div>
      <div className="spec spec--check"><span className="spec__tag">summary-amount</span>
        <div className="sp-check"><small>Pay to the order of</small><strong>Jordan Lee</strong><b>$250.00</b><em>Two hundred fifty and 00/100 dollars</em></div>
      </div>
      <div className="spec spec--btn"><span className="spec__tag">quick-send</span><span className="sp-btn">Send money</span></div>
      <div className="spec spec--routing"><span className="spec__tag">recipient-routing-input</span>
        <div className="sp-field"><span className="sp-lbl">Routing number</span><span className="sp-input">112000134</span><span className="sp-ok">Bank of Bugs, San Francisco, CA</span></div>
      </div>
    </div>
  );
}

function AuthFrame({ children, onPick }: { children: React.ReactNode; onPick?: (email: string) => void }) {
  const navigate = useNavigate();
  const pick = (email: string) => (onPick ? onPick(email) : navigate('/login', { state: { email } }));
  return (
    <div className="auth">
      <section className="auth__brand" aria-labelledby="test-users-h">
        <Link to="/login" className="auth__logo" aria-label="Bank of Bugs"><LogoMark size={36} /><Wordmark size={19} /></Link>
        <div className="auth__dir">
          <h2 id="test-users-h">Test customers</h2>
          <p>Each one is set up for a different kind of test. Use fills in the form for you.</p>
          <ul className="testers" data-testid="login-demo-users">
            {TEST_USERS.map((u) => (
              <li key={u.id}>
                <div className="testers__who"><strong>{u.name}</strong><span className="testers__role">{u.role}</span><span className="testers__note">{u.note}</span></div>
                <button type="button" className="testers__use" onClick={() => pick(u.email)} data-testid={`login-use-${u.id}`} aria-label={`Use ${u.name}, ${u.email}`}>Use</button>
              </li>
            ))}
          </ul>
          <section className="declare" aria-labelledby="declare-h" data-testid="login-declared-bugs">
            <h3 id="declare-h">Every bug, declared upfront.</h3>
            <p className="declare__list">
              <span className="declare__k">Ingredients:</span> password <b>Test@1234</b>, code <b>123456</b> (works), code <b>000000</b> (expired),
              {' '}<b>$13</b> (always fails), <b>$777</b> (stays pending for a minute), <b>$666</b> (reversed a minute later),
              {' '}the same transfer twice in 2 minutes (we ask first), account <b>00000000</b> (doesn&rsquo;t exist),
              {' '}bill numbers ending <b>00</b> (biller is down) or <b>11</b> (nothing due), 3 wrong passwords (locked for 15 minutes).
            </p>
            <p className="declare__free"><span className="declare__k">Free from:</span> real money, real banks, trackers. <span className="declare__aside">(Your data never leaves this browser.)</span></p>
          </section>
        </div>
        <p className="auth__foot"><Link to="/playground" data-testid="login-playground-link">Testing playground</Link>: reset data, add latency, force failures.</p>
      </section>
      <main className="auth__panel" id="main">
        <Specimens />
        <div className="auth__box">
          <span className="sticker" aria-hidden="true">0 real<br />dollars</span>
          <div className="row topbar__brand" style={{ display: 'flex' }}><LogoMark size={32} variant="light" /><strong>Bank of Bugs</strong></div>
          {children}
        </div>
      </main>
    </div>
  );
}

/* ---------------------------------------------------------------- Login */
export function LoginPage() {
  useDocumentTitle('Sign in');
  const { signIn, notice, setNotice } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation() as { state?: { from?: string; message?: string; email?: string } };
  const [email, setEmail] = useState(loc.state?.email || '');
  const [password, setPassword] = useState(loc.state?.email ? 'Test@1234' : '');
  const pickUser = (e: string) => { setEmail(e); setPassword('Test@1234'); setErrors({}); setFormError(null); };
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<{ code?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<PublicChallenge | null>(null);
  const [msg] = useState(loc.state?.message || notice);
  useEffect(() => () => setNotice(null), [setNotice]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!email.trim()) errs.email = 'Enter your email address.';
    if (!password) errs.password = 'Enter your password.';
    setErrors(errs); setFormError(null);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const r = await api<{ otpRequired: boolean; challenge?: PublicChallenge; token?: string; user?: PublicUser }>('POST', '/auth/login', { email, password });
      if (r.otpRequired && r.challenge) setChallenge(r.challenge);
      else if (r.token && r.user) { signIn(r.token, r.user); navigate(loc.state?.from || '/', { replace: true }); }
    } catch (err) {
      const s = splitError(err);
      if (s.field) setErrors({ [s.field]: s.message }); else setFormError(s);
    } finally { setBusy(false); }
  }

  if (challenge) {
    return (
      <AuthFrame>
        <h1 className="auth__title">Verify it&rsquo;s you</h1>
        <OtpPanel
          challenge={challenge}
          testId="login-otp"
          confirmLabel="Verify and sign in"
          onVerify={async (code) => {
            const r = await api<{ token: string; user: PublicUser }>('POST', '/auth/login/verify', { challengeId: challenge.id, code });
            signIn(r.token, r.user);
            navigate(loc.state?.from || '/', { replace: true });
          }}
          onAbort={(m) => { setChallenge(null); setFormError({ message: m }); }}
          onCancel={() => setChallenge(null)}
        />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame onPick={pickUser}>
      <div>
        <h1 className="auth__title">Sign in</h1>
        <p className="text-2" style={{ marginTop: 4 }}>New here? <Link to="/register" data-testid="login-register-link">Open an account</Link></p>
      </div>
      {msg && <Alert tone="info" testId="login-notice">{msg}</Alert>}
      {formError && <Alert tone="error" title={formError.code === 'ACCOUNT_LOCKED' ? 'Account locked' : undefined} testId="login-error">{formError.message}</Alert>}
      <form className="stack" onSubmit={submit} noValidate data-testid="login-form">
        <TextInput label="Email address" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} testId="login-email" required />
        <PasswordInput label="Password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} testId="login-password" required />
        <div className="row-between">
          <span />
          <Link to="/forgot-password" data-testid="login-forgot-link">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" block loading={busy} testId="login-submit">Sign in</Button>
      </form>
    </AuthFrame>
  );
}

/* ---------------------------------------------------------------- Register */
type Reg = { name: string; dob: string; ssn: string; email: string; phone: string; password: string; confirmPassword: string; acceptTerms: boolean };
const STEP_FIELDS: (keyof Reg)[][] = [['name', 'dob', 'ssn'], ['email', 'phone'], ['password', 'confirmPassword', 'acceptTerms']];

function validateStep(step: number, f: Reg): Record<string, string> {
  const e: Record<string, string> = {};
  if (step === 0) {
    if (!/^[A-Za-z][A-Za-z .'-]{1,59}$/.test(f.name.trim())) e.name = 'Enter your full legal name.';
    if (!f.dob) e.dob = 'Enter your date of birth.';
    else if ((Date.now() - Date.parse(f.dob)) / (365.25 * 86400000) < 18) e.dob = 'You must be 18 or older to open an account.';
    if (!validSsn(f.ssn)) e.ssn = 'Enter a valid Social Security number, like 123-45-6789.';
  }
  if (step === 1) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Enter a valid email address, like name@example.com.';
    if (!PHONE_RULE.test(f.phone.replace(/\D/g, ''))) e.phone = 'Enter a 10-digit US mobile number, like (415) 555-0142.';
  }
  if (step === 2) {
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(f.password)) e.password = 'Use at least 8 characters with an uppercase letter, a lowercase letter, a number and a symbol.';
    if (f.confirmPassword !== f.password) e.confirmPassword = 'The passwords don’t match.';
    if (!f.acceptTerms) e.acceptTerms = 'You need to agree to the terms before you continue.';
  }
  return e;
}

export function RegisterPage() {
  useDocumentTitle('Open an account');
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Reg>({ name: '', dob: '', ssn: '', email: '', phone: '', password: '', confirmPassword: '', acceptTerms: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<PublicChallenge | null>(null);
  const set = (k: keyof Reg) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: k === 'acceptTerms' ? e.target.checked : e.target.value });
  const titles = ['About you', 'How to reach you', 'Secure your account', 'Verify your mobile number'];

  async function next(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errs = validateStep(step, f);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (step === 1) {
      setBusy(true);
      try {
        const r = await api<{ available: boolean }>('POST', '/auth/check-email', { email: f.email });
        if (!r.available) { setErrors({ email: 'An account with this email already exists. Sign in instead.' }); return; }
      } catch (err) { setFormError(splitError(err).message); return; } finally { setBusy(false); }
    }
    if (step < 2) { setStep(step + 1); return; }
    setBusy(true);
    try {
      const r = await api<{ challenge: PublicChallenge }>('POST', '/auth/register', f);
      setChallenge(r.challenge); setStep(3);
    } catch (err) {
      const s = splitError(err);
      if (s.field) {
        const back = STEP_FIELDS.findIndex((fs) => fs.includes(s.field as keyof Reg));
        if (back >= 0) setStep(back);
        setErrors({ [s.field]: s.message });
      } else setFormError(s.message);
    } finally { setBusy(false); }
  }

  return (
    <AuthFrame>
      <div className="stack" style={{ gap: 12 }}>
        <ol className="stepper" aria-label={`Step ${step + 1} of 4`}>{[0, 1, 2, 3].map((i) => <li key={i} data-done={i <= step} />)}</ol>
        <p className="label" data-testid="register-step">Step {step + 1} of 4</p>
        <h1 className="auth__title">{titles[step]}</h1>
      </div>
      {formError && <Alert tone="error" testId="register-error">{formError}</Alert>}
      {step < 3 ? (
        <form className="stack" onSubmit={next} noValidate data-testid={`register-step-${step + 1}`}>
          {step === 0 && <>
            <TextInput label="Full name" autoComplete="name" value={f.name} onChange={set('name')} error={errors.name} testId="register-name" required />
            <TextInput label="Date of birth" type="date" value={f.dob} onChange={set('dob')} error={errors.dob} hint="You must be 18 or older." testId="register-dob" required max={new Date().toISOString().slice(0, 10)} />
            <TextInput label="Social Security number" inputMode="numeric" autoComplete="off" value={f.ssn} onChange={(e) => setF({ ...f, ssn: e.target.value })} error={errors.ssn} hint="9 digits, like 123-45-6789. Use a test number: this bank is simulated." maxLength={11} testId="register-ssn" required />
          </>}
          {step === 1 && <>
            <TextInput label="Email address" type="email" autoComplete="email" value={f.email} onChange={set('email')} error={errors.email} testId="register-email" required />
            <TextInput label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" value={f.phone} onChange={set('phone')} error={errors.phone} hint="We&rsquo;ll send a code to this number." maxLength={10} testId="register-phone" required />
          </>}
          {step === 2 && <>
            <PasswordInput label="Create a password" value={f.password} onChange={set('password')} error={errors.password} showStrength testId="register-password" required />
            <PasswordInput label="Confirm password" value={f.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} autoComplete="new-password" testId="register-confirm-password" required />
            <Checkbox label="I agree to the terms and conditions and the privacy policy." checked={f.acceptTerms} onChange={set('acceptTerms')} error={errors.acceptTerms} testId="register-terms" />
          </>}
          <div className="row" style={{ justifyContent: 'space-between' }}>
            {step > 0 ? <Button variant="secondary" onClick={() => { setStep(step - 1); setErrors({}); }} testId="register-back">Back</Button> : <Link to="/login" data-testid="register-login-link">I already have an account</Link>}
            <Button type="submit" loading={busy} testId="register-continue">{step === 2 ? 'Create account' : 'Continue'}</Button>
          </div>
        </form>
      ) : challenge && (
        <OtpPanel
          challenge={challenge}
          testId="register-otp"
          confirmLabel="Verify and open account"
          onVerify={async (code) => {
            const r = await api<{ token: string; user: PublicUser }>('POST', '/auth/register/verify', { challengeId: challenge.id, code });
            signIn(r.token, r.user);
            navigate('/', { replace: true, state: { welcome: true } });
          }}
          onAbort={(m) => { setChallenge(null); setStep(2); setFormError(m); }}
          onCancel={() => { setChallenge(null); setStep(2); }}
        />
      )}
    </AuthFrame>
  );
}

/* ---------------------------------------------------------------- Forgot password */
export function ForgotPasswordPage() {
  useDocumentTitle('Reset your password');
  const navigate = useNavigate();
  const [stage, setStage] = useState<'email' | 'otp' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<PublicChallenge | null>(null);
  const [resetToken, setResetToken] = useState('');

  async function sendCode(e: React.FormEvent) {
    e.preventDefault(); setFormError(null);
    if (!email.trim()) { setErrors({ email: 'Enter your email address.' }); return; }
    setBusy(true);
    try {
      const r = await api<{ challenge: PublicChallenge }>('POST', '/auth/forgot', { email });
      setChallenge(r.challenge); setStage('otp'); setErrors({});
    } catch (err) { const s = splitError(err); if (s.field) setErrors({ [s.field]: s.message }); else setFormError(s.message); }
    finally { setBusy(false); }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setFormError(null);
    const errs: Record<string, string> = {};
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(pw)) errs.password = 'Use at least 8 characters with an uppercase letter, a lowercase letter, a number and a symbol.';
    if (pw2 !== pw) errs.confirm = 'The passwords don’t match.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api('POST', '/auth/reset', { resetToken, password: pw });
      navigate('/login', { replace: true, state: { message: 'Your password has been reset. Sign in with your new password.' } });
    } catch (err) {
      const s = splitError(err);
      if (s.code === 'CHALLENGE_GONE') { setStage('email'); setFormError(s.message); }
      else if (s.field) setErrors({ [s.field]: s.message }); else setFormError(s.message);
    } finally { setBusy(false); }
  }

  return (
    <AuthFrame>
      <div>
        <h1 className="auth__title">{stage === 'password' ? 'Choose a new password' : 'Reset your password'}</h1>
        {stage === 'email' && <p className="text-2" style={{ marginTop: 4 }}>Enter the email you use for Bank of Bugs. We&rsquo;ll send a code to your registered mobile number.</p>}
      </div>
      {formError && <Alert tone="error" testId="forgot-error">{formError}</Alert>}
      {stage === 'email' && (
        <form className="stack" onSubmit={sendCode} noValidate data-testid="forgot-form">
          <TextInput label="Email address" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} testId="forgot-email" required />
          <Button type="submit" size="lg" block loading={busy} testId="forgot-submit">Send code</Button>
          <Link to="/login" data-testid="forgot-back">Back to sign in</Link>
        </form>
      )}
      {stage === 'otp' && challenge && (
        <OtpPanel
          challenge={challenge}
          testId="forgot-otp"
          confirmLabel="Verify code"
          onVerify={async (code) => {
            const r = await api<{ resetToken: string }>('POST', '/auth/forgot/verify', { challengeId: challenge.id, code });
            setResetToken(r.resetToken); setStage('password');
          }}
          onAbort={(m) => { setStage('email'); setFormError(m); }}
          onCancel={() => setStage('email')}
        />
      )}
      {stage === 'password' && (
        <form className="stack" onSubmit={save} noValidate data-testid="reset-form">
          <PasswordInput label="New password" value={pw} onChange={(e) => setPw(e.target.value)} error={errors.password} showStrength testId="reset-password" required />
          <PasswordInput label="Confirm new password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errors.confirm} autoComplete="new-password" testId="reset-confirm-password" required />
          <Button type="submit" size="lg" block loading={busy} testId="reset-submit">Save new password</Button>
        </form>
      )}
    </AuthFrame>
  );
}

