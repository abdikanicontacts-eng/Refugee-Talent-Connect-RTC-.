import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type {
  CommunityEvent,
  CommunityProfile,
  ComplaintReport,
  Course,
  CredentialSubmission,
  EmployerProfile,
  Job,
  JobApplication,
  MentorshipRequest,
  Message,
  NotificationItem,
  PlatformSettings,
  PublicUser,
  RefugeeProfile,
  SecurityLog,
  StoredFileMeta,
  UserRole,
} from '../src/types.ts';

export interface StoredUserRecord extends PublicUser {
  passwordHash: string;
  passwordSalt: string;
  verificationCode?: string;
  resetCode?: string;
  resetCodeExpiresAt?: number;
}

export interface SavedJobRecord {
  userId: string;
  jobId: string;
  createdAt: string;
}

export interface RtcDatabase {
  users: StoredUserRecord[];
  refugeeProfiles: RefugeeProfile[];
  communityProfiles: CommunityProfile[];
  employerProfiles: EmployerProfile[];
  jobs: Job[];
  applications: JobApplication[];
  savedJobs: SavedJobRecord[];
  credentials: CredentialSubmission[];
  courses: Course[];
  events: CommunityEvent[];
  mentorships: MentorshipRequest[];
  messages: Message[];
  notifications: NotificationItem[];
  complaints: ComplaintReport[];
  securityLogs: SecurityLog[];
  files: StoredFileMeta[];
  settings: PlatformSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'rtc-store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(storedHash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

export function toPublicUser(user: StoredUserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    consentGiven: user.consentGiven,
    privacySettings: user.privacySettings,
    blockedUserIds: user.blockedUserIds,
    createdAt: user.createdAt,
  };
}

function createSeedDatabase(): RtcDatabase {
  const now = new Date().toISOString();
  const demoPass = 'TalentConnect2026!';

  const refugeePass = hashPassword(demoPass);
  const mentorPass = hashPassword(demoPass);
  const employerPass = hashPassword(demoPass);
  const pendingEmployerPass = hashPassword(demoPass);

  const refugeeId = 'usr-refugee-1';
  const mentorId = 'usr-community-1';
  const mentor2Id = 'usr-community-2';
  const employerId = 'usr-employer-1';
  const pendingEmployerId = 'usr-employer-2';

  return {
    users: [
      {
        id: refugeeId,
        email: 'amina.hassan@rtc-demo.org',
        fullName: 'Amina Hassan',
        role: 'refugee',
        status: 'active',
        emailVerified: true,
        consentGiven: true,
        privacySettings: {
          shareProfileWithEmployers: true,
          shareContactWithMentors: true,
          hideSensitiveDisplacementInfo: true,
        },
        blockedUserIds: [],
        createdAt: now,
        passwordHash: refugeePass.hash,
        passwordSalt: refugeePass.salt,
      },
      {
        id: mentorId,
        email: 'david.okafor@rtc-demo.org',
        fullName: 'David Okafor',
        role: 'community',
        status: 'active',
        emailVerified: true,
        consentGiven: true,
        privacySettings: {
          shareProfileWithEmployers: false,
          shareContactWithMentors: true,
          hideSensitiveDisplacementInfo: true,
        },
        blockedUserIds: [],
        createdAt: now,
        passwordHash: mentorPass.hash,
        passwordSalt: mentorPass.salt,
      },
      {
        id: mentor2Id,
        email: 'elena.morales@rtc-demo.org',
        fullName: 'Dr. Elena Morales',
        role: 'community',
        status: 'active',
        emailVerified: true,
        consentGiven: true,
        privacySettings: {
          shareProfileWithEmployers: false,
          shareContactWithMentors: true,
          hideSensitiveDisplacementInfo: true,
        },
        blockedUserIds: [],
        createdAt: now,
        passwordHash: mentorPass.hash,
        passwordSalt: mentorPass.salt,
      },
      {
        id: employerId,
        email: 'hiring@nordictech.example',
        fullName: 'Sofia Lindqvist',
        role: 'employer',
        status: 'active',
        emailVerified: true,
        consentGiven: true,
        privacySettings: {
          shareProfileWithEmployers: false,
          shareContactWithMentors: false,
          hideSensitiveDisplacementInfo: true,
        },
        blockedUserIds: [],
        createdAt: now,
        passwordHash: employerPass.hash,
        passwordSalt: employerPass.salt,
      },
      {
        id: pendingEmployerId,
        email: 'talent@civitasbuild.example',
        fullName: 'Marcus Weber',
        role: 'employer',
        status: 'active',
        emailVerified: true,
        consentGiven: true,
        privacySettings: {
          shareProfileWithEmployers: false,
          shareContactWithMentors: false,
          hideSensitiveDisplacementInfo: true,
        },
        blockedUserIds: [],
        createdAt: now,
        passwordHash: pendingEmployerPass.hash,
        passwordSalt: pendingEmployerPass.salt,
      },
    ],
    refugeeProfiles: [
      {
        userId: refugeeId,
        headline: 'Full-Stack Software Engineer & Cloud Systems Specialist',
        summary:
          '5+ years designing resilient web applications, REST APIs, and accessible healthcare portals. Experienced in cross-cultural engineering teams and agile delivery.',
        location: 'Berlin, Germany',
        remotePreference: 'hybrid',
        employmentPreference: 'full-time',
        industry: 'Software & Technology',
        skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST APIs', 'Docker'],
        languages: ['Arabic (Native)', 'English (C1)', 'German (B1)'],
        qualifications: ['B.Sc. Computer Engineering', 'AWS Cloud Practitioner'],
        education: [
          {
            id: 'edu-1',
            institution: 'Damascus University',
            degree: 'Bachelor of Science',
            fieldOfStudy: 'Computer Engineering',
            startYear: '2015',
            endYear: '2019',
            documentsAvailable: false,
            notes: 'Original transcript currently unavailable; available for alternative competency assessment.',
          },
        ],
        experience: [
          {
            id: 'exp-1',
            company: 'MedBridge Digital',
            title: 'Software Engineer',
            location: 'Remote',
            startDate: '2021-03',
            endDate: '2024-08',
            current: false,
            description:
              'Built patient intake portals and TypeScript microservices serving 45,000+ monthly active users.',
          },
        ],
        incompleteDocsAllowed: true,
        certificateFileIds: [],
        updatedAt: now,
      },
    ],
    communityProfiles: [
      {
        userId: mentorId,
        organizationName: 'Horizon Talent Foundation',
        organizationType: 'Career & Skills NGO',
        isMentor: true,
        mentorVerified: true,
        verificationRequested: false,
        expertise: ['Software Engineering', 'Technical Interviews', 'CV Preparation', 'European Tech Hiring'],
        languages: ['English', 'French'],
        availability: 'Tue & Thu · 16:00–19:00 CET',
        bio: 'Senior Engineering Manager mentoring displaced software engineers on portfolio positioning and system design interviews.',
        location: 'Amsterdam, Netherlands',
        updatedAt: now,
      },
      {
        userId: mentor2Id,
        organizationName: 'Global Credential Bridge',
        organizationType: 'Educational & Credential Advisory',
        isMentor: true,
        mentorVerified: true,
        verificationRequested: false,
        expertise: ['Credential Recognition', 'Healthcare Licensing', 'Engineering Equivalency', 'University Admissions'],
        languages: ['English', 'Spanish', 'German'],
        availability: 'Mon & Wed · 14:00–17:00 CET',
        bio: 'Specialist in ENIC-NARIC equivalency workflows and UNESCO Qualifications Passport documentation.',
        location: 'Zurich, Switzerland',
        updatedAt: now,
      },
    ],
    employerProfiles: [
      {
        userId: employerId,
        companyName: 'NordicTech Solutions',
        industry: 'Software & Technology',
        website: 'https://nordictech.example',
        location: 'Stockholm / Remote Europe',
        companySize: '200–500 employees',
        description:
          'Inclusive enterprise software company committed to skills-first hiring and structured onboarding for international talent.',
        verified: true,
        verificationRequested: false,
        verificationNotes: 'Verified corporate registration and inclusive hiring charter.',
        updatedAt: now,
      },
      {
        userId: pendingEmployerId,
        companyName: 'Civitas Infrastructure Group',
        industry: 'Engineering & Construction',
        website: 'https://civitasbuild.example',
        location: 'Munich, Germany',
        companySize: '50–200 employees',
        description: 'Sustainable urban civil engineering consultancy.',
        verified: false,
        verificationRequested: true,
        verificationNotes: 'Awaiting administrator verification before public job publishing.',
        updatedAt: now,
      },
    ],
    jobs: [
      {
        id: 'job-1',
        employerId,
        companyName: 'NordicTech Solutions',
        employerVerified: true,
        title: 'Full-Stack TypeScript Engineer',
        location: 'Remote (EU Timezones)',
        remoteType: 'remote',
        employmentType: 'full-time',
        industry: 'Software & Technology',
        salaryRange: '€58,000 – €72,000 / year',
        description:
          'Join our core product platform team building accessible civic and enterprise portals. We evaluate candidates on practical engineering skills and welcome diverse pathways.',
        requirements: [
          '3+ years experience with TypeScript and React or Node.js',
          'Experience designing REST APIs and relational data models',
          'Strong collaborative communication in English',
        ],
        requiredSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST APIs'],
        languages: ['English'],
        status: 'open',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'job-2',
        employerId,
        companyName: 'NordicTech Solutions',
        employerVerified: true,
        title: 'Cloud Infrastructure & DevOps Specialist',
        location: 'Stockholm / Hybrid',
        remoteType: 'hybrid',
        employmentType: 'full-time',
        industry: 'Software & Technology',
        salaryRange: '€62,000 – €78,000 / year',
        description:
          'Automate CI/CD pipelines, manage containerized workloads, and strengthen security posture across our cloud platforms.',
        requirements: [
          'Hands-on experience with Docker, Kubernetes, or Terraform',
          'Linux administration and observability tooling',
        ],
        requiredSkills: ['Docker', 'Linux', 'CI/CD', 'Cloud Security', 'AWS'],
        languages: ['English'],
        status: 'open',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'job-3',
        employerId,
        companyName: 'NordicTech Solutions',
        employerVerified: true,
        title: 'Multilingual Customer Operations Analyst',
        location: 'Berlin, Germany',
        remoteType: 'hybrid',
        employmentType: 'full-time',
        industry: 'Operations & Support',
        salaryRange: '€42,000 – €50,000 / year',
        description:
          'Support enterprise clients across EMEA with onboarding, workflow troubleshooting, and documentation in Arabic, English, or German.',
        requirements: [
          'Fluent Arabic and professional English',
          'Analytical problem-solving and customer empathy',
        ],
        requiredSkills: ['Customer Operations', 'Technical Writing', 'SQL Basics', 'CRM'],
        languages: ['Arabic', 'English', 'German'],
        status: 'open',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'job-4',
        employerId,
        companyName: 'NordicTech Solutions',
        employerVerified: true,
        title: 'Frontend Accessibility Engineer (Contract)',
        location: 'Remote',
        remoteType: 'remote',
        employmentType: 'contract',
        industry: 'Software & Technology',
        salaryRange: '€55 / hour',
        description:
          'Audit and elevate WCAG AA compliance across mobile-first web applications.',
        requirements: ['React, Semantic HTML, ARIA, Tailwind CSS'],
        requiredSkills: ['React', 'TypeScript', 'WCAG Accessibility', 'CSS'],
        languages: ['English'],
        status: 'open',
        createdAt: now,
        updatedAt: now,
      },
    ],
    applications: [
      {
        id: 'app-1',
        jobId: 'job-1',
        candidateId: refugeeId,
        candidateName: 'Amina Hassan',
        candidateEmail: 'amina.hassan@rtc-demo.org',
        coverLetter:
          'I have 5 years of experience building TypeScript and React applications including patient intake platforms. I would love to bring my full-stack background to NordicTech.',
        status: 'Shortlisted',
        createdAt: now,
        updatedAt: now,
      },
    ],
    savedJobs: [{ userId: refugeeId, jobId: 'job-2', createdAt: now }],
    credentials: [
      {
        id: 'cred-1',
        userId: refugeeId,
        userName: 'Amina Hassan',
        title: 'B.Sc. in Computer Engineering',
        issuingInstitution: 'Damascus University',
        country: 'Syria',
        fieldOfStudy: 'Computer Engineering',
        hasOriginalDocument: false,
        notes: 'Original sealed diploma left behind during relocation; seeking alternative recognition pathway.',
        aiGuidanceNote:
          'Informational AI Guidance (Not an official credential verification decision): Consider applying for the UNESCO Qualifications Passport (UQP) and contacting German ZAB (Central Office for Foreign Education) for a Statement of Comparability via structured interview assessment.',
        officialStatus: 'Pending Review',
        createdAt: now,
        updatedAt: now,
      },
    ],
    courses: [
      {
        id: 'course-1',
        title: 'European Workplace Readiness & CV Standards',
        provider: 'Horizon Talent Foundation',
        category: 'Career Readiness',
        level: 'Beginner',
        duration: '3 hours',
        description:
          'Translate international qualifications into clear competency-focused CVs and prepare for structured behavioral interviews.',
        modules: [
          { id: 'm1', title: 'Competency-Based CV Formatting', durationMinutes: 45, summary: 'Highlight measurable impact even with career gaps.' },
          { id: 'm2', title: 'Explaining Non-Linear Career Paths', durationMinutes: 45, summary: 'Confident framing of relocation and upskilling.' },
          { id: 'm3', title: 'Mock Interview Frameworks (STAR)', durationMinutes: 90, summary: 'Practice answering technical and behavioral prompts.' },
        ],
        enrolledUserIds: [refugeeId],
        completedModulesByUser: { [refugeeId]: ['m1'] },
      },
      {
        id: 'course-2',
        title: 'Credential Equivalency & Licensing Navigator',
        provider: 'Global Credential Bridge',
        category: 'Credential Recognition',
        level: 'Beginner',
        duration: '2.5 hours',
        description:
          'Step-by-step roadmap for ENIC-NARIC assessments, UNESCO Qualifications Passport, and regulated profession bridging.',
        modules: [
          { id: 'c2-m1', title: 'Document Alternatives & Sworn Statements', durationMinutes: 50, summary: 'How recognition bodies evaluate incomplete documentation.' },
          { id: 'c2-m2', title: 'Bridging Exams & Portfolio Assessments', durationMinutes: 50, summary: 'Demonstrating practical skills when transcripts are absent.' },
          { id: 'c2-m3', title: 'Funding & Fee Waiver Grants', durationMinutes: 50, summary: 'Applying for municipal translation and assessment grants.' },
        ],
        enrolledUserIds: [],
        completedModulesByUser: {},
      },
      {
        id: 'course-3',
        title: 'Cloud Architecture & Modern TypeScript',
        provider: 'NordicTech Open Academy',
        category: 'Technical Skills',
        level: 'Intermediate',
        duration: '6 hours',
        description:
          'Hands-on engineering labs covering TypeScript API design, automated testing, and containerized deployments.',
        modules: [
          { id: 'c3-m1', title: 'Type-Safe API Contracts', durationMinutes: 120, summary: 'Schema validation and error resilience.' },
          { id: 'c3-m2', title: 'Containerizing Services with Docker', durationMinutes: 120, summary: 'Production multi-stage builds.' },
          { id: 'c3-m3', title: 'Technical System Design Case Study', durationMinutes: 120, summary: 'End-to-end architecture walkthrough.' },
        ],
        enrolledUserIds: [],
        completedModulesByUser: {},
      },
    ],
    events: [
      {
        id: 'evt-1',
        organizerId: mentorId,
        organizerName: 'Horizon Talent Foundation',
        title: 'Tech CV & Portfolio Clinic (Live Workshop)',
        type: 'Workshop',
        date: '2026-12-05T16:00:00Z',
        location: 'Online · Video Session',
        meetingLink: 'https://meet.example.org/rtc-cv-clinic',
        description:
          'Interactive small-group feedback session with engineering hiring managers reviewing candidate portfolios.',
        attendeeIds: [refugeeId],
        createdAt: now,
      },
      {
        id: 'evt-2',
        organizerId: mentor2Id,
        organizerName: 'Global Credential Bridge',
        title: 'Credential Recognition Q&A for Engineers & Healthcare Staff',
        type: 'Training',
        date: '2026-12-10T14:00:00Z',
        location: 'Online · Video Session',
        meetingLink: 'https://meet.example.org/rtc-credentials',
        description:
          'Guidance on alternative assessment pathways when academic diplomas cannot be retrieved.',
        attendeeIds: [],
        createdAt: now,
      },
    ],
    mentorships: [
      {
        id: 'ment-1',
        mentorId,
        mentorName: 'David Okafor',
        menteeId: refugeeId,
        menteeName: 'Amina Hassan',
        topic: 'System Design Interview Practice',
        message: 'Looking for guidance on European senior engineer technical interview expectations.',
        status: 'Accepted',
        scheduledAt: '2026-12-03T16:30:00Z',
        meetingLink: 'https://meet.example.org/david-amina-session',
        createdAt: now,
        updatedAt: now,
      },
    ],
    messages: [
      {
        id: 'msg-1',
        conversationId: [mentorId, refugeeId].sort().join('__'),
        senderId: mentorId,
        senderName: 'David Okafor',
        recipientId: refugeeId,
        recipientName: 'Amina Hassan',
        body: 'Hi Amina, I reviewed your profile and confirmed our mentorship session for Thursday. Bring any architecture notes you would like to walk through.',
        createdAt: now,
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        userId: refugeeId,
        title: 'Application Shortlisted',
        body: 'NordicTech Solutions shortlisted your application for Full-Stack TypeScript Engineer.',
        category: 'job',
        targetView: 'jobs',
        read: false,
        createdAt: now,
      },
      {
        id: 'notif-2',
        userId: refugeeId,
        title: 'Mentorship Session Confirmed',
        body: 'David Okafor accepted your mentorship request for System Design Interview Practice.',
        category: 'mentorship',
        targetView: 'learning',
        read: false,
        createdAt: now,
      },
    ],
    complaints: [],
    securityLogs: [
      {
        id: 'log-1',
        actorId: 'system',
        actorEmail: 'system@rtc.local',
        action: 'PLATFORM_INITIALIZED',
        target: 'Refugee Talent Connect Core Store',
        timestamp: now,
      },
    ],
    files: [],
    settings: {
      requireEmployerVerificationForPublicJobs: true,
      allowSelfRegistration: true,
      maintenanceNotice: '',
      credentialGuidanceIntro:
        'AI Credential Guidance provides informational pathways only. Official qualification recognition is issued solely by accredited national evaluators or verified platform reviewers.',
    },
  };
}

let dbCache: RtcDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export async function getDb(): Promise<RtcDatabase> {
  if (dbCache) return dbCache;
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf-8');
    dbCache = JSON.parse(raw) as RtcDatabase;
    return dbCache;
  } catch {
    dbCache = createSeedDatabase();
    await saveDb(dbCache);
    return dbCache;
  }
}

export async function saveDb(db: RtcDatabase): Promise<void> {
  dbCache = db;
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
    await fs.rename(tmpPath, STORE_PATH);
  });
  await writeQueue;
}

export function addSecurityLog(db: RtcDatabase, actorId: string, actorEmail: string, action: string, target: string) {
  db.securityLogs.unshift({
    id: `log-${crypto.randomUUID()}`,
    actorId,
    actorEmail,
    action,
    target,
    timestamp: new Date().toISOString(),
  });
  if (db.securityLogs.length > 250) {
    db.securityLogs = db.securityLogs.slice(0, 250);
  }
}

export function addNotification(
  db: RtcDatabase,
  userId: string,
  title: string,
  body: string,
  category: NotificationItem['category'],
  targetView?: string
) {
  db.notifications.unshift({
    id: `notif-${crypto.randomUUID()}`,
    userId,
    title,
    body,
    category,
    targetView,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

export function sanitizeRoleForRegistration(requestedRole: string): UserRole | null {
  if (requestedRole === 'refugee' || requestedRole === 'community' || requestedRole === 'employer') {
    return requestedRole;
  }
  return null;
}
