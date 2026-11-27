import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Shield, UserCheck } from 'lucide-react';
import { AnyRoleProfile, useAuth } from '../context/AuthContext.tsx';
import { useNavigation } from '../context/NavigationContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { RTC_IMAGES, SafeImage } from '../lib/images.tsx';
import type { PublicUser } from '../types.ts';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'admin';

export const AuthView: React.FC = () => {
  const { setSession, pushToast, defaultHomeForRole } = useAuth();
  const { current, goBack, replace } = useNavigation();

  const initialMode = (current.params?.mode as AuthMode) || 'login';
  const initialRole = (current.params?.role as 'refugee' | 'community' | 'employer') || 'refugee';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<'refugee' | 'community' | 'employer'>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Software & Technology');
  const [consentGiven, setConsentGiven] = useState(true);

  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminStatus, setAdminStatus] = useState<{ adminClaimed: boolean; usesEnvPasscode: boolean } | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');

  useEffect(() => {
    apiRequest<{ adminClaimed: boolean; usesEnvPasscode: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => setAdminStatus({ adminClaimed: false, usesEnvPasscode: false }));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: PublicUser; profile: AnyRoleProfile }>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setSession(res.token, res.user, res.profile);
      pushToast('success', `Welcome back, ${res.user.fullName}.`);
      replace(defaultHomeForRole(res.user.role), {}, 'Home');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        token: string;
        user: PublicUser;
        profile: AnyRoleProfile;
        verificationCodePreview?: string;
      }>('/api/auth/register', {
        method: 'POST',
        body: {
          email,
          password,
          fullName,
          role,
          consentGiven,
          organizationName: role === 'community' ? organizationName : undefined,
          companyName: role === 'employer' ? companyName : undefined,
          industry,
        },
      });
      setSession(res.token, res.user, res.profile);
      if (res.verificationCodePreview) {
        pushToast('info', `Account created! Your email verification code is ${res.verificationCodePreview}.`);
      } else {
        pushToast('success', 'Account created successfully.');
      }
      replace(defaultHomeForRole(res.user.role), {}, 'Home');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; resetCodePreview?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setInfoNotice(
        res.resetCodePreview
          ? `${res.message} Preview recovery code: ${res.resetCodePreview}`
          : res.message
      );
      setMode('reset');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to request password recovery.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { email, code: resetCode, newPassword },
      });
      setInfoNotice(res.message);
      setPassword('');
      setMode('login');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: PublicUser; profile: AnyRoleProfile }>(
        '/api/auth/admin-claim',
        {
          method: 'POST',
          body: {
            email,
            fullName,
            password,
            passcode: adminStatus?.usesEnvPasscode ? adminPasscode : undefined,
          },
        }
      );
      setSession(res.token, res.user, res.profile);
      pushToast('success', 'Administrator access claimed and secured.');
      replace('overview', {}, 'Overview');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not complete administrator setup.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('TalentConnect2026!');
    setError('');
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F5F7FA] dark:bg-[#040E24] text-[#17233B] dark:text-slate-100">
      {/* Left Professional Visual Panel */}
      <div className="hidden lg:flex relative overflow-hidden bg-[#071B49] text-white p-12 flex-col justify-between">
        <div className="absolute inset-0">
          <SafeImage
            src={RTC_IMAGES.interviewOffice}
            alt="Welcoming hiring meeting in a sunlit modern conference room"
            className="w-full h-full object-cover"
            fallbackTitle="Refugee Talent Connect"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#071B49]/90 via-[#071B49]/80 to-[#071B49]/95" />
        </div>
        <div className="relative z-10">
          <p className="text-lg font-bold tracking-tight text-white">Refugee Talent Connect</p>
          <p className="text-xs text-[#8DEBFF] mt-1">Your Skills. Your Future. Your Opportunity.</p>
        </div>
        <div className="relative z-10 max-w-md">
          <h2 className="text-3xl font-bold leading-tight [text-wrap:balance]">
            Privacy-first career infrastructure for displaced talent.
          </h2>
          <p className="text-sm text-slate-200 mt-4 leading-relaxed">
            Your academic documents, personal records, and contact information remain protected under strict role-based consent controls.
          </p>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-14">
        <div className="max-w-md w-full mx-auto">
          <button
            type="button"
            onClick={goBack}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#123C94] dark:hover:text-[#8DEBFF] mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
            {/* Mode Switcher Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#071B49] rounded-xl mb-6">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => { setMode('admin'); setError(''); }}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'admin'
                    ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Admin
              </button>
            </div>

            {error && (
              <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-200">
                {error}
              </div>
            )}
            {infoNotice && (
              <div className="mb-4 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs text-[#123C94] dark:text-[#8DEBFF]">
                {infoNotice}
              </div>
            )}

            {mode === 'login' && (
              <>
                <h1 className="text-xl font-bold text-[#071B49] dark:text-white">Sign in to your account</h1>
                <p className="text-xs text-slate-500 dark:text-slate-300 mt-1 mb-5">
                  Access your personalized Refugee Talent Connect workspace.
                </p>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.org"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold">Password</label>
                      <button
                        type="button"
                        onClick={() => { setMode('forgot'); setError(''); setInfoNotice(''); }}
                        className="text-xs font-medium text-[#168BFF] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] dark:hover:bg-[#123C94] disabled:opacity-60 text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
                  >
                    {loading ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>

                {/* Sample Accounts for Instant Exploration */}
                <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-300 mb-2.5">
                    Quick-fill sample accounts
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => fillDemo('amina.hassan@rtc-demo.org')}
                      className="py-2 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#071B49] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Refugee
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemo('david.okafor@rtc-demo.org')}
                      className="py-2 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#071B49] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Mentor
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemo('hiring@nordictech.example')}
                      className="py-2 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#071B49] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Employer
                    </button>
                  </div>
                </div>
              </>
            )}

            {mode === 'register' && (
              <>
                <h1 className="text-xl font-bold text-[#071B49] dark:text-white">Create your account</h1>
                <p className="text-xs text-slate-500 dark:text-slate-300 mt-1 mb-5">
                  Choose your role. Administrator privileges cannot be self-assigned here.
                </p>

                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'refugee' as const, label: 'Talent' },
                      { id: 'community' as const, label: 'Mentor' },
                      { id: 'employer' as const, label: 'Employer' },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRole(r.id)}
                        className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          role === r.id
                            ? 'bg-[#123C94] text-white border-[#123C94] dark:bg-[#168BFF] dark:border-[#168BFF]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                    />
                  </div>

                  {role === 'community' && (
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Organization / NGO Name (Optional)</label>
                      <input
                        type="text"
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder="e.g., Global Career Bridge"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                      />
                    </div>
                  )}

                  {role === 'employer' && (
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Company Name</label>
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Registered organization name"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Primary Industry</label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                    >
                      <option>Software &amp; Technology</option>
                      <option>Healthcare &amp; Medical</option>
                      <option>Engineering &amp; Construction</option>
                      <option>Education &amp; Research</option>
                      <option>Operations &amp; Support</option>
                      <option>Finance &amp; Accounting</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.org"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Password (8+ characters)</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm focus:outline-none focus:ring-2 focus:ring-[#168BFF]"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentGiven}
                      onChange={(e) => setConsentGiven(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#123C94] focus:ring-[#168BFF]"
                    />
                    <span>
                      I consent to Refugee Talent Connect storing my profile securely and enforcing my chosen employer/mentor visibility preferences.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] dark:hover:bg-[#123C94] disabled:opacity-60 text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
                  >
                    {loading ? 'Creating account...' : 'Create Account'}
                  </button>
                </form>
              </>
            )}

            {mode === 'forgot' && (
              <>
                <h1 className="text-xl font-bold text-[#071B49] dark:text-white flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#168BFF]" />
                  Recover password
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-300 mt-1 mb-5">
                  Enter your registered email to receive a 15-minute recovery code.
                </p>
                <form onSubmit={handleForgot} className="space-y-4">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.org"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 bg-[#123C94] text-white font-semibold text-sm rounded-xl cursor-pointer"
                  >
                    {loading ? 'Sending...' : 'Request Recovery Code'}
                  </button>
                </form>
              </>
            )}

            {mode === 'reset' && (
              <>
                <h1 className="text-xl font-bold text-[#071B49] dark:text-white flex items-center gap-2">
                  <Lock className="w-5 h-5 text-[#168BFF]" />
                  Set new password
                </h1>
                <form onSubmit={handleReset} className="space-y-4 mt-4">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Account email"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="6-digit recovery code"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm font-mono"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (8+ characters)"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 bg-[#123C94] text-white font-semibold text-sm rounded-xl cursor-pointer"
                  >
                    {loading ? 'Updating...' : 'Reset Password'}
                  </button>
                </form>
              </>
            )}

            {mode === 'admin' && (
              <>
                <h1 className="text-xl font-bold text-[#071B49] dark:text-white flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#E8C66A]" />
                  {adminStatus && !adminStatus.adminClaimed
                    ? 'Claim First-Run Administrator Access'
                    : 'Administrator Sign In'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-300 mt-1 mb-5">
                  {adminStatus && !adminStatus.adminClaimed
                    ? 'No administrator has been set up yet. Claim the primary administrator account below to lock bootstrap setup.'
                    : 'Protected administrative console for platform moderation and verifications.'}
                </p>

                {adminStatus && !adminStatus.adminClaimed ? (
                  <form onSubmit={handleAdminClaim} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Administrator Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Platform Administrator"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Administrator Email</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@rtc.org"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Choose Admin Password (8+ chars)</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                      />
                    </div>
                    {adminStatus.usesEnvPasscode && (
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">Server Setup Passcode</label>
                        <input
                          type="password"
                          required
                          value={adminPasscode}
                          onChange={(e) => setAdminPasscode(e.target.value)}
                          placeholder="Enter ADMIN_PASSCODE"
                          className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 bg-[#071B49] hover:bg-[#123C94] dark:bg-[#168BFF] text-white font-semibold text-sm rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      {loading ? 'Setting up...' : 'Claim Administrator Access'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Administrator Email</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@rtc.org"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Password</label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 bg-[#071B49] hover:bg-[#123C94] dark:bg-[#168BFF] text-white font-semibold text-sm rounded-xl cursor-pointer"
                    >
                      {loading ? 'Verifying...' : 'Sign In as Administrator'}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
