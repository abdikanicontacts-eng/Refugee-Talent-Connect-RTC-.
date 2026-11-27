import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs/promises';
import mammoth from 'mammoth';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  analyzeCvWithGemini,
  getCredentialGuidanceWithGemini,
  getInterviewPrepWithGemini,
  matchJobsWithGemini,
} from './server/gemini.ts';
import {
  addNotification,
  addSecurityLog,
  getDb,
  hashPassword,
  sanitizeRoleForRegistration,
  saveDb,
  toPublicUser,
  UPLOADS_DIR,
  verifyPassword,
} from './server/store.ts';
import type { ApplicationStatus, CredentialStatus, PublicUser, UserRole } from './src/types.ts';

dotenv.config();

const PORT = 3000;
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface TokenPayload {
  sub: string;
  role: UserRole;
  exp: number;
}

interface AuthRequest extends Request {
  authUser?: PublicUser;
}

function signToken(userId: string, role: UserRole): string {
  const payload: TokenPayload = {
    sub: userId,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.sub || !parsed.role || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function isValidHttpUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
  const db = await getDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    return res.status(401).json({ error: 'Account no longer exists.' });
  }
  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account is currently suspended. Contact platform support.' });
  }
  req.authUser = toPublicUser(user);
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

async function getProfileForUser(userId: string, role: UserRole) {
  const db = await getDb();
  if (role === 'refugee') return db.refugeeProfiles.find((p) => p.userId === userId) || null;
  if (role === 'community') return db.communityProfiles.find((p) => p.userId === userId) || null;
  if (role === 'employer') return db.employerProfiles.find((p) => p.userId === userId) || null;
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Public health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'refugee-talent-connect' });
  });

  // Admin setup status (never exposes secrets)
  app.get('/api/auth/admin-status', async (_req, res) => {
    const db = await getDb();
    const hasAdmin = db.users.some((u) => u.role === 'admin');
    const usesEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({ adminClaimed: hasAdmin, usesEnvPasscode });
  });

  // First-run atomic admin claim route (locks once an admin exists)
  app.post('/api/auth/admin-claim', async (req, res) => {
    try {
      const { email, fullName, password, passcode } = req.body as {
        email?: string;
        fullName?: string;
        password?: string;
        passcode?: string;
      };
      const db = await getDb();
      const existingAdmin = db.users.find((u) => u.role === 'admin');
      if (existingAdmin) {
        return res.status(409).json({ error: 'Administrator access has already been claimed. Please sign in.' });
      }
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        if (!passcode || !safeEqualString(passcode.trim(), envPasscode)) {
          return res.status(403).json({ error: 'Invalid administrator setup passcode.' });
        }
      }
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanName = (fullName || '').trim();
      if (!cleanEmail || !cleanEmail.includes('@') || !cleanName || !password || password.length < 8) {
        return res.status(400).json({
          error: 'Valid email, full name, and a password of at least 8 characters are required.',
        });
      }
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      const { hash, salt } = hashPassword(password);
      const now = new Date().toISOString();
      const adminRecord = {
        id: `usr-admin-${crypto.randomUUID().slice(0, 8)}`,
        email: cleanEmail,
        fullName: cleanName,
        role: 'admin' as const,
        status: 'active' as const,
        emailVerified: true,
        consentGiven: true,
        privacySettings: {
          shareProfileWithEmployers: false,
          shareContactWithMentors: false,
          hideSensitiveDisplacementInfo: true,
        },
        blockedUserIds: [],
        createdAt: now,
        passwordHash: hash,
        passwordSalt: salt,
      };
      db.users.push(adminRecord);
      addSecurityLog(db, adminRecord.id, adminRecord.email, 'ADMIN_ACCESS_CLAIMED', adminRecord.email);
      await saveDb(db);

      const token = signToken(adminRecord.id, adminRecord.role);
      res.status(201).json({ token, user: toPublicUser(adminRecord), profile: null });
    } catch (err) {
      console.error('Admin claim error:', err);
      res.status(500).json({ error: 'Unable to complete administrator setup.' });
    }
  });

  // Register (refugee, community, employer only - never admin)
  app.post('/api/auth/register', async (req, res) => {
    try {
      const { email, password, fullName, role, consentGiven, organizationName, companyName, industry } = req.body as {
        email?: string;
        password?: string;
        fullName?: string;
        role?: string;
        consentGiven?: boolean;
        organizationName?: string;
        companyName?: string;
        industry?: string;
      };
      if (role === 'admin') {
        return res.status(403).json({ error: 'Administrator accounts cannot be created via public registration.' });
      }
      const safeRole = sanitizeRoleForRegistration(role || '');
      if (!safeRole) {
        return res.status(400).json({ error: 'Please select a valid account type (Refugee, Community, or Employer).' });
      }
      const db = await getDb();
      if (!db.settings.allowSelfRegistration) {
        return res.status(403).json({ error: 'Self-registration is currently paused by platform administrators.' });
      }
      if (!consentGiven) {
        return res.status(400).json({ error: 'You must review and accept the privacy & data consent terms.' });
      }
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanName = (fullName || '').trim();
      if (!cleanEmail || !cleanEmail.includes('@') || !cleanName || !password || password.length < 8) {
        return res.status(400).json({
          error: 'Valid email, full name, and a password of at least 8 characters are required.',
        });
      }
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const { hash, salt } = hashPassword(password);
      const verificationCode = String(crypto.randomInt(100000, 999999));
      const now = new Date().toISOString();
      const userId = `usr-${safeRole}-${crypto.randomUUID().slice(0, 8)}`;

      const newUser = {
        id: userId,
        email: cleanEmail,
        fullName: cleanName,
        role: safeRole,
        status: 'active' as const,
        emailVerified: false,
        consentGiven: true,
        privacySettings: {
          shareProfileWithEmployers: safeRole === 'refugee',
          shareContactWithMentors: true,
          hideSensitiveDisplacementInfo: true,
        },
        blockedUserIds: [],
        createdAt: now,
        passwordHash: hash,
        passwordSalt: salt,
        verificationCode,
      };
      db.users.push(newUser);

      if (safeRole === 'refugee') {
        db.refugeeProfiles.push({
          userId,
          headline: 'Skilled Professional',
          summary: '',
          location: '',
          remotePreference: 'flexible',
          employmentPreference: 'full-time',
          industry: industry?.trim() || 'General',
          skills: [],
          languages: [],
          qualifications: [],
          education: [],
          experience: [],
          incompleteDocsAllowed: true,
          certificateFileIds: [],
          updatedAt: now,
        });
      } else if (safeRole === 'community') {
        db.communityProfiles.push({
          userId,
          organizationName: organizationName?.trim() || `${cleanName} Mentorship`,
          organizationType: 'Community Mentor / NGO',
          isMentor: true,
          mentorVerified: false,
          verificationRequested: true,
          expertise: [],
          languages: ['English'],
          availability: 'Flexible',
          bio: '',
          location: '',
          updatedAt: now,
        });
      } else if (safeRole === 'employer') {
        db.employerProfiles.push({
          userId,
          companyName: companyName?.trim() || `${cleanName} Organization`,
          industry: industry?.trim() || 'Technology & Services',
          website: '',
          location: '',
          companySize: '10–50 employees',
          description: '',
          verified: false,
          verificationRequested: true,
          verificationNotes: 'Pending administrator verification.',
          updatedAt: now,
        });
      }

      addNotification(
        db,
        userId,
        'Welcome to Refugee Talent Connect',
        'Verify your email address and complete your profile to unlock personalized opportunities.',
        'system',
        'profile'
      );
      addSecurityLog(db, userId, cleanEmail, 'USER_REGISTERED', `${safeRole}:${cleanEmail}`);
      await saveDb(db);

      const token = signToken(userId, safeRole);
      const profile = await getProfileForUser(userId, safeRole);
      res.status(201).json({
        token,
        user: toPublicUser(newUser),
        profile,
        verificationCodePreview: verificationCode,
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
  });

  // Login
  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      const cleanEmail = (email || '').trim().toLowerCase();
      if (!cleanEmail || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }
      const db = await getDb();
      const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
      const validPassword =
        verifyPassword(password, user.passwordHash, user.passwordSalt) ||
        (user.role === 'admin' && Boolean(envAdminPass) && safeEqualString(password, envAdminPass!));

      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      if (user.status === 'suspended') {
        return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      }

      addSecurityLog(db, user.id, user.email, 'USER_LOGIN', user.role);
      await saveDb(db);

      const token = signToken(user.id, user.role);
      const profile = await getProfileForUser(user.id, user.role);
      res.json({ token, user: toPublicUser(user), profile });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Sign-in failed. Please try again.' });
    }
  });

  // Email verification
  app.post('/api/auth/verify-email', requireAuth, async (req: AuthRequest, res) => {
    const { code } = req.body as { code?: string };
    const db = await getDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (user.emailVerified) return res.json({ user: toPublicUser(user) });
    if (!code || !user.verificationCode || !safeEqualString(code.trim(), user.verificationCode)) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }
    user.emailVerified = true;
    user.verificationCode = undefined;
    addSecurityLog(db, user.id, user.email, 'EMAIL_VERIFIED', user.email);
    await saveDb(db);
    res.json({ user: toPublicUser(user) });
  });

  app.post('/api/auth/resend-verification', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const code = String(crypto.randomInt(100000, 999999));
    user.verificationCode = code;
    await saveDb(db);
    res.json({ message: 'Verification code generated.', verificationCodePreview: code });
  });

  // Password recovery & reset
  app.post('/api/auth/forgot-password', async (req, res) => {
    const { email } = req.body as { email?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    const db = await getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      return res.json({ message: 'If that email exists, a recovery code has been issued.' });
    }
    const resetCode = String(crypto.randomInt(100000, 999999));
    user.resetCode = resetCode;
    user.resetCodeExpiresAt = Date.now() + 1000 * 60 * 15;
    addSecurityLog(db, user.id, user.email, 'PASSWORD_RESET_REQUESTED', user.email);
    await saveDb(db);
    res.json({
      message: 'Recovery code generated (valid for 15 minutes).',
      resetCodePreview: resetCode,
    });
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    const { email, code, newPassword } = req.body as {
      email?: string;
      code?: string;
      newPassword?: string;
    };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !code || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'Email, recovery code, and password (8+ chars) are required.' });
    }
    const db = await getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (
      !user ||
      !user.resetCode ||
      !user.resetCodeExpiresAt ||
      user.resetCodeExpiresAt < Date.now() ||
      !safeEqualString(code.trim(), user.resetCode)
    ) {
      return res.status(400).json({ error: 'Invalid or expired recovery code.' });
    }
    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.resetCode = undefined;
    user.resetCodeExpiresAt = undefined;
    addSecurityLog(db, user.id, user.email, 'PASSWORD_RESET_COMPLETED', user.email);
    await saveDb(db);
    res.json({ message: 'Password updated successfully. You can now sign in.' });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    const profile = await getProfileForUser(req.authUser!.id, req.authUser!.role);
    res.json({ user: req.authUser, profile });
  });

  app.delete('/api/auth/account', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const userId = req.authUser!.id;
    if (req.authUser!.role === 'admin') {
      const adminCount = db.users.filter((u) => u.role === 'admin').length;
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Cannot delete the sole administrator account.' });
      }
    }
    db.users = db.users.filter((u) => u.id !== userId);
    db.refugeeProfiles = db.refugeeProfiles.filter((p) => p.userId !== userId);
    db.communityProfiles = db.communityProfiles.filter((p) => p.userId !== userId);
    db.employerProfiles = db.employerProfiles.filter((p) => p.userId !== userId);
    db.savedJobs = db.savedJobs.filter((s) => s.userId !== userId);
    db.notifications = db.notifications.filter((n) => n.userId !== userId);
    addSecurityLog(db, userId, req.authUser!.email, 'ACCOUNT_DELETED', req.authUser!.email);
    await saveDb(db);
    res.json({ ok: true });
  });

  // Update account & privacy settings
  app.put('/api/profile/privacy', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const { fullName, consentGiven, privacySettings } = req.body as {
      fullName?: string;
      consentGiven?: boolean;
      privacySettings?: PublicUser['privacySettings'];
    };
    if (fullName?.trim()) user.fullName = fullName.trim();
    if (typeof consentGiven === 'boolean') user.consentGiven = consentGiven;
    if (privacySettings) {
      user.privacySettings = {
        shareProfileWithEmployers: Boolean(privacySettings.shareProfileWithEmployers),
        shareContactWithMentors: Boolean(privacySettings.shareContactWithMentors),
        hideSensitiveDisplacementInfo: Boolean(privacySettings.hideSensitiveDisplacementInfo),
      };
    }
    await saveDb(db);
    res.json({ user: toPublicUser(user) });
  });

  // Role profiles
  app.put('/api/profile/refugee', requireAuth, requireRole('refugee'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const idx = db.refugeeProfiles.findIndex((p) => p.userId === req.authUser!.id);
    const existing = idx >= 0 ? db.refugeeProfiles[idx] : null;
    const body = req.body;
    const updated = {
      userId: req.authUser!.id,
      headline: String(body.headline ?? existing?.headline ?? ''),
      summary: String(body.summary ?? existing?.summary ?? ''),
      location: String(body.location ?? existing?.location ?? ''),
      remotePreference: body.remotePreference ?? existing?.remotePreference ?? 'flexible',
      employmentPreference: body.employmentPreference ?? existing?.employmentPreference ?? 'full-time',
      industry: String(body.industry ?? existing?.industry ?? 'General'),
      skills: Array.isArray(body.skills) ? body.skills.map(String).filter(Boolean) : existing?.skills ?? [],
      languages: Array.isArray(body.languages) ? body.languages.map(String).filter(Boolean) : existing?.languages ?? [],
      qualifications: Array.isArray(body.qualifications)
        ? body.qualifications.map(String).filter(Boolean)
        : existing?.qualifications ?? [],
      education: Array.isArray(body.education) ? body.education : existing?.education ?? [],
      experience: Array.isArray(body.experience) ? body.experience : existing?.experience ?? [],
      incompleteDocsAllowed: body.incompleteDocsAllowed !== false,
      cvFileId: body.cvFileId ?? existing?.cvFileId,
      certificateFileIds: Array.isArray(body.certificateFileIds)
        ? body.certificateFileIds
        : existing?.certificateFileIds ?? [],
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) db.refugeeProfiles[idx] = updated;
    else db.refugeeProfiles.push(updated);
    await saveDb(db);
    res.json({ profile: updated });
  });

  app.put('/api/profile/community', requireAuth, requireRole('community'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const idx = db.communityProfiles.findIndex((p) => p.userId === req.authUser!.id);
    const existing = idx >= 0 ? db.communityProfiles[idx] : null;
    const body = req.body;
    const updated = {
      userId: req.authUser!.id,
      organizationName: String(body.organizationName ?? existing?.organizationName ?? ''),
      organizationType: String(body.organizationType ?? existing?.organizationType ?? 'NGO / Mentor'),
      isMentor: body.isMentor !== false,
      mentorVerified: existing?.mentorVerified ?? false,
      verificationRequested: Boolean(body.verificationRequested ?? existing?.verificationRequested ?? false),
      expertise: Array.isArray(body.expertise) ? body.expertise.map(String).filter(Boolean) : existing?.expertise ?? [],
      languages: Array.isArray(body.languages) ? body.languages.map(String).filter(Boolean) : existing?.languages ?? [],
      availability: String(body.availability ?? existing?.availability ?? ''),
      bio: String(body.bio ?? existing?.bio ?? ''),
      location: String(body.location ?? existing?.location ?? ''),
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) db.communityProfiles[idx] = updated;
    else db.communityProfiles.push(updated);
    await saveDb(db);
    res.json({ profile: updated });
  });

  app.put('/api/profile/employer', requireAuth, requireRole('employer'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const idx = db.employerProfiles.findIndex((p) => p.userId === req.authUser!.id);
    const existing = idx >= 0 ? db.employerProfiles[idx] : null;
    const body = req.body;
    if (body.website && !isValidHttpUrl(String(body.website))) {
      return res.status(400).json({ error: 'Company website must start with http:// or https://.' });
    }
    const updated = {
      userId: req.authUser!.id,
      companyName: String(body.companyName ?? existing?.companyName ?? ''),
      industry: String(body.industry ?? existing?.industry ?? ''),
      website: String(body.website ?? existing?.website ?? ''),
      location: String(body.location ?? existing?.location ?? ''),
      companySize: String(body.companySize ?? existing?.companySize ?? ''),
      description: String(body.description ?? existing?.description ?? ''),
      verified: existing?.verified ?? false,
      verificationRequested: Boolean(body.verificationRequested ?? existing?.verificationRequested ?? false),
      verificationNotes: existing?.verificationNotes,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) db.employerProfiles[idx] = updated;
    else db.employerProfiles.push(updated);
    await saveDb(db);
    res.json({ profile: updated });
  });

  // Secure file upload & retrieval
  app.post('/api/files/upload', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { fileName, mimeType, base64Data, category } = req.body as {
        fileName?: string;
        mimeType?: string;
        base64Data?: string;
        category?: 'cv' | 'certificate' | 'document';
      };
      if (!fileName || !base64Data) {
        return res.status(400).json({ error: 'File name and file contents are required.' });
      }
      const ext = path.extname(fileName).toLowerCase();
      const allowedExts = ['.pdf', '.docx', '.txt', '.png', '.jpg', '.jpeg'];
      if (!allowedExts.includes(ext)) {
        return res.status(400).json({
          error: 'Unsupported file type. Upload PDF, DOCX, TXT, PNG, or JPG files.',
        });
      }
      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length > 5 * 1024 * 1024) {
        return res.status(400).json({ error: 'File exceeds the 5 MB size limit.' });
      }

      let extractedText = '';
      if (ext === '.docx') {
        const result = await mammoth.extractRawText({ buffer });
        extractedText = result.value.trim();
      } else if (ext === '.txt') {
        extractedText = buffer.toString('utf-8').trim();
      }

      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      const fileId = `file-${crypto.randomUUID()}`;
      const storageName = `${fileId}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, storageName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid file path.' });
      }
      await fs.writeFile(targetPath, buffer);

      const db = await getDb();
      const meta = {
        id: fileId,
        ownerId: req.authUser!.id,
        originalName: path.basename(fileName),
        mimeType: mimeType || 'application/octet-stream',
        sizeBytes: buffer.length,
        category: category || 'document',
        extractedText: extractedText ? extractedText.slice(0, 30000) : undefined,
        storageName,
        uploadedAt: new Date().toISOString(),
      };
      db.files.unshift(meta);
      await saveDb(db);
      res.status(201).json({ file: meta });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Failed to process uploaded file.' });
    }
  });

  app.get('/api/files', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const files = db.files.filter((f) => f.ownerId === req.authUser!.id);
    res.json({ files });
  });

  app.get('/api/files/:id', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const file = db.files.find((f) => f.id === req.params.id);
    if (!file) return res.status(404).json({ error: 'File not found.' });

    const requester = req.authUser!;
    let authorized = file.ownerId === requester.id || requester.role === 'admin';
    if (!authorized && requester.role === 'employer') {
      const owner = db.users.find((u) => u.id === file.ownerId);
      const employerJobs = db.jobs.filter((j) => j.employerId === requester.id).map((j) => j.id);
      const appliedToEmployer = db.applications.some(
        (a) => a.candidateId === file.ownerId && employerJobs.includes(a.jobId) && a.cvFileId === file.id
      );
      if (appliedToEmployer || (owner?.privacySettings.shareProfileWithEmployers && file.category === 'cv')) {
        authorized = true;
      }
    }
    if (!authorized) {
      return res.status(403).json({ error: 'Access denied to private candidate document.' });
    }
    const targetPath = path.resolve(UPLOADS_DIR, file.storageName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid file location.' });
    }
    try {
      const data = await fs.readFile(targetPath);
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${file.originalName.replace(/"/g, '')}"`);
      res.send(data);
    } catch {
      res.status(404).json({ error: 'File payload not found on disk.' });
    }
  });

  app.delete('/api/files/:id', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const file = db.files.find((f) => f.id === req.params.id);
    if (!file) return res.status(404).json({ error: 'File not found.' });
    if (file.ownerId !== req.authUser!.id && req.authUser!.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized.' });
    }
    db.files = db.files.filter((f) => f.id !== file.id);
    const targetPath = path.resolve(UPLOADS_DIR, file.storageName);
    if (targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      await fs.unlink(targetPath).catch(() => undefined);
    }
    await saveDb(db);
    res.json({ ok: true });
  });

  // Jobs
  app.get('/api/jobs', async (req, res) => {
    const db = await getDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const industry = String(req.query.industry || '').trim();
    const remoteType = String(req.query.remoteType || '').trim();
    const employmentType = String(req.query.employmentType || '').trim();
    const includeOwn = String(req.query.employerId || '').trim();

    let list = db.jobs;
    if (includeOwn) {
      list = list.filter((j) => j.employerId === includeOwn);
    } else {
      list = list.filter(
        (j) =>
          j.status === 'open' &&
          (!db.settings.requireEmployerVerificationForPublicJobs || j.employerVerified)
      );
    }

    if (q) {
      list = list.filter(
        (j) =>
          j.title.toLowerCase().includes(q) ||
          j.companyName.toLowerCase().includes(q) ||
          j.description.toLowerCase().includes(q) ||
          j.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    }
    if (industry && industry !== 'All') list = list.filter((j) => j.industry === industry);
    if (remoteType && remoteType !== 'All') list = list.filter((j) => j.remoteType === remoteType);
    if (employmentType && employmentType !== 'All') list = list.filter((j) => j.employmentType === employmentType);

    res.json({ jobs: list });
  });

  app.post('/api/jobs', requireAuth, requireRole('employer', 'admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const employerProfile = db.employerProfiles.find((p) => p.userId === req.authUser!.id);
    const isVerified = req.authUser!.role === 'admin' || Boolean(employerProfile?.verified);

    if (db.settings.requireEmployerVerificationForPublicJobs && !isVerified) {
      return res.status(403).json({
        error: 'Only verified employers can publish public vacancies. Request verification in your Company Profile.',
      });
    }

    const body = req.body;
    if (!body.title?.trim() || !body.description?.trim()) {
      return res.status(400).json({ error: 'Job title and description are required.' });
    }
    const now = new Date().toISOString();
    const job = {
      id: `job-${crypto.randomUUID().slice(0, 8)}`,
      employerId: req.authUser!.id,
      companyName: employerProfile?.companyName || req.authUser!.fullName,
      employerVerified: isVerified,
      title: String(body.title).trim(),
      location: String(body.location || 'Remote').trim(),
      remoteType: body.remoteType || 'remote',
      employmentType: body.employmentType || 'full-time',
      industry: String(body.industry || employerProfile?.industry || 'Software & Technology').trim(),
      salaryRange: String(body.salaryRange || 'Competitive').trim(),
      description: String(body.description).trim(),
      requirements: Array.isArray(body.requirements) ? body.requirements.map(String).filter(Boolean) : [],
      requiredSkills: Array.isArray(body.requiredSkills) ? body.requiredSkills.map(String).filter(Boolean) : [],
      languages: Array.isArray(body.languages) ? body.languages.map(String).filter(Boolean) : ['English'],
      status: 'open' as const,
      createdAt: now,
      updatedAt: now,
    };
    db.jobs.unshift(job);
    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'JOB_PUBLISHED', job.title);
    await saveDb(db);
    res.status(201).json({ job });
  });

  app.put('/api/jobs/:id', requireAuth, requireRole('employer', 'admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const job = db.jobs.find((j) => j.id === req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found.' });
    if (job.employerId !== req.authUser!.id && req.authUser!.role !== 'admin') {
      return res.status(403).json({ error: 'You can only edit your own vacancies.' });
    }
    const body = req.body;
    if (body.title !== undefined) job.title = String(body.title).trim();
    if (body.location !== undefined) job.location = String(body.location).trim();
    if (body.remoteType !== undefined) job.remoteType = body.remoteType;
    if (body.employmentType !== undefined) job.employmentType = body.employmentType;
    if (body.industry !== undefined) job.industry = String(body.industry).trim();
    if (body.salaryRange !== undefined) job.salaryRange = String(body.salaryRange).trim();
    if (body.description !== undefined) job.description = String(body.description).trim();
    if (Array.isArray(body.requirements)) job.requirements = body.requirements.map(String).filter(Boolean);
    if (Array.isArray(body.requiredSkills)) job.requiredSkills = body.requiredSkills.map(String).filter(Boolean);
    if (Array.isArray(body.languages)) job.languages = body.languages.map(String).filter(Boolean);
    if (body.status === 'open' || body.status === 'closed') job.status = body.status;
    job.updatedAt = new Date().toISOString();
    await saveDb(db);
    res.json({ job });
  });

  // Saved Jobs
  app.get('/api/saved-jobs', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const savedIds = db.savedJobs.filter((s) => s.userId === req.authUser!.id).map((s) => s.jobId);
    res.json({ savedJobIds: savedIds });
  });

  app.post('/api/saved-jobs/:jobId', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const jobId = req.params.jobId;
    const exists = db.savedJobs.some((s) => s.userId === req.authUser!.id && s.jobId === jobId);
    if (exists) {
      db.savedJobs = db.savedJobs.filter((s) => !(s.userId === req.authUser!.id && s.jobId === jobId));
    } else {
      db.savedJobs.push({ userId: req.authUser!.id, jobId, createdAt: new Date().toISOString() });
    }
    await saveDb(db);
    res.json({ saved: !exists });
  });

  // Job Applications
  app.get('/api/applications', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const user = req.authUser!;
    if (user.role === 'refugee') {
      const apps = db.applications.filter((a) => a.candidateId === user.id);
      return res.json({ applications: apps });
    }
    if (user.role === 'employer') {
      const myJobIds = new Set(db.jobs.filter((j) => j.employerId === user.id).map((j) => j.id));
      const apps = db.applications.filter((a) => myJobIds.has(a.jobId));
      return res.json({ applications: apps });
    }
    if (user.role === 'admin') {
      return res.json({ applications: db.applications });
    }
    res.json({ applications: [] });
  });

  app.post('/api/applications', requireAuth, requireRole('refugee'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const { jobId, coverLetter, cvFileId } = req.body as {
      jobId?: string;
      coverLetter?: string;
      cvFileId?: string;
    };
    const job = db.jobs.find((j) => j.id === jobId && j.status === 'open');
    if (!job) return res.status(404).json({ error: 'Open job vacancy not found.' });
    if (
      db.applications.some(
        (a) => a.jobId === job.id && a.candidateId === req.authUser!.id && a.status !== 'Withdrawn'
      )
    ) {
      return res.status(409).json({ error: 'You have already applied to this position.' });
    }
    const now = new Date().toISOString();
    const appRecord = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      jobId: job.id,
      candidateId: req.authUser!.id,
      candidateName: req.authUser!.fullName,
      candidateEmail: req.authUser!.email,
      coverLetter: (coverLetter || '').trim(),
      cvFileId: cvFileId || undefined,
      status: 'Submitted' as ApplicationStatus,
      createdAt: now,
      updatedAt: now,
    };
    db.applications.unshift(appRecord);
    addNotification(
      db,
      job.employerId,
      'New Job Application',
      `${req.authUser!.fullName} applied for ${job.title}.`,
      'job',
      'jobs'
    );
    await saveDb(db);
    res.status(201).json({ application: appRecord });
  });

  app.put('/api/applications/:id', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const appRecord = db.applications.find((a) => a.id === req.params.id);
    if (!appRecord) return res.status(404).json({ error: 'Application not found.' });
    const job = db.jobs.find((j) => j.id === appRecord.jobId);
    const { status, interviewDate, interviewLink, employerNotes } = req.body as {
      status?: ApplicationStatus;
      interviewDate?: string;
      interviewLink?: string;
      employerNotes?: string;
    };

    if (req.authUser!.role === 'refugee') {
      if (appRecord.candidateId !== req.authUser!.id) {
        return res.status(403).json({ error: 'Unauthorized.' });
      }
      if (status !== 'Withdrawn') {
        return res.status(400).json({ error: 'Candidates can only withdraw their application.' });
      }
      appRecord.status = 'Withdrawn';
      appRecord.updatedAt = new Date().toISOString();
      await saveDb(db);
      return res.json({ application: appRecord });
    }

    if (req.authUser!.role === 'employer' || req.authUser!.role === 'admin') {
      if (req.authUser!.role === 'employer' && job?.employerId !== req.authUser!.id) {
        return res.status(403).json({ error: 'Unauthorized.' });
      }
      if (interviewLink && !isValidHttpUrl(interviewLink)) {
        return res.status(400).json({ error: 'Interview link must start with http:// or https://.' });
      }
      if (status) appRecord.status = status;
      if (interviewDate !== undefined) appRecord.interviewDate = interviewDate;
      if (interviewLink !== undefined) appRecord.interviewLink = interviewLink.trim();
      if (employerNotes !== undefined) appRecord.employerNotes = employerNotes;
      appRecord.updatedAt = new Date().toISOString();

      addNotification(
        db,
        appRecord.candidateId,
        `Application Update: ${appRecord.status}`,
        `Your application for ${job?.title || 'a role'} at ${job?.companyName || 'an employer'} is now "${appRecord.status}".`,
        'job',
        'jobs'
      );
      await saveDb(db);
      return res.json({ application: appRecord });
    }
    res.status(403).json({ error: 'Unauthorized.' });
  });

  // Consent-protected candidate discovery for verified employers & community mentors
  app.get('/api/candidates', requireAuth, requireRole('employer', 'community', 'admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const candidates = db.users
      .filter((u) => u.role === 'refugee' && u.status === 'active' && u.privacySettings.shareProfileWithEmployers)
      .map((u) => {
        const profile = db.refugeeProfiles.find((p) => p.userId === u.id);
        return {
          userId: u.id,
          fullName: u.fullName,
          headline: profile?.headline || 'Skilled Professional',
          summary: profile?.summary || '',
          location: profile?.location || 'Location protected',
          remotePreference: profile?.remotePreference || 'flexible',
          employmentPreference: profile?.employmentPreference || 'full-time',
          industry: profile?.industry || '',
          skills: profile?.skills || [],
          languages: profile?.languages || [],
          qualifications: profile?.qualifications || [],
          cvFileId: profile?.cvFileId,
        };
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.fullName.toLowerCase().includes(q) ||
          c.headline.toLowerCase().includes(q) ||
          c.industry.toLowerCase().includes(q) ||
          c.skills.some((s) => s.toLowerCase().includes(q)) ||
          c.languages.some((l) => l.toLowerCase().includes(q))
        );
      });
    res.json({ candidates });
  });

  // Credential Recognition Center
  app.get('/api/credentials', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    if (req.authUser!.role === 'admin') {
      return res.json({ credentials: db.credentials });
    }
    res.json({ credentials: db.credentials.filter((c) => c.userId === req.authUser!.id) });
  });

  app.post('/api/credentials', requireAuth, requireRole('refugee'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const { title, issuingInstitution, country, fieldOfStudy, hasOriginalDocument, documentFileId, documentName, notes } =
      req.body;
    if (!title?.trim() || !issuingInstitution?.trim()) {
      return res.status(400).json({ error: 'Qualification title and issuing institution are required.' });
    }
    const now = new Date().toISOString();
    const submission = {
      id: `cred-${crypto.randomUUID().slice(0, 8)}`,
      userId: req.authUser!.id,
      userName: req.authUser!.fullName,
      title: String(title).trim(),
      issuingInstitution: String(issuingInstitution).trim(),
      country: String(country || '').trim(),
      fieldOfStudy: String(fieldOfStudy || '').trim(),
      hasOriginalDocument: Boolean(hasOriginalDocument),
      documentFileId: documentFileId || undefined,
      documentName: documentName || undefined,
      notes: String(notes || '').trim(),
      officialStatus: 'Pending Review' as CredentialStatus,
      createdAt: now,
      updatedAt: now,
    };
    db.credentials.unshift(submission);
    await saveDb(db);
    res.status(201).json({ credential: submission });
  });

  app.post('/api/credentials/:id/ai-guidance', requireAuth, async (req: AuthRequest, res) => {
    try {
      const db = await getDb();
      const cred = db.credentials.find((c) => c.id === req.params.id);
      if (!cred) return res.status(404).json({ error: 'Credential submission not found.' });
      if (cred.userId !== req.authUser!.id && req.authUser!.role !== 'admin') {
        return res.status(403).json({ error: 'Unauthorized.' });
      }
      const guidance = await getCredentialGuidanceWithGemini({
        title: cred.title,
        issuingInstitution: cred.issuingInstitution,
        country: cred.country,
        fieldOfStudy: cred.fieldOfStudy,
        hasOriginalDocument: cred.hasOriginalDocument,
        notes: cred.notes,
      });
      cred.aiGuidanceNote = guidance;
      cred.updatedAt = new Date().toISOString();
      await saveDb(db);
      res.json({ credential: cred });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI credential guidance.';
      res.status(502).json({ error: msg });
    }
  });

  app.put('/api/credentials/:id/review', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const cred = db.credentials.find((c) => c.id === req.params.id);
    if (!cred) return res.status(404).json({ error: 'Credential submission not found.' });
    const { officialStatus, reviewerFeedback } = req.body as {
      officialStatus?: CredentialStatus;
      reviewerFeedback?: string;
    };
    if (officialStatus) cred.officialStatus = officialStatus;
    if (reviewerFeedback !== undefined) cred.reviewerFeedback = reviewerFeedback.trim();
    cred.reviewedBy = req.authUser!.fullName;
    cred.updatedAt = new Date().toISOString();
    addNotification(
      db,
      cred.userId,
      'Credential Review Updated',
      `Your credential "${cred.title}" was marked as "${cred.officialStatus}".`,
      'credential',
      'learning'
    );
    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'CREDENTIAL_REVIEWED', `${cred.id}:${cred.officialStatus}`);
    await saveDb(db);
    res.json({ credential: cred });
  });

  // Mentors & Mentorship Requests
  app.get('/api/mentors', requireAuth, async (req, res) => {
    const db = await getDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const mentors = db.communityProfiles
      .filter((p) => p.isMentor)
      .map((p) => {
        const u = db.users.find((usr) => usr.id === p.userId);
        return {
          ...p,
          fullName: u?.fullName || p.organizationName,
          status: u?.status || 'active',
        };
      })
      .filter((m) => m.status === 'active')
      .filter((m) => {
        if (!q) return true;
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.organizationName.toLowerCase().includes(q) ||
          m.expertise.some((e) => e.toLowerCase().includes(q)) ||
          m.bio.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.mentorVerified) - Number(a.mentorVerified));
    res.json({ mentors });
  });

  app.get('/api/mentorships', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const uid = req.authUser!.id;
    const list =
      req.authUser!.role === 'admin'
        ? db.mentorships
        : db.mentorships.filter((m) => m.mentorId === uid || m.menteeId === uid);
    res.json({ mentorships: list });
  });

  app.post('/api/mentorships', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const { mentorId, topic, message } = req.body as { mentorId?: string; topic?: string; message?: string };
    const mentor = db.users.find((u) => u.id === mentorId && u.role === 'community');
    if (!mentor) return res.status(404).json({ error: 'Mentor not found.' });
    if (!topic?.trim()) return res.status(400).json({ error: 'Mentorship topic is required.' });
    const now = new Date().toISOString();
    const reqRecord = {
      id: `ment-${crypto.randomUUID().slice(0, 8)}`,
      mentorId: mentor.id,
      mentorName: mentor.fullName,
      menteeId: req.authUser!.id,
      menteeName: req.authUser!.fullName,
      topic: topic.trim(),
      message: (message || '').trim(),
      status: 'Pending' as const,
      createdAt: now,
      updatedAt: now,
    };
    db.mentorships.unshift(reqRecord);
    addNotification(
      db,
      mentor.id,
      'New Mentorship Request',
      `${req.authUser!.fullName} requested mentorship on "${reqRecord.topic}".`,
      'mentorship',
      'home'
    );
    await saveDb(db);
    res.status(201).json({ mentorship: reqRecord });
  });

  app.put('/api/mentorships/:id', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const record = db.mentorships.find((m) => m.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Mentorship request not found.' });
    const uid = req.authUser!.id;
    if (record.mentorId !== uid && record.menteeId !== uid && req.authUser!.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized.' });
    }
    const { status, scheduledAt, meetingLink, feedback } = req.body as {
      status?: 'Pending' | 'Accepted' | 'Declined' | 'Completed';
      scheduledAt?: string;
      meetingLink?: string;
      feedback?: string;
    };
    if (meetingLink && !isValidHttpUrl(meetingLink)) {
      return res.status(400).json({ error: 'Meeting link must start with http:// or https://.' });
    }
    if (status) record.status = status;
    if (scheduledAt !== undefined) record.scheduledAt = scheduledAt;
    if (meetingLink !== undefined) record.meetingLink = meetingLink.trim();
    if (feedback !== undefined) record.feedback = feedback.trim();
    record.updatedAt = new Date().toISOString();

    const notifyTarget = uid === record.mentorId ? record.menteeId : record.mentorId;
    addNotification(
      db,
      notifyTarget,
      `Mentorship ${record.status}`,
      `Mentorship session "${record.topic}" was updated to ${record.status}.`,
      'mentorship',
      'learning'
    );
    await saveDb(db);
    res.json({ mentorship: record });
  });

  // Courses & Learning
  app.get('/api/courses', requireAuth, async (_req, res) => {
    const db = await getDb();
    res.json({ courses: db.courses });
  });

  app.post('/api/courses/:id/enroll', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const course = db.courses.find((c) => c.id === req.params.id);
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    if (!course.enrolledUserIds.includes(req.authUser!.id)) {
      course.enrolledUserIds.push(req.authUser!.id);
    }
    await saveDb(db);
    res.json({ course });
  });

  app.post('/api/courses/:id/modules/:moduleId/toggle', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const course = db.courses.find((c) => c.id === req.params.id);
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    const uid = req.authUser!.id;
    if (!course.enrolledUserIds.includes(uid)) {
      course.enrolledUserIds.push(uid);
    }
    const current = course.completedModulesByUser[uid] || [];
    if (current.includes(req.params.moduleId)) {
      course.completedModulesByUser[uid] = current.filter((m) => m !== req.params.moduleId);
    } else {
      course.completedModulesByUser[uid] = [...current, req.params.moduleId];
    }
    await saveDb(db);
    res.json({ course });
  });

  // Community Events & Training
  app.get('/api/events', requireAuth, async (_req, res) => {
    const db = await getDb();
    res.json({ events: db.events });
  });

  app.post('/api/events', requireAuth, requireRole('community', 'admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const { title, type, date, location, meetingLink, description } = req.body;
    if (!title?.trim() || !date) {
      return res.status(400).json({ error: 'Event title and date are required.' });
    }
    if (meetingLink && !isValidHttpUrl(String(meetingLink))) {
      return res.status(400).json({ error: 'Meeting link must start with http:// or https://.' });
    }
    const communityProfile = db.communityProfiles.find((p) => p.userId === req.authUser!.id);
    const event = {
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      organizerId: req.authUser!.id,
      organizerName: communityProfile?.organizationName || req.authUser!.fullName,
      title: String(title).trim(),
      type: type || 'Training',
      date: String(date),
      location: String(location || 'Online').trim(),
      meetingLink: meetingLink ? String(meetingLink).trim() : undefined,
      description: String(description || '').trim(),
      attendeeIds: [],
      createdAt: new Date().toISOString(),
    };
    db.events.unshift(event);
    await saveDb(db);
    res.status(201).json({ event });
  });

  app.post('/api/events/:id/rsvp', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const event = db.events.find((e) => e.id === req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    const uid = req.authUser!.id;
    if (event.attendeeIds.includes(uid)) {
      event.attendeeIds = event.attendeeIds.filter((id) => id !== uid);
    } else {
      event.attendeeIds.push(uid);
    }
    await saveDb(db);
    res.json({ event });
  });

  // Messaging & Safety
  app.get('/api/messages', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const uid = req.authUser!.id;
    const messages = db.messages
      .filter((m) => m.senderId === uid || m.recipientId === uid)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const contacts = db.users
      .filter((u) => u.id !== uid && u.status === 'active')
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        role: u.role,
      }));

    res.json({ messages, contacts });
  });

  app.post('/api/messages', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const { recipientId, body } = req.body as { recipientId?: string; body?: string };
    if (!recipientId || !body?.trim()) {
      return res.status(400).json({ error: 'Recipient and message text are required.' });
    }
    const sender = db.users.find((u) => u.id === req.authUser!.id);
    const recipient = db.users.find((u) => u.id === recipientId && u.status === 'active');
    if (!sender || !recipient) return res.status(404).json({ error: 'Recipient not found.' });
    if (sender.blockedUserIds.includes(recipient.id) || recipient.blockedUserIds.includes(sender.id)) {
      return res.status(403).json({ error: 'Messaging is unavailable because one of the users blocked the conversation.' });
    }

    const msg = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      conversationId: [sender.id, recipient.id].sort().join('__'),
      senderId: sender.id,
      senderName: sender.fullName,
      recipientId: recipient.id,
      recipientName: recipient.fullName,
      body: body.trim(),
      createdAt: new Date().toISOString(),
    };
    db.messages.push(msg);
    addNotification(
      db,
      recipient.id,
      `New message from ${sender.fullName}`,
      msg.body.slice(0, 90),
      'message',
      'messages'
    );
    await saveDb(db);
    res.status(201).json({ message: msg });
  });

  app.post('/api/messages/:conversationId/read', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const now = new Date().toISOString();
    let changed = false;
    for (const m of db.messages) {
      if (m.conversationId === req.params.conversationId && m.recipientId === req.authUser!.id && !m.readAt) {
        m.readAt = now;
        changed = true;
      }
    }
    if (changed) await saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/users/:id/block', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const targetId = req.params.id;
    if (user.blockedUserIds.includes(targetId)) {
      user.blockedUserIds = user.blockedUserIds.filter((id) => id !== targetId);
    } else {
      user.blockedUserIds.push(targetId);
    }
    await saveDb(db);
    res.json({ user: toPublicUser(user) });
  });

  app.post('/api/complaints', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const { targetUserId, targetLabel, reason, details } = req.body;
    if (!reason?.trim() || !details?.trim()) {
      return res.status(400).json({ error: 'Reason and details are required to submit a report.' });
    }
    const now = new Date().toISOString();
    const report = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      reporterId: req.authUser!.id,
      reporterName: req.authUser!.fullName,
      targetUserId: targetUserId || undefined,
      targetLabel: String(targetLabel || 'Platform User / Listing').trim(),
      reason: String(reason).trim(),
      details: String(details).trim(),
      status: 'Open' as const,
      createdAt: now,
      updatedAt: now,
    };
    db.complaints.unshift(report);
    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'COMPLAINT_FILED', report.targetLabel);
    await saveDb(db);
    res.status(201).json({ complaint: report });
  });

  // Notifications
  app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const list = db.notifications.filter((n) => n.userId === req.authUser!.id);
    res.json({ notifications: list });
  });

  app.post('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    const notif = db.notifications.find((n) => n.id === req.params.id && n.userId === req.authUser!.id);
    if (notif) {
      notif.read = true;
      await saveDb(db);
    }
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
    const db = await getDb();
    for (const n of db.notifications) {
      if (n.userId === req.authUser!.id) n.read = true;
    }
    await saveDb(db);
    res.json({ ok: true });
  });

  // AI Endpoints (Server-Side @google/genai)
  app.post('/api/ai/analyze-cv', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { cvText, fileId } = req.body as { cvText?: string; fileId?: string };
      let combinedText = (cvText || '').trim();
      let pdfBase64: string | undefined;
      let mimeType: string | undefined;

      if (fileId) {
        const db = await getDb();
        const file = db.files.find((f) => f.id === fileId && f.ownerId === req.authUser!.id);
        if (!file) return res.status(404).json({ error: 'Uploaded CV file not found.' });
        if (file.extractedText) {
          combinedText = [combinedText, file.extractedText].filter(Boolean).join('\n\n');
        } else if (file.mimeType === 'application/pdf' || file.storageName.endsWith('.pdf')) {
          const targetPath = path.resolve(UPLOADS_DIR, file.storageName);
          if (targetPath.startsWith(UPLOADS_DIR + path.sep)) {
            const buf = await fs.readFile(targetPath);
            pdfBase64 = buf.toString('base64');
            mimeType = 'application/pdf';
          }
        }
      }

      if (!combinedText && !pdfBase64) {
        return res.status(400).json({ error: 'Upload a PDF/DOCX/TXT CV or paste your CV text to analyze.' });
      }

      const analysis = await analyzeCvWithGemini({ cvText: combinedText, pdfBase64, mimeType });
      res.json({ analysis });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI CV analysis failed.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai/match-jobs', requireAuth, requireRole('refugee'), async (req: AuthRequest, res) => {
    try {
      const db = await getDb();
      const profile = db.refugeeProfiles.find((p) => p.userId === req.authUser!.id);
      if (!profile) return res.status(404).json({ error: 'Candidate profile not found.' });
      const openJobs = db.jobs.filter(
        (j) =>
          j.status === 'open' &&
          (!db.settings.requireEmployerVerificationForPublicJobs || j.employerVerified)
      );
      const matches = await matchJobsWithGemini(profile, openJobs);
      res.json({ matches });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI job matching failed.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai/interview-prep', requireAuth, requireRole('refugee'), async (req: AuthRequest, res) => {
    try {
      const { jobId } = req.body as { jobId?: string };
      const db = await getDb();
      const profile = db.refugeeProfiles.find((p) => p.userId === req.authUser!.id);
      const job = db.jobs.find((j) => j.id === jobId);
      if (!profile || !job) return res.status(404).json({ error: 'Profile or job not found.' });
      const prep = await getInterviewPrepWithGemini(profile, job);
      res.json({ prep });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Interview preparation generation failed.';
      res.status(502).json({ error: msg });
    }
  });

  // Administrator Routes
  app.get('/api/admin/overview', requireAuth, requireRole('admin'), async (_req, res) => {
    const db = await getDb();
    res.json({
      users: db.users.map(toPublicUser),
      employerProfiles: db.employerProfiles,
      communityProfiles: db.communityProfiles,
      jobs: db.jobs,
      credentials: db.credentials,
      complaints: db.complaints,
      securityLogs: db.securityLogs,
      settings: db.settings,
      stats: {
        totalUsers: db.users.length,
        refugees: db.users.filter((u) => u.role === 'refugee').length,
        mentors: db.users.filter((u) => u.role === 'community').length,
        employers: db.users.filter((u) => u.role === 'employer').length,
        openJobs: db.jobs.filter((j) => j.status === 'open').length,
        totalApplications: db.applications.length,
        pendingEmployerVerifications: db.employerProfiles.filter((e) => !e.verified).length,
        pendingCredentialReviews: db.credentials.filter((c) => c.officialStatus === 'Pending Review').length,
        openComplaints: db.complaints.filter((c) => c.status === 'Open').length,
      },
    });
  });

  app.put('/api/admin/users/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    const { status, role } = req.body as { status?: 'active' | 'suspended'; role?: UserRole };

    if (target.id === req.authUser!.id && status === 'suspended') {
      return res.status(400).json({ error: 'Administrators cannot suspend their own active session.' });
    }
    if (target.role === 'admin' && role && role !== 'admin') {
      const adminCount = db.users.filter((u) => u.role === 'admin').length;
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Cannot demote the sole platform administrator.' });
      }
    }
    if (status === 'active' || status === 'suspended') target.status = status;
    if (role && ['refugee', 'community', 'employer', 'admin'].includes(role)) target.role = role;

    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'ADMIN_USER_UPDATED', `${target.email}:${target.status}:${target.role}`);
    await saveDb(db);
    res.json({ user: toPublicUser(target) });
  });

  app.put('/api/admin/employers/:userId/verify', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const emp = db.employerProfiles.find((e) => e.userId === req.params.userId);
    if (!emp) return res.status(404).json({ error: 'Employer profile not found.' });
    const { verified, notes } = req.body as { verified?: boolean; notes?: string };
    emp.verified = Boolean(verified);
    emp.verificationRequested = false;
    emp.verificationNotes = notes?.trim() || (emp.verified ? 'Verified by administrator.' : 'Verification declined.');
    emp.updatedAt = new Date().toISOString();

    for (const job of db.jobs) {
      if (job.employerId === emp.userId) {
        job.employerVerified = emp.verified;
      }
    }
    addNotification(
      db,
      emp.userId,
      emp.verified ? 'Employer Account Verified' : 'Employer Verification Updated',
      emp.verified
        ? 'Your organization is verified and can now publish public vacancies.'
        : `Verification status updated: ${emp.verificationNotes}`,
      'system',
      'profile'
    );
    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'EMPLOYER_VERIFICATION_UPDATED', `${emp.companyName}:${emp.verified}`);
    await saveDb(db);
    res.json({ employerProfile: emp });
  });

  app.put('/api/admin/mentors/:userId/verify', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const mentor = db.communityProfiles.find((m) => m.userId === req.params.userId);
    if (!mentor) return res.status(404).json({ error: 'Mentor profile not found.' });
    const { verified } = req.body as { verified?: boolean };
    mentor.mentorVerified = Boolean(verified);
    mentor.verificationRequested = false;
    mentor.updatedAt = new Date().toISOString();
    addNotification(
      db,
      mentor.userId,
      mentor.mentorVerified ? 'Mentor Profile Verified' : 'Mentor Verification Updated',
      mentor.mentorVerified
        ? 'Your mentor profile is now marked as Verified on Refugee Talent Connect.'
        : 'Your mentor verification status was updated by an administrator.',
      'system',
      'profile'
    );
    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'MENTOR_VERIFICATION_UPDATED', `${mentor.organizationName}:${mentor.mentorVerified}`);
    await saveDb(db);
    res.json({ communityProfile: mentor });
  });

  app.put('/api/admin/jobs/:id/moderate', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const job = db.jobs.find((j) => j.id === req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found.' });
    const { status } = req.body as { status?: 'open' | 'closed' | 'flagged' };
    if (status) job.status = status;
    job.updatedAt = new Date().toISOString();
    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'JOB_MODERATED', `${job.title}:${job.status}`);
    await saveDb(db);
    res.json({ job });
  });

  app.put('/api/admin/complaints/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const report = db.complaints.find((c) => c.id === req.params.id);
    if (!report) return res.status(404).json({ error: 'Complaint not found.' });
    const { status, resolutionNote } = req.body as {
      status?: 'Open' | 'Resolved' | 'Dismissed';
      resolutionNote?: string;
    };
    if (status) report.status = status;
    if (resolutionNote !== undefined) report.resolutionNote = resolutionNote.trim();
    report.updatedAt = new Date().toISOString();
    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'COMPLAINT_UPDATED', `${report.id}:${report.status}`);
    await saveDb(db);
    res.json({ complaint: report });
  });

  app.put('/api/admin/settings', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
    const db = await getDb();
    const body = req.body;
    db.settings = {
      requireEmployerVerificationForPublicJobs:
        body.requireEmployerVerificationForPublicJobs !== undefined
          ? Boolean(body.requireEmployerVerificationForPublicJobs)
          : db.settings.requireEmployerVerificationForPublicJobs,
      allowSelfRegistration:
        body.allowSelfRegistration !== undefined
          ? Boolean(body.allowSelfRegistration)
          : db.settings.allowSelfRegistration,
      maintenanceNotice:
        body.maintenanceNotice !== undefined ? String(body.maintenanceNotice).trim() : db.settings.maintenanceNotice,
      credentialGuidanceIntro:
        body.credentialGuidanceIntro !== undefined
          ? String(body.credentialGuidanceIntro).trim()
          : db.settings.credentialGuidanceIntro,
    };
    addSecurityLog(db, req.authUser!.id, req.authUser!.email, 'PLATFORM_SETTINGS_UPDATED', 'settings');
    await saveDb(db);
    res.json({ settings: db.settings });
  });

  // Vite middleware in dev / static dist in prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Refugee Talent Connect server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
