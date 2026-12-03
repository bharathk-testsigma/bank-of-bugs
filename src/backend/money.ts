// Money helpers shared by the backend and the app. Amounts are integers in paise.

const fmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 12450000 -> "₹1,24,500.00" */
export function inr(paise: number): string {
  const neg = paise < 0;
  return (neg ? '−' : '') + '₹' + fmt.format(Math.abs(paise) / 100);
}

/** "1,24,500.5" -> 12450050. Returns NaN when the text is not a valid amount with up to 2 decimals. */
export function parseAmount(text: string | number): number {
  if (typeof text === 'number') return Number.isFinite(text) ? Math.round(text * 100) : NaN;
  const clean = String(text).replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return NaN;
  return Math.round(parseFloat(clean) * 100);
}

export function maskAccount(num: string): string {
  return '··' + num.slice(-4);
}

export function maskPhone(phone: string): string {
  return '+91 ••••• •' + phone.slice(-3);
}

export function maskEmail(email: string): string {
  const [u, d] = email.split('@');
  return u.slice(0, 1) + '••••@' + d;
}
