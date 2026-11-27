import React from 'react';
import { ArrowRight, BookOpen, Briefcase, CheckCircle2, Compass, Moon, ShieldCheck, Sun, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useNavigation } from '../context/NavigationContext.tsx';
import { RTC_IMAGES, SafeImage } from '../lib/images.tsx';

export const WelcomeView: React.FC = () => {
  const { theme, toggleTheme } = useAuth();
  const { navigate } = useNavigation();

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#040E24] text-[#17233B] dark:text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#071B49]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="text-lg font-bold tracking-tight text-[#071B49] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Refugee Talent Connect
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#pathways" className="hover:text-[#123C94] dark:hover:text-[#8DEBFF] transition-colors whitespace-nowrap shrink-0">
              Pathways
            </a>
            <a href="#credentials" className="hover:text-[#123C94] dark:hover:text-[#8DEBFF] transition-colors whitespace-nowrap shrink-0">
              Credentials
            </a>
            <a href="#mentorship" className="hover:text-[#123C94] dark:hover:text-[#8DEBFF] transition-colors whitespace-nowrap shrink-0">
              Mentorship
            </a>
            <button
              type="button"
              onClick={() => navigate('public-jobs', {}, 'Open Positions')}
              className="hover:text-[#123C94] dark:hover:text-[#8DEBFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Roles
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('auth', { mode: 'login' }, 'Sign In')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] dark:hover:bg-[#123C94] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with Generated Professional Background Image + Navy Scrim */}
      <section className="relative overflow-hidden bg-[#071B49] text-white">
        <div className="absolute inset-0">
          <SafeImage
            src={RTC_IMAGES.heroCollaboration}
            alt="Diverse professionals collaborating at a sunlit office table"
            className="w-full h-full object-cover object-center"
            fallbackTitle="Refugee Talent Connect"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071B49]/95 via-[#071B49]/85 to-[#071B49]/60" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#8DEBFF] tracking-wide mb-3">
              Refugee Talent Connect · Global Career &amp; Skills Platform
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight text-white [text-wrap:balance] mb-5">
              Your Skills. Your Future. Your Opportunity.
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed mb-8 max-w-xl">
              Connecting displaced professionals with verified employers, structured credential recognition,
              experienced career mentors, and ethical AI career guidance—built to honor your full potential.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('auth', { mode: 'register' }, 'Create Account')}
                className="min-h-[48px] px-6 py-3 bg-[#168BFF] hover:bg-[#123C94] text-white font-semibold text-sm rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Free Profile
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('public-jobs', {}, 'Open Positions')}
                className="min-h-[48px] px-6 py-3 bg-white/10 hover:bg-white/20 text-white border border-white/25 font-semibold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Browse Open Roles
              </button>
            </div>
          </div>

          {/* Grounded Platform Pillars Strip */}
          <div className="mt-14 pt-8 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-2xl font-bold text-[#E8C66A] tabular-nums">4 Roles</p>
              <p className="text-xs text-slate-300 mt-1">Talent, Mentors, Employers &amp; Admins</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white tabular-nums">Consent-First</p>
              <p className="text-xs text-slate-300 mt-1">Private documents &amp; visibility controls</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-[#8DEBFF] tabular-nums">AI CV &amp; Match</p>
              <p className="text-xs text-slate-300 mt-1">Factual analysis without fabrication</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white tabular-nums">Verified Hiring</p>
              <p className="text-xs text-slate-300 mt-1">Employer vetting before public listings</p>
            </div>
          </div>
        </div>
      </section>

      {/* Role Pathways */}
      <section id="pathways" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#071B49] dark:text-white tracking-tight">
            Built for every partner in the talent ecosystem
          </h2>
          <p className="text-slate-600 dark:text-slate-300 mt-2">
            Dedicated dashboards and tools tailored to your goals—whether advancing your career, mentoring peers, or hiring verified skills.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-xl bg-[#168BFF]/10 text-[#123C94] dark:text-[#8DEBFF] flex items-center justify-center mb-4">
                <Briefcase className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#071B49] dark:text-white">Skilled Professionals</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                Build a complete profile even when original academic documents are unavailable. Analyze your CV with AI, match with verified roles, and track applications.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('auth', { mode: 'register', role: 'refugee' }, 'Talent Registration')}
              className="mt-6 text-sm font-semibold text-[#123C94] dark:text-[#8DEBFF] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              Join as Talent <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-xl bg-[#168BFF]/10 text-[#123C94] dark:text-[#8DEBFF] flex items-center justify-center mb-4">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#071B49] dark:text-white">Community &amp; Mentors</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                Host career workshops, offer 1-to-1 interview coaching, verify mentor credentials, and guide professionals through local workplace standards.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('auth', { mode: 'register', role: 'community' }, 'Mentor Registration')}
              className="mt-6 text-sm font-semibold text-[#123C94] dark:text-[#8DEBFF] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              Join as Mentor <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-xl bg-[#E8C66A]/20 text-[#071B49] dark:text-[#E8C66A] flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#071B49] dark:text-white">Verified Employers</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                Publish vacancies to an international talent pool, discover consenting candidates by verified competencies, and manage interviews in one workspace.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('auth', { mode: 'register', role: 'employer' }, 'Employer Registration')}
              className="mt-6 text-sm font-semibold text-[#123C94] dark:text-[#8DEBFF] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              Register Organization <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Credential Recognition & AI Feature Showcase */}
      <section id="credentials" className="bg-white dark:bg-[#071B49]/60 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 grid lg:grid-cols-2 gap-10 items-stretch">
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[280px]">
            <SafeImage
              src={RTC_IMAGES.digitalLearning}
              alt="Professional studying digital coursework and credential certification on a laptop"
              className="w-full h-full object-cover"
              fallbackTitle="Credential Recognition Center"
            />
          </div>
          <div className="flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] mb-2">
              Credential Recognition &amp; Career Support
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#071B49] dark:text-white tracking-tight">
              Clear pathways when diplomas are hard to retrieve
            </h2>
            <p className="text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              Submit qualifications with or without sealed physical transcripts. Receive structured AI guidance on recognition agencies while platform reviewers track official assessment outcomes.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-200">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#168BFF] shrink-0 mt-0.5" />
                <span>Distinguishes informational AI guidance from official credential verification</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#168BFF] shrink-0 mt-0.5" />
                <span>Curated legal right-to-work guides and financial grant resources</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#168BFF] shrink-0 mt-0.5" />
                <span>Ethical AI CV extraction—review and approve every detail before saving</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Mentorship & Interview Opportunity Spotlight */}
      <section id="mentorship" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 grid lg:grid-cols-2 gap-10 items-stretch">
        <div className="flex flex-col justify-center order-2 lg:order-1">
          <p className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] mb-2">
            Mentorship &amp; Direct Hiring
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#071B49] dark:text-white tracking-tight">
            Human guidance paired with respectful recruitment
          </h2>
          <p className="text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
            Schedule 1-to-1 coaching sessions with verified industry mentors, join live workshops, and communicate directly with vetted hiring teams through secure messaging.
          </p>
          <div className="mt-6 grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800">
              <Compass className="w-5 h-5 text-[#168BFF] mb-2" />
              <p className="text-sm font-semibold text-[#071B49] dark:text-white">Unbiased Matching</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Evaluates skills, languages, and preferences—never nationality or displacement status.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800">
              <BookOpen className="w-5 h-5 text-[#168BFF] mb-2" />
              <p className="text-sm font-semibold text-[#071B49] dark:text-white">Verified Courses</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Interactive modules and live community events with progress tracking.
              </p>
            </div>
          </div>
          <div className="mt-8">
            <button
              type="button"
              onClick={() => navigate('auth', { mode: 'login' }, 'Sign In')}
              className="min-h-[44px] px-5 py-2.5 bg-[#071B49] hover:bg-[#123C94] dark:bg-[#168BFF] dark:hover:bg-[#123C94] text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              Get Started Today <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[280px] order-1 lg:order-2">
          <SafeImage
            src={RTC_IMAGES.mentorshipCoaching}
            alt="Career mentor and candidate reviewing documents together"
            className="w-full h-full object-cover"
            fallbackTitle="Mentorship & Coaching"
          />
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071B49] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-300">
          <p className="font-semibold text-[#071B49] dark:text-white">
            Refugee Talent Connect · Your Skills. Your Future. Your Opportunity.
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('public-jobs', {}, 'Open Positions')}
              className="hover:text-[#123C94] dark:hover:text-white cursor-pointer"
            >
              Open Vacancies
            </button>
            <button
              type="button"
              onClick={() => navigate('auth', { mode: 'login' }, 'Sign In')}
              className="hover:text-[#123C94] dark:hover:text-white cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
