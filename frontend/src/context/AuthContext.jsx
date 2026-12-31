import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');

  const checkSession = useCallback(async () => {
    try {
      const response = await api.getCurrentUser();
      setUser(response.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    setUnauthorizedHandler((code, message) => {
      setUser(null);
      if (code === 'SESSION_EXPIRED') {
        setSessionMessage('Your session expired. Please sign in again with Google.');
      } else if (message) {
        setSessionMessage(message);
      }
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const signInWithGoogle = useCallback(async (credential) => {
    setSessionMessage('');
    const response = await api.loginWithGoogle(credential);
    setUser(response.user);
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setSessionMessage('');
    }
  }, []);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage('');
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'Admin',
    sessionMessage,
    clearSessionMessage,
    signInWithGoogle,
    logout,
    refreshSession: checkSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
