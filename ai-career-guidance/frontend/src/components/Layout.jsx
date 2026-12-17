import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Compass,
  LayoutDashboard,
  UserRound,
  BriefcaseBusiness,
  FileText,
  MessageCircle,
  Settings,
  LogOut,
  LogIn,
  UserPlus,
  Menu,
  X,
  Sun,
  Moon,
  Monitor
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Avatar } from './AuthGuards';

const THEME_LABELS = {
  light: 'Light',
  dark: 'Dark',
  system: 'System'
};

export function ThemeToggleButton() {
  const { themeMode, resolvedTheme, cycleTheme } = useTheme();
  const Icon = themeMode === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;
  const nextLabel = themeMode === 'light' ? 'Dark' : themeMode === 'dark' ? 'System' : 'Light';

  return (
    <button
      type="button"
      className="theme-cycle-btn"
      onClick={cycleTheme}
      aria-label={`Theme: ${THEME_LABELS[themeMode]}. Switch to ${nextLabel} mode`}
      title={`Theme: ${THEME_LABELS[themeMode]} (click to switch to ${nextLabel})`}
    >
      <Icon size={14} aria-hidden="true" />
      <span className="theme-label-text">{THEME_LABELS[themeMode]}</span>
    </button>
  );
}

export function Shell({ children }) {
  const [open, setOpen] = useState(false);
  const {
    user,
    profile,
    preferences,
    isAuthenticated,
    usingMemoryFallback,
    notice,
    clearNotice,
    logout
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const workspaceLinks = [
    ['/dashboard', 'Dashboard', LayoutDashboard],
    ['/careers', 'Career Matches', Compass],
    ['/jobs', 'Jobs', BriefcaseBusiness],
    ['/resume', 'Resume Review', FileText],
    ['/assistant', 'Career Assistant', MessageCircle]
  ];

  const accountLinks = [
    ['/profile', 'My Profile', UserRound],
    ['/settings', 'Account Settings', Settings]
  ];

  const showIdentity = preferences?.privacyPreferences?.showProfileInWorkspace ?? true;
  const displayLabel = showIdentity ? (user?.displayName || 'Account') : `@${profile?.username || 'member'}`;

  async function handleLogout() {
    setOpen(false);
    await logout();
    if (location.pathname === '/profile' || location.pathname === '/settings') {
      navigate('/dashboard', { replace: true });
    }
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <aside className={`sidebar ${open ? 'show' : ''}`} aria-label="Main navigation">
        <Link to="/dashboard" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-icon" aria-hidden="true"><Compass size={22} /></span> PathFinder
        </Link>

        <p className="side-label">WORKSPACE</p>
        {workspaceLinks.map(([path, label, Icon]) => (
          <NavLink
            key={path}
            to={path}
            onClick={() => setOpen(false)}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}

        <p className="side-label side-label-spaced">ACCOUNT</p>
        {accountLinks.map(([path, label, Icon]) => (
          <NavLink
            key={path}
            to={path}
            onClick={() => setOpen(false)}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}

        <div className="sidebar-bottom">
          {isAuthenticated ? (
            <>
              <Link to="/profile" className="user-mini" onClick={() => setOpen(false)}>
                <Avatar src={showIdentity ? profile?.profilePicture : ''} name={displayLabel} size={36} />
                <div className="user-mini-meta">
                  <b>{displayLabel}</b>
                  <small>Local account</small>
                </div>
              </Link>
              <button type="button" className="logout" onClick={handleLogout}>
                <LogOut size={17} aria-hidden="true" /> Sign out
              </button>
            </>
          ) : (
            <div className="guest-sidebar-actions">
              <div className="guest-caption">Browsing as guest</div>
              <Link
                to="/login"
                state={{ from: location }}
                className="btn primary full small-btn"
                onClick={() => setOpen(false)}
              >
                <LogIn size={15} aria-hidden="true" /> Sign in
              </Link>
              <Link
                to="/register"
                state={{ from: location }}
                className="btn secondary full small-btn"
                onClick={() => setOpen(false)}
              >
                <UserPlus size={15} aria-hidden="true" /> Create account
              </Link>
            </div>
          )}
        </div>
      </aside>

      {open && (
        <button
          type="button"
          className="mobile-shade"
          onClick={() => setOpen(false)}
          aria-label="Close navigation menu"
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <span className="topbar-subtitle">Career development workspace</span>

          <div className="top-user">
            <ThemeToggleButton />
            {isAuthenticated ? (
              <div className="top-account-controls">
                <Link to="/profile" className="top-profile-link">
                  <Avatar src={showIdentity ? profile?.profilePicture : ''} name={displayLabel} size={28} />
                  <span>{displayLabel}</span>
                </Link>
                <Link to="/settings" className="top-text-action">Settings</Link>
                <button type="button" className="top-text-action" onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            ) : (
              <div className="top-account-controls">
                <Link to="/login" state={{ from: location }} className="top-text-action">
                  Sign in
                </Link>
                <Link to="/register" state={{ from: location }} className="btn primary small-btn">
                  Create account
                </Link>
              </div>
            )}
          </div>
        </header>

        <div className="page-wrap" id="main-content" tabIndex={-1}>
          {usingMemoryFallback && (
            <div className="tip compact-tip" role="status">
              Browser IndexedDB is unavailable in this session. Accounts and changes are kept in temporary memory only.
            </div>
          )}
          {notice && (
            <div className="success banner-dismiss" role="status">
              <span>{notice}</span>
              <button type="button" className="link-btn" onClick={clearNotice}>
                Dismiss
              </button>
            </div>
          )}
          {children}
          <footer className="site-footer">
            <span>PathFinder · Local-first career workspace (account data stays on this browser)</span>
            <nav className="footer-links" aria-label="Footer navigation">
              <Link to="/dashboard">Dashboard</Link>
              <Link to="/careers">Careers</Link>
              <Link to="/jobs">Jobs</Link>
              <Link to="/settings">Settings</Link>
            </nav>
          </footer>
        </div>
      </main>
    </div>
  );
}
