// The Dollar Beetle mark. "navy" = gold mark for navy/dark grounds; "light" = deep-gold mark for white.
const S_PATH = 'M61 42 C58 35 38 34 36 43 C34 52 60 51 60 62 C60 73 38 74 34 66';
const WAYS = {
  navy: { fill: '#D9AE3A', rim: '#D9AE3A', dollar: '#14213D', ant: '#D9AE3A', head: '#D9AE3A' },
  light: { fill: '#B8860B', rim: '#8A6508', dollar: '#14213D', ant: '#14213D', head: '#8A6508' },
};

export function LogoMark({ size = 32, variant = 'navy', title = 'Bug Syndicate' }: { size?: number; variant?: 'navy' | 'light'; title?: string }) {
  const w = WAYS[variant];
  const small = size <= 24;
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" role="img" aria-label={title}>
      {!small && <path d="M43 14 C38 7 31 4 24 6" stroke={w.ant} strokeWidth="5" fill="none" strokeLinecap="round" />}
      {!small && <path d="M53 14 C58 7 65 4 72 6" stroke={w.ant} strokeWidth="5" fill="none" strokeLinecap="round" />}
      <polygon points="48,22 79,39 79,73 48,90 17,73 17,39" fill={w.fill} stroke={w.rim} strokeWidth="9" strokeLinejoin="round" />
      <g transform="translate(48 56) scale(0.68) translate(-48 -56)">
        <line x1="48" y1="30" x2="48" y2="82" stroke={w.dollar} strokeWidth={small ? 9.5 : 6.5} strokeLinecap="round" />
        <path d={S_PATH} stroke={w.dollar} strokeWidth={small ? 9.5 : 6.5} fill="none" strokeLinecap="round" />
      </g>
      <circle cx="48" cy={small ? 16 : 18} r={small ? 9 : 6.5} fill={w.head} />
    </svg>
  );
}

export function Wordmark({ variant = 'navy', size = 18 }: { variant?: 'navy' | 'light'; size?: number }) {
  return (
    <span style={{ fontWeight: 700, fontSize: size, whiteSpace: 'nowrap', color: variant === 'navy' ? '#FFFFFF' : 'var(--text)' }}>
      <span style={{ color: variant === 'navy' ? '#D9AE3A' : 'var(--wordmark-gold, #8A6508)' }}>Bug</span> Syndicate
    </span>
  );
}
