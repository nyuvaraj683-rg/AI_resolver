import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  registerUser,
  loginUser,
  logoutUser,
  logoutAllSessions,
  getCurrentUser,
  updateProfile,
  updatePreferences,
  changePassword,
  clearProfileData,
  deleteAccount,
  exportAccountData,
  toggleSavedCareer,
  toggleSavedJob,
  subscribeAuthSync
} from '../services/authAdapter';
import { isUsingMemoryFallback } from '../db/localDatabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState({
    user: null,
    profile: null,
    preferences: null,
    savedData: { savedCareerIds: [], savedJobIds: [] },
    session: null,
    loading: true,
    usingMemoryFallback: false
  });
  const [notice, setNotice] = useState('');

  const hydrateAuth = useCallback(async () => {
    try {
      const current = await getCurrentUser();
      if (!current) {
        setAuthState({
          user: null,
          profile: null,
          preferences: null,
          savedData: { savedCareerIds: [], savedJobIds: [] },
          session: null,
          loading: false,
          usingMemoryFallback: isUsingMemoryFallback()
        });
        return;
      }
      setAuthState({
        user: current.user,
        profile: current.profile,
        preferences: current.preferences,
        savedData: current.savedData,
        session: current.session,
        loading: false,
        usingMemoryFallback: Boolean(current.usingMemoryFallback)
      });
    } catch {
      setAuthState({
        user: null,
        profile: null,
        preferences: null,
        savedData: { savedCareerIds: [], savedJobIds: [] },
        session: null,
        loading: false,
        usingMemoryFallback: isUsingMemoryFallback()
      });
    }
  }, []);

  useEffect(() => {
    hydrateAuth();
    const unsubscribe = subscribeAuthSync(() => {
      hydrateAuth();
    });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        hydrateAuth();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Periodic check for expired sessions while tab remains open
    const interval = setInterval(() => {
      setAuthState((prev) => {
        if (prev.session?.expiresAt && new Date(prev.session.expiresAt).getTime() <= Date.now()) {
          logoutUser().catch(() => {});
          return {
            user: null,
            profile: null,
            preferences: null,
            savedData: { savedCareerIds: [], savedJobIds: [] },
            session: null,
            loading: false,
            usingMemoryFallback: prev.usingMemoryFallback
          };
        }
        return prev;
      });
    }, 30_000);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(interval);
    };
  }, [hydrateAuth]);

  const register = useCallback(async (payload) => {
    const res = await registerUser(payload);
    setAuthState({
      user: res.user,
      profile: res.profile,
      preferences: res.preferences,
      savedData: res.savedData,
      session: res.session,
      loading: false,
      usingMemoryFallback: isUsingMemoryFallback()
    });
    setNotice('Account created locally on this device. Welcome to PathFinder.');
    return res;
  }, []);

  const login = useCallback(async (payload) => {
    const res = await loginUser(payload);
    setAuthState({
      user: res.user,
      profile: res.profile,
      preferences: res.preferences,
      savedData: res.savedData,
      session: res.session,
      loading: false,
      usingMemoryFallback: isUsingMemoryFallback()
    });
    return res;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setNotice('');
    setAuthState((prev) => ({
      user: null,
      profile: null,
      preferences: null,
      savedData: { savedCareerIds: [], savedJobIds: [] },
      session: null,
      loading: false,
      usingMemoryFallback: prev.usingMemoryFallback
    }));
  }, []);

  const logoutAll = useCallback(async () => {
    await logoutAllSessions();
    setNotice('');
    setAuthState((prev) => ({
      user: null,
      profile: null,
      preferences: null,
      savedData: { savedCareerIds: [], savedJobIds: [] },
      session: null,
      loading: false,
      usingMemoryFallback: prev.usingMemoryFallback
    }));
  }, []);

  const updateUserProfile = useCallback(async (updates) => {
    const nextProfile = await updateProfile(updates);
    setAuthState((prev) => ({
      ...prev,
      user: prev.user ? { ...prev.user, displayName: nextProfile.displayName } : prev.user,
      profile: nextProfile
    }));
    return nextProfile;
  }, []);

  const updateUserPreferences = useCallback(async (updates) => {
    const nextPrefs = await updatePreferences(updates);
    setAuthState((prev) => ({ ...prev, preferences: nextPrefs }));
    return nextPrefs;
  }, []);

  const toggleSaveCareer = useCallback(async (careerId) => {
    const nextData = await toggleSavedCareer(careerId);
    setAuthState((prev) => ({ ...prev, savedData: nextData }));
    return nextData;
  }, []);

  const toggleSaveJob = useCallback(async (jobId) => {
    const nextData = await toggleSavedJob(jobId);
    setAuthState((prev) => ({ ...prev, savedData: nextData }));
    return nextData;
  }, []);

  const resetProfileData = useCallback(async () => {
    const res = await clearProfileData();
    setAuthState((prev) => ({
      ...prev,
      profile: res.profile,
      savedData: res.savedData
    }));
    return res;
  }, []);

  const removeAccount = useCallback(async () => {
    await deleteAccount();
    setNotice('');
    setAuthState((prev) => ({
      user: null,
      profile: null,
      preferences: null,
      savedData: { savedCareerIds: [], savedJobIds: [] },
      session: null,
      loading: false,
      usingMemoryFallback: prev.usingMemoryFallback
    }));
  }, []);

  const value = {
    ...authState,
    isAuthenticated: Boolean(authState.user && authState.session),
    notice,
    clearNotice: () => setNotice(''),
    refreshAuth: hydrateAuth,
    register,
    login,
    logout,
    logoutAll,
    updateUserProfile,
    updateUserPreferences,
    changeUserPassword: changePassword,
    toggleSaveCareer,
    toggleSaveJob,
    resetProfileData,
    removeAccount,
    exportData: exportAccountData
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
