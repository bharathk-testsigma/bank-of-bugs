// Visual pieces for the "statement and checkbook" direction: printed money figures,
// a 30-day balance line, a ranked spending list and amounts in words for checks.
import { useState } from 'react';
import { usd } from '../backend/money';

/** Money set like a printed check: dollars large, cents small and raised. Screen readers get the plain amount. */
export function Figure({ cents, sign, size = 'xl', testId, className }: { cents: number; sign?: '+' | '−'; size?: 'xl' | 'lg' | 'md'; testId?: string; className?: string }) {
  const s = usd(Math.abs(cents)); // "$6,850.00"
  const dot = s.lastIndexOf('.');
  const whole = s.slice(0, dot), frac = s.slice(dot + 1);
  const neg = cents < 0;
  const prefix = sign || (neg ? '−' : '');
  return (
    // Text content stays exactly "$6,850.00" for tests and copy/paste; the dot is only hidden visually.
    <span className={`fig fig--${size}${className ? ' ' + className : ''}`} data-testid={testId}>
      {prefix}{whole}<span className="fig__dot">.</span><span className="fig__c">{frac}</span>
    </span>
  );
}

const shortDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Single-series balance line with a hover crosshair and readout. */
export function BalanceLine({ points, height = 120 }: { points: { date: string; balance: number }[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return null;
  const vals = points.map((p) => p.balance);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const W = 1000, H = 100;
  const xs = (i: number) => (i / (points.length - 1)) * W;
  const ys = (v: number) => H - 6 - ((v - min) / span) * (H - 12);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)} ${ys(p.balance).toFixed(1)}`).join(' ');
  const lowI = vals.indexOf(min);
  const cur = hover ?? points.length - 1;
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };
  const pct = (i: number) => `${(i / (points.length - 1)) * 100}%`;
  return (
    <figure className="bline" data-testid="balance-line">
      <figcaption className="bline__read" aria-live="polite">
        <span className="text-2">{hover === null ? 'Today' : shortDate(points[cur].date)}</span>
        <strong className="bob-num">{usd(points[cur].balance)}</strong>
      </figcaption>
      <div className="bline__plot" style={{ height }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height="100%" role="img"
          aria-label={`Total balance over the last 30 days, from ${usd(vals[0])} to ${usd(vals[vals.length - 1])}, lowest ${usd(min)} on ${shortDate(points[lowI].date)}`}
          onPointerMove={move} onPointerLeave={() => setHover(null)}>
          <line x1="0" x2={W} y1={ys(min)} y2={ys(min)} className="bline__base" vectorEffect="non-scaling-stroke" />
          <path d={line} className="bline__path" vectorEffect="non-scaling-stroke" />
          {hover !== null && <line x1={xs(cur)} x2={xs(cur)} y1="0" y2={H} className="bline__cross" vectorEffect="non-scaling-stroke" />}
        </svg>
        <span className="bline__dot" style={{ left: pct(cur), top: `${(ys(points[cur].balance) / H) * 100}%` }} />
      </div>
      <div className="bline__axis small text-2"><span>{shortDate(points[0].date)}</span><span>Low {usd(min)}, {shortDate(points[lowI].date)}</span><span>{shortDate(points[points.length - 1].date)}</span></div>
    </figure>
  );
}

/** Ranked spending list: one hue, magnitude only, values in text ink. */
export function SpendList({ rows, total, limit = 5 }: { rows: { category: string; amount: number }[]; total: number; limit?: number }) {
  const top = rows.slice(0, limit);
  const rest = rows.slice(limit).reduce((s, r) => s + r.amount, 0);
  const all = rest ? [...top, { category: 'Everything else', amount: rest }] : top;
  const max = Math.max(1, ...all.map((r) => r.amount));
  return (
    <ol className="spend" data-testid="spend-bars">
      {all.map((r) => (
        <li key={r.category} className="spend__row" data-testid={`spend-${r.category.replace(/\W+/g, '-').toLowerCase()}`} title={`${r.category}: ${usd(r.amount)}, ${Math.round((r.amount / (total || 1)) * 100)}% of spending`}>
          <span className="spend__name">{r.category}</span>
          <span className="spend__pct small text-2 bob-num">{Math.round((r.amount / (total || 1)) * 100)}%</span>
          <span className="spend__amt bob-num">{usd(r.amount)}</span>
          <span className="spend__track" aria-hidden="true"><span className="spend__fill" style={{ width: `${Math.max(1.5, (r.amount / max) * 100)}%` }} /></span>
        </li>
      ))}
    </ol>
  );
}

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function under1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  const rest = r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : '');
  return [h ? ONES[h] + ' hundred' : '', rest].filter(Boolean).join(' ');
}
/** 25000 cents -> "Two hundred fifty and 00/100 dollars", as written on a check. */
export function amountInWords(cents: number): string {
  if (!isFinite(cents) || cents <= 0) return 'Zero and 00/100 dollars';
  const d = Math.floor(cents / 100), c = Math.round(cents % 100);
  const parts: string[] = [];
  const units: [number, string][] = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand'], [1, '']];
  let n = d;
  for (const [v, name] of units) {
    const q = Math.floor(n / v);
    if (q) { parts.push(under1000(q) + (name ? ' ' + name : '')); n -= q * v; }
  }
  const words = parts.join(' ') || 'zero';
  return `${words[0].toUpperCase()}${words.slice(1)} and ${String(c).padStart(2, '0')}/100 dollars`;
}
