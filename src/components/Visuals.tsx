// Visual pieces: the hexagon motif (from the Dollar Beetle's shield), category icons, sparkline, spend bars.
import { useId } from 'react';
import {
  ArrowLeftRight, Banknote, Briefcase, Car, Clapperboard, HeartPulse, Home, Percent, Receipt, Repeat, ShoppingBag, ShoppingBasket, Undo2, Utensils, Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { usd } from '../backend/money';

/** Pointy-top hexagon lattice drawn as a repeating SVG pattern. Colour comes from `color` (stroke). */
export function HexLattice({ color = 'rgba(255,255,255,0.07)', size = 28, className, style }: { color?: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const id = useId().replace(/:/g, '');
  const w = size * Math.sqrt(3), h = size * 3;
  const hex = (cx: number, cy: number) => {
    const k = (size * Math.sqrt(3)) / 2;
    return `M${cx} ${cy - size} L${cx + k} ${cy - size / 2} L${cx + k} ${cy + size / 2} L${cx} ${cy + size} L${cx - k} ${cy + size / 2} L${cx - k} ${cy - size / 2}Z`;
  };
  return (
    <svg className={className} style={style} aria-hidden="true" width="100%" height="100%">
      <defs>
        <pattern id={`hex${id}`} width={w} height={h} patternUnits="userSpaceOnUse">
          <path d={hex(w / 2, size) + hex(0, size * 2.5) + hex(w, size * 2.5)} fill="none" stroke={color} strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#hex${id})`} />
    </svg>
  );
}

/** Icon inside a small hexagon badge. */
export function HexBadge({ icon: Icon, tone = 'blue', size = 40, label }: { icon: LucideIcon; tone?: Tone; size?: number; label?: string }) {
  const t = TONES[tone];
  return (
    <span className="hexbadge" style={{ width: size, height: size, ['--hb-bg' as any]: t.bg, ['--hb-fg' as any]: t.fg }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <Icon size={Math.round(size * 0.46)} strokeWidth={1.75} aria-hidden />
    </span>
  );
}

export type Tone = 'blue' | 'teal' | 'violet' | 'indigo' | 'cyan' | 'slate' | 'green' | 'pink';
export const TONES: Record<Tone, { bg: string; fg: string; bar: string }> = {
  blue: { bg: 'var(--cat-blue-bg)', fg: 'var(--cat-blue)', bar: 'var(--cat-blue)' },
  teal: { bg: 'var(--cat-teal-bg)', fg: 'var(--cat-teal)', bar: 'var(--cat-teal)' },
  violet: { bg: 'var(--cat-violet-bg)', fg: 'var(--cat-violet)', bar: 'var(--cat-violet)' },
  indigo: { bg: 'var(--cat-indigo-bg)', fg: 'var(--cat-indigo)', bar: 'var(--cat-indigo)' },
  cyan: { bg: 'var(--cat-cyan-bg)', fg: 'var(--cat-cyan)', bar: 'var(--cat-cyan)' },
  slate: { bg: 'var(--cat-slate-bg)', fg: 'var(--cat-slate)', bar: 'var(--cat-slate)' },
  green: { bg: 'var(--success-bg)', fg: 'var(--success-text)', bar: 'var(--success)' },
  pink: { bg: 'var(--cat-pink-bg)', fg: 'var(--cat-pink)', bar: 'var(--cat-pink)' },
};

export const CATEGORY: Record<string, { icon: LucideIcon; tone: Tone }> = {
  'Food & drink': { icon: Utensils, tone: 'pink' },
  Groceries: { icon: ShoppingBasket, tone: 'teal' },
  Transport: { icon: Car, tone: 'cyan' },
  Health: { icon: HeartPulse, tone: 'violet' },
  Shopping: { icon: ShoppingBag, tone: 'indigo' },
  Entertainment: { icon: Clapperboard, tone: 'violet' },
  Cash: { icon: Banknote, tone: 'slate' },
  Bills: { icon: Zap, tone: 'blue' },
  Housing: { icon: Home, tone: 'slate' },
  Income: { icon: Briefcase, tone: 'green' },
  Transfer: { icon: ArrowLeftRight, tone: 'blue' },
  Refund: { icon: Undo2, tone: 'green' },
  'Own transfer': { icon: Repeat, tone: 'slate' },
  Interest: { icon: Percent, tone: 'green' },
};
export const categoryOf = (c: string) => CATEGORY[c] || { icon: Receipt, tone: 'slate' as Tone };

/** 30-day balance trend. Pure SVG; stroke stays crisp at any width. */
export function Sparkline({ points, height = 96, color = '#FFFFFF', fill = 'rgba(255,255,255,0.10)', label }: { points: number[]; height?: number; color?: string; fill?: string; label: string }) {
  if (points.length < 2) return null;
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const W = 300, H = 100;
  const xy = points.map((v, i) => [(i / (points.length - 1)) * W, H - 8 - ((v - min) / span) * (H - 16)]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [lx, ly] = xy[xy.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={height} role="img" aria-label={label} style={{ display: 'block', overflow: 'visible' }}>
      <path d={`${line} L${W} ${H} L0 ${H}Z`} fill={fill} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="3.5" fill={color} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Horizontal spend bars, one row per category, widths relative to the largest. */
export function SpendBars({ rows, limit = 6 }: { rows: { category: string; amount: number }[]; limit?: number }) {
  const top = rows.slice(0, limit);
  const rest = rows.slice(limit).reduce((s, r) => s + r.amount, 0);
  const all = rest ? [...top, { category: 'Everything else', amount: rest }] : top;
  const max = Math.max(1, ...all.map((r) => r.amount));
  return (
    <ul className="spend" data-testid="spend-bars">
      {all.map((r) => {
        const c = r.category === 'Everything else' ? { icon: Receipt, tone: 'slate' as Tone } : categoryOf(r.category);
        return (
          <li key={r.category} className="spend__row" data-testid={`spend-${r.category.replace(/\W+/g, '-').toLowerCase()}`}>
            <HexBadge icon={c.icon} tone={c.tone} size={32} />
            <div className="spend__main">
              <div className="row-between"><span className="spend__name">{r.category}</span><span className="bob-num spend__amt">{usd(r.amount)}</span></div>
              <div className="spend__track"><div className="spend__fill" style={{ width: `${Math.max(2, (r.amount / max) * 100)}%`, background: TONES[c.tone].bar }} /></div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
