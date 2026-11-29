import { Router } from 'express';
import crypto from 'crypto';
import { addAuditLog, createNotification, getDb, nextId, saveDb } from '../store.ts';
import {
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthedRequest,
} from '../security.ts';
import type { UserPublic, UserRole } from '../../src/types/platform.ts';
import { getConfiguredBootstrapPasscode } from '../env.ts';

const router = Router();

export function toPublicUser(u: ReturnType<typeof getDb>['users'][number]): UserPublic {
  return {
    id: u.id,
    role: u.role,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    status: u.status,
    preferredLang: u.preferredLang,
    createdAt: u.createdAt,
    guardianId: u.guardianId ?? null,
    assignedCampIds: Array.isArray(u.assignedCampIds) ? u.assignedCampIds : [],
    assignedInitiativeIds: Array.isArray(u.assignedInitiativeIds) ? u.assignedInitiativeIds : [],
  };
}

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Check whether first-run Super Admin setup is still needed
router.get('/status', (_req, res) => {
  const db = getDb();
  const hasEnvPasscode = Boolean(getConfiguredBootstrapPasscode());
  res.json({
    adminClaimed: db.adminClaimed,
    hasEnvPasscode,
  });
});

// One-time atomic first-run Super Admin setup (+ optional 8-role academic sandbox accounts)
router.post('/bootstrap-admin', (req, res) => {
  const db = getDb();
  if (db.adminClaimed) {
    res.status(409).json({ error: 'Administrator account is already initialized.' });
    return;
  }

  const configuredPasscode = getConfiguredBootstrapPasscode();
  const { fullName, email, password, bootstrapPasscode, seedDemoRoles } = req.body;

  if (configuredPasscode) {
    const provided = String(bootstrapPasscode || '').trim();
    if (!provided || !constantTimeMatch(provided, configuredPasscode)) {
      res.status(403).json({
        error: 'Valid ADMIN_BOOTSTRAP_PASSCODE is required to initialize the Super Administrator.',
      });
      return;
    }
  }

  if (!fullName || !email || !password || String(password).length < 6) {
    res.status(400).json({ error: 'Full name, email, and a password (min 6 chars) are required.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const pwHash = hashPassword(String(password));
  const adminId = nextId('users');

  const adminUser = {
    id: adminId,
    role: 'super_admin' as UserRole,
    fullName: String(fullName).trim(),
    email: normalizedEmail,
    phone: '+970-59-100-0001',
    status: 'active' as const,
    preferredLang: 'ar' as const,
    createdAt: new Date().toISOString(),
    passwordHash: pwHash,
    tokenVersion: 0,
    guardianId: null,
  };

  db.users.push(adminUser);

  if (seedDemoRoles) {
    const demoSpecs: Array<{
      role: UserRole;
      fullName: string;
      email: string;
      phone: string;
      guardianId?: number | null;
      assignedCampIds?: number[];
      assignedInitiativeIds?: number[];
    }> = [
      {
        role: 'initiative_manager',
        fullName: 'ديالا شعث (مديرة المبادرات)',
        email: 'initiatives@albaraka.org',
        phone: '+970-59-100-0002',
        assignedInitiativeIds: [1, 2, 3, 4],
      },
      {
        role: 'camp_manager',
        fullName: 'محمود سليم أبو عاصي (مدير المخيم)',
        email: 'campmanager@albaraka.org',
        phone: '+970-59-100-0005',
        assignedCampIds: [1],
      },
      { role: 'accountant', fullName: 'حسام عبد الرحمن (المحاسب)', email: 'finance@albaraka.org', phone: '+970-59-100-0003' },
      { role: 'data_entry', fullName: 'ندى العكلوك (مدخلة بيانات)', email: 'records@albaraka.org', phone: '+970-59-100-0004' },
      { role: 'guardian', fullName: 'أمينة خليل النجار (ولية أمر)', email: 'guardian@albaraka.org', phone: '+970-59-000-1101', guardianId: 1 },
      { role: 'donor', fullName: 'طارق محمود (متبرع)', email: 'donor@albaraka.org', phone: '+970-59-555-0101' },
      { role: 'sponsor', fullName: 'سارة عبد الكريم (كفيلة)', email: 'sponsor@albaraka.org', phone: '+970-59-555-0102' },
      { role: 'volunteer', fullName: 'ليان محمد الشوا (متطوعة)', email: 'volunteer@albaraka.org', phone: '+970-59-444-1010' },
    ];

    for (const spec of demoSpecs) {
      if (!db.users.some((u) => u.email === spec.email)) {
        const uid = nextId('users');
        db.users.push({
          id: uid,
          role: spec.role,
          fullName: spec.fullName,
          email: spec.email,
          phone: spec.phone,
          status: 'active',
          preferredLang: 'ar',
          createdAt: new Date().toISOString(),
          passwordHash: hashPassword(String(password)),
          tokenVersion: 0,
          guardianId: spec.guardianId ?? null,
          assignedCampIds: spec.assignedCampIds ?? [],
          assignedInitiativeIds: spec.assignedInitiativeIds ?? [],
        });
        if (spec.role === 'camp_manager' && spec.assignedCampIds?.length) {
          const camp = db.camps.find((c) => c.id === spec.assignedCampIds![0]);
          if (camp) camp.managerUserId = uid;
          const emp = db.employees.find((e) => e.email === spec.email);
          if (emp) emp.userId = uid;
        }
        if (spec.role === 'guardian' && spec.guardianId) {
          const g = db.guardians.find((item) => item.id === spec.guardianId);
          if (g) g.userId = uid;
        }
        if (spec.role === 'donor') {
          db.donations.forEach((d) => {
            if (d.donorEmail === 'tariq.donor@example.org') d.donorUserId = uid;
          });
        }
        if (spec.role === 'sponsor') {
          const sp = db.sponsorships.find((s) => s.id === 2);
          if (sp) sp.sponsorUserId = uid;
        }
        if (spec.role === 'volunteer') {
          const vol = db.volunteerApplications.find((v) => v.id === 1);
          if (vol) vol.userId = uid;
          const act = db.volunteerActivities.find((a) => a.applicationCode === 'VOL-2026-001');
          if (act) act.volunteerUserId = uid;
        }
      }
    }
  }

  db.adminClaimed = true;
  createNotification({
    userId: adminId,
    titleAr: 'مرحبًا بك في منصة مدينة البركة',
    titleEn: 'Welcome to Al-Baraka Platform',
    bodyAr: 'تم تفعيل حساب المدير العام بنجاح وتجهيز وحدات النظام.',
    bodyEn: 'Super Administrator account initialized and system modules are ready.',
  });
  addAuditLog({
    actorUserId: adminId,
    actorName: adminUser.fullName,
    actorRole: 'super_admin',
    action: 'CLAIM_SUPER_ADMIN',
    entityType: 'user',
    entityId: String(adminId),
    details: seedDemoRoles
      ? 'Initialized Super Admin and 8 academic evaluation role accounts (9 total roles).'
      : 'Initialized Super Admin account.',
  });
  saveDb();

  const token = signSessionToken(adminUser.id, adminUser.role, adminUser.tokenVersion ?? 0);
  res.status(201).json({ token, user: toPublicUser(adminUser) });
});

// Public Registration (Donor / Sponsor / Volunteer)
router.post('/register', (req, res) => {
  const db = getDb();
  const { fullName, email, phone, password, accountType } = req.body;
  if (!fullName || !email || !password || String(password).length < 6) {
    res.status(400).json({ error: 'Full name, email, and password (min 6 chars) are required.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  // Strictly limit self-registration to public portal roles
  const allowedPublicRoles: UserRole[] = ['donor', 'sponsor', 'volunteer'];
  const role: UserRole = allowedPublicRoles.includes(accountType) ? accountType : 'donor';

  const id = nextId('users');
  const newUser = {
    id,
    role,
    fullName: String(fullName).trim(),
    email: normalizedEmail,
    phone: String(phone || '').trim(),
    status: 'active' as const,
    preferredLang: 'ar' as const,
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(String(password)),
    tokenVersion: 0,
    guardianId: null,
  };

  db.users.push(newUser);
  createNotification({
    userId: id,
    titleAr: 'تم إنشاء حسابك بنجاح',
    titleEn: 'Account Created Successfully',
    bodyAr: 'يمكنك الآن متابعة تبرعاتك وكفالاتك وحالة الإيصالات من حسابك الشخصي.',
    bodyEn: 'You can now track your donations, sponsorships, and receipt verification status.',
  });
  addAuditLog({
    actorUserId: id,
    actorName: newUser.fullName,
    actorRole: role,
    action: 'USER_REGISTER',
    entityType: 'user',
    entityId: String(id),
    details: `Registered new ${role} account.`,
  });
  saveDb();

  const token = signSessionToken(newUser.id, newUser.role, newUser.tokenVersion ?? 0);
  res.status(201).json({ token, user: toPublicUser(newUser) });
});

// Login
router.post('/login', (req, res) => {
  const db = getDb();
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db.users.find((u) => u.email === normalizedEmail);

  // Support optional env ADMIN_BOOTSTRAP_PASSCODE override if configured
  const envPass = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  const isEnvAdminLogin =
    Boolean(envPass) &&
    user?.role === 'super_admin' &&
    constantTimeMatch(String(password), envPass!);

  if (!user || (!isEnvAdminLogin && !verifyPassword(String(password), user.passwordHash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (user.status !== 'active') {
    res.status(403).json({ error: 'This account is currently inactive.' });
    return;
  }

  const token = signSessionToken(user.id, user.role, user.tokenVersion ?? 0);
  res.json({ token, user: toPublicUser(user) });
});

// Logout — revokes the active token generation server-side
router.post('/logout', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.auth!.uid);
  if (user) {
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    saveDb();
  }
  res.json({ ok: true });
});

// Forgot Password (never exposes reset tokens in unauthenticated HTTP responses)
router.post('/forgot-password', (req, res) => {
  const db = getDb();
  const { email } = req.body;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = db.users.find((u) => u.email === normalizedEmail);

  const genericMessage =
    'If an account matches this email, password reset instructions have been prepared. Internal staff accounts must contact the General Manager for password resets.';

  if (!user || user.status !== 'active') {
    res.json({ message: genericMessage });
    return;
  }

  // Staff & Super Admin accounts cannot initiate unauthenticated password resets
  const publicSelfResetRoles: UserRole[] = ['donor', 'sponsor', 'volunteer', 'guardian'];
  if (!publicSelfResetRoles.includes(user.role)) {
    res.json({ message: genericMessage });
    return;
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  user.resetTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.resetExpiresAt = Date.now() + 30 * 60 * 1000;
  saveDb();

  res.json({ message: genericMessage });
});

router.post('/reset-password', (req, res) => {
  const db = getDb();
  const { token, newPassword } = req.body;
  if (!token || !newPassword || String(newPassword).length < 6) {
    res.status(400).json({ error: 'Valid reset token and new password (min 6 chars) are required.' });
    return;
  }
  const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
  const user = db.users.find(
    (u) => u.resetTokenHash === tokenHash && u.resetExpiresAt && u.resetExpiresAt > Date.now()
  );
  if (!user) {
    res.status(400).json({ error: 'Invalid or expired reset token.' });
    return;
  }
  user.passwordHash = hashPassword(String(newPassword));
  user.resetTokenHash = null;
  user.resetExpiresAt = null;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  saveDb();
  res.json({ message: 'Password updated successfully. You can now sign in.' });
});

router.get('/me', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.auth!.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const notifications = db.notifications.filter((n) => n.userId === user.id);

  // Donor / Sponsor own donations with receipt status
  const myDonations = db.donations
    .filter(
      (d) =>
        d.donorUserId === user.id ||
        d.donorEmail.toLowerCase() === user.email.toLowerCase()
    )
    .map((d) => {
      const receipt = db.donationReceipts.find((r) => r.donationId === d.id);
      return {
        ...d,
        receiptCode: receipt?.receiptCode ?? null,
      };
    });

  // Sponsor own orphan cases — strictly scrubbed of private beneficiaryId
  const mySponsorshipRaw = db.sponsorships.filter((s) => s.sponsorUserId === user.id);
  const mySponsorshipIds = new Set(mySponsorshipRaw.map((s) => s.id));
  const mySponsorships = mySponsorshipRaw.map((s) => ({
    id: s.id,
    caseCode: s.caseCode,
    sponsorshipType: s.sponsorshipType,
    ageRange: s.ageRange,
    gender: s.gender,
    educationalLevelAr: s.educationalLevelAr,
    educationalLevelEn: s.educationalLevelEn,
    generalLocationAr: s.generalLocationAr,
    generalLocationEn: s.generalLocationEn,
    monthlyAmount: s.monthlyAmount,
    currency: s.currency,
    status: s.status,
    startDate: s.startDate,
    endDate: s.endDate,
    publicSummaryAr: s.publicSummaryAr,
    publicSummaryEn: s.publicSummaryEn,
    progressNoteAr: s.progressNoteAr ?? '',
    progressNoteEn: s.progressNoteEn ?? '',
    createdAt: s.createdAt,
  }));
  const mySponsorshipPayments = db.sponsorshipPayments.filter((p) =>
    mySponsorshipIds.has(p.sponsorshipId)
  );

  // Volunteer own applications & field activities
  const myVolunteerApps = db.volunteerApplications.filter(
    (v) => v.userId === user.id || v.email.toLowerCase() === user.email.toLowerCase()
  );
  const myAppCodes = new Set(myVolunteerApps.map((a) => a.applicationCode));
  const myVolunteerActivities = db.volunteerActivities.filter(
    (a) =>
      a.volunteerUserId === user.id ||
      (a.applicationCode && myAppCodes.has(a.applicationCode)) ||
      (a.volunteerUserId === null && a.status === 'upcoming')
  );

  res.json({
    user: toPublicUser(user),
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
    myDonations,
    mySponsorships,
    mySponsorshipPayments,
    myVolunteerApps,
    myVolunteerActivities,
  });
});

// Strict owner-only receipt verification details for Donor / Sponsor
router.get('/my-donations/:id/receipt', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.auth!.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const donationId = Number(req.params.id);
  const donation = db.donations.find((d) => d.id === donationId);
  if (!donation) {
    res.status(404).json({ error: 'Donation not found' });
    return;
  }
  const isOwner =
    donation.donorUserId === user.id ||
    donation.donorEmail.toLowerCase() === user.email.toLowerCase();
  if (!isOwner && user.role !== 'super_admin' && user.role !== 'accountant') {
    res.status(403).json({ error: 'Access denied: you may only view your own donation receipts.' });
    return;
  }
  const receipt = db.donationReceipts.find((r) => r.donationId === donation.id);
  const verification = db.paymentVerifications.find((v) => v.donationId === donation.id);
  res.json({
    donationReference: donation.referenceNumber,
    receiptCode: receipt?.receiptCode ?? null,
    verificationStatus: donation.verificationStatus,
    reviewNotes: donation.reviewNotes,
    verifiedAt: verification?.verifiedAt ?? null,
    ocrConfidence: verification?.ocrConfidence ?? null,
    ruleChecks: verification?.ruleChecks ?? null,
  });
});

router.patch('/profile', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.auth!.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const { fullName, phone, preferredLang } = req.body;
  if (fullName) user.fullName = String(fullName).trim();
  if (typeof phone === 'string') user.phone = phone.trim();
  if (preferredLang === 'ar' || preferredLang === 'en') user.preferredLang = preferredLang;
  saveDb();
  res.json({ user: toPublicUser(user) });
});

router.post('/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const notif = db.notifications.find((n) => n.id === id && n.userId === req.auth!.uid);
  if (!notif) {
    res.status(404).json({ error: 'Notification not found' });
    return;
  }
  notif.isRead = true;
  saveDb();
  res.json({ ok: true });
});

router.post('/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  db.notifications.forEach((n) => {
    if (n.userId === req.auth!.uid) n.isRead = true;
  });
  saveDb();
  res.json({ ok: true });
});

export default router;
