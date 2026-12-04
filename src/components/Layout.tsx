import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight, Bell, CreditCard, FileText, HelpCircle, Home, LogOut, Menu as MenuIcon, Send, Settings, User, Users, Wallet, Zap,
} from 'lucide-react';
import { useAuth } from '../app/auth';
import { LogoMark, Wordmark } from './Logo';
import { Drawer } from './ui';

const I = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;

export const NAV = [
  { to: '/', label: 'Home', icon: Home, id: 'dashboard' },
  { to: '/accounts', label: 'Accounts', icon: Wallet, id: 'accounts' },
  { to: '/transfer', label: 'Send money', icon: Send, id: 'transfer' },
  { to: '/recipients', label: 'Recipients', icon: Users, id: 'recipients' },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight, id: 'transactions' },
  { to: '/cards', label: 'Cards', icon: CreditCard, id: 'cards' },
  { to: '/bills', label: 'Bills', icon: Zap, id: 'bills' },
  { to: '/statements', label: 'Statements', icon: FileText, id: 'statements' },
];
const NAV2 = [
  { to: '/support', label: 'Help', icon: HelpCircle, id: 'support' },
  { to: '/settings', label: 'Settings', icon: Settings, id: 'settings' },
];

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      <ul className="nav-list">
        {NAV.map((n) => (
          <li key={n.to}><NavLink to={n.to} end={n.to === '/'} className="nav-item" data-testid={`drawer-nav-${n.id}`} onClick={onNavigate}><n.icon {...I} />{n.label}</NavLink></li>
        ))}
      </ul>
      <div className="nav-sep" role="separator" />
      <ul className="nav-list">
        {NAV2.map((n) => (
          <li key={n.to}><NavLink to={n.to} className="nav-item" data-testid={`drawer-nav-${n.id}`} onClick={onNavigate}><n.icon {...I} />{n.label}</NavLink></li>
        ))}
      </ul>
    </>
  );
}

function UserMenu() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  if (!user) return null;
  const initials = user.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="user-menu" ref={ref}>
      <button type="button" className="user-btn" aria-label={`Account menu, ${user.name}`} title={user.name} aria-expanded={open} aria-controls="user-menu-list" onClick={() => setOpen((o) => !o)} data-testid="user-menu">
        <span className="avatar" aria-hidden="true">{initials}</span>
        <span className="user-name">{user.name.split(' ')[0]}</span>
      </button>
      {open && (
        <div className="menu" id="user-menu-list" data-testid="user-menu-list">
          <div className="menu__head"><strong>{user.name}</strong><div className="small text-2">{user.email}</div></div>
          <Link to="/profile" onClick={() => setOpen(false)} data-testid="menu-profile"><User {...I} size={18} />Profile</Link>
          <Link to="/settings" onClick={() => setOpen(false)} data-testid="menu-settings"><Settings {...I} size={18} />Settings</Link>
          <button type="button" onClick={async () => { setOpen(false); await signOut('You’ve signed out.'); navigate('/login'); }} data-testid="menu-logout"><LogOut {...I} size={18} />Sign out</button>
        </div>
      )}
    </div>
  );
}

export function AppShell() {
  const { user, ready, unread } = useAuth();
  const loc = useLocation();
  const [more, setMore] = useState(false);
  const first = useRef(true);
  useEffect(() => { window.scrollTo(0, 0); if (first.current) { first.current = false; return; } const h = document.querySelector<HTMLElement>('#main h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } else document.getElementById('main')?.focus({ preventScroll: true }); }, [loc.pathname]);
  if (!ready) return <div className="content" role="status" aria-label="Loading" />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return (
    <div className="shell shell--bar">
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <header className="bar">
        <div className="bar__in">
          <Link to="/" className="bar__brand" data-testid="brand-home" aria-label="Bug Syndicate home"><LogoMark size={30} variant="light" /><Wordmark size={17} variant="light" /></Link>
          <nav aria-label="Primary" className="bar__nav">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className="bar__link" data-testid={`nav-${n.id}`}>{n.label}</NavLink>)}
          </nav>
          <div className="grow" />
          <NavLink to="/support" className="bar__link bar__link--quiet" data-testid="nav-support" aria-label="Help"><HelpCircle {...I} /><span className="bar__help-text">Help</span></NavLink>
          <NavLink to="/settings" className="bar__icon" aria-label="Settings" data-testid="nav-settings"><Settings {...I} /></NavLink>
          <NavLink to="/notifications" className="bar__icon" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} data-testid="nav-notifications">
            <Bell {...I} />{unread > 0 && <span className="dot-count" data-testid="notifications-unread">{unread > 99 ? '99+' : unread}</span>}
          </NavLink>
          <UserMenu />
        </div>
      </header>
      <div className="main">
        <main id="main" className="content" tabIndex={-1}><Outlet /></main>
      </div>
      <nav className="bottom-nav" aria-label="Mobile">
        <NavLink to="/" end data-testid="mnav-dashboard"><Home {...I} />Home</NavLink>
        <NavLink to="/accounts" data-testid="mnav-accounts"><Wallet {...I} />Accounts</NavLink>
        <NavLink to="/transfer" data-testid="mnav-transfer"><Send {...I} />Send</NavLink>
        <NavLink to="/cards" data-testid="mnav-cards"><CreditCard {...I} />Cards</NavLink>
        <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" data-testid="mnav-more"><MenuIcon {...I} />More</button>
      </nav>
      <Drawer open={more} title="Menu" onClose={() => setMore(false)} testId="mobile-menu">
        <nav aria-label="All sections" className="mobile-nav-list"><NavItems onNavigate={() => setMore(false)} /></nav>
      </Drawer>
    </div>
  );
}

export function PublicOnly({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const loc = useLocation() as { state?: { from?: string } };
  if (!ready) return null;
  if (user) return <Navigate to={loc.state?.from || '/'} replace />;
  return <>{children}</>;
}

