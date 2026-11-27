import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useNavigation } from '../context/NavigationContext.tsx';
import { apiRequest, downloadProtectedFile, fileToBase64 } from '../lib/api.ts';
import type {
  ApplicationStatus,
  EmployerProfile,
  InterviewPrepResult,
  Job,
  JobApplication,
  JobMatchResult,
  StoredFileMeta,
} from '../types.ts';

const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Interview Completed',
  'Accepted',
  'Rejected',
  'Withdrawn',
];

export const JobsModule: React.FC<{ publicMode?: boolean }> = ({ publicMode = false }) => {
  const { user, token, profile, pushToast } = useAuth();
  const { current, navigate, goBack, registerModalEscape } = useNavigation();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [files, setFiles] = useState<StoredFileMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState(current.params?.q || '');
  const [industry, setIndustry] = useState('All');
  const [remoteType, setRemoteType] = useState('All');
  const [employmentType, setEmploymentType] = useState('All');
  const [subTab, setSubTab] = useState<'browse' | 'saved' | 'applications'>(
    (current.params?.tab as 'browse' | 'saved' | 'applications') || 'browse'
  );

  // AI Job Matching & Interview Prep
  const [matches, setMatches] = useState<Record<string, JobMatchResult>>({});
  const [matchingBusy, setMatchingBusy] = useState(false);
  const [prepModal, setPrepModal] = useState<{ job: Job; prep: InterviewPrepResult } | null>(null);
  const [prepBusy, setPrepBusy] = useState(false);

  // Apply Modal
  const [applyJob, setApplyJob] = useState<Job | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [selectedCvId, setSelectedCvId] = useState('');
  const [applyBusy, setApplyBusy] = useState(false);

  // Employer Create/Edit Job Modal & Applicant Review Modal
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [jobForm, setJobForm] = useState({
    title: '',
    location: '',
    remoteType: 'remote' as Job['remoteType'],
    employmentType: 'full-time' as Job['employmentType'],
    industry: 'Software & Technology',
    salaryRange: '',
    description: '',
    requiredSkills: '',
    requirements: '',
    languages: 'English',
  });
  const [reviewApp, setReviewApp] = useState<JobApplication | null>(null);
  const [appStatus, setAppStatus] = useState<ApplicationStatus>('Under Review');
  const [interviewDate, setInterviewDate] = useState('');
  const [interviewLink, setInterviewLink] = useState('');
  const [employerNotes, setEmployerNotes] = useState('');

  const isEmployer = user?.role === 'employer';
  const employerProfile = isEmployer ? (profile as EmployerProfile | null) : null;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (isEmployer && user) qs.set('employerId', user.id);
      const jobsRes = await apiRequest<{ jobs: Job[] }>(`/api/jobs?${qs.toString()}`);
      setJobs(jobsRes.jobs);

      if (token && user) {
        const [appsRes, savedRes, filesRes] = await Promise.all([
          apiRequest<{ applications: JobApplication[] }>('/api/applications', { token }),
          user.role === 'refugee'
            ? apiRequest<{ savedJobIds: string[] }>('/api/saved-jobs', { token })
            : Promise.resolve({ savedJobIds: [] }),
          user.role === 'refugee'
            ? apiRequest<{ files: StoredFileMeta[] }>('/api/files', { token })
            : Promise.resolve({ files: [] }),
        ]);
        setApplications(appsRes.applications);
        setSavedIds(savedRes.savedJobIds);
        setFiles(filesRes.files);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load vacancies.');
    } finally {
      setLoading(false);
    }
  }, [isEmployer, token, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (applyJob || jobFormOpen || reviewApp || prepModal) {
      registerModalEscape(() => {
        setApplyJob(null);
        setJobFormOpen(false);
        setReviewApp(null);
        setPrepModal(null);
      });
    } else {
      registerModalEscape(null);
    }
    return () => registerModalEscape(null);
  }, [applyJob, jobFormOpen, reviewApp, prepModal, registerModalEscape]);

  const filteredJobs = jobs.filter((job) => {
    const q = search.trim().toLowerCase();
    if (subTab === 'saved' && !savedIds.includes(job.id)) return false;
    if (industry !== 'All' && job.industry !== industry) return false;
    if (remoteType !== 'All' && job.remoteType !== remoteType) return false;
    if (employmentType !== 'All' && job.employmentType !== employmentType) return false;
    if (q) {
      return (
        job.title.toLowerCase().includes(q) ||
        job.companyName.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleToggleSave = async (jobId: string) => {
    if (!token) {
      navigate('auth', { mode: 'login' }, 'Sign In');
      return;
    }
    try {
      const res = await apiRequest<{ saved: boolean }>(`/api/saved-jobs/${jobId}`, {
        method: 'POST',
        token,
      });
      setSavedIds((prev) => (res.saved ? [...prev, jobId] : prev.filter((id) => id !== jobId)));
      pushToast('info', res.saved ? 'Saved to your shortlist.' : 'Removed from saved jobs.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Could not update saved job.');
    }
  };

  const handleRunAiMatch = async () => {
    if (!token) return;
    setMatchingBusy(true);
    try {
      const res = await apiRequest<{ matches: JobMatchResult[] }>('/api/ai/match-jobs', {
        method: 'POST',
        token,
      });
      const map: Record<string, JobMatchResult> = {};
      for (const m of res.matches) map[m.jobId] = m;
      setMatches(map);
      pushToast('success', 'AI compatibility matching completed.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'AI job matching unavailable.');
    } finally {
      setMatchingBusy(false);
    }
  };

  const handleInterviewPrep = async (job: Job) => {
    if (!token) return;
    setPrepBusy(true);
    try {
      const res = await apiRequest<{ prep: InterviewPrepResult }>('/api/ai/interview-prep', {
        method: 'POST',
        token,
        body: { jobId: job.id },
      });
      setPrepModal({ job, prep: res.prep });
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to generate interview prep.');
    } finally {
      setPrepBusy(false);
    }
  };

  const handleUploadQuickCv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    try {
      const base64Data = await fileToBase64(file);
      const res = await apiRequest<{ file: StoredFileMeta }>('/api/files/upload', {
        method: 'POST',
        token,
        body: {
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          base64Data,
          category: 'cv',
        },
      });
      setFiles((prev) => [res.file, ...prev]);
      setSelectedCvId(res.file.id);
      pushToast('success', `Uploaded ${res.file.originalName}`);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'CV upload failed.');
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyJob || !token) return;
    setApplyBusy(true);
    try {
      await apiRequest('/api/applications', {
        method: 'POST',
        token,
        body: {
          jobId: applyJob.id,
          coverLetter,
          cvFileId: selectedCvId || undefined,
        },
      });
      pushToast('success', `Application submitted to ${applyJob.companyName}.`);
      setApplyJob(null);
      setCoverLetter('');
      await loadData();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Application failed.');
    } finally {
      setApplyBusy(false);
    }
  };

  const handleWithdraw = async (appId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/api/applications/${appId}`, {
        method: 'PUT',
        token,
        body: { status: 'Withdrawn' },
      });
      pushToast('info', 'Application withdrawn.');
      await loadData();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to withdraw application.');
    }
  };

  const openCreateJob = () => {
    setEditingJob(null);
    setJobForm({
      title: '',
      location: employerProfile?.location || 'Remote',
      remoteType: 'remote',
      employmentType: 'full-time',
      industry: employerProfile?.industry || 'Software & Technology',
      salaryRange: '',
      description: '',
      requiredSkills: '',
      requirements: '',
      languages: 'English',
    });
    setJobFormOpen(true);
  };

  const openEditJob = (job: Job) => {
    setEditingJob(job);
    setJobForm({
      title: job.title,
      location: job.location,
      remoteType: job.remoteType,
      employmentType: job.employmentType,
      industry: job.industry,
      salaryRange: job.salaryRange,
      description: job.description,
      requiredSkills: job.requiredSkills.join(', '),
      requirements: job.requirements.join('\n'),
      languages: job.languages.join(', '),
    });
    setJobFormOpen(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const payload = {
        ...jobForm,
        requiredSkills: jobForm.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        requirements: jobForm.requirements.split('\n').map((s) => s.trim()).filter(Boolean),
        languages: jobForm.languages.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (editingJob) {
        await apiRequest(`/api/jobs/${editingJob.id}`, { method: 'PUT', token, body: payload });
        pushToast('success', 'Vacancy updated.');
      } else {
        await apiRequest('/api/jobs', { method: 'POST', token, body: payload });
        pushToast('success', 'Vacancy published.');
      }
      setJobFormOpen(false);
      await loadData();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to save vacancy.');
    }
  };

  const handleToggleJobStatus = async (job: Job) => {
    if (!token) return;
    const nextStatus = job.status === 'open' ? 'closed' : 'open';
    try {
      await apiRequest(`/api/jobs/${job.id}`, {
        method: 'PUT',
        token,
        body: { status: nextStatus },
      });
      pushToast('info', `Vacancy marked as ${nextStatus}.`);
      await loadData();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Could not update vacancy status.');
    }
  };

  const handleUpdateApplicant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApp || !token) return;
    try {
      await apiRequest(`/api/applications/${reviewApp.id}`, {
        method: 'PUT',
        token,
        body: { status: appStatus, interviewDate, interviewLink, employerNotes },
      });
      pushToast('success', `Applicant updated to ${appStatus}.`);
      setReviewApp(null);
      await loadData();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Could not update application.');
    }
  };

  // Secondary Screen: Job Detail View
  if (current.view === 'job-detail' && current.params?.jobId) {
    const job = jobs.find((j) => j.id === current.params?.jobId);
    if (!job && !loading) {
      return (
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-sm font-semibold">Vacancy not found.</p>
          <button
            type="button"
            onClick={goBack}
            className="mt-4 px-4 py-2 bg-[#123C94] text-white text-sm font-semibold rounded-xl cursor-pointer"
          >
            Go Back
          </button>
        </div>
      );
    }
    if (!job) {
      return (
        <div className="p-10 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#168BFF]" />
        </div>
      );
    }

    const existingApp = applications.find((a) => a.jobId === job.id && a.status !== 'Withdrawn');
    const matchInfo = matches[job.id];
    const isSaved = savedIds.includes(job.id);

    return (
      <div className={publicMode ? 'max-w-4xl mx-auto px-4 py-8' : ''}>
        {publicMode && (
          <button
            type="button"
            onClick={goBack}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#123C94] dark:text-[#8DEBFF] mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Open Roles
          </button>
        )}

        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div>
              <p className="text-xs font-semibold text-[#168BFF]">
                {job.companyName} {job.employerVerified ? '· Verified Employer' : ''}
              </p>
              <h2 className="text-2xl font-bold text-[#071B49] dark:text-white mt-1">{job.title}</h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-300 mt-2">
                <span>{job.location}</span>
                <span>·</span>
                <span className="capitalize">{job.remoteType}</span>
                <span>·</span>
                <span className="capitalize">{job.employmentType}</span>
                <span>·</span>
                <span>{job.salaryRange}</span>
              </div>
            </div>

            {user?.role === 'refugee' && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleSave(job.id)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-[#071B49] cursor-pointer"
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#E8C66A] text-[#E8C66A]' : ''}`} />
                  {isSaved ? 'Saved' : 'Save Job'}
                </button>
                <button
                  type="button"
                  disabled={prepBusy}
                  onClick={() => handleInterviewPrep(job)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#168BFF]/40 text-[#123C94] dark:text-[#8DEBFF] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#168BFF]/10 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {prepBusy ? 'Preparing...' : 'AI Interview Prep'}
                </button>
                {existingApp ? (
                  <span className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Status: {existingApp.status}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setApplyJob(job)}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                  >
                    Apply Now
                  </button>
                )}
              </div>
            )}

            {publicMode && (
              <button
                type="button"
                onClick={() => navigate('auth', { mode: 'login' }, 'Sign In')}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#123C94] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In to Apply
              </button>
            )}
          </div>

          {matchInfo && (
            <div className="p-4 rounded-xl bg-[#168BFF]/8 border border-[#168BFF]/25">
              <p className="text-sm font-bold text-[#123C94] dark:text-[#8DEBFF] tabular-nums">
                AI Compatibility: {matchInfo.matchPercentage}%
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200 mt-1">{matchInfo.explanation}</p>
              {matchInfo.recommendedFocus && (
                <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                  Suggested focus: {matchInfo.recommendedFocus}
                </p>
              )}
            </div>
          )}

          <div>
            <h3 className="text-sm font-bold text-[#071B49] dark:text-white mb-2">Role Overview</h3>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
              {job.description}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-2">
            <div>
              <h3 className="text-sm font-bold text-[#071B49] dark:text-white mb-2">Requirements</h3>
              <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                {job.requirements.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#071B49] dark:text-white mb-2">Skills &amp; Languages</h3>
              <p className="text-sm text-slate-700 dark:text-slate-200">
                {job.requiredSkills.join(' · ')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Working languages: {job.languages.join(', ')}
              </p>
            </div>
          </div>
        </div>

        {/* Shared Modals */}
        {renderApplyModal()}
        {renderPrepModal()}
      </div>
    );
  }

  function renderApplyModal() {
    if (!applyJob) return null;
    const cvFiles = files.filter((f) => f.category === 'cv' || f.originalName.toLowerCase().includes('cv') || f.originalName.toLowerCase().includes('resume'));
    return (
      <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="w-full sm:max-w-lg bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#071B49] dark:text-white">Apply to {applyJob.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-300">{applyJob.companyName}</p>
            </div>
            <button
              type="button"
              onClick={() => setApplyJob(null)}
              aria-label="Close modal"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmitApplication} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Attach CV (Optional)</label>
              <div className="flex items-center gap-2">
                <select
                  value={selectedCvId}
                  onChange={(e) => setSelectedCvId(e.target.value)}
                  className="flex-1 h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                >
                  <option value="">Use profile summary only</option>
                  {(cvFiles.length ? cvFiles : files).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.originalName}
                    </option>
                  ))}
                </select>
                <label className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-[#071B49]">
                  <Upload className="w-4 h-4" />
                  Upload
                  <input type="file" accept=".pdf,.docx,.txt" onChange={handleUploadQuickCv} className="hidden" />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Cover Letter</label>
              <textarea
                required
                rows={5}
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                placeholder="Share how your skills, languages, and practical experience align with this role..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setApplyJob(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={applyBusy}
                className="min-h-[44px] px-5 rounded-xl bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] text-white text-sm font-semibold cursor-pointer"
              >
                {applyBusy ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  function renderPrepModal() {
    if (!prepModal) return null;
    return (
      <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="w-full sm:max-w-2xl bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6 max-h-[90vh] overflow-y-auto space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#168BFF]">AI Interview Preparation</p>
              <h3 className="text-lg font-bold text-[#071B49] dark:text-white">{prepModal.job.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setPrepModal(null)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{prepModal.prep.roleFocus}</p>
          <div className="space-y-3">
            {prepModal.prep.questions.map((q, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#071B49]">
                <p className="text-sm font-bold text-[#071B49] dark:text-white">
                  {idx + 1}. {q.question}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">
                  <span className="font-semibold">What interviewers look for:</span> {q.whatInterviewersLookFor}
                </p>
                <p className="text-xs text-[#123C94] dark:text-[#8DEBFF] mt-1">
                  <span className="font-semibold">Suggested structure:</span> {q.suggestedStructure}
                </p>
              </div>
            ))}
          </div>
          <div>
            <h4 className="text-sm font-bold mb-2">Preparation Checklist</h4>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc pl-5">
              {prepModal.prep.preparationChecklist.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={publicMode ? 'max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6' : 'space-y-6'}>
      {publicMode && (
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div>
              <h1 className="text-xl font-bold text-[#071B49] dark:text-white">Verified Open Vacancies</h1>
              <p className="text-xs text-slate-500 dark:text-slate-300">Explore skills-first roles from verified employers</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('auth', { mode: 'login' }, 'Sign In')}
            className="min-h-[44px] px-4 rounded-xl bg-[#123C94] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Sign In to Apply
          </button>
        </div>
      )}

      {/* Employer Verification Warning & Create Button */}
      {isEmployer && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div>
            <h2 className="text-base font-bold text-[#071B49] dark:text-white">
              {employerProfile?.companyName || 'Employer'} · Vacancy Management
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              {employerProfile?.verified
                ? 'Verified employer account. Public vacancies appear immediately to candidates.'
                : 'Account pending verification. An administrator must verify your organization before public job publishing.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateJob}
            disabled={!employerProfile?.verified}
            className="min-h-[44px] px-4 py-2 bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Publish Vacancy
          </button>
        </div>
      )}

      {/* Sub-Tabs for Refugee / Employer */}
      {user && !publicMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setSubTab('browse')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'browse'
                  ? 'bg-[#123C94] text-white dark:bg-[#168BFF]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {isEmployer ? 'My Vacancies' : 'Browse Jobs'}
            </button>
            {user.role === 'refugee' && (
              <button
                type="button"
                onClick={() => setSubTab('saved')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  subTab === 'saved'
                    ? 'bg-[#123C94] text-white dark:bg-[#168BFF]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Saved ({savedIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubTab('applications')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'applications'
                  ? 'bg-[#123C94] text-white dark:bg-[#168BFF]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {isEmployer ? `Applicants (${applications.length})` : `My Applications (${applications.length})`}
            </button>
          </div>

          {user.role === 'refugee' && subTab !== 'applications' && (
            <button
              type="button"
              disabled={matchingBusy}
              onClick={handleRunAiMatch}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#071B49] hover:bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {matchingBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#E8C66A]" />}
              {matchingBusy ? 'Matching...' : 'Run AI Job Matching'}
            </button>
          )}
        </div>
      )}

      {/* Search & Filters Bar */}
      {subTab !== 'applications' && (
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, skill, company, or city..."
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
            />
          </div>
          <select
            value={remoteType}
            onChange={(e) => setRemoteType(e.target.value)}
            aria-label="Filter by work mode"
            className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
          >
            <option value="All">All Work Modes</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
          </select>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            aria-label="Filter by industry"
            className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
          >
            <option value="All">All Industries</option>
            <option value="Software & Technology">Software &amp; Technology</option>
            <option value="Operations & Support">Operations &amp; Support</option>
            <option value="Healthcare & Medical">Healthcare &amp; Medical</option>
            <option value="Engineering & Construction">Engineering &amp; Construction</option>
          </select>
        </div>
      )}

      {/* Error State with Retry */}
      {error && (
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <p className="text-sm text-red-700 dark:text-red-200">{error}</p>
          <button
            type="button"
            onClick={loadData}
            className="px-4 py-2 bg-red-600 text-white text-xs font-semibold rounded-xl cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="grid md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      )}

      {/* Browse / Saved Job Cards */}
      {!loading && !error && subTab !== 'applications' && (
        <>
          {filteredJobs.length === 0 ? (
            <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
              <Briefcase className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#071B49] dark:text-white">No matching vacancies found</p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Try clearing filters or broadening your search terms.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setIndustry('All');
                  setRemoteType('All');
                  setEmploymentType('All');
                  setSubTab('browse');
                }}
                className="mt-4 px-4 py-2 bg-[#123C94] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredJobs.map((job) => {
                const matchInfo = matches[job.id];
                const isSaved = savedIds.includes(job.id);
                const app = applications.find((a) => a.jobId === job.id && a.status !== 'Withdrawn');
                return (
                  <article
                    key={job.id}
                    className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#168BFF]/50 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#168BFF] truncate">
                            {job.companyName} {job.employerVerified ? '· Verified' : ''}
                          </p>
                          <h3 className="text-base font-bold text-[#071B49] dark:text-white mt-0.5">
                            {job.title}
                          </h3>
                        </div>
                        {matchInfo && (
                          <span className="text-xs font-bold text-[#123C94] dark:text-[#8DEBFF] tabular-nums whitespace-nowrap shrink-0">
                            {matchInfo.matchPercentage}% Match
                          </span>
                        )}
                        {isEmployer && (
                          <span className="text-xs font-semibold capitalize text-slate-500 dark:text-slate-300">
                            {job.status}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-300 mt-2">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {job.location}
                        </span>
                        <span>·</span>
                        <span className="capitalize">{job.remoteType}</span>
                        <span>·</span>
                        <span className="capitalize">{job.employmentType}</span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 line-clamp-2">
                        {matchInfo ? matchInfo.explanation : job.description}
                      </p>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
                        {job.requiredSkills.slice(0, 5).join(' · ')}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('job-detail', { jobId: job.id }, job.title)}
                        className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#071B49] cursor-pointer"
                      >
                        View Details
                      </button>

                      {isEmployer ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditJob(job)}
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleJobStatus(job)}
                            className="min-h-[40px] px-3 rounded-xl bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                          >
                            {job.status === 'open' ? 'Close' : 'Reopen'}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {user?.role === 'refugee' && (
                            <button
                              type="button"
                              onClick={() => handleToggleSave(job.id)}
                              aria-label="Save job"
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                            >
                              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#E8C66A] text-[#E8C66A]' : ''}`} />
                            </button>
                          )}
                          {app ? (
                            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                              {app.status}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (!user) navigate('auth', { mode: 'login' }, 'Sign In');
                                else setApplyJob(job);
                              }}
                              className="min-h-[40px] px-4 rounded-xl bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                            >
                              Apply
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Applications Tab (Refugee Tracking / Employer Pipeline) */}
      {!loading && !error && subTab === 'applications' && (
        <div className="space-y-3">
          {applications.length === 0 ? (
            <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
              <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-semibold">No applications yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                {isEmployer
                  ? 'Applications submitted to your open vacancies will appear here.'
                  : 'Browse open roles and submit your first application.'}
              </p>
            </div>
          ) : (
            applications.map((app) => {
              const job = jobs.find((j) => j.id === app.jobId);
              return (
                <div
                  key={app.id}
                  className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#168BFF]">
                      {isEmployer ? app.candidateName : job?.companyName || 'Employer'} · {app.status}
                    </p>
                    <h3 className="text-base font-bold text-[#071B49] dark:text-white">
                      {job?.title || 'Vacancy'}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {app.coverLetter}
                    </p>
                    {app.interviewDate && (
                      <p className="text-xs font-medium text-[#123C94] dark:text-[#8DEBFF] inline-flex items-center gap-1.5 mt-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Interview: {new Date(app.interviewDate).toLocaleString()}
                        {app.interviewLink && (
                          <a
                            href={app.interviewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="underline inline-flex items-center gap-0.5 ml-2"
                          >
                            Join Link <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isEmployer ? (
                      <>
                        {app.cvFileId && token && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadProtectedFile(app.cvFileId!, `${app.candidateName}-CV.pdf`, token).catch((e) =>
                                pushToast('error', e.message)
                              )
                            }
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" /> CV
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setReviewApp(app);
                            setAppStatus(app.status);
                            setInterviewDate(app.interviewDate || '');
                            setInterviewLink(app.interviewLink || '');
                            setEmployerNotes(app.employerNotes || '');
                          }}
                          className="min-h-[40px] px-4 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                        >
                          Manage Applicant
                        </button>
                      </>
                    ) : (
                      <>
                        {job && (
                          <button
                            type="button"
                            onClick={() => navigate('job-detail', { jobId: job.id }, job.title)}
                            className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            View Role
                          </button>
                        )}
                        {app.status !== 'Withdrawn' && app.status !== 'Accepted' && (
                          <button
                            type="button"
                            onClick={() => handleWithdraw(app.id)}
                            className="min-h-[40px] px-3.5 rounded-xl border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-xs font-semibold cursor-pointer"
                          >
                            Withdraw
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {renderApplyModal()}
      {renderPrepModal()}

      {/* Employer Job Form Modal */}
      {jobFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-xl bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#071B49] dark:text-white">
                {editingJob ? 'Edit Vacancy' : 'Publish New Vacancy'}
              </h3>
              <button type="button" onClick={() => setJobFormOpen(false)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveJob} className="space-y-3.5">
              <input
                required
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                placeholder="Job Title"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  value={jobForm.location}
                  onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                  placeholder="Location"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <input
                  value={jobForm.salaryRange}
                  onChange={(e) => setJobForm({ ...jobForm, salaryRange: e.target.value })}
                  placeholder="Salary / Compensation"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <select
                  value={jobForm.remoteType}
                  onChange={(e) => setJobForm({ ...jobForm, remoteType: e.target.value as Job['remoteType'] })}
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                >
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>
                <select
                  value={jobForm.employmentType}
                  onChange={(e) =>
                    setJobForm({ ...jobForm, employmentType: e.target.value as Job['employmentType'] })
                  }
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                >
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                </select>
                <input
                  value={jobForm.industry}
                  onChange={(e) => setJobForm({ ...jobForm, industry: e.target.value })}
                  placeholder="Industry"
                  className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <input
                value={jobForm.requiredSkills}
                onChange={(e) => setJobForm({ ...jobForm, requiredSkills: e.target.value })}
                placeholder="Required skills (comma-separated, e.g. React, TypeScript, SQL)"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <input
                value={jobForm.languages}
                onChange={(e) => setJobForm({ ...jobForm, languages: e.target.value })}
                placeholder="Languages (comma-separated)"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <textarea
                required
                rows={4}
                value={jobForm.description}
                onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
                placeholder="Role description and inclusive hiring notes..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <textarea
                rows={3}
                value={jobForm.requirements}
                onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
                placeholder="Key requirements (one per line)"
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setJobFormOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-sm font-semibold cursor-pointer"
                >
                  {editingJob ? 'Save Changes' : 'Publish Vacancy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employer Applicant Review Modal */}
      {reviewApp && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#071B49] dark:text-white">{reviewApp.candidateName}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-300">Manage Application &amp; Interview</p>
              </div>
              <button type="button" onClick={() => setReviewApp(null)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateApplicant} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Application Status</label>
                <select
                  value={appStatus}
                  onChange={(e) => setAppStatus(e.target.value as ApplicationStatus)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                >
                  {APPLICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Interview Date &amp; Time</label>
                <input
                  type="datetime-local"
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Interview Video Link (https://...)</label>
                <input
                  type="url"
                  value={interviewLink}
                  onChange={(e) => setInterviewLink(e.target.value)}
                  placeholder="https://meet.example.org/interview"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Internal Recruiter Notes</label>
                <textarea
                  rows={3}
                  value={employerNotes}
                  onChange={(e) => setEmployerNotes(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewApp(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-sm font-semibold cursor-pointer"
                >
                  Save Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
