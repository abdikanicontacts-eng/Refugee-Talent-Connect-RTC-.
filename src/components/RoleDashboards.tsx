import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  Download,
  FileCheck2,
  MessageSquare,
  Plus,
  Search,
  Shield,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useNavigation } from '../context/NavigationContext.tsx';
import { apiRequest, downloadProtectedFile } from '../lib/api.ts';
import { RTC_IMAGES, SafeImage } from '../lib/images.tsx';
import type {
  CommunityEvent,
  CommunityProfile,
  ComplaintReport,
  CredentialStatus,
  CredentialSubmission,
  EmployerProfile,
  Job,
  JobApplication,
  MentorshipRequest,
  PlatformSettings,
  PublicUser,
  RefugeeProfile,
  SecurityLog,
  UserRole,
} from '../types.ts';

/* ==========================================================================
   1. REFUGEE HOME DASHBOARD
   ========================================================================== */
export const RefugeeHomeDashboard: React.FC = () => {
  const { user, token, profile } = useAuth();
  const { navigate } = useNavigation();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [apps, setApps] = useState<JobApplication[]>([]);

  useEffect(() => {
    apiRequest<{ jobs: Job[] }>('/api/jobs').then((r) => setJobs(r.jobs.slice(0, 3))).catch(() => undefined);
    if (token) {
      apiRequest<{ applications: JobApplication[] }>('/api/applications', { token })
        .then((r) => setApps(r.applications))
        .catch(() => undefined);
    }
  }, [token]);

  const refProf = profile as RefugeeProfile | null;
  const completedSteps = [
    Boolean(refProf?.headline),
    Boolean(refProf?.summary),
    Boolean(refProf?.skills?.length),
    Boolean(refProf?.languages?.length),
  ].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-[#071B49] text-white border border-slate-800">
        <div className="absolute inset-0">
          <SafeImage
            src={RTC_IMAGES.heroCollaboration}
            alt="Professionals collaborating together"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071B49]/95 via-[#071B49]/85 to-[#071B49]/65" />
        </div>
        <div className="relative p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-[#8DEBFF]">Welcome back, {user?.fullName}</p>
            <h2 className="text-2xl font-bold mt-1">Your Skills. Your Future. Your Opportunity.</h2>
            <p className="text-sm text-slate-200 mt-2">
              {refProf?.headline || 'Complete your skills profile to unlock tailored AI job matches and mentorship.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('profile', {}, 'Profile & AI CV')}
              className="min-h-[44px] px-4 rounded-xl bg-[#168BFF] hover:bg-[#123C94] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" /> AI CV Analyzer
            </button>
            <button
              type="button"
              onClick={() => navigate('jobs', {}, 'Jobs')}
              className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-semibold cursor-pointer"
            >
              Explore Jobs
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => navigate('profile', {}, 'Profile')}
          className="text-left bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-[#168BFF] transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">Profile Readiness</p>
          <p className="text-2xl font-bold text-[#071B49] dark:text-white mt-1 tabular-nums">{completedSteps}/4</p>
          <p className="text-xs text-[#168BFF] mt-1">Edit profile &amp; CV</p>
        </button>
        <button
          type="button"
          onClick={() => navigate('jobs', { tab: 'applications' }, 'Jobs')}
          className="text-left bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-[#168BFF] transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">Active Applications</p>
          <p className="text-2xl font-bold text-[#071B49] dark:text-white mt-1 tabular-nums">{apps.length}</p>
          <p className="text-xs text-[#168BFF] mt-1">Track statuses</p>
        </button>
        <button
          type="button"
          onClick={() => navigate('learning', { tab: 'credentials' }, 'Credential Center')}
          className="text-left bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-[#168BFF] transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">Credential Center</p>
          <p className="text-2xl font-bold text-[#071B49] dark:text-white mt-1">Guidance</p>
          <p className="text-xs text-[#168BFF] mt-1">Submit &amp; verify</p>
        </button>
        <button
          type="button"
          onClick={() => navigate('learning', { tab: 'resources' }, 'Legal & Financial')}
          className="text-left bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-[#168BFF] transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">Legal &amp; Financial</p>
          <p className="text-2xl font-bold text-[#071B49] dark:text-white mt-1">Resources</p>
          <p className="text-xs text-[#168BFF] mt-1">View guides</p>
        </button>
      </div>

      {/* Recommended Open Roles */}
      <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#071B49] dark:text-white">Verified Opportunities</h3>
          <button
            type="button"
            onClick={() => navigate('jobs', {}, 'Jobs')}
            className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
          >
            View all roles
          </button>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {jobs.map((j) => (
            <div key={j.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#168BFF]">{j.companyName}</p>
                <p className="text-sm font-bold text-[#071B49] dark:text-white">{j.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-300">
                  {j.location} · {j.remoteType} · {j.salaryRange}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('job-detail', { jobId: j.id }, j.title)}
                className="min-h-[40px] px-4 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Inspect Role
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   2. COMMUNITY / MENTOR DASHBOARD
   ========================================================================== */
export const CommunityDashboard: React.FC<{ section: 'home' | 'mentors' | 'opportunities' }> = ({ section }) => {
  const { user, token, profile, pushToast } = useAuth();
  const { navigate, registerModalEscape } = useNavigation();
  const [mentorships, setMentorships] = useState<MentorshipRequest[]>([]);
  const [mentors, setMentors] = useState<Array<CommunityProfile & { fullName: string }>>([]);
  const [events, setEvents] = useState<CommunityEvent[]>([]);

  // Schedule Modal
  const [schedReq, setSchedReq] = useState<MentorshipRequest | null>(null);
  const [schedAt, setSchedAt] = useState('');
  const [schedLink, setSchedLink] = useState('');

  // New Event Modal
  const [eventModal, setEventModal] = useState(false);
  const [evtForm, setEvtForm] = useState({
    title: '',
    type: 'Training' as CommunityEvent['type'],
    date: '',
    location: 'Online · Video Session',
    meetingLink: '',
    description: '',
  });

  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      const [mr, mt, ev] = await Promise.all([
        apiRequest<{ mentorships: MentorshipRequest[] }>('/api/mentorships', { token }),
        apiRequest<{ mentors: Array<CommunityProfile & { fullName: string }> }>('/api/mentors', { token }),
        apiRequest<{ events: CommunityEvent[] }>('/api/events', { token }),
      ]);
      setMentorships(mr.mentorships);
      setMentors(mt.mentors);
      setEvents(ev.events);
    } catch {
      // ignore
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (schedReq || eventModal) {
      registerModalEscape(() => {
        setSchedReq(null);
        setEventModal(false);
      });
    } else {
      registerModalEscape(null);
    }
    return () => registerModalEscape(null);
  }, [schedReq, eventModal, registerModalEscape]);

  const commProf = profile as CommunityProfile | null;

  const updateMentorship = async (id: string, body: Record<string, unknown>) => {
    if (!token) return;
    try {
      await apiRequest(`/api/mentorships/${id}`, { method: 'PUT', token, body });
      pushToast('success', 'Mentorship request updated.');
      setSchedReq(null);
      await loadData();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      await apiRequest('/api/events', { method: 'POST', token, body: evtForm });
      pushToast('success', 'Community training opportunity published.');
      setEventModal(false);
      setEvtForm({
        title: '',
        type: 'Training',
        date: '',
        location: 'Online · Video Session',
        meetingLink: '',
        description: '',
      });
      await loadData();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to create event.');
    }
  };

  if (section === 'mentors') {
    return (
      <div className="space-y-5">
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#071B49] dark:text-white">Community Mentor Directory</h2>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              Verified mentors and partner NGOs supporting candidate readiness.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('profile', {}, 'Mentor Profile')}
            className="min-h-[40px] px-4 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
          >
            Edit My Mentor Profile
          </button>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {mentors.map((m) => (
            <div key={m.userId} className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <p className="text-xs font-semibold text-[#168BFF]">
                {m.organizationName} {m.mentorVerified ? '· Verified Mentor' : '· Verification Pending'}
              </p>
              <h3 className="text-base font-bold">{m.fullName}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">{m.bio}</p>
              <p className="text-xs text-slate-500">{m.expertise.join(' · ')}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'opportunities') {
    return (
      <div className="space-y-5">
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#071B49] dark:text-white">Training &amp; Community Events</h2>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              Publish workshops, career clinics, and networking sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEventModal(true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Create Event
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {events.map((evt) => (
            <div key={evt.id} className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <p className="text-xs font-semibold text-[#168BFF]">
                {evt.type} · {evt.organizerName}
              </p>
              <h3 className="text-base font-bold">{evt.title}</h3>
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> {new Date(evt.date).toLocaleString()} · {evt.location}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">{evt.description}</p>
              <p className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] tabular-nums pt-2">
                {evt.attendeeIds.length} attendees registered
              </p>
            </div>
          ))}
        </div>

        {eventModal && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full sm:max-w-lg bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold">Publish Training / Event</h3>
                <button type="button" onClick={() => setEventModal(false)} className="p-2 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleCreateEvent} className="space-y-3.5">
                <input
                  required
                  value={evtForm.title}
                  onChange={(e) => setEvtForm({ ...evtForm, title: e.target.value })}
                  placeholder="Event Title"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={evtForm.type}
                    onChange={(e) => setEvtForm({ ...evtForm, type: e.target.value as CommunityEvent['type'] })}
                    className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  >
                    <option value="Training">Training</option>
                    <option value="Workshop">Workshop</option>
                    <option value="Career Fair">Career Fair</option>
                    <option value="Networking">Networking</option>
                  </select>
                  <input
                    required
                    type="datetime-local"
                    value={evtForm.date}
                    onChange={(e) => setEvtForm({ ...evtForm, date: e.target.value })}
                    className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
                <input
                  value={evtForm.location}
                  onChange={(e) => setEvtForm({ ...evtForm, location: e.target.value })}
                  placeholder="Location"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <input
                  type="url"
                  value={evtForm.meetingLink}
                  onChange={(e) => setEvtForm({ ...evtForm, meetingLink: e.target.value })}
                  placeholder="Meeting Link (https://...)"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <textarea
                  rows={3}
                  value={evtForm.description}
                  onChange={(e) => setEvtForm({ ...evtForm, description: e.target.value })}
                  placeholder="Session agenda and learning outcomes"
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-sm font-semibold cursor-pointer">
                  Publish Event
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-[#071B49] text-white border border-slate-800">
        <div className="absolute inset-0">
          <SafeImage
            src={RTC_IMAGES.mentorshipCoaching}
            alt="Career mentor supporting a skilled professional"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071B49]/95 via-[#071B49]/85 to-[#071B49]/65" />
        </div>
        <div className="relative p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#8DEBFF]">
              {commProf?.organizationName || user?.fullName} · {commProf?.mentorVerified ? 'Verified Mentor' : 'Pending Verification'}
            </p>
            <h2 className="text-2xl font-bold mt-1">Community &amp; Mentorship Hub</h2>
            <p className="text-sm text-slate-200 mt-1">
              Manage incoming mentorship requests, schedule coaching sessions, and host career training.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('opportunities', {}, 'Opportunities')}
            className="min-h-[44px] px-4 rounded-xl bg-[#168BFF] text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            Manage Training Events
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#071B49] dark:text-white">Mentorship Requests &amp; Sessions</h3>
        {mentorships.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No mentorship requests yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {mentorships.map((m) => (
              <div key={m.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#168BFF]">
                    {m.menteeName} · {m.status}
                  </p>
                  <p className="text-sm font-bold text-[#071B49] dark:text-white">{m.topic}</p>
                  {m.message && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{m.message}</p>}
                  {m.scheduledAt && (
                    <p className="text-xs text-slate-500 mt-1">
                      Scheduled: {new Date(m.scheduledAt).toLocaleString()} {m.meetingLink ? `· ${m.meetingLink}` : ''}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate('messages', { peerId: m.menteeId }, 'Messages')}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> Message
                  </button>
                  {m.status === 'Pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setSchedReq(m);
                          setSchedAt('');
                          setSchedLink('https://meet.example.org/rtc-mentor');
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                      >
                        Accept &amp; Schedule
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMentorship(m.id, { status: 'Declined' })}
                        className="min-h-[40px] px-3 rounded-xl border border-red-200 text-red-600 text-xs font-semibold cursor-pointer"
                      >
                        Decline
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {schedReq && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">Schedule Session with {schedReq.menteeName}</h3>
              <button type="button" onClick={() => setSchedReq(null)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMentorship(schedReq.id, {
                  status: 'Accepted',
                  scheduledAt: schedAt,
                  meetingLink: schedLink,
                });
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold mb-1.5">Date &amp; Time</label>
                <input
                  required
                  type="datetime-local"
                  value={schedAt}
                  onChange={(e) => setSchedAt(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Video Meeting Link (https://...)</label>
                <input
                  required
                  type="url"
                  value={schedLink}
                  onChange={(e) => setSchedLink(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-sm font-semibold cursor-pointer">
                Confirm Session
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   3. EMPLOYER DASHBOARD & CANDIDATES
   ========================================================================== */
export const EmployerDashboard: React.FC<{ section: 'dashboard' | 'candidates' }> = ({ section }) => {
  const { user, token, profile, pushToast } = useAuth();
  const { navigate } = useNavigation();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [apps, setApps] = useState<JobApplication[]>([]);
  const [candidates, setCandidates] = useState<
    Array<{
      userId: string;
      fullName: string;
      headline: string;
      summary: string;
      location: string;
      remotePreference: string;
      industry: string;
      skills: string[];
      languages: string[];
      qualifications: string[];
      cvFileId?: string;
    }>
  >([]);
  const [candSearch, setCandSearch] = useState('');

  useEffect(() => {
    if (!token || !user) return;
    apiRequest<{ jobs: Job[] }>(`/api/jobs?employerId=${user.id}`).then((r) => setJobs(r.jobs)).catch(() => undefined);
    apiRequest<{ applications: JobApplication[] }>('/api/applications', { token })
      .then((r) => setApps(r.applications))
      .catch(() => undefined);
    apiRequest<{ candidates: typeof candidates }>('/api/candidates', { token })
      .then((r) => setCandidates(r.candidates))
      .catch(() => undefined);
  }, [token, user]);

  const empProf = profile as EmployerProfile | null;

  if (section === 'candidates') {
    const filtered = candidates.filter((c) => {
      const q = candSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.headline.toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q)) ||
        c.languages.some((l) => l.toLowerCase().includes(q))
      );
    });

    return (
      <div className="space-y-5">
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#071B49] dark:text-white">Consent-Verified Talent Discovery</h2>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
              Showing only candidates who explicitly consented to employer discovery. Private displacement data is hidden.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={candSearch}
              onChange={(e) => setCandSearch(e.target.value)}
              placeholder="Search skills, language, role..."
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
            />
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((c) => (
            <div key={c.userId} className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#168BFF]">
                  {c.industry} · {c.remotePreference}
                </p>
                <h3 className="text-base font-bold text-[#071B49] dark:text-white mt-0.5">{c.fullName}</h3>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{c.headline}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{c.location}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-2.5 line-clamp-2">{c.summary}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5">
                  Skills: {c.skills.join(' · ') || 'Not listed'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Languages: {c.languages.join(' · ') || 'Not listed'}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigate('messages', { peerId: c.userId }, 'Messages')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Message Candidate
                </button>
                {c.cvFileId && token && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadProtectedFile(c.cvFileId!, `${c.fullName}-CV.pdf`, token).catch((e) =>
                        pushToast('error', e.message)
                      )
                    }
                    className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> CV
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const openJobs = jobs.filter((j) => j.status === 'open').length;
  const shortlisted = apps.filter((a) => a.status === 'Shortlisted').length;
  const interviews = apps.filter((a) => a.status === 'Interview Scheduled').length;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-[#071B49] text-white border border-slate-800">
        <div className="absolute inset-0">
          <SafeImage
            src={RTC_IMAGES.interviewOffice}
            alt="Recruitment conversation in modern office"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071B49]/95 via-[#071B49]/85 to-[#071B49]/65" />
        </div>
        <div className="relative p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#8DEBFF]">
              {empProf?.companyName || user?.fullName} · {empProf?.verified ? 'Verified Employer' : 'Verification Pending'}
            </p>
            <h2 className="text-2xl font-bold mt-1">Recruitment &amp; Talent Pipeline</h2>
            <p className="text-sm text-slate-200 mt-1">
              Publish vacancies, shortlist applicants, schedule interviews, and review recruitment analytics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('jobs', {}, 'Jobs')}
            className="min-h-[44px] px-4 rounded-xl bg-[#168BFF] text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            Manage Vacancies
          </button>
        </div>
      </div>

      {/* Recruitment Analytics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-300">Open Vacancies</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{openJobs}</p>
        </div>
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-300">Total Applicants</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{apps.length}</p>
        </div>
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-300">Shortlisted</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-[#168BFF]">{shortlisted}</p>
        </div>
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-300">Interviews Scheduled</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-emerald-600 dark:text-emerald-300">{interviews}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">Recent Applicant Activity</h3>
          <button
            type="button"
            onClick={() => navigate('jobs', { tab: 'applications' }, 'Applicants')}
            className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
          >
            Open Pipeline
          </button>
        </div>
        {apps.length === 0 ? (
          <p className="text-xs text-slate-500">No applications received yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {apps.slice(0, 5).map((a) => (
              <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold">{a.candidateName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">Status: {a.status}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('jobs', { tab: 'applications' }, 'Applicants')}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Review
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ==========================================================================
   4. ADMINISTRATOR DASHBOARD (Overview, Users, Jobs, Reviews, Settings)
   ========================================================================== */
interface AdminOverviewPayload {
  users: PublicUser[];
  employerProfiles: EmployerProfile[];
  communityProfiles: CommunityProfile[];
  jobs: Job[];
  credentials: CredentialSubmission[];
  complaints: ComplaintReport[];
  securityLogs: SecurityLog[];
  settings: PlatformSettings;
  stats: Record<string, number>;
}

export const AdminDashboard: React.FC<{ section: 'overview' | 'users' | 'jobs' | 'reviews' | 'settings' }> = ({
  section,
}) => {
  const { token, pushToast } = useAuth();
  const { navigate } = useNavigation();
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [userFilter, setUserFilter] = useState('');
  const [credFeedbackMap, setCredFeedbackMap] = useState<Record<string, string>>({});

  const loadAdmin = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiRequest<AdminOverviewPayload>('/api/admin/overview', { token });
      setData(res);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to load admin console.');
    }
  }, [token, pushToast]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  if (!data) {
    return (
      <div className="p-10 text-center text-sm text-slate-500">Loading administrator workspace...</div>
    );
  }

  const updateUser = async (id: string, body: { status?: 'active' | 'suspended'; role?: UserRole }) => {
    if (!token) return;
    try {
      await apiRequest(`/api/admin/users/${id}`, { method: 'PUT', token, body });
      pushToast('success', 'User updated.');
      await loadAdmin();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const verifyEmployer = async (userId: string, verified: boolean) => {
    if (!token) return;
    await apiRequest(`/api/admin/employers/${userId}/verify`, {
      method: 'PUT',
      token,
      body: { verified },
    });
    pushToast('success', verified ? 'Employer verified.' : 'Employer verification revoked.');
    await loadAdmin();
  };

  const verifyMentor = async (userId: string, verified: boolean) => {
    if (!token) return;
    await apiRequest(`/api/admin/mentors/${userId}/verify`, {
      method: 'PUT',
      token,
      body: { verified },
    });
    pushToast('success', verified ? 'Mentor verified.' : 'Mentor verification updated.');
    await loadAdmin();
  };

  const moderateJob = async (jobId: string, status: 'open' | 'closed' | 'flagged') => {
    if (!token) return;
    await apiRequest(`/api/admin/jobs/${jobId}/moderate`, {
      method: 'PUT',
      token,
      body: { status },
    });
    pushToast('info', `Job marked as ${status}.`);
    await loadAdmin();
  };

  const reviewCredential = async (credId: string, officialStatus: CredentialStatus) => {
    if (!token) return;
    await apiRequest(`/api/credentials/${credId}/review`, {
      method: 'PUT',
      token,
      body: { officialStatus, reviewerFeedback: credFeedbackMap[credId] || '' },
    });
    pushToast('success', `Credential marked ${officialStatus}.`);
    await loadAdmin();
  };

  const resolveComplaint = async (id: string, status: 'Resolved' | 'Dismissed') => {
    if (!token) return;
    await apiRequest(`/api/admin/complaints/${id}`, {
      method: 'PUT',
      token,
      body: { status, resolutionNote: `Reviewed by administrator (${status}).` },
    });
    pushToast('success', `Complaint ${status.toLowerCase()}.`);
    await loadAdmin();
  };

  const saveSettings = async (next: PlatformSettings) => {
    if (!token) return;
    await apiRequest('/api/admin/settings', { method: 'PUT', token, body: next });
    pushToast('success', 'Platform settings updated.');
    await loadAdmin();
  };

  if (section === 'users') {
    const users = data.users.filter((u) => {
      const q = userFilter.trim().toLowerCase();
      if (!q) return true;
      return u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.includes(q);
    });
    return (
      <div className="space-y-4">
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold">User &amp; Role Management ({users.length})</h2>
          <input
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            placeholder="Filter by name, email, or role..."
            className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm sm:w-72"
          />
        </div>
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {users.map((u) => (
            <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#071B49] dark:text-white">{u.fullName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-300">
                  {u.email} · <span className="capitalize">{u.role}</span> ·{' '}
                  <span className={u.status === 'suspended' ? 'text-red-500 font-semibold' : 'text-emerald-600'}>
                    {u.status}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={u.role}
                  onChange={(e) => updateUser(u.id, { role: e.target.value as UserRole })}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                >
                  <option value="refugee">refugee</option>
                  <option value="community">community</option>
                  <option value="employer">employer</option>
                  <option value="admin">admin</option>
                </select>
                <button
                  type="button"
                  onClick={() => updateUser(u.id, { status: u.status === 'active' ? 'suspended' : 'active' })}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    u.status === 'active'
                      ? 'border border-red-200 text-red-600'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'jobs') {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold">Employer Verification Queue</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.employerProfiles.map((emp) => (
              <div key={emp.userId} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold">{emp.companyName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {emp.industry} · {emp.location} · {emp.verified ? 'Verified' : 'Pending Verification'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!emp.verified ? (
                    <button
                      type="button"
                      onClick={() => verifyEmployer(emp.userId, true)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                    >
                      Approve Verification
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => verifyEmployer(emp.userId, false)}
                      className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Revoke Verification
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold">Job Listings Moderation ({data.jobs.length})</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.jobs.map((j) => (
              <div key={j.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold">{j.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {j.companyName} · Status: <span className="capitalize font-semibold">{j.status}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moderateJob(j.id, 'open')}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => moderateJob(j.id, 'closed')}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => moderateJob(j.id, 'flagged')}
                    className="h-9 px-3 rounded-lg border border-red-200 text-red-600 text-xs font-semibold cursor-pointer"
                  >
                    Flag
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'reviews') {
    return (
      <div className="space-y-6">
        {/* Credential Recognition Reviews */}
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold">Credential Recognition Reviews</h2>
          <div className="space-y-4">
            {data.credentials.map((cred) => (
              <div key={cred.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#168BFF]">
                      {cred.userName} · Current Status: {cred.officialStatus}
                    </p>
                    <p className="text-sm font-bold">{cred.title}</p>
                    <p className="text-xs text-slate-500">
                      {cred.issuingInstitution} · {cred.country}
                    </p>
                  </div>
                </div>
                <input
                  value={credFeedbackMap[cred.id] ?? cred.reviewerFeedback ?? ''}
                  onChange={(e) => setCredFeedbackMap({ ...credFeedbackMap, [cred.id]: e.target.value })}
                  placeholder="Official reviewer feedback..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      'Recognized',
                      'Needs More Info',
                      'Alternative Assessment Recommended',
                    ] as CredentialStatus[]
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => reviewCredential(cred.id, st)}
                      className="h-9 px-3 rounded-lg bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                    >
                      Mark {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Mentor Verification */}
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold">Mentor Verification</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.communityProfiles.map((m) => (
              <div key={m.userId} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold">{m.organizationName}</p>
                  <p className="text-xs text-slate-500">
                    {m.mentorVerified ? 'Verified Mentor' : 'Pending Verification'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => verifyMentor(m.userId, !m.mentorVerified)}
                  className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {m.mentorVerified ? 'Revoke' : 'Verify Mentor'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Complaints */}
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold">Safety &amp; Complaint Reports</h2>
          {data.complaints.length === 0 ? (
            <p className="text-xs text-slate-500">No complaints filed.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.complaints.map((c) => (
                <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-red-500">
                      {c.reason} · {c.status}
                    </p>
                    <p className="text-sm font-bold">{c.targetLabel}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{c.details}</p>
                  </div>
                  {c.status === 'Open' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => resolveComplaint(c.id, 'Resolved')}
                        className="h-9 px-3 rounded-lg bg-[#123C94] text-white text-xs font-semibold cursor-pointer"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveComplaint(c.id, 'Dismissed')}
                        className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'settings') {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold">Platform Governance Settings</h2>
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={data.settings.requireEmployerVerificationForPublicJobs}
              onChange={(e) =>
                saveSettings({
                  ...data.settings,
                  requireEmployerVerificationForPublicJobs: e.target.checked,
                })
              }
            />
            <span>Require administrator verification before employers can publish public vacancies</span>
          </label>
          <label className="flex items-center gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={data.settings.allowSelfRegistration}
              onChange={(e) =>
                saveSettings({ ...data.settings, allowSelfRegistration: e.target.checked })
              }
            />
            <span>Allow new user registration (Refugee, Community, Employer)</span>
          </label>
        </div>

        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold">Security Audit Logs</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto text-xs">
            {data.securityLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="font-mono font-semibold text-[#123C94] dark:text-[#8DEBFF]">{log.action}</span>
                  <span className="text-slate-500 ml-2">{log.target}</span>
                </div>
                <span className="text-slate-400 tabular-nums shrink-0">
                  {log.actorEmail} · {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Overview
  return (
    <div className="space-y-6">
      <div className="bg-[#071B49] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#8DEBFF] flex items-center gap-1.5">
            <Shield className="w-4 h-4" /> Protected Administrator Console
          </p>
          <h2 className="text-2xl font-bold mt-1">Platform Overview &amp; Governance</h2>
          <p className="text-sm text-slate-200 mt-1">
            Monitor user safety, employer verifications, credential assessments, and platform integrity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('reviews', {}, 'Reviews')}
          className="min-h-[44px] px-4 rounded-xl bg-[#168BFF] text-white text-xs font-semibold shrink-0 cursor-pointer"
        >
          Open Review Queue
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => navigate('users', {}, 'Users')}
          className="text-left bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">Total Accounts</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{data.stats.totalUsers}</p>
        </button>
        <button
          type="button"
          onClick={() => navigate('jobs', {}, 'Jobs')}
          className="text-left bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">Pending Employers</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-[#168BFF]">
            {data.stats.pendingEmployerVerifications}
          </p>
        </button>
        <button
          type="button"
          onClick={() => navigate('reviews', {}, 'Reviews')}
          className="text-left bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">Credential Reviews</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{data.stats.pendingCredentialReviews}</p>
        </button>
        <button
          type="button"
          onClick={() => navigate('reviews', {}, 'Reviews')}
          className="text-left bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 cursor-pointer"
        >
          <p className="text-xs text-slate-500 dark:text-slate-300">Open Safety Reports</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-red-500">{data.stats.openComplaints}</p>
        </button>
      </div>
    </div>
  );
};
