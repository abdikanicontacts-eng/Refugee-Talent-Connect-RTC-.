import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Landmark,
  Loader2,
  Scale,
  Search,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useNavigation } from '../context/NavigationContext.tsx';
import { apiRequest, fileToBase64 } from '../lib/api.ts';
import { RTC_IMAGES, SafeImage } from '../lib/images.tsx';
import type {
  CommunityEvent,
  CommunityProfile,
  Course,
  CredentialSubmission,
  MentorshipRequest,
  StoredFileMeta,
} from '../types.ts';

type LearningSubTab = 'courses' | 'mentors' | 'credentials' | 'resources';

interface MentorItem extends CommunityProfile {
  fullName: string;
}

export const LearningAndCredentialsModule: React.FC = () => {
  const { user, token, pushToast } = useAuth();
  const { current, registerModalEscape } = useNavigation();

  const initialTab = (current.params?.tab as LearningSubTab) || 'courses';
  const [subTab, setSubTab] = useState<LearningSubTab>(initialTab);

  useEffect(() => {
    if (current.params?.tab) {
      setSubTab(current.params.tab as LearningSubTab);
    }
  }, [current.params?.tab]);

  const [courses, setCourses] = useState<Course[]>([]);
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [mentors, setMentors] = useState<MentorItem[]>([]);
  const [mentorships, setMentorships] = useState<MentorshipRequest[]>([]);
  const [credentials, setCredentials] = useState<CredentialSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [mentorSearch, setMentorSearch] = useState('');

  // Request Mentorship Modal
  const [selectedMentor, setSelectedMentor] = useState<MentorItem | null>(null);
  const [mentTopic, setMentTopic] = useState('');
  const [mentMessage, setMentMessage] = useState('');

  // Feedback Modal
  const [feedbackReq, setFeedbackReq] = useState<MentorshipRequest | null>(null);
  const [feedbackText, setFeedbackText] = useState('');

  // Credential Submission Form
  const [credFormOpen, setCredFormOpen] = useState(false);
  const [credTitle, setCredTitle] = useState('');
  const [credInstitution, setCredInstitution] = useState('');
  const [credCountry, setCredCountry] = useState('');
  const [credField, setCredField] = useState('');
  const [credHasOriginal, setCredHasOriginal] = useState(false);
  const [credNotes, setCredNotes] = useState('');
  const [credFile, setCredFile] = useState<StoredFileMeta | null>(null);
  const [aiGuidanceBusyId, setAiGuidanceBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [cRes, eRes, mRes, mrRes, crRes] = await Promise.all([
        apiRequest<{ courses: Course[] }>('/api/courses', { token }),
        apiRequest<{ events: CommunityEvent[] }>('/api/events', { token }),
        apiRequest<{ mentors: MentorItem[] }>('/api/mentors', { token }),
        apiRequest<{ mentorships: MentorshipRequest[] }>('/api/mentorships', { token }),
        apiRequest<{ credentials: CredentialSubmission[] }>('/api/credentials', { token }),
      ]);
      setCourses(cRes.courses);
      setEvents(eRes.events);
      setMentors(mRes.mentors);
      setMentorships(mrRes.mentorships);
      setCredentials(crRes.credentials);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to load learning resources.');
    } finally {
      setLoading(false);
    }
  }, [token, pushToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (selectedMentor || feedbackReq || credFormOpen) {
      registerModalEscape(() => {
        setSelectedMentor(null);
        setFeedbackReq(null);
        setCredFormOpen(false);
      });
    } else {
      registerModalEscape(null);
    }
    return () => registerModalEscape(null);
  }, [selectedMentor, feedbackReq, credFormOpen, registerModalEscape]);

  const handleEnroll = async (courseId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/api/courses/${courseId}/enroll`, { method: 'POST', token });
      pushToast('success', 'Enrolled in course.');
      await loadAll();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Enrollment failed.');
    }
  };

  const handleToggleModule = async (courseId: string, moduleId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/api/courses/${courseId}/modules/${moduleId}/toggle`, { method: 'POST', token });
      await loadAll();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Could not update progress.');
    }
  };

  const handleRsvp = async (eventId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/api/events/${eventId}/rsvp`, { method: 'POST', token });
      pushToast('info', 'Event RSVP updated.');
      await loadAll();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Could not update RSVP.');
    }
  };

  const handleRequestMentorship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedMentor) return;
    try {
      await apiRequest('/api/mentorships', {
        method: 'POST',
        token,
        body: { mentorId: selectedMentor.userId, topic: mentTopic, message: mentMessage },
      });
      pushToast('success', `Mentorship request sent to ${selectedMentor.fullName}.`);
      setSelectedMentor(null);
      setMentTopic('');
      setMentMessage('');
      await loadAll();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Request failed.');
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !feedbackReq) return;
    try {
      await apiRequest(`/api/mentorships/${feedbackReq.id}`, {
        method: 'PUT',
        token,
        body: { status: 'Completed', feedback: feedbackText },
      });
      pushToast('success', 'Session feedback submitted.');
      setFeedbackReq(null);
      setFeedbackText('');
      await loadAll();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to submit feedback.');
    }
  };

  const handleUploadCredentialDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
          category: 'certificate',
        },
      });
      setCredFile(res.file);
      setCredHasOriginal(true);
      pushToast('success', `Uploaded ${res.file.originalName}`);
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleSubmitCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      await apiRequest('/api/credentials', {
        method: 'POST',
        token,
        body: {
          title: credTitle,
          issuingInstitution: credInstitution,
          country: credCountry,
          fieldOfStudy: credField,
          hasOriginalDocument: credHasOriginal,
          documentFileId: credFile?.id,
          documentName: credFile?.originalName,
          notes: credNotes,
        },
      });
      pushToast('success', 'Qualification submitted to Credential Recognition Center.');
      setCredFormOpen(false);
      setCredTitle('');
      setCredInstitution('');
      setCredCountry('');
      setCredField('');
      setCredNotes('');
      setCredFile(null);
      await loadAll();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  const handleAiGuidance = async (credId: string) => {
    if (!token) return;
    setAiGuidanceBusyId(credId);
    try {
      await apiRequest(`/api/credentials/${credId}/ai-guidance`, { method: 'POST', token });
      pushToast('success', 'Informational AI guidance generated.');
      await loadAll();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'AI guidance failed.');
    } finally {
      setAiGuidanceBusyId(null);
    }
  };

  const filteredMentors = mentors.filter((m) => {
    const q = mentorSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.fullName.toLowerCase().includes(q) ||
      m.organizationName.toLowerCase().includes(q) ||
      m.expertise.some((e) => e.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Banner with Professional Background Image */}
      <div className="relative overflow-hidden rounded-2xl bg-[#071B49] text-white border border-slate-800">
        <div className="absolute inset-0">
          <SafeImage
            src={RTC_IMAGES.digitalLearning}
            alt="Learner studying technical coursework in modern library"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071B49]/95 via-[#071B49]/85 to-[#071B49]/65" />
        </div>
        <div className="relative p-6 sm:p-8 max-w-2xl">
          <p className="text-xs font-semibold text-[#8DEBFF]">Skills, Credentials &amp; Support</p>
          <h2 className="text-2xl font-bold mt-1">Learning &amp; Credential Recognition Center</h2>
          <p className="text-sm text-slate-200 mt-2">
            Advance your qualifications, connect with verified career mentors, and access clear credential, legal, and financial pathways.
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-xl w-fit">
        {[
          { id: 'courses' as const, label: 'Courses & Training' },
          { id: 'mentors' as const, label: 'Mentorship' },
          { id: 'credentials' as const, label: 'Credential Center' },
          { id: 'resources' as const, label: 'Legal & Financial' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              subTab === t.id
                ? 'bg-[#123C94] text-white dark:bg-[#168BFF]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-10 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#168BFF]" />
        </div>
      ) : (
        <>
          {/* COURSES & COMMUNITY TRAINING */}
          {subTab === 'courses' && (
            <div className="space-y-8">
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                {courses.map((c) => {
                  const enrolled = user ? c.enrolledUserIds.includes(user.id) : false;
                  const completed = user ? c.completedModulesByUser[user.id] || [] : [];
                  const pct = c.modules.length ? Math.round((completed.length / c.modules.length) * 100) : 0;

                  return (
                    <div
                      key={c.id}
                      className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#168BFF]">
                          {c.category} · {c.level} · {c.duration}
                        </p>
                        <h3 className="text-base font-bold text-[#071B49] dark:text-white mt-1">{c.title}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{c.provider}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-2.5">{c.description}</p>

                        <div className="mt-4 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                          {c.modules.map((m) => {
                            const done = completed.includes(m.id);
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => handleToggleModule(c.id, m.id)}
                                className="w-full text-left flex items-start gap-2.5 text-xs py-1 hover:text-[#168BFF] cursor-pointer"
                              >
                                <CheckCircle2
                                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                                    done ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'
                                  }`}
                                />
                                <span>
                                  <span className={done ? 'line-through text-slate-400' : 'font-medium'}>
                                    {m.title}
                                  </span>{' '}
                                  <span className="text-slate-400">({m.durationMinutes}m)</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                        {enrolled ? (
                          <div>
                            <div className="flex justify-between text-xs font-semibold mb-1.5">
                              <span>Progress</span>
                              <span className="tabular-nums">{pct}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 dark:bg-[#071B49] overflow-hidden">
                              <div className="h-full bg-[#168BFF] transition-all" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleEnroll(c.id)}
                            className="w-full min-h-[40px] rounded-xl bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                          >
                            Enroll in Course
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <h3 className="text-lg font-bold text-[#071B49] dark:text-white mb-4">
                  Upcoming Training &amp; Community Events
                </h3>
                <div className="grid md:grid-cols-2 gap-4">
                  {events.map((evt) => {
                    const going = user ? evt.attendeeIds.includes(user.id) : false;
                    return (
                      <div
                        key={evt.id}
                        className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#168BFF]">
                            {evt.type} · {evt.organizerName}
                          </p>
                          <h4 className="text-base font-bold text-[#071B49] dark:text-white mt-1">{evt.title}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-300 mt-1 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" />
                            {new Date(evt.date).toLocaleString()} · {evt.location}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2.5">{evt.description}</p>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                          <span className="text-xs text-slate-500 tabular-nums">
                            {evt.attendeeIds.length} registered
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRsvp(evt.id)}
                            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
                              going
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-[#123C94] dark:bg-[#168BFF] text-white'
                            }`}
                          >
                            {going ? 'Registered (Cancel)' : 'RSVP Now'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* MENTORSHIP */}
          {subTab === 'mentors' && (
            <div className="space-y-6">
              {mentorships.length > 0 && (
                <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#071B49] dark:text-white">Your Mentorship Sessions</h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {mentorships.map((m) => (
                      <div key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#168BFF]">
                            {m.mentorName} · {m.status}
                          </p>
                          <p className="text-sm font-bold text-[#071B49] dark:text-white">{m.topic}</p>
                          {m.scheduledAt && (
                            <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                              Scheduled: {new Date(m.scheduledAt).toLocaleString()}
                              {m.meetingLink && (
                                <a
                                  href={m.meetingLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="ml-2 text-[#168BFF] underline inline-flex items-center gap-0.5"
                                >
                                  Meeting Link <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </p>
                          )}
                          {m.feedback && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Feedback: {m.feedback}</p>
                          )}
                        </div>
                        {m.status === 'Accepted' && (
                          <button
                            type="button"
                            onClick={() => setFeedbackReq(m)}
                            className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            Complete &amp; Give Feedback
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={mentorSearch}
                  onChange={(e) => setMentorSearch(e.target.value)}
                  placeholder="Search mentors by expertise, organization, or name..."
                  className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0A1F4D] text-sm"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {filteredMentors.map((mentor) => (
                  <div
                    key={mentor.userId}
                    className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#168BFF]">
                        {mentor.organizationName} {mentor.mentorVerified ? '· Verified Mentor' : ''}
                      </p>
                      <h3 className="text-base font-bold text-[#071B49] dark:text-white mt-0.5">{mentor.fullName}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                        {mentor.location} · {mentor.availability}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-3">{mentor.bio}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5">
                        Expertise: {mentor.expertise.join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedMentor(mentor)}
                      className="min-h-[44px] px-4 rounded-xl bg-[#123C94] hover:bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      Request Mentorship
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CREDENTIAL RECOGNITION CENTER */}
          {subTab === 'credentials' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#071B49] dark:text-white flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#E8C66A]" />
                    Credential Recognition Center
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
                    Submit academic degrees or professional licenses—even if original paper documents are unavailable. AI Guidance provides informational recognition pathways only; official verification status is set by accredited human reviewers.
                  </p>
                </div>
                {user?.role === 'refugee' && (
                  <button
                    type="button"
                    onClick={() => setCredFormOpen(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Submit Qualification
                  </button>
                )}
              </div>

              {credentials.length === 0 ? (
                <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
                  <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold">No credential submissions yet</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                    Submit your degree, diploma, or trade certificate to start assessment guidance.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {credentials.map((cred) => (
                    <div
                      key={cred.id}
                      className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#168BFF]">
                            Official Review Status: {cred.officialStatus}
                          </p>
                          <h4 className="text-base font-bold text-[#071B49] dark:text-white mt-0.5">{cred.title}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-300">
                            {cred.issuingInstitution} · {cred.country || 'International'} ·{' '}
                            {cred.hasOriginalDocument ? 'Document attached' : 'Alternative assessment pathway'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={aiGuidanceBusyId === cred.id}
                          onClick={() => handleAiGuidance(cred.id)}
                          className="min-h-[40px] px-3.5 rounded-xl border border-[#168BFF]/40 text-[#123C94] dark:text-[#8DEBFF] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          {aiGuidanceBusyId === cred.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          {cred.aiGuidanceNote ? 'Refresh AI Guidance' : 'Get AI Guidance'}
                        </button>
                      </div>

                      {cred.notes && <p className="text-xs text-slate-600 dark:text-slate-300">{cred.notes}</p>}

                      {cred.aiGuidanceNote && (
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#071B49] border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line">
                          {cred.aiGuidanceNote}
                        </div>
                      )}

                      {cred.reviewerFeedback && (
                        <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                          <span className="font-bold">Official Reviewer Feedback ({cred.reviewedBy || 'Reviewer'}):</span>{' '}
                          {cred.reviewerFeedback}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* LEGAL & FINANCIAL RESOURCES */}
          {subTab === 'resources' && (
            <div className="grid md:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
                <div className="flex items-center gap-2 text-[#123C94] dark:text-[#8DEBFF]">
                  <Scale className="w-5 h-5" />
                  <h3 className="text-base font-bold text-[#071B49] dark:text-white">
                    Legal &amp; Right-to-Work Guidance
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Understand employment authorization documentation, labor protections, and non-discriminatory hiring standards.
                </p>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-200 list-disc pl-5">
                  <li>Employers cannot require sensitive asylum narratives during technical screening.</li>
                  <li>UNESCO Qualifications Passport provides standardized academic recognition where physical diplomas are missing.</li>
                  <li>ENIC-NARIC centers evaluate higher-education equivalency across 50+ signatory countries.</li>
                </ul>
              </div>

              <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
                <div className="flex items-center gap-2 text-[#123C94] dark:text-[#8DEBFF]">
                  <Landmark className="w-5 h-5" />
                  <h3 className="text-base font-bold text-[#071B49] dark:text-white">
                    Financial &amp; Relocation Support
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Practical resources for credential translation grants, basic bank account access, and workplace onboarding stipends.
                </p>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-200 list-disc pl-5">
                  <li>Municipal employment agencies often reimburse certified diploma translations and licensing exam fees.</li>
                  <li>EU Payment Accounts Directive guarantees access to a Basic Payment Account for legal residents.</li>
                  <li>Community NGOs offer zero-interest microloans for professional tools and certification renewals.</li>
                </ul>
              </div>
            </div>
          )}
        </>
      )}

      {/* Request Mentorship Modal */}
      {selectedMentor && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">Request Mentorship · {selectedMentor.fullName}</h3>
              <button type="button" onClick={() => setSelectedMentor(null)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRequestMentorship} className="space-y-4">
              <input
                required
                value={mentTopic}
                onChange={(e) => setMentTopic(e.target.value)}
                placeholder="Focus topic (e.g., Technical Interview Practice)"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <textarea
                rows={4}
                value={mentMessage}
                onChange={(e) => setMentMessage(e.target.value)}
                placeholder="Share your goals and preferred times..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSelectedMentor(null)} className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-sm font-semibold cursor-pointer">
                  Send Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Session Feedback Modal */}
      {feedbackReq && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">Session Feedback</h3>
              <button type="button" onClick={() => setFeedbackReq(null)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitFeedback} className="space-y-4">
              <textarea
                required
                rows={4}
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Share how this mentorship session helped your career goals..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-sm font-semibold cursor-pointer">
                Submit Feedback
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Submit Credential Modal */}
      {credFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">Submit Qualification for Recognition</h3>
              <button type="button" onClick={() => setCredFormOpen(false)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitCredential} className="space-y-3.5">
              <input
                required
                value={credTitle}
                onChange={(e) => setCredTitle(e.target.value)}
                placeholder="Qualification Title (e.g., B.Sc. Nursing, Electrical License)"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <input
                required
                value={credInstitution}
                onChange={(e) => setCredInstitution(e.target.value)}
                placeholder="Issuing Institution / University"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={credCountry}
                  onChange={(e) => setCredCountry(e.target.value)}
                  placeholder="Country of Issue"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
                <input
                  value={credField}
                  onChange={(e) => setCredField(e.target.value)}
                  placeholder="Field of Study"
                  className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={credHasOriginal}
                  onChange={(e) => setCredHasOriginal(e.target.checked)}
                />
                I have original or scanned certificate copies available
              </label>
              <div>
                <label className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-[#071B49]">
                  <Upload className="w-4 h-4" />
                  {credFile ? credFile.originalName : 'Upload Certificate / Transcript (Optional)'}
                  <input type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" onChange={handleUploadCredentialDoc} className="hidden" />
                </label>
              </div>
              <textarea
                rows={3}
                value={credNotes}
                onChange={(e) => setCredNotes(e.target.value)}
                placeholder="Additional context (e.g. missing sealed transcript, seeking competency bridging)..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCredFormOpen(false)} className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-sm font-semibold cursor-pointer">
                  Submit Credential
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
