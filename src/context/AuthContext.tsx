import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.ts';
import type {
  CommunityProfile,
  EmployerProfile,
  NotificationItem,
  PublicUser,
  RefugeeProfile,
  UserRole,
} from '../types.ts';

export type AnyRoleProfile = RefugeeProfile | CommunityProfile | EmployerProfile | null;

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  text: string;
}

interface AuthContextValue {
  token: string | null;
  user: PublicUser | null;
  profile: AnyRoleProfile;
  notifications: NotificationItem[];
  unreadNotifications: number;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toasts: ToastMessage[];
  pushToast: (kind: ToastMessage['kind'], text: string) => void;
  dismissToast: (id: string) => void;
  setSession: (token: string, user: PublicUser, profile: AnyRoleProfile) => void;
  updateUserLocal: (user: PublicUser) => void;
  updateProfileLocal: (profile: AnyRoleProfile) => void;
  refreshSession: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  logout: () => void;
  defaultHomeForRole: (role?: UserRole) => string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [profile, setProfile] = useState<AnyRoleProfile>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest<{ notifications: NotificationItem[] }>('/api/notifications', { token });
      setNotifications(data.notifications);
    } catch {
      // silent background refresh failure
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setNotifications([]);
      return;
    }
    refreshNotifications();
    const timer = setInterval(refreshNotifications, 8000);
    return () => clearInterval(timer);
  }, [token, refreshNotifications]);

  const setSession = useCallback((nextToken: string, nextUser: PublicUser, nextProfile: AnyRoleProfile) => {
    setToken(nextToken);
    setUser(nextUser);
    setProfile(nextProfile);
  }, []);

  const refreshSession = useCallback(async () => {
    if (!token) return;
    const data = await apiRequest<{ user: PublicUser; profile: AnyRoleProfile }>('/api/auth/me', { token });
    setUser(data.user);
    setProfile(data.profile);
  }, [token]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setProfile(null);
    setNotifications([]);
  }, []);

  const defaultHomeForRole = useCallback((role?: UserRole) => {
    if (!role) return 'welcome';
    if (role === 'employer') return 'dashboard';
    if (role === 'admin') return 'overview';
    return 'home';
  }, []);

  const unreadNotifications = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        profile,
        notifications,
        unreadNotifications,
        theme,
        toggleTheme,
        toasts,
        pushToast,
        dismissToast,
        setSession,
        updateUserLocal: setUser,
        updateProfileLocal: setProfile,
        refreshSession,
        refreshNotifications,
        logout,
        defaultHomeForRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
