export type UserRole = 'refugee' | 'community' | 'employer' | 'admin';

export type AccountStatus = 'active' | 'suspended';

export interface PrivacySettings {
  shareProfileWithEmployers: boolean;
  shareContactWithMentors: boolean;
  hideSensitiveDisplacementInfo: boolean;
}

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  consentGiven: boolean;
  privacySettings: PrivacySettings;
  blockedUserIds: string[];
  createdAt: string;
}

export interface StoredFileMeta {
  id: string;
  ownerId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  category: 'cv' | 'certificate' | 'document';
  extractedText?: string;
  storageName: string;
  uploadedAt: string;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startYear: string;
  endYear: string;
  documentsAvailable: boolean;
  notes?: string;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  title: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface RefugeeProfile {
  userId: string;
  headline: string;
  summary: string;
  location: string;
  remotePreference: 'remote' | 'hybrid' | 'onsite' | 'flexible';
  employmentPreference: 'full-time' | 'part-time' | 'contract' | 'internship';
  industry: string;
  skills: string[];
  languages: string[];
  qualifications: string[];
  education: EducationEntry[];
  experience: ExperienceEntry[];
  incompleteDocsAllowed: boolean;
  cvFileId?: string;
  certificateFileIds: string[];
  updatedAt: string;
}

export interface CommunityProfile {
  userId: string;
  organizationName: string;
  organizationType: string;
  isMentor: boolean;
  mentorVerified: boolean;
  verificationRequested: boolean;
  expertise: string[];
  languages: string[];
  availability: string;
  bio: string;
  location: string;
  updatedAt: string;
}

export interface EmployerProfile {
  userId: string;
  companyName: string;
  industry: string;
  website: string;
  location: string;
  companySize: string;
  description: string;
  verified: boolean;
  verificationRequested: boolean;
  verificationNotes?: string;
  updatedAt: string;
}

export type JobStatus = 'open' | 'closed' | 'flagged';

export interface Job {
  id: string;
  employerId: string;
  companyName: string;
  employerVerified: boolean;
  title: string;
  location: string;
  remoteType: 'remote' | 'hybrid' | 'onsite';
  employmentType: 'full-time' | 'part-time' | 'contract' | 'internship';
  industry: string;
  salaryRange: string;
  description: string;
  requirements: string[];
  requiredSkills: string[];
  languages: string[];
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Interview Completed'
  | 'Accepted'
  | 'Rejected'
  | 'Withdrawn';

export interface JobApplication {
  id: string;
  jobId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail?: string;
  coverLetter: string;
  cvFileId?: string;
  status: ApplicationStatus;
  interviewDate?: string;
  interviewLink?: string;
  employerNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type CredentialStatus =
  | 'Pending Review'
  | 'Needs More Info'
  | 'Recognized'
  | 'Alternative Assessment Recommended';

export interface CredentialSubmission {
  id: string;
  userId: string;
  userName: string;
  title: string;
  issuingInstitution: string;
  country: string;
  fieldOfStudy: string;
  hasOriginalDocument: boolean;
  documentFileId?: string;
  documentName?: string;
  notes: string;
  aiGuidanceNote?: string;
  officialStatus: CredentialStatus;
  reviewerFeedback?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseModule {
  id: string;
  title: string;
  durationMinutes: number;
  summary: string;
}

export interface Course {
  id: string;
  title: string;
  provider: string;
  category: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  duration: string;
  description: string;
  modules: CourseModule[];
  enrolledUserIds: string[];
  completedModulesByUser: Record<string, string[]>;
}

export interface CommunityEvent {
  id: string;
  organizerId: string;
  organizerName: string;
  title: string;
  type: 'Training' | 'Workshop' | 'Career Fair' | 'Networking';
  date: string;
  location: string;
  meetingLink?: string;
  description: string;
  attendeeIds: string[];
  createdAt: string;
}

export type MentorshipStatus = 'Pending' | 'Accepted' | 'Declined' | 'Completed';

export interface MentorshipRequest {
  id: string;
  mentorId: string;
  mentorName: string;
  menteeId: string;
  menteeName: string;
  topic: string;
  message: string;
  status: MentorshipStatus;
  scheduledAt?: string;
  meetingLink?: string;
  feedback?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  body: string;
  readAt?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'job' | 'mentorship' | 'credential' | 'message' | 'system';
  targetView?: string;
  read: boolean;
  createdAt: string;
}

export interface ComplaintReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetUserId?: string;
  targetLabel: string;
  reason: string;
  details: string;
  status: 'Open' | 'Resolved' | 'Dismissed';
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  target: string;
  timestamp: string;
}

export interface PlatformSettings {
  requireEmployerVerificationForPublicJobs: boolean;
  allowSelfRegistration: boolean;
  maintenanceNotice: string;
  credentialGuidanceIntro: string;
}

export interface CvAnalysisResult {
  professionalSummary: string;
  skills: string[];
  languages: string[];
  experience: Array<{
    title: string;
    company: string;
    location: string;
    startDate: string;
    endDate: string;
    current: boolean;
    description: string;
  }>;
  education: Array<{
    institution: string;
    degree: string;
    fieldOfStudy: string;
    startYear: string;
    endYear: string;
  }>;
  improvementSuggestions: string[];
  careerRecommendations: string[];
  skillGaps: string[];
  interviewPreparation: string[];
}

export interface JobMatchResult {
  jobId: string;
  matchPercentage: number;
  explanation: string;
  matchingSkills: string[];
  recommendedFocus: string;
}

export interface InterviewPrepResult {
  roleFocus: string;
  questions: Array<{
    question: string;
    whatInterviewersLookFor: string;
    suggestedStructure: string;
  }>;
  preparationChecklist: string[];
}
