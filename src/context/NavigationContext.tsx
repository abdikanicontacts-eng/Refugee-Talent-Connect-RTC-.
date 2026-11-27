import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext.tsx';

export interface NavEntry {
  view: string;
  params?: Record<string, string>;
  label?: string;
}

interface NavigationContextValue {
  current: NavEntry;
  stackDepth: number;
  canGoBack: boolean;
  navigate: (view: string, params?: Record<string, string>, label?: string) => void;
  replace: (view: string, params?: Record<string, string>, label?: string) => void;
  goBack: () => void;
  resetToRoleHome: () => void;
  registerModalEscape: (closer: (() => void) | null) => void;
}

const NavigationContext = createContext<NavigationContextValue | null>(null);

export const NavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, defaultHomeForRole } = useAuth();
  const [stack, setStack] = useState<NavEntry[]>([]);
  const [current, setCurrent] = useState<NavEntry>({ view: 'welcome', label: 'Welcome' });
  const modalCloserRef = useRef<(() => void) | null>(null);
  const stackRef = useRef<NavEntry[]>([]);
  const currentRef = useRef<NavEntry>(current);

  stackRef.current = stack;
  currentRef.current = current;

  const getSafeFallback = useCallback((): NavEntry => {
    if (!user) return { view: 'welcome', label: 'Welcome' };
    const home = defaultHomeForRole(user.role);
    return { view: home, label: 'Home' };
  }, [user, defaultHomeForRole]);

  const navigate = useCallback((view: string, params?: Record<string, string>, label?: string) => {
    const prev = currentRef.current;
    // Prevent duplicate consecutive stack entries for identical screen + params
    if (prev.view === view && JSON.stringify(prev.params || {}) === JSON.stringify(params || {})) {
      return;
    }
    const next: NavEntry = { view, params, label };
    setStack((s) => [...s, prev]);
    setCurrent(next);
    try {
      window.history.pushState({ rtcView: view }, '', `#${view}`);
    } catch {
      // ignore if restricted
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const replace = useCallback((view: string, params?: Record<string, string>, label?: string) => {
    const next: NavEntry = { view, params, label };
    setStack([]);
    setCurrent(next);
    try {
      window.history.replaceState({ rtcView: view }, '', `#${view}`);
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goBack = useCallback(() => {
    if (modalCloserRef.current) {
      modalCloserRef.current();
      modalCloserRef.current = null;
      return;
    }
    const currentStack = stackRef.current;
    if (currentStack.length > 0) {
      const previous = currentStack[currentStack.length - 1];
      // Safety guard: never allow Back from an authenticated screen to return to login/register/welcome
      if (user && (previous.view === 'auth' || previous.view === 'welcome')) {
        setStack([]);
        setCurrent(getSafeFallback());
        return;
      }
      setStack(currentStack.slice(0, -1));
      setCurrent(previous);
      return;
    }
    const fallback = getSafeFallback();
    if (currentRef.current.view !== fallback.view) {
      setCurrent(fallback);
    }
  }, [user, getSafeFallback]);

  const resetToRoleHome = useCallback(() => {
    const fallback = getSafeFallback();
    setStack([]);
    setCurrent(fallback);
  }, [getSafeFallback]);

  useEffect(() => {
    const onPopState = () => {
      goBack();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalCloserRef.current) {
        modalCloserRef.current();
        modalCloserRef.current = null;
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [goBack]);

  const registerModalEscape = useCallback((closer: (() => void) | null) => {
    modalCloserRef.current = closer;
  }, []);

  const fallbackView = user ? defaultHomeForRole(user.role) : 'welcome';
  const canGoBack = stack.length > 0 || current.view !== fallbackView;

  return (
    <NavigationContext.Provider
      value={{
        current,
        stackDepth: stack.length,
        canGoBack,
        navigate,
        replace,
        goBack,
        resetToRoleHome,
        registerModalEscape,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
};

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigation must be used inside NavigationProvider');
  return ctx;
}
