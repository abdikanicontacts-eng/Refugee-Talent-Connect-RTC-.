import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  MailCheck,
  Plus,
  Save,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useNavigation } from '../context/NavigationContext.tsx';
import { apiRequest, downloadProtectedFile, fileToBase64 } from '../lib/api.ts';
import type {
  CommunityProfile,
  CvAnalysisResult,
  EducationEntry,
  EmployerProfile,
  ExperienceEntry,
  PublicUser,
  RefugeeProfile,
  StoredFileMeta,
} from '../types.ts';

export const ProfileAndSettingsModule: React.FC = () => {
  const { user, token, profile, updateUserLocal, updateProfileLocal, logout, theme, toggleTheme, pushToast } =
    useAuth();
  const { replace } = useNavigation();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [privacy, setPrivacy] = useState(
    user?.privacySettings || {
      shareProfileWithEmployers: true,
      shareContactWithMentors: true,
      hideSensitiveDisplacementInfo: true,
    }
  );
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);

  // Files & AI CV Analyzer
  const [files, setFiles] = useState<StoredFileMeta[]>([]);
  const [cvText, setCvText] = useState('');
  const [selectedCvFileId, setSelectedCvFileId] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResult, setAiResult] = useState<CvAnalysisResult | null>(null);

  // Refugee Profile Form
  const refProf = user?.role === 'refugee' ? (profile as RefugeeProfile | null) : null;
  const [headline, setHeadline] = useState(refProf?.headline || '');
  const [summary, setSummary] = useState(refProf?.summary || '');
  const [location, setLocation] = useState(refProf?.location || '');
  const [industry, setIndustry] = useState(refProf?.industry || 'Software & Technology');
  const [remotePref, setRemotePref] = useState<RefugeeProfile['remotePreference']>(
    refProf?.remotePreference || 'flexible'
  );
  const [empPref, setEmpPref] = useState<RefugeeProfile['employmentPreference']>(
    refProf?.employmentPreference || 'full-time'
  );
  const [skillsText, setSkillsText] = useState((refProf?.skills || []).join(', '));
  const [langsText, setLangsText] = useState((refProf?.languages || []).join(', '));
  const [qualsText, setQualsText] = useState((refProf?.qualifications || []).join(', '));
  const [education, setEducation] = useState<EducationEntry[]>(refProf?.education || []);
  const [experience, setExperience] = useState<ExperienceEntry[]>(refProf?.experience || []);

  // Community Profile Form
  const commProf = user?.role === 'community' ? (profile as CommunityProfile | null) : null;
  const [orgName, setOrgName] = useState(commProf?.organizationName || '');
  const [orgType, setOrgType] = useState(commProf?.organizationType || '');
  const [commExpertise, setCommExpertise] = useState((commProf?.expertise || []).join(', '));
  const [commLangs, setCommLangs] = useState((commProf?.languages || []).join(', '));
  const [commAvail, setCommAvail] = useState(commProf?.availability || '');
  const [commBio, setCommBio] = useState(commProf?.bio || '');
  const [commLoc, setCommLoc] = useState(commProf?.location || '');

  // Employer Profile Form
  const empProf = user?.role === 'employer' ? (profile as EmployerProfile | null) : null;
  const [companyName, setCompanyName] = useState(empProf?.companyName || '');
  const [empIndustry, setEmpIndustry] = useState(empProf?.industry || '');
  const [empWebsite, setEmpWebsite] = useState(empProf?.website || '');
  const [empLocation, setEmpLocation] = useState(empProf?.location || '');
  const [empSize, setEmpSize] = useState(empProf?.companySize || '');
  const [empDesc, setEmpDesc] = useState(empProf?.description || '');

  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const loadFiles = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiRequest<{ files: StoredFileMeta[] }>('/api/files', { token });
      setFiles(res.files);
      if (!selectedCvFileId && res.files.length > 0) {
        const cv = res.files.find((f) => f.category === 'cv') || res.files[0];
        setSelectedCvFileId(cv.id);
      }
    } catch {
      // ignore
    }
  }, [token, selectedCvFileId]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  if (!user) return null;

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setVerifyBusy(true);
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/auth/verify-email', {
        method: 'POST',
        token,
        body: { code: verifyCode },
      });
      updateUserLocal(res.user);
      pushToast('success', 'Email verified successfully.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleResendCode = async () => {
    if (!token) return;
    try {
      const res = await apiRequest<{ verificationCodePreview?: string }>('/api/auth/resend-verification', {
        method: 'POST',
        token,
      });
      pushToast(
        'info',
        res.verificationCodePreview
          ? `New verification code: ${res.verificationCodePreview}`
          : 'Verification code sent.'
      );
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Could not resend code.');
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>, category: 'cv' | 'certificate') => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    try {
      const base64Data = await fileToBase64(file);
      const res = await apiRequest<{ file: StoredFileMeta }>('/api/files/upload', {
        method: 'POST',
        token,
        body: {
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64Data,
          category,
        },
      });
      setFiles((prev) => [res.file, ...prev]);
      if (category === 'cv') {
        setSelectedCvFileId(res.file.id);
      }
      pushToast('success', `Uploaded ${res.file.originalName}.`);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleRunAiCv = async () => {
    if (!token) return;
    setAiBusy(true);
    try {
      const res = await apiRequest<{ analysis: CvAnalysisResult }>('/api/ai/analyze-cv', {
        method: 'POST',
        token,
        body: {
          fileId: selectedCvFileId || undefined,
          cvText: cvText.trim() || undefined,
        },
      });
      setAiResult(res.analysis);
      pushToast('success', 'AI CV analysis complete. Review extracted details before saving.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'AI CV Analyzer failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const applyAiToForm = () => {
    if (!aiResult) return;
    if (aiResult.professionalSummary) setSummary(aiResult.professionalSummary);
    if (aiResult.skills.length) {
      const merged = Array.from(
        new Set([...skillsText.split(',').map((s) => s.trim()).filter(Boolean), ...aiResult.skills])
      );
      setSkillsText(merged.join(', '));
    }
    if (aiResult.languages.length) {
      const merged = Array.from(
        new Set([...langsText.split(',').map((s) => s.trim()).filter(Boolean), ...aiResult.languages])
      );
      setLangsText(merged.join(', '));
    }
    if (aiResult.experience.length) {
      setExperience((prev) => [
        ...prev,
        ...aiResult.experience.map((ex, i) => ({
          id: `exp-ai-${Date.now()}-${i}`,
          company: ex.company,
          title: ex.title,
          location: ex.location,
          startDate: ex.startDate,
          endDate: ex.endDate,
          current: ex.current,
          description: ex.description,
        })),
      ]);
    }
    if (aiResult.education.length) {
      setEducation((prev) => [
        ...prev,
        ...aiResult.education.map((ed, i) => ({
          id: `edu-ai-${Date.now()}-${i}`,
          institution: ed.institution,
          degree: ed.degree,
          fieldOfStudy: ed.fieldOfStudy,
          startYear: ed.startYear,
          endYear: ed.endYear,
          documentsAvailable: false,
        })),
      ]);
    }
    setAiResult(null);
    pushToast('info', 'Reviewed AI fields applied to draft. Click Save Profile to persist.');
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    try {
      const privacyRes = await apiRequest<{ user: PublicUser }>('/api/profile/privacy', {
        method: 'PUT',
        token,
        body: { fullName, privacySettings: privacy },
      });
      updateUserLocal(privacyRes.user);

      if (user.role === 'refugee') {
        const res = await apiRequest<{ profile: RefugeeProfile }>('/api/profile/refugee', {
          method: 'PUT',
          token,
          body: {
            headline,
            summary,
            location,
            industry,
            remotePreference: remotePref,
            employmentPreference: empPref,
            skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
            languages: langsText.split(',').map((s) => s.trim()).filter(Boolean),
            qualifications: qualsText.split(',').map((s) => s.trim()).filter(Boolean),
            education,
            experience,
            incompleteDocsAllowed: true,
            cvFileId: selectedCvFileId || undefined,
            certificateFileIds: files.filter((f) => f.category === 'certificate').map((f) => f.id),
          },
        });
        updateProfileLocal(res.profile);
      } else if (user.role === 'community') {
        const res = await apiRequest<{ profile: CommunityProfile }>('/api/profile/community', {
          method: 'PUT',
          token,
          body: {
            organizationName: orgName,
            organizationType: orgType,
            expertise: commExpertise.split(',').map((s) => s.trim()).filter(Boolean),
            languages: commLangs.split(',').map((s) => s.trim()).filter(Boolean),
            availability: commAvail,
            bio: commBio,
            location: commLoc,
          },
        });
        updateProfileLocal(res.profile);
      } else if (user.role === 'employer') {
        const res = await apiRequest<{ profile: EmployerProfile }>('/api/profile/employer', {
          method: 'PUT',
          token,
          body: {
            companyName,
            industry: empIndustry,
            website: empWebsite,
            location: empLocation,
            companySize: empSize,
            description: empDesc,
          },
        });
        updateProfileLocal(res.profile);
      }
      pushToast('success', 'Profile and privacy settings saved.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!token) return;
    try {
      await apiRequest('/api/auth/account', { method: 'DELETE', token });
      logout();
      replace('welcome', {}, 'Welcome');
      pushToast('info', 'Your account and private data have been deleted.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Account deletion failed.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Email Verification Banner */}
      {!user.emailVerified && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <MailCheck className="w-4 h-4" /> Verify your email address ({user.email})
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                Enter the 6-digit verification code sent when you registered.
              </p>
            </div>
            <form onSubmit={handleVerifyEmail} className="flex items-center gap-2">
              <input
                type="text"
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="6-digit code"
                className="h-10 w-32 px-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#071B49] text-xs font-mono"
              />
              <button
                type="submit"
                disabled={verifyBusy}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#071B49] text-white text-xs font-semibold cursor-pointer"
              >
                Verify
              </button>
              <button
                type="button"
                onClick={handleResendCode}
                className="min-h-[40px] px-3 rounded-xl border border-amber-300 text-xs font-semibold cursor-pointer"
              >
                Resend
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Refugee AI CV Analyzer & Document Vault */}
      {user.role === 'refugee' && (
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#071B49] dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#168BFF]" />
                AI CV Analyzer &amp; Document Vault
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Upload PDF/DOCX/TXT or paste your CV. Review extracted facts carefully—AI never fabricates credentials.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="min-h-[40px] px-3.5 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload CV
                <input type="file" accept=".pdf,.docx,.txt" onChange={(e) => handleUploadFile(e, 'cv')} className="hidden" />
              </label>
              <label className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload Certificate
                <input
                  type="file"
                  accept=".pdf,.docx,.png,.jpg,.jpeg"
                  onChange={(e) => handleUploadFile(e, 'certificate')}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {files.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
              {files.map((f) => (
                <div key={f.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#071B49] dark:text-white truncate">{f.originalName}</p>
                    <p className="text-slate-500 capitalize">
                      {f.category} · {(f.sizeBytes / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {token && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadProtectedFile(f.id, f.originalName, token).catch((err) =>
                            pushToast('error', err.message)
                          )
                        }
                        className="p-2 text-[#168BFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3">
            {files.length > 0 && (
              <select
                value={selectedCvFileId}
                onChange={(e) => setSelectedCvFileId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              >
                <option value="">Analyze pasted text below only</option>
                {files.map((f) => (
                  <option key={f.id} value={f.id}>
                    Analyze uploaded file: {f.originalName}
                  </option>
                ))}
              </select>
            )}
            <textarea
              rows={4}
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              placeholder="Or paste your CV text here to extract skills, experience, education, and tailored career guidance..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
            />
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleRunAiCv}
              className="min-h-[44px] px-5 rounded-xl bg-[#071B49] hover:bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#E8C66A]" />}
              {aiBusy ? 'Analyzing CV...' : 'Analyze CV with AI'}
            </button>
          </div>

          {aiResult && (
            <div className="p-5 rounded-2xl bg-[#168BFF]/8 border border-[#168BFF]/30 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#071B49] dark:text-white">
                    Review Extracted CV Insights
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Verify accuracy before applying these fields to your profile draft.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAiResult(null)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={applyAiToForm}
                    className="px-4 py-2 rounded-xl bg-[#123C94] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Apply to Profile Draft
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-200">
                <span className="font-bold">Summary:</span> {aiResult.professionalSummary}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200">
                <span className="font-bold">Skills:</span> {aiResult.skills.join(' · ')}
              </p>
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-bold mb-1">CV Improvement Suggestions</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    {aiResult.improvementSuggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-bold mb-1">Career Paths &amp; Skill Gaps</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    {aiResult.careerRecommendations.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                    {aiResult.skillGaps.map((g, i) => (
                      <li key={`g-${i}`}>Gap to explore: {g}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Profile & Privacy Form */}
      <form onSubmit={handleSaveAll} className="space-y-6">
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#071B49] dark:text-white">Profile Details</h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Full Name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Email</label>
              <input
                disabled
                value={user.email}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071B49]/60 text-sm text-slate-500"
              />
            </div>
          </div>

          {user.role === 'refugee' && (
            <>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Professional Headline</label>
                  <input
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g., Electrical Engineer · Solar Systems"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Current City / Region</label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Berlin, Germany"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Industry</label>
                  <input
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Work Mode Preference</label>
                  <select
                    value={remotePref}
                    onChange={(e) => setRemotePref(e.target.value as RefugeeProfile['remotePreference'])}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  >
                    <option value="flexible">Flexible</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-site</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Employment Type</label>
                  <select
                    value={empPref}
                    onChange={(e) => setEmpPref(e.target.value as RefugeeProfile['employmentPreference'])}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  >
                    <option value="full-time">Full-time</option>
                    <option value="part-time">Part-time</option>
                    <option value="contract">Contract</option>
                    <option value="internship">Internship</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Professional Summary</label>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Skills (comma-separated)</label>
                  <input
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Languages (comma-separated)</label>
                  <input
                    value={langsText}
                    onChange={(e) => setLangsText(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Qualifications (comma-separated)</label>
                  <input
                    value={qualsText}
                    onChange={(e) => setQualsText(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
              </div>

              {/* Work Experience Editor */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Work Experience</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setExperience((prev) => [
                        ...prev,
                        {
                          id: `exp-${Date.now()}`,
                          company: '',
                          title: '',
                          location: '',
                          startDate: '',
                          endDate: '',
                          current: false,
                          description: '',
                        },
                      ])
                    }
                    className="text-xs font-semibold text-[#168BFF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Experience
                  </button>
                </div>
                {experience.map((ex, idx) => (
                  <div key={ex.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      <input
                        value={ex.title}
                        onChange={(e) =>
                          setExperience((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                        }
                        placeholder="Role Title"
                        className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                      />
                      <input
                        value={ex.company}
                        onChange={(e) =>
                          setExperience((prev) => prev.map((x, i) => (i === idx ? { ...x, company: e.target.value } : x)))
                        }
                        placeholder="Employer"
                        className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                      />
                      <input
                        value={ex.startDate}
                        onChange={(e) =>
                          setExperience((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, startDate: e.target.value } : x))
                          )
                        }
                        placeholder="Dates (e.g. 2021–2024)"
                        className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                      />
                    </div>
                    <div className="flex items-start gap-2">
                      <textarea
                        rows={2}
                        value={ex.description}
                        onChange={(e) =>
                          setExperience((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x))
                          )
                        }
                        placeholder="Key responsibilities and achievements"
                        className="flex-1 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setExperience((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 text-red-500 cursor-pointer"
                        aria-label="Remove experience"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Education Editor (Supports incomplete documents) */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Education (Incomplete documents supported)</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setEducation((prev) => [
                        ...prev,
                        {
                          id: `edu-${Date.now()}`,
                          institution: '',
                          degree: '',
                          fieldOfStudy: '',
                          startYear: '',
                          endYear: '',
                          documentsAvailable: false,
                        },
                      ])
                    }
                    className="text-xs font-semibold text-[#168BFF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Education
                  </button>
                </div>
                {education.map((ed, idx) => (
                  <div key={ed.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      <input
                        value={ed.institution}
                        onChange={(e) =>
                          setEducation((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, institution: e.target.value } : x))
                          )
                        }
                        placeholder="University / Institution"
                        className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                      />
                      <input
                        value={ed.degree}
                        onChange={(e) =>
                          setEducation((prev) => prev.map((x, i) => (i === idx ? { ...x, degree: e.target.value } : x)))
                        }
                        placeholder="Degree / Certificate"
                        className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                      />
                      <input
                        value={ed.fieldOfStudy}
                        onChange={(e) =>
                          setEducation((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, fieldOfStudy: e.target.value } : x))
                          )
                        }
                        placeholder="Field of Study"
                        className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ed.documentsAvailable}
                          onChange={(e) =>
                            setEducation((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, documentsAvailable: e.target.checked } : x))
                            )
                          }
                        />
                        Original transcript / diploma available
                      </label>
                      <button
                        type="button"
                        onClick={() => setEducation((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-red-500 cursor-pointer"
                        aria-label="Remove education"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {user.role === 'community' && (
            <>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Organization / Practice Name</label>
                  <input
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Organization Type</label>
                  <input
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <input
                  value={commExpertise}
                  onChange={(e) => setCommExpertise(e.target.value)}
                  placeholder="Expertise (comma-separated)"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <input
                  value={commLangs}
                  onChange={(e) => setCommLangs(e.target.value)}
                  placeholder="Languages"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <input
                  value={commAvail}
                  onChange={(e) => setCommAvail(e.target.value)}
                  placeholder="Availability (e.g., Tue/Thu 16:00)"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <input
                value={commLoc}
                onChange={(e) => setCommLoc(e.target.value)}
                placeholder="City / Country"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <textarea
                rows={3}
                value={commBio}
                onChange={(e) => setCommBio(e.target.value)}
                placeholder="Mentor bio and coaching focus..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <p className="text-xs font-semibold text-[#168BFF]">
                Mentor Verification Status: {commProf?.mentorVerified ? 'Verified Mentor' : 'Pending Administrator Review'}
              </p>
            </>
          )}

          {user.role === 'employer' && (
            <>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Company Name</label>
                  <input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Industry</label>
                  <input
                    value={empIndustry}
                    onChange={(e) => setEmpIndustry(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <input
                  type="url"
                  value={empWebsite}
                  onChange={(e) => setEmpWebsite(e.target.value)}
                  placeholder="Website (https://...)"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <input
                  value={empLocation}
                  onChange={(e) => setEmpLocation(e.target.value)}
                  placeholder="Headquarters / Locations"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <input
                  value={empSize}
                  onChange={(e) => setEmpSize(e.target.value)}
                  placeholder="Company Size"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <textarea
                rows={3}
                value={empDesc}
                onChange={(e) => setEmpDesc(e.target.value)}
                placeholder="Company mission and inclusive hiring practices..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <p className="text-xs font-semibold text-[#168BFF]">
                Verification Status: {empProf?.verified ? 'Verified Employer' : 'Pending Administrator Verification'}
              </p>
            </>
          )}
        </div>

        {/* Privacy & Consent Controls */}
        <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#071B49] dark:text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#168BFF]" /> Privacy &amp; Consent Settings
          </h2>
          <div className="space-y-3 text-sm">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={privacy.shareProfileWithEmployers}
                onChange={(e) => setPrivacy({ ...privacy, shareProfileWithEmployers: e.target.checked })}
                className="mt-1"
              />
              <span>
                <span className="font-semibold block">Allow verified employers to discover my skills profile</span>
                <span className="text-xs text-slate-500 dark:text-slate-300">
                  Only your headline, skills, languages, and qualifications are shared—never private records.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={privacy.shareContactWithMentors}
                onChange={(e) => setPrivacy({ ...privacy, shareContactWithMentors: e.target.checked })}
                className="mt-1"
              />
              <span>
                <span className="font-semibold block">Allow verified community mentors to respond to requests</span>
                <span className="text-xs text-slate-500 dark:text-slate-300">
                  Required to schedule mentorship and career workshops.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={privacy.hideSensitiveDisplacementInfo}
                onChange={(e) => setPrivacy({ ...privacy, hideSensitiveDisplacementInfo: e.target.checked })}
                className="mt-1"
              />
              <span>
                <span className="font-semibold block">Strictly shield immigration &amp; displacement status from public listings</span>
                <span className="text-xs text-slate-500 dark:text-slate-300">
                  Recommended: employers evaluate competencies and work authorization readiness only.
                </span>
              </span>
            </label>
          </div>

          <div className="pt-3 flex items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 rounded-xl bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Profile & Settings'}
            </button>
          </div>
        </div>
      </form>

      {/* Account Deletion */}
      <div className="bg-white dark:bg-[#0A1F4D] border border-red-200 dark:border-red-900/60 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Delete Account &amp; Data
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Permanently remove your profile, private documents, and session access.
          </p>
        </div>
        {!deleteConfirm ? (
          <button
            type="button"
            onClick={() => setDeleteConfirm(true)}
            className="min-h-[40px] px-4 rounded-xl border border-red-300 text-red-600 dark:text-red-300 text-xs font-semibold cursor-pointer"
          >
            Delete Account
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDeleteConfirm(false)}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
            >
              Confirm Permanent Deletion
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
