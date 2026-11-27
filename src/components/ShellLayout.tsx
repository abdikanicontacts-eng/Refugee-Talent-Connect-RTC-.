import React, { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Briefcase,
  CheckCheck,
  FileCheck2,
  Home,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  Shield,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useNavigation } from '../context/NavigationContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { UserRole } from '../types.ts';

interface NavTab {
  view: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_TABS: Record<UserRole, NavTab[]> = {
  refugee: [
    { view: 'home', label: 'Home', icon: Home },
    { view: 'jobs', label: 'Jobs', icon: Briefcase },
    { view: 'learning', label: 'Learning', icon: BookOpen },
    { view: 'messages', label: 'Messages', icon: MessageSquare },
    { view: 'profile', label: 'Profile', icon: User },
  ],
  community: [
    { view: 'home', label: 'Home', icon: Home },
    { view: 'mentors', label: 'Mentors', icon: Users },
    { view: 'opportunities', label: 'Opportunities', icon: BookOpen },
    { view: 'messages', label: 'Messages', icon: MessageSquare },
    { view: 'profile', label: 'Profile', icon: User },
  ],
  employer: [
    { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { view: 'jobs', label: 'Jobs', icon: Briefcase },
    { view: 'candidates', label: 'Candidates', icon: Users },
    { view: 'messages', label: 'Messages', icon: MessageSquare },
    { view: 'profile', label: 'Profile', icon: User },
  ],
  admin: [
    { view: 'overview', label: 'Overview', icon: Shield },
    { view: 'users', label: 'Users', icon: Users },
    { view: 'jobs', label: 'Jobs', icon: Briefcase },
    { view: 'reviews', label: 'Reviews', icon: FileCheck2 },
    { view: 'settings', label: 'Settings', icon: Settings },
  ],
};

export const ShellLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    token,
    notifications,
    unreadNotifications,
    refreshNotifications,
    theme,
    toggleTheme,
    logout,
    pushToast,
  } = useAuth();
  const { current, canGoBack, goBack, navigate, replace } = useNavigation();
  const [notifOpen, setNotifOpen] = useState(false);

  if (!user) return <>{children}</>;

  const tabs = ROLE_TABS[user.role];
  const pageTitle =
    current.label ||
    tabs.find((t) => t.view === current.view)?.label ||
    (current.view === 'job-detail' ? 'Vacancy Details' : 'Workspace');

  const handleLogout = () => {
    logout();
    replace('welcome', {}, 'Welcome');
    pushToast('info', 'You have signed out safely.');
  };

  const markNotifRead = async (id: string, targetView?: string) => {
    if (!token) return;
    await apiRequest(`/api/notifications/${id}/read`, { method: 'POST', token }).catch(() => undefined);
    await refreshNotifications();
    setNotifOpen(false);
    if (targetView) navigate(targetView);
  };

  const markAllRead = async () => {
    if (!token) return;
    await apiRequest('/api/notifications/read-all', { method: 'POST', token }).catch(() => undefined);
    await refreshNotifications();
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#040E24] text-[#17233B] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#071B49] text-white border-r border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center border-b border-white/10">
          <button
            type="button"
            onClick={() => navigate(tabs[0].view, {}, tabs[0].label)}
            className="text-base font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
          >
            Refugee Talent Connect
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              current.view === tab.view ||
              (tab.view === 'jobs' && current.view === 'job-detail');
            return (
              <button
                key={tab.view}
                type="button"
                onClick={() => navigate(tab.view, {}, tab.label)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#168BFF] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="px-2 py-1">
            <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
            <p className="text-xs text-[#8DEBFF] capitalize">{user.role} Account</p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-slate-200 hover:bg-red-500/20 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top App Bar (Desktop + Mobile, compact height <= 56px) */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-[#071B49]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            {canGoBack && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Go back"
                className="min-h-[44px] min-w-[44px] -ml-1 px-2 flex items-center justify-center gap-1.5 rounded-xl text-[#123C94] dark:text-[#8DEBFF] hover:bg-slate-100 dark:hover:bg-white/10 text-sm font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}
            <h1 className="text-base sm:text-lg font-bold text-[#071B49] dark:text-white truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="min-h-[44px] min-w-[44px] px-2.5 flex items-center justify-center gap-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="text-xs font-bold text-[#168BFF] tabular-nums">{unreadNotifications}</span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#071B49] dark:text-white">Notifications</span>
                    <div className="flex items-center gap-2">
                      {unreadNotifications > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-medium text-[#168BFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label="Close notifications"
                        className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="p-5 text-xs text-slate-500 dark:text-slate-300 text-center">
                        You are all caught up.
                      </p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markNotifRead(n.id, n.targetView)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-[#071B49] transition-colors cursor-pointer ${
                            !n.read ? 'bg-[#168BFF]/5 dark:bg-[#168BFF]/15' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#071B49] dark:text-white">{n.title}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">{n.body}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Tab Bar (Role-Specific per Section 16) */}
        <nav
          aria-label="Primary mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#071B49]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        >
          <div className="grid grid-cols-5 h-16 items-center">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active =
                current.view === tab.view ||
                (tab.view === 'jobs' && current.view === 'job-detail');
              return (
                <button
                  key={tab.view}
                  type="button"
                  onClick={() => navigate(tab.view, {}, tab.label)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#168BFF] dark:text-[#8DEBFF]'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
};
