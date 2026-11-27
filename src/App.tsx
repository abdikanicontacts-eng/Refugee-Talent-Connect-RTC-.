/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { X } from 'lucide-react';
import { AuthView } from './components/AuthView.tsx';
import { JobsModule } from './components/JobsModule.tsx';
import { LearningAndCredentialsModule } from './components/LearningAndCredentialsModule.tsx';
import { MessagesModule } from './components/MessagesModule.tsx';
import { ProfileAndSettingsModule } from './components/ProfileAndSettingsModule.tsx';
import {
  AdminDashboard,
  CommunityDashboard,
  EmployerDashboard,
  RefugeeHomeDashboard,
} from './components/RoleDashboards.tsx';
import { ShellLayout } from './components/ShellLayout.tsx';
import { WelcomeView } from './components/WelcomeView.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { NavigationProvider, useNavigation } from './context/NavigationContext.tsx';

const ToastOverlay: React.FC = () => {
  const { toasts, dismissToast } = useAuth();
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-lg flex items-start justify-between gap-3 text-xs font-medium ${
            t.kind === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : t.kind === 'success'
              ? 'bg-[#071B49] text-white border-[#168BFF]'
              : 'bg-white dark:bg-[#0A1F4D] text-[#17233B] dark:text-white border-slate-200 dark:border-slate-700'
          }`}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss message"
            className="opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

const RouterView: React.FC = () => {
  const { user } = useAuth();
  const { current, resetToRoleHome } = useNavigation();

  if (!user) {
    if (current.view === 'auth') return <AuthView />;
    if (current.view === 'public-jobs' || current.view === 'job-detail') {
      return <JobsModule publicMode />;
    }
    return <WelcomeView />;
  }

  const renderRoleBody = () => {
    const view = current.view;

    if (view === 'messages') return <MessagesModule />;
    if (view === 'profile') return <ProfileAndSettingsModule />;

    if (user.role === 'refugee') {
      if (view === 'jobs' || view === 'job-detail') return <JobsModule />;
      if (view === 'learning') return <LearningAndCredentialsModule />;
      if (view === 'home') return <RefugeeHomeDashboard />;
    }

    if (user.role === 'community') {
      if (view === 'mentors') return <CommunityDashboard section="mentors" />;
      if (view === 'opportunities') return <CommunityDashboard section="opportunities" />;
      if (view === 'home') return <CommunityDashboard section="home" />;
    }

    if (user.role === 'employer') {
      if (view === 'jobs' || view === 'job-detail') return <JobsModule />;
      if (view === 'candidates') return <EmployerDashboard section="candidates" />;
      if (view === 'dashboard') return <EmployerDashboard section="dashboard" />;
    }

    if (user.role === 'admin') {
      if (view === 'users') return <AdminDashboard section="users" />;
      if (view === 'jobs') return <AdminDashboard section="jobs" />;
      if (view === 'reviews') return <AdminDashboard section="reviews" />;
      if (view === 'settings') return <AdminDashboard section="settings" />;
      if (view === 'overview') return <AdminDashboard section="overview" />;
    }

    // Safe fallback if a route does not match current role
    return (
      <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
        <p className="text-sm font-semibold">Screen unavailable for your current role.</p>
        <button
          type="button"
          onClick={resetToRoleHome}
          className="mt-4 px-4 py-2 bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold rounded-xl cursor-pointer"
        >
          Return to Home
        </button>
      </div>
    );
  };

  return <ShellLayout>{renderRoleBody()}</ShellLayout>;
};

export default function App() {
  return (
    <AuthProvider>
      <NavigationProvider>
        <RouterView />
        <ToastOverlay />
      </NavigationProvider>
    </AuthProvider>
  );
}
