// Local-first authentication and account adapter backed by WebsiteLocalDatabase (IndexedDB).
// Structured behind logical service interfaces for future backend integration.

import {
  STORES,
  getRecord,
  getOneByIndex,
  getAllByIndex,
  putRecord,
  deleteRecord,
  deleteByIndex,
  putRecordsAtomic,
  deleteUserRecordsAtomic,
  isUsingMemoryFallback
} from '../db/localDatabase.js';
import {
  generateRandomId,
  hashNewPassword,
  derivePasswordVerifier,
  constantTimeEqual
} from '../utils/crypto.js';
import {
  validateEmail,
  validatePassword,
  validateDisplayName,
  validateUsername,
  validateSafeHttpUrl,
  sanitizeText
} from '../utils/validation.js';

const SESSION_POINTER_KEY = 'pathfinder_session_id';
const SYNC_CHANNEL_NAME = 'pathfinder_auth_sync';
const SYNC_PING_KEY = 'pathfinder_sync_ping';
const PERSISTENT_SESSION_DAYS = 30;
const EPHEMERAL_SESSION_HOURS = 12;

// In-memory + sessionStorage throttling (advisory client-side protection only)
const throttleMap = new Map();

function broadcastAuthChange(type, payload = {}) {
  try {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ type, ...payload, ts: Date.now() });
      ch.close();
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SYNC_PING_KEY, JSON.stringify({ type, ts: Date.now() }));
    }
  } catch {
    // Ignore storage/channel errors in restricted environments
  }
}

export function subscribeAuthSync(callback) {
  let channel = null;
  const handleStorage = (e) => {
    if (e.key === SYNC_PING_KEY || e.key === SESSION_POINTER_KEY) {
      callback();
    }
  };

  if (typeof window !== 'undefined') {
    if ('BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.onmessage = () => callback();
      } catch {
        channel = null;
      }
    }
    window.addEventListener('storage', handleStorage);
  }

  return () => {
    if (channel) {
      try {
        channel.close();
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function getSessionPointer() {
  try {
    const s = window.sessionStorage?.getItem(SESSION_POINTER_KEY);
    if (s) return { sessionId: s, storage: 'session' };
    const l = window.localStorage?.getItem(SESSION_POINTER_KEY);
    if (l) return { sessionId: l, storage: 'local' };
  } catch {
    // ignore
  }
  return null;
}

function setSessionPointer(sessionId, persistent) {
  try {
    window.sessionStorage?.removeItem(SESSION_POINTER_KEY);
    window.localStorage?.removeItem(SESSION_POINTER_KEY);
    if (persistent) {
      window.localStorage?.setItem(SESSION_POINTER_KEY, sessionId);
    } else {
      window.sessionStorage?.setItem(SESSION_POINTER_KEY, sessionId);
    }
  } catch {
    // ignore
  }
}

function clearSessionPointer() {
  try {
    window.sessionStorage?.removeItem(SESSION_POINTER_KEY);
    window.localStorage?.removeItem(SESSION_POINTER_KEY);
  } catch {
    // ignore
  }
}

export function getLoginThrottleState(email) {
  const { normalized } = validateEmail(email);
  const key = normalized || '__global__';
  const entry = throttleMap.get(key);
  if (!entry) return { blocked: false, remainingSeconds: 0, attempts: 0 };
  const now = Date.now();
  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      blocked: true,
      remainingSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
      attempts: entry.attempts
    };
  }
  return { blocked: false, remainingSeconds: 0, attempts: entry.attempts };
}

function recordLoginFailure(email) {
  const { normalized } = validateEmail(email);
  const key = normalized || '__global__';
  const prev = throttleMap.get(key) || { attempts: 0, lockedUntil: 0 };
  const attempts = prev.attempts + 1;
  let delayMs = 0;
  if (attempts >= 7) delayMs = 60_000;
  else if (attempts >= 5) delayMs = 30_000;
  else if (attempts >= 3) delayMs = 10_000;
  const lockedUntil = delayMs ? Date.now() + delayMs : 0;
  throttleMap.set(key, { attempts, lockedUntil });
  return { attempts, delaySeconds: Math.ceil(delayMs / 1000) };
}

function clearLoginFailures(email) {
  const { normalized } = validateEmail(email);
  if (normalized) throttleMap.delete(normalized);
}

function sanitizeUserRecord(user) {
  if (!user || typeof user !== 'object') return null;
  return {
    userId: user.userId,
    email: user.normalizedEmail,
    displayName: user.displayName,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastLoginAt: user.lastLoginAt,
    accountStatus: user.accountStatus || 'active',
    emailVerified: false // Local accounts do not verify email ownership
  };
}

function defaultPreferences(userId) {
  return {
    userId,
    theme: 'light',
    language: 'en',
    notificationPreferences: {
      careerDigest: true,
      skillReminders: true
    },
    privacyPreferences: {
      showProfileInWorkspace: true,
      localOnlyNoticeAccepted: true
    },
    updatedAt: new Date().toISOString()
  };
}

function defaultApplicationData(userId) {
  return {
    userId,
    savedCareerIds: [],
    savedJobIds: [],
    updatedAt: new Date().toISOString()
  };
}

async function createSession(userId, persistent = true) {
  const now = Date.now();
  const durationMs = persistent
    ? PERSISTENT_SESSION_DAYS * 24 * 60 * 60 * 1000
    : EPHEMERAL_SESSION_HOURS * 60 * 60 * 1000;

  const session = {
    sessionId: generateRandomId(24),
    userId,
    persistent: Boolean(persistent),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + durationMs).toISOString(),
    lastActivityAt: new Date(now).toISOString()
  };

  await putRecord(STORES.SESSIONS, session);
  setSessionPointer(session.sessionId, persistent);
  return session;
}

export async function registerUser({
  name,
  username,
  email,
  password,
  confirmPassword,
  acceptedTerms = false,
  rememberMe = true
}) {
  const nameCheck = validateDisplayName(name);
  if (!nameCheck.valid) throw new Error(nameCheck.error);

  const emailCheck = validateEmail(email);
  if (!emailCheck.valid) throw new Error(emailCheck.error);

  const usernameCheck = validateUsername(username, nameCheck.value);
  if (!usernameCheck.valid) throw new Error(usernameCheck.error);

  const passwordCheck = validatePassword(password);
  if (!passwordCheck.valid) throw new Error(passwordCheck.error);

  if (password !== confirmPassword) {
    throw new Error('Passwords do not match.');
  }

  if (!acceptedTerms) {
    throw new Error('Please acknowledge the local storage and privacy terms to continue.');
  }

  const existing = await getOneByIndex(STORES.USERS, 'normalizedEmail', emailCheck.normalized);
  if (existing) {
    throw new Error('An account with this email already exists on this device.');
  }

  const nowIso = new Date().toISOString();
  const userId = generateRandomId(16);
  const passwordMeta = await hashNewPassword(password);

  const userRecord = {
    userId,
    normalizedEmail: emailCheck.normalized,
    displayName: nameCheck.value,
    ...passwordMeta,
    createdAt: nowIso,
    updatedAt: nowIso,
    lastLoginAt: nowIso,
    accountStatus: 'active'
  };

  const profileRecord = {
    userId,
    displayName: nameCheck.value,
    username: usernameCheck.value,
    profilePicture: '',
    biography: '',
    location: '',
    website: '',
    education: '',
    interests: '',
    skills: '',
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const preferencesRecord = defaultPreferences(userId);
  const appDataRecord = defaultApplicationData(userId);

  await putRecordsAtomic([
    { storeName: STORES.USERS, record: userRecord },
    { storeName: STORES.PROFILES, record: profileRecord },
    { storeName: STORES.PREFERENCES, record: preferencesRecord },
    { storeName: STORES.APPLICATION_DATA, record: appDataRecord }
  ]);

  const session = await createSession(userId, rememberMe);
  broadcastAuthChange('register', { userId });

  return {
    user: sanitizeUserRecord(userRecord),
    profile: profileRecord,
    preferences: preferencesRecord,
    savedData: appDataRecord,
    session
  };
}

export async function loginUser({ email, password, rememberMe = true }) {
  const emailCheck = validateEmail(email);
  if (!emailCheck.valid) {
    throw new Error(emailCheck.error);
  }

  const throttle = getLoginThrottleState(emailCheck.normalized);
  if (throttle.blocked) {
    throw new Error(`Too many failed attempts. Try again in ${throttle.remainingSeconds} seconds.`);
  }

  if (typeof password !== 'string' || !password) {
    throw new Error('Password is required.');
  }

  const user = await getOneByIndex(STORES.USERS, 'normalizedEmail', emailCheck.normalized);
  if (!user || !user.passwordSalt || !user.passwordVerifier) {
    const fail = recordLoginFailure(emailCheck.normalized);
    if (fail.delaySeconds > 0) {
      throw new Error(`Invalid email or password. Please wait ${fail.delaySeconds} seconds before trying again.`);
    }
    throw new Error('Invalid email or password.');
  }

  const derived = await derivePasswordVerifier(
    password,
    user.passwordSalt,
    user.passwordIterations || 600_000
  );

  if (!constantTimeEqual(derived.verifier, user.passwordVerifier)) {
    const fail = recordLoginFailure(emailCheck.normalized);
    if (fail.delaySeconds > 0) {
      throw new Error(`Invalid email or password. Please wait ${fail.delaySeconds} seconds before trying again.`);
    }
    throw new Error('Invalid email or password.');
  }

  clearLoginFailures(emailCheck.normalized);

  const nowIso = new Date().toISOString();
  const updatedUser = {
    ...user,
    lastLoginAt: nowIso,
    updatedAt: nowIso
  };
  await putRecord(STORES.USERS, updatedUser);

  // Clean up expired sessions for this user silently
  const existingSessions = await getAllByIndex(STORES.SESSIONS, 'userId', user.userId);
  const now = Date.now();
  await Promise.allSettled(
    existingSessions
      .filter((s) => !s?.expiresAt || new Date(s.expiresAt).getTime() <= now)
      .map((s) => deleteRecord(STORES.SESSIONS, s.sessionId))
  );

  const session = await createSession(user.userId, rememberMe);
  const [profile, preferences, savedData] = await Promise.all([
    getRecord(STORES.PROFILES, user.userId),
    getRecord(STORES.PREFERENCES, user.userId),
    getRecord(STORES.APPLICATION_DATA, user.userId)
  ]);

  const safeProfile = profile || {
    userId: user.userId,
    displayName: user.displayName,
    username: `user-${user.userId.slice(0, 6)}`,
    profilePicture: '',
    biography: '',
    location: '',
    website: '',
    education: '',
    interests: '',
    skills: '',
    createdAt: nowIso,
    updatedAt: nowIso
  };
  if (!profile) await putRecord(STORES.PROFILES, safeProfile);

  const safePrefs = preferences || defaultPreferences(user.userId);
  if (!preferences) await putRecord(STORES.PREFERENCES, safePrefs);

  const safeSaved = savedData || defaultApplicationData(user.userId);
  if (!savedData) await putRecord(STORES.APPLICATION_DATA, safeSaved);

  broadcastAuthChange('login', { userId: user.userId });

  return {
    user: sanitizeUserRecord(updatedUser),
    profile: safeProfile,
    preferences: safePrefs,
    savedData: safeSaved,
    session
  };
}

export async function getCurrentUser() {
  const pointer = getSessionPointer();
  if (!pointer?.sessionId) return null;

  let session = null;
  try {
    session = await getRecord(STORES.SESSIONS, pointer.sessionId);
  } catch {
    clearSessionPointer();
    return null;
  }

  if (!session || !session.userId || !session.expiresAt) {
    clearSessionPointer();
    return null;
  }

  const expiresMs = new Date(session.expiresAt).getTime();
  if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
    await deleteRecord(STORES.SESSIONS, session.sessionId).catch(() => {});
    clearSessionPointer();
    return null;
  }

  const user = await getRecord(STORES.USERS, session.userId);
  if (!user || user.accountStatus === 'deleted') {
    await deleteRecord(STORES.SESSIONS, session.sessionId).catch(() => {});
    clearSessionPointer();
    return null;
  }

  // Update lastActivityAt at most once every 5 minutes to avoid redundant writes
  const lastAct = new Date(session.lastActivityAt || 0).getTime();
  if (Date.now() - lastAct > 5 * 60 * 1000) {
    session = { ...session, lastActivityAt: new Date().toISOString() };
    await putRecord(STORES.SESSIONS, session).catch(() => {});
  }

  const [profile, preferences, savedData] = await Promise.all([
    getRecord(STORES.PROFILES, user.userId),
    getRecord(STORES.PREFERENCES, user.userId),
    getRecord(STORES.APPLICATION_DATA, user.userId)
  ]);

  const safeSaved = savedData && typeof savedData === 'object'
    ? {
        ...savedData,
        savedCareerIds: Array.isArray(savedData.savedCareerIds) ? savedData.savedCareerIds : [],
        savedJobIds: Array.isArray(savedData.savedJobIds) ? savedData.savedJobIds : []
      }
    : defaultApplicationData(user.userId);

  return {
    user: sanitizeUserRecord(user),
    profile: profile || {
      userId: user.userId,
      displayName: user.displayName,
      username: `student-${user.userId.slice(0, 6)}`,
      profilePicture: '',
      biography: '',
      location: '',
      website: '',
      education: '',
      interests: '',
      skills: '',
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    },
    preferences: preferences || defaultPreferences(user.userId),
    savedData: safeSaved,
    session,
    usingMemoryFallback: isUsingMemoryFallback()
  };
}

export async function logoutUser() {
  const pointer = getSessionPointer();
  if (pointer?.sessionId) {
    await deleteRecord(STORES.SESSIONS, pointer.sessionId).catch(() => {});
  }
  clearSessionPointer();
  broadcastAuthChange('logout');
}

export async function logoutAllSessions() {
  const current = await getCurrentUser();
  if (!current) {
    clearSessionPointer();
    return;
  }
  await deleteByIndex(STORES.SESSIONS, 'userId', current.user.userId);
  clearSessionPointer();
  broadcastAuthChange('logout');
}

export async function getActiveSessions() {
  const current = await getCurrentUser();
  if (!current) return [];
  const all = await getAllByIndex(STORES.SESSIONS, 'userId', current.user.userId);
  const now = Date.now();
  const valid = [];
  for (const s of all) {
    if (s?.expiresAt && new Date(s.expiresAt).getTime() > now) {
      valid.push({
        ...s,
        isCurrent: s.sessionId === current.session.sessionId
      });
    } else if (s?.sessionId) {
      await deleteRecord(STORES.SESSIONS, s.sessionId).catch(() => {});
    }
  }
  return valid.sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));
}

export async function updateProfile(updates) {
  const current = await getCurrentUser();
  if (!current) throw new Error('You must be signed in to update your profile.');

  const nameCheck = validateDisplayName(updates.displayName ?? current.profile.displayName);
  if (!nameCheck.valid) throw new Error(nameCheck.error);

  const usernameCheck = validateUsername(updates.username ?? current.profile.username, nameCheck.value);
  if (!usernameCheck.valid) throw new Error(usernameCheck.error);

  const urlCheck = validateSafeHttpUrl(updates.website ?? current.profile.website);
  if (!urlCheck.valid) throw new Error(urlCheck.error);

  const nowIso = new Date().toISOString();
  const nextProfile = {
    ...current.profile,
    userId: current.user.userId,
    displayName: nameCheck.value,
    username: usernameCheck.value,
    profilePicture:
      updates.profilePicture !== undefined ? String(updates.profilePicture) : current.profile.profilePicture,
    biography: sanitizeText(updates.biography ?? current.profile.biography, 600),
    location: sanitizeText(updates.location ?? current.profile.location, 100),
    website: urlCheck.value,
    education: sanitizeText(updates.education ?? current.profile.education, 150),
    interests: sanitizeText(updates.interests ?? current.profile.interests, 2000),
    skills: sanitizeText(updates.skills ?? current.profile.skills, 2000),
    updatedAt: nowIso
  };

  await putRecord(STORES.PROFILES, nextProfile);

  // Sync displayName onto user record
  const rawUser = await getRecord(STORES.USERS, current.user.userId);
  if (rawUser) {
    await putRecord(STORES.USERS, {
      ...rawUser,
      displayName: nameCheck.value,
      updatedAt: nowIso
    });
  }

  broadcastAuthChange('profile_updated', { userId: current.user.userId });
  return nextProfile;
}

export async function updatePreferences(updates) {
  const current = await getCurrentUser();
  if (!current) throw new Error('You must be signed in to update preferences.');

  const nextPrefs = {
    ...current.preferences,
    ...updates,
    notificationPreferences: {
      ...current.preferences.notificationPreferences,
      ...(updates.notificationPreferences || {})
    },
    privacyPreferences: {
      ...current.preferences.privacyPreferences,
      ...(updates.privacyPreferences || {})
    },
    userId: current.user.userId,
    updatedAt: new Date().toISOString()
  };

  await putRecord(STORES.PREFERENCES, nextPrefs);
  broadcastAuthChange('preferences_updated', { userId: current.user.userId });
  return nextPrefs;
}

export async function changePassword({ currentPassword, newPassword, confirmNewPassword }) {
  const current = await getCurrentUser();
  if (!current) throw new Error('You must be signed in to change your password.');

  if (!currentPassword) {
    throw new Error('Enter your current password to confirm this change.');
  }

  const newPassCheck = validatePassword(newPassword);
  if (!newPassCheck.valid) throw new Error(newPassCheck.error);

  if (newPassword !== confirmNewPassword) {
    throw new Error('New password and confirmation do not match.');
  }

  if (currentPassword === newPassword) {
    throw new Error('Choose a new password that differs from your current password.');
  }

  const rawUser = await getRecord(STORES.USERS, current.user.userId);
  if (!rawUser) throw new Error('Account record could not be located.');

  const existingDerived = await derivePasswordVerifier(
    currentPassword,
    rawUser.passwordSalt,
    rawUser.passwordIterations || 600_000
  );

  if (!constantTimeEqual(existingDerived.verifier, rawUser.passwordVerifier)) {
    throw new Error('Current password is incorrect.');
  }

  const freshMeta = await hashNewPassword(newPassword);
  const updatedUser = {
    ...rawUser,
    ...freshMeta,
    updatedAt: new Date().toISOString()
  };
  await putRecord(STORES.USERS, updatedUser);
  broadcastAuthChange('password_changed', { userId: current.user.userId });
}

export async function toggleSavedCareer(careerId) {
  const current = await getCurrentUser();
  if (!current) throw new Error('Sign in to save career paths to your account.');
  const existing = current.savedData || defaultApplicationData(current.user.userId);
  const list = Array.isArray(existing.savedCareerIds) ? existing.savedCareerIds : [];
  const exists = list.includes(careerId);
  const nextList = exists ? list.filter((id) => id !== careerId) : [...list, careerId];
  const nextData = {
    ...existing,
    userId: current.user.userId,
    savedCareerIds: nextList,
    updatedAt: new Date().toISOString()
  };
  await putRecord(STORES.APPLICATION_DATA, nextData);
  broadcastAuthChange('saved_updated', { userId: current.user.userId });
  return nextData;
}

export async function toggleSavedJob(jobId) {
  const current = await getCurrentUser();
  if (!current) throw new Error('Sign in to save job opportunities to your account.');
  const existing = current.savedData || defaultApplicationData(current.user.userId);
  const list = Array.isArray(existing.savedJobIds) ? existing.savedJobIds : [];
  const exists = list.includes(jobId);
  const nextList = exists ? list.filter((id) => id !== jobId) : [...list, jobId];
  const nextData = {
    ...existing,
    userId: current.user.userId,
    savedJobIds: nextList,
    updatedAt: new Date().toISOString()
  };
  await putRecord(STORES.APPLICATION_DATA, nextData);
  broadcastAuthChange('saved_updated', { userId: current.user.userId });
  return nextData;
}

export async function clearProfileData() {
  const current = await getCurrentUser();
  if (!current) throw new Error('You must be signed in to clear profile data.');
  const nowIso = new Date().toISOString();
  const clearedProfile = {
    userId: current.user.userId,
    displayName: current.user.displayName,
    username: current.profile.username,
    profilePicture: '',
    biography: '',
    location: '',
    website: '',
    education: '',
    interests: '',
    skills: '',
    createdAt: current.profile.createdAt || nowIso,
    updatedAt: nowIso
  };
  await putRecord(STORES.PROFILES, clearedProfile);
  await putRecord(STORES.APPLICATION_DATA, defaultApplicationData(current.user.userId));
  broadcastAuthChange('profile_updated', { userId: current.user.userId });
  return { profile: clearedProfile, savedData: defaultApplicationData(current.user.userId) };
}

export async function deleteAccount() {
  const current = await getCurrentUser();
  if (!current) throw new Error('You must be signed in to delete your account.');
  const { userId } = current.user;

  await deleteUserRecordsAtomic(userId);

  clearSessionPointer();
  broadcastAuthChange('account_deleted', { userId });
}

export async function exportAccountData() {
  const current = await getCurrentUser();
  if (!current) throw new Error('You must be signed in to export your account data.');

  const sessions = await getActiveSessions();
  return {
    exportedAt: new Date().toISOString(),
    storageNotice: 'Local-only device export from WebsiteLocalDatabase (IndexedDB). Password verifiers and salts are omitted.',
    account: current.user,
    profile: current.profile,
    preferences: current.preferences,
    savedOpportunities: current.savedData,
    activeLocalSessions: sessions.map((s) => ({
      sessionIdPrefix: `${s.sessionId.slice(0, 8)}…`,
      persistent: s.persistent,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      lastActivityAt: s.lastActivityAt,
      isCurrent: s.isCurrent
    }))
  };
}
