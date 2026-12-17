import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Download,
  Trash2,
  LogOut,
  Eye,
  EyeOff,
  KeyRound,
  HardDrive,
  UserRound,
  Sun,
  Moon,
  Monitor
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getActiveSessions } from '../services/authAdapter';
import { evaluatePasswordStrength, MIN_PASSWORD_LENGTH } from '../utils/validation';
import { Avatar, ConfirmDialog } from './AuthGuards';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function SettingsPage() {
  const {
    user,
    profile,
    savedData,
    usingMemoryFallback,
    changeUserPassword,
    updateUserPreferences,
    logout,
    logoutAll,
    resetProfileData,
    removeAccount,
    exportData
  } = useAuth();
  const { themeMode, setThemeMode } = useTheme();

  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwMessage, setPwMessage] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const [dataMessage, setDataMessage] = useState('');
  const [dataError, setDataError] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      const list = await getActiveSessions();
      setSessions(list);
    } catch {
      setSessions([]);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setPwMessage('');
    setPwError('');
    setPwBusy(true);
    try {
      await changeUserPassword(pwForm);
      setPwForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      setPwMessage('Password updated with a fresh cryptographic salt and PBKDF2-SHA-256 verifier.');
    } catch (err) {
      setPwError(err.message || 'Could not update password.');
    } finally {
      setPwBusy(false);
    }
  }

  async function handleExport() {
    setDataMessage('');
    setDataError('');
    try {
      const payload = await exportData();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `pathfinder-account-export-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setDataMessage('Account and profile data exported as JSON.');
    } catch (err) {
      setDataError(err.message || 'Could not export data.');
    }
  }

  async function handleClearProfile() {
    setActionBusy(true);
    setDataMessage('');
    setDataError('');
    try {
      await resetProfileData();
      setConfirmClearOpen(false);
      setDataMessage('Profile details and saved items were cleared. Your account login remains active.');
    } catch (err) {
      setDataError(err.message || 'Could not clear profile data.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setActionBusy(true);
    try {
      await removeAccount();
      setConfirmDeleteOpen(false);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setDataError(err.message || 'Could not delete account.');
      setActionBusy(false);
    }
  }

  const strength = evaluatePasswordStrength(pwForm.newPassword);

  return (
    <>
      <div className="page-title">
        <div>
          <div className="eyebrow">ACCOUNT &amp; PRIVACY</div>
          <h1>Account settings</h1>
          <p className="muted">
            Manage your local credentials, active sessions, exported data, and privacy preferences.
          </p>
        </div>
        <Link to="/profile" className="btn secondary">
          <UserRound size={15} /> Edit profile
        </Link>
      </div>

      <div className="settings-stack">
        {/* Account Overview */}
        <section className="panel">
          <div className="panel-head">
            <Avatar src={profile?.profilePicture} name={user?.displayName} size={52} />
            <div>
              <h2>Account information</h2>
              <p className="muted">Stored locally in {usingMemoryFallback ? 'temporary memory fallback' : 'IndexedDB (WebsiteLocalDatabase)'}</p>
            </div>
          </div>

          <dl className="info-grid">
            <div>
              <dt>Display name</dt>
              <dd>{user?.displayName || '—'}</dd>
            </div>
            <div>
              <dt>Username</dt>
              <dd>@{profile?.username || '—'}</dd>
            </div>
            <div>
              <dt>Email address</dt>
              <dd>
                {user?.email || '—'}{' '}
                <span className="muted tiny">(local identifier · unverified)</span>
              </dd>
            </div>
            <div>
              <dt>Account created</dt>
              <dd className="tabular-nums">{formatDate(user?.createdAt)}</dd>
            </div>
            <div>
              <dt>Last sign-in</dt>
              <dd className="tabular-nums">{formatDate(user?.lastLoginAt)}</dd>
            </div>
            <div>
              <dt>Saved opportunities</dt>
              <dd className="tabular-nums">
                {(savedData?.savedCareerIds?.length || 0)} career paths · {(savedData?.savedJobIds?.length || 0)} jobs
              </dd>
            </div>
          </dl>
        </section>

        {/* Appearance & Theme */}
        <section className="panel">
          <div className="theme-pref-row">
            <div>
              <div className="section-title-row">
                <h2>Appearance &amp; theme</h2>
              </div>
              <p className="muted section-sub compact-sub">
                Choose Light, Dark, or match your device&apos;s operating system preference.
              </p>
            </div>
            <div className="segmented-tabs" role="radiogroup" aria-label="Website color theme">
              {[
                ['light', 'Light', Sun],
                ['dark', 'Dark', Moon],
                ['system', 'System', Monitor]
              ].map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={themeMode === mode}
                  className={`seg-btn ${themeMode === mode ? 'active' : ''}`}
                  onClick={() => {
                    setThemeMode(mode);
                    updateUserPreferences({ theme: mode }).catch(() => {});
                  }}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Security & Password Change */}
        <section className="panel">
          <div className="section-title-row">
            <KeyRound size={18} />
            <h2>Security &amp; password</h2>
          </div>
          <p className="muted section-sub">
            Update your local password. Requires your current password and generates a fresh cryptographic salt.
          </p>

          <form onSubmit={handlePasswordSubmit} className="form-stack" noValidate>
            <label htmlFor="sec-current-pw">
              Current password
              <div className="password-field">
                <input
                  id="sec-current-pw"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  placeholder="Enter your current password"
                />
                <button
                  type="button"
                  className="icon-toggle"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <div className="form-grid-2">
              <label htmlFor="sec-new-pw">
                New password
                <div className="password-field">
                  <input
                    id="sec-new-pw"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    value={pwForm.newPassword}
                    onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                    placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  />
                  <button
                    type="button"
                    className="icon-toggle"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {pwForm.newPassword && (
                  <span className="field-hint">Strength: {strength.label}</span>
                )}
              </label>

              <label htmlFor="sec-confirm-pw">
                Confirm new password
                <input
                  id="sec-confirm-pw"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={pwForm.confirmNewPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmNewPassword: e.target.value })}
                  placeholder="Repeat new password"
                />
              </label>
            </div>

            {pwMessage && <div className="success" role="status">{pwMessage}</div>}
            {pwError && <div className="error" role="alert">{pwError}</div>}

            <div>
              <button className="btn primary" disabled={pwBusy}>
                {pwBusy ? 'Updating password…' : 'Update password'}
              </button>
            </div>
          </form>

          <hr className="divider" />

          <div className="section-title-row">
            <ShieldCheck size={18} />
            <h3>Local sessions ({sessions.length})</h3>
          </div>
          <p className="muted section-sub">
            Active local sessions stored in IndexedDB for this browser profile.
          </p>

          <div className="session-list">
            {sessions.map((s) => (
              <div key={s.sessionId} className="session-row">
                <div>
                  <strong>
                    {s.isCurrent ? 'Current browser session' : 'Local session'}{' '}
                    <span className="muted tiny">({s.persistent ? '30-day persistent' : 'Tab session'})</span>
                  </strong>
                  <div className="muted tiny tabular-nums">
                    Started {formatDate(s.createdAt)} · Expires {formatDate(s.expiresAt)}
                  </div>
                </div>
                {s.isCurrent && <span className="score">Active</span>}
              </div>
            ))}
          </div>

          <div className="button-row">
            <button type="button" className="btn secondary" onClick={() => logout()}>
              <LogOut size={15} /> Sign out current session
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => logoutAll().then(() => navigate('/dashboard'))}
            >
              Sign out all local sessions
            </button>
          </div>
        </section>

        {/* Privacy & Data Control */}
        <section className="panel">
          <div className="section-title-row">
            <HardDrive size={18} />
            <h2>Privacy, local storage &amp; data control</h2>
          </div>

          <div className="notice-box neutral-box">
            <p>
              <strong>What is stored locally:</strong> Your account identifier, PBKDF2-SHA-256 salt and verifier,
              profile details, avatar image, workspace preferences, and saved jobs/careers live exclusively inside
              this browser&apos;s IndexedDB (<code>WebsiteLocalDatabase</code>). Accounts do not sync across devices or browsers,
              and clearing browser site data permanently removes local account records.
            </p>
            <p>
              <strong>Important limitations &amp; hosting note:</strong> IndexedDB is unencrypted at rest and local authentication
              does not protect against someone with direct access to your browser or device. While account records never leave
              your device, static hosting providers still process routine HTTP requests, IP addresses, and operational server logs
              when delivering website files.
            </p>
          </div>

          {dataMessage && <div className="success" role="status">{dataMessage}</div>}
          {dataError && <div className="error" role="alert">{dataError}</div>}

          <div className="button-row wrap-row">
            <button type="button" className="btn secondary" onClick={handleExport}>
              <Download size={15} /> Export my data (JSON)
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => setConfirmClearOpen(true)}
            >
              Clear profile &amp; saved items
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 size={15} /> Delete account
            </button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear profile and saved opportunities?"
        description="This removes your biography, education, skills, profile photo, and saved careers/jobs from this device, while keeping your login account active."
        confirmLabel="Clear profile data"
        danger
        busy={actionBusy}
        onConfirm={handleClearProfile}
        onCancel={() => setConfirmClearOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete your local account permanently?"
        description="This will permanently delete your account record, profile, active sessions, preferences, and saved careers/jobs stored on this device. Unrelated browser data will not be touched."
        confirmLabel="Delete account"
        danger
        busy={actionBusy}
        onConfirm={handleDeleteAccount}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
