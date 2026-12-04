// Money and formatting helpers shared by the backend and the app (US conventions). Amounts are integer cents.

const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 245000 -> "$2,450.00"; negatives get a true minus sign: "−$2,450.00". */
export function usd(cents: number): string {
  const neg = cents < 0;
  return (neg ? '−' : '') + '$' + fmt.format(Math.abs(cents) / 100);
}

/** "$1,245.5" -> 124550. Returns NaN when the text isn't a valid amount with up to 2 decimals. */
export function parseAmount(text: string | number): number {
  if (typeof text === 'number') return Number.isFinite(text) && text >= 0 && Math.abs(text * 100 - Math.round(text * 100)) < 1e-6 && text < 1e10 ? Math.round(text * 100) : NaN;
  if (typeof text !== 'string') return NaN;
  const clean = text.trim().replace(/^\$/, '');
  // plain digits, or thousands grouped correctly with commas; up to 2 decimals
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(clean) || clean.replace(/,/g, '').split('.')[0].length > 10) return NaN;
  return Math.round(parseFloat(clean.replace(/,/g, '')) * 100);
  return Math.round(parseFloat(clean) * 100);
}

/** "••4217" */
export function maskAccount(num: string): string {
  return '••' + num.slice(-4);
}

/** "(•••) •••-4567" */
export function maskPhone(phone: string): string {
  return '(•••) •••-' + phone.slice(-4);
}

/** "(415) 555-0142" */
export function formatPhone(phone: string): string {
  const d = phone.replace(/\D/g, '');
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : phone;
}

export function maskEmail(email: string): string {
  const [u, d] = email.split('@');
  return u.slice(0, 1) + '••••@' + d;
}

/** ABA routing number checksum: 3(d1+d4+d7) + 7(d2+d5+d8) + (d3+d6+d9) is a multiple of 10. */
export function validRouting(r: string): boolean {
  if (!/^\d{9}$/.test(r) || /^0+$/.test(r)) return false;
  const d = r.split('').map(Number);
  return (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8])) % 10 === 0;
}

/** US Social Security number: 9 digits, area not 000, 666 or 9xx; group and serial not all zeros. */
export function validSsn(ssn: string): boolean {
  const d = ssn.replace(/\D/g, '');
  if (!/^\d{9}$/.test(d)) return false;
  const area = d.slice(0, 3), group = d.slice(3, 5), serial = d.slice(5);
  return area !== '000' && area !== '666' && area[0] !== '9' && group !== '00' && serial !== '0000';
}

/** US phone: 10 digits; area code and exchange can't start with 0 or 1. */
export const PHONE_RULE = /^[2-9]\d{2}[2-9]\d{6}$/;
