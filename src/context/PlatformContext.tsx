import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Lang, NotificationItem, UserPublic } from '../types/platform.ts';
import { translations } from '../i18n/translations.ts';

export type RoutePath =
  | '/'
  | '/about'
  | '/initiatives'
  | '/sponsorship'
  | '/programs'
  | '/donate'
  | '/donate/confirmation'
  | '/news'
  | '/volunteer'
  | '/contact'
  | '/login'
  | '/register'
  | '/forgot-password'
  | '/portal'
  | '/admin';

export interface DonationIntent {
  initiativeId?: number | null;
  programSlug?: string;
  sponsorshipCaseId?: number | null;
  suggestedAmount?: number;
  donationType?: 'one_time' | 'sponsorship' | 'in_kind' | 'zakat';
}

interface PlatformContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: (typeof translations)['ar'] | (typeof translations)['en'];
  route: string;
  navigate: (path: string) => void;
  token: string | null;
  user: UserPublic | null;
  notifications: NotificationItem[];
  unreadCount: number;
  setAuthSession: (token: string, user: UserPublic) => void;
  logout: () => void;
  refreshMe: () => Promise<void>;
  apiFetch: (url: string, options?: RequestInit) => Promise<Response>;
  donationIntent: DonationIntent;
  setDonationIntent: (intent: DonationIntent) => void;
  lastDonationRef: string | null;
  setLastDonationRef: (ref: string | null) => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>('ar');
  const [route, setRoute] = useState<string>(() => {
    const p = window.location.pathname || '/';
    return p;
  });

  // Token held strictly in React state / memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [donationIntent, setDonationIntent] = useState<DonationIntent>({});
  const [lastDonationRef, setLastDonationRef] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const apiFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const headers = new Headers(options.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return fetch(url, { ...options, headers });
    },
    [token]
  );

  const refreshMe = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      } else if (res.status === 401) {
        setToken(null);
        setUser(null);
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch {
      // ignore transient errors
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      refreshMe();
    }
  }, [token, refreshMe]);

  const setAuthSession = useCallback((newToken: string, newUser: UserPublic) => {
    setToken(newToken);
    setUser(newUser);
    if (newUser.preferredLang) {
      setLangState(newUser.preferredLang);
    }
  }, []);

  const logout = useCallback(() => {
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {
        // ignore network error while clearing client session
      });
    }
    setToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    navigate('/');
  }, [navigate, token]);

  return (
    <PlatformContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t: translations[lang],
        route,
        navigate,
        token,
        user,
        notifications,
        unreadCount,
        setAuthSession,
        logout,
        refreshMe,
        apiFetch,
        donationIntent,
        setDonationIntent,
        lastDonationRef,
        setLastDonationRef,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
