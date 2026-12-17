import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Eye, EyeOff, ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getLoginThrottleState } from '../services/authAdapter';
import { clearAllStores } from '../db/localDatabase';
import { evaluatePasswordStrength, MIN_PASSWORD_LENGTH } from '../utils/validation';
import { ConfirmDialog } from './AuthGuards';
import { ThemeToggleButton } from './Layout';

export function LoginPage() {
  const { login, isAuthenticated, logout } = useAuth();
  const [form, setForm] = useState({ email: '', password: '', rememberMe: true });
  const [showPassword, setShowPassword] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [throttleSeconds, setThrottleSeconds] = useState(0);

  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from
    ? `${location.state.from.pathname || '/dashboard'}${location.state.from.search || ''}`
    : '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(fromPath, { replace: true });
    }
  }, [isAuthenticated, navigate, fromPath]);

  useEffect(() => {
    if (throttleSeconds <= 0) return;
    const timer = setInterval(() => {
      const state = getLoginThrottleState(form.email);
      setThrottleSeconds(state.remainingSeconds);
    }, 1000);
    return () => clearInterval(timer);
  }, [throttleSeconds, form.email]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResetMessage('');
    setBusy(true);
    try {
      await login(form);
      navigate(fromPath, { replace: true });
    } catch (err) {
      const state = getLoginThrottleState(form.email);
      if (state.remainingSeconds > 0) setThrottleSeconds(state.remainingSeconds);
      setError(err.message || 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDeviceAccounts() {
    setBusy(true);
    try {
      await clearAllStores();
      window.sessionStorage?.removeItem('pathfinder_session_id');
      window.localStorage?.removeItem('pathfinder_session_id');
      window.localStorage?.removeItem('pathfinder_sync_ping');
      await logout();
      setConfirmResetOpen(false);
      setShowRecovery(false);
      setResetMessage('Local browser account data has been cleared. You can create a new account below.');
    } catch (err) {
      setError(err.message || 'Could not reset local storage.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-top-row">
          <Link to="/dashboard" className="brand">
            <span className="brand-icon" aria-hidden="true"><Compass size={22} /></span> PathFinder
          </Link>
          <div className="auth-top-actions">
            <ThemeToggleButton />
            <Link to="/dashboard" className="text-link inline-link">
              <ArrowLeft size={14} aria-hidden="true" /> Guest
            </Link>
          </div>
        </div>

        <div className="eyebrow">LOCAL ACCOUNT SIGN IN</div>
        <h1>Welcome back</h1>
        <p className="muted">
          Sign in to access your saved career paths, job bookmarks, and personal profile stored on this device.
        </p>

        {location.state?.from && (
          <div className="tip compact-tip">
            Sign in to continue to <strong>{location.state.from.pathname}</strong>.
          </div>
        )}

        {resetMessage && <div className="success">{resetMessage}</div>}

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <label htmlFor="login-email">
            Email address
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
            />
          </label>

          <label htmlFor="login-password">
            Password
            <div className="password-field">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="icon-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <div className="auth-options-row">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.rememberMe}
                onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })}
              />
              <span>Keep me signed in (30 days)</span>
            </label>
            <button
              type="button"
              className="link-btn"
              onClick={() => setShowRecovery((v) => !v)}
            >
              Forgot password?
            </button>
          </div>

          {showRecovery && (
            <div className="notice-box" role="note">
              <div className="notice-head">
                <ShieldAlert size={16} />
                <strong>Password recovery limitation</strong>
              </div>
              <p>
                Password recovery is currently unavailable because accounts are stored locally on this device.
                If you cannot access your account, your locally stored account data may need to be reset.
              </p>
              <button
                type="button"
                className="btn secondary small-btn"
                onClick={() => setConfirmResetOpen(true)}
              >
                Reset local device accounts…
              </button>
            </div>
          )}

          {error && (
            <div className="error" role="alert">
              {error}
              {throttleSeconds > 0 && ` (${throttleSeconds}s cooldown)`}
            </div>
          )}

          <button className="btn primary full" disabled={busy || throttleSeconds > 0}>
            {busy ? 'Verifying…' : throttleSeconds > 0 ? `Wait ${throttleSeconds}s` : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          New to PathFinder?{' '}
          <Link to="/register" state={{ from: location.state?.from }}>
            Create a local account
          </Link>
        </p>

        <small className="muted center auth-footnote">
          Accounts are stored locally in IndexedDB on this browser with PBKDF2-SHA-256 verification.
          Client-side authentication and throttling are convenience protections and not a replacement for server security.
        </small>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset all local accounts on this browser?"
        description="This deletes all locally stored accounts, profiles, sessions, and saved items in WebsiteLocalDatabase on this device. This cannot be undone."
        confirmLabel="Clear local accounts"
        danger
        busy={busy}
        onConfirm={handleResetDeviceAccounts}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
    rememberMe: true
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from
    ? `${location.state.from.pathname || '/dashboard'}${location.state.from.search || ''}`
    : '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(fromPath, { replace: true });
    }
  }, [isAuthenticated, navigate, fromPath]);

  const strength = evaluatePasswordStrength(form.password);
  const passwordsMatch = !form.confirmPassword || form.password === form.confirmPassword;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form);
      navigate(fromPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-top-row">
          <Link to="/dashboard" className="brand">
            <span className="brand-icon" aria-hidden="true"><Compass size={22} /></span> PathFinder
          </Link>
          <div className="auth-top-actions">
            <ThemeToggleButton />
            <Link to="/dashboard" className="text-link inline-link">
              <ArrowLeft size={14} aria-hidden="true" /> Guest
            </Link>
          </div>
        </div>

        <div className="eyebrow">LOCAL ACCOUNT REGISTRATION</div>
        <h1>Create your account</h1>
        <p className="muted">
          Build a personalized career plan and save jobs locally on this device.
        </p>

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <label htmlFor="reg-name">
            Display name
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Aarav Sharma"
            />
          </label>

          <label htmlFor="reg-username">
            Username <small className="muted">(optional)</small>
            <input
              id="reg-username"
              type="text"
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="aarav.dev"
            />
          </label>

          <label htmlFor="reg-email">
            Email address
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
            />
            <span className="field-hint">
              Used as your local account identifier. Email ownership is not verified offline.
            </span>
          </label>

          <label htmlFor="reg-password">
            Password
            <div className="password-field">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters (passphrases welcome)`}
              />
              <button
                type="button"
                className="icon-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {form.password && (
              <div className="strength-row" aria-live="polite">
                <div className="strength-bars">
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className={`strength-bar ${strength.score >= step ? `level-${strength.score}` : ''}`}
                    />
                  ))}
                </div>
                <span className="field-hint">Strength: {strength.label}</span>
              </div>
            )}
          </label>

          <label htmlFor="reg-confirm">
            Confirm password
            <div className="password-field">
              <input
                id="reg-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Re-enter your password"
              />
              <button
                type="button"
                className="icon-toggle"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {!passwordsMatch && <span className="field-error">Passwords do not match.</span>}
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.rememberMe}
              onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })}
            />
            <span>Stay signed in on this browser (30 days)</span>
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.acceptedTerms}
              onChange={(e) => setForm({ ...form, acceptedTerms: e.target.checked })}
            />
            <span>
              I understand my account and profile are stored locally on this device in browser IndexedDB and do not leave this device.
            </span>
          </label>

          {error && <div className="error" role="alert">{error}</div>}

          <button className="btn primary full" disabled={busy}>
            {busy ? 'Creating local account…' : 'Create account'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?{' '}
          <Link to="/login" state={{ from: location.state?.from }}>
            Sign in
          </Link>
        </p>

        <small className="muted center auth-footnote">
          Passwords are protected locally with Web Crypto PBKDF2-SHA-256 and never stored in plaintext.
        </small>
      </div>
    </div>
  );
}
