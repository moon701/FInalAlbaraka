import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import {
  addAuditLog,
  createNotification,
  getDb,
  nextId,
  RECEIPTS_DIR,
  saveDb,
} from '../store.ts';
import {
  hasPermission,
  hashPassword,
  requireAuth,
  requirePermission,
  signReceiptAccessToken,
  verifyReceiptAccessToken,
  type AuthedRequest,
} from '../security.ts';
import { toPublicUser } from './authRoutes.ts';
import { getAwsRuntimeStatus, runReceiptVerification } from '../awsAdapter.ts';
import type {
  Camp,
  GuardianRequest,
  Initiative,
  UserRole,
  VerificationStatus,
} from '../../src/types/platform.ts';

const router = Router();

const ALL_ROLES: UserRole[] = [
  'super_admin',
  'initiative_manager',
  'camp_manager',
  'accountant',
  'data_entry',
  'guardian',
  'donor',
  'sponsor',
  'volunteer',
];

function getActor(req: AuthedRequest) {
  const db = getDb();
  const user = req.auth ? db.users.find((u) => u.id === req.auth!.uid) : null;
  const campIdsFromUser = Array.isArray(user?.assignedCampIds) ? user.assignedCampIds : [];
  const campIdsFromManager = user
    ? db.camps.filter((c) => c.managerUserId === user.id).map((c) => c.id)
    : [];
  const assignedCampIds = Array.from(new Set([...campIdsFromUser, ...campIdsFromManager]));

  return {
    id: user?.id ?? null,
    name: user?.fullName ?? 'Unknown',
    email: user?.email?.toLowerCase() ?? '',
    role: (user?.role ?? 'unknown') as UserRole | 'unknown',
    guardianId: user?.guardianId ?? null,
    assignedCampIds,
    assignedInitiativeIds: Array.isArray(user?.assignedInitiativeIds) ? user.assignedInitiativeIds : [],
  };
}

function isInitiativeAssigned(
  actor: ReturnType<typeof getActor>,
  initiative: Initiative
): boolean {
  if (actor.role === 'super_admin') return true;
  if (actor.role !== 'initiative_manager') return false;
  return (
    initiative.managerUserId === actor.id ||
    actor.assignedInitiativeIds.includes(initiative.id)
  );
}

function isCampAccessible(
  actor: ReturnType<typeof getActor>,
  campId: number | null | undefined
): boolean {
  if (actor.role === 'super_admin' || actor.role === 'data_entry') return true;
  if (actor.role === 'camp_manager') {
    return Boolean(campId && actor.assignedCampIds.includes(Number(campId)));
  }
  return false;
}

// ============================================================================
// SIGNED RECEIPT STREAMING (Private Vault — Never publicly accessible)
// ============================================================================
router.get('/receipts/signed/:token', (req, res) => {
  const verified = verifyReceiptAccessToken(String(req.params.token || ''));
  if (!verified) {
    res.status(403).json({ error: 'Signed receipt URL is invalid or expired.' });
    return;
  }

  const db = getDb();
  const tokenOwner = db.users.find((u) => u.id === verified.uid);
  if (
    !tokenOwner ||
    tokenOwner.status !== 'active' ||
    !hasPermission(tokenOwner.role, 'verifications:read')
  ) {
    res.status(403).json({ error: 'Access denied for receipt document.' });
    return;
  }

  const doc = db.uploadedDocuments.find((d) => d.id === verified.docId);
  if (!doc) {
    res.status(404).json({ error: 'Receipt document not found.' });
    return;
  }

  if (doc.storageKey.startsWith('demo_receipt_')) {
    const verification = db.paymentVerifications.find((v) => v.donationId === doc.ownerId);
    const sampleBody = verification
      ? verification.rawExtractedText
      : 'Al-Baraka Demonstration Receipt Document';
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(sampleBody);
    return;
  }

  const baseDir = path.resolve(RECEIPTS_DIR);
  const resolvedPath = path.resolve(baseDir, doc.storageKey);
  if (!resolvedPath.startsWith(baseDir + path.sep) || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'Receipt file unavailable.' });
    return;
  }

  res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${path.basename(doc.originalFilename)}"`);
  fs.createReadStream(resolvedPath).pipe(res);
});

// All routes below require active authentication
router.use(requireAuth);

// ============================================================================
// 7.0 GENERAL MANAGER — USER & ROLE MANAGEMENT (All 9 Roles)
// ============================================================================
router.get('/users', requirePermission('users:manage'), (req: AuthedRequest, res) => {
  const db = getDb();
  const { role, search } = req.query;
  let list = db.users.map(toPublicUser);

  if (typeof role === 'string' && role && role !== 'all') {
    list = list.filter((u) => u.role === role);
  }
  if (typeof search === 'string' && search.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
    );
  }

  res.json({
    users: list,
    roles: db.roles,
    camps: db.camps,
    initiatives: db.initiatives.map((i) => ({
      id: i.id,
      titleAr: i.titleAr,
      titleEn: i.titleEn,
      status: i.status,
    })),
    guardians: db.guardians.map((g) => ({
      id: g.id,
      guardianCode: g.guardianCode,
      fullName: g.fullName,
      campId: g.campId ?? null,
    })),
  });
});

router.post('/users', requirePermission('users:manage'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const {
    fullName,
    email,
    phone,
    password,
    role,
    status,
    preferredLang,
    guardianId,
    assignedCampIds,
    assignedInitiativeIds,
  } = req.body;

  if (!fullName || !email || !password || String(password).length < 6) {
    return res
      .status(400)
      .json({ error: 'Full name, email, and a password (minimum 6 characters) are required.' });
  }
  if (!ALL_ROLES.includes(role)) {
    return res.status(400).json({ error: 'Invalid user role.' });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: 'A user with this email already exists.' });
  }

  const cleanCamps = Array.isArray(assignedCampIds)
    ? assignedCampIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : [];
  const cleanInitiatives = Array.isArray(assignedInitiativeIds)
    ? assignedInitiativeIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : [];

  const id = nextId('users');
  const newUser = {
    id,
    role: role as UserRole,
    fullName: String(fullName).trim(),
    email: cleanEmail,
    phone: String(phone || '').trim(),
    status: (['active', 'inactive', 'suspended'].includes(status) ? status : 'active') as
      | 'active'
      | 'inactive'
      | 'suspended',
    preferredLang: (preferredLang === 'en' ? 'en' : 'ar') as 'ar' | 'en',
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(String(password)),
    tokenVersion: 0,
    guardianId: role === 'guardian' && guardianId ? Number(guardianId) : null,
    assignedCampIds: role === 'camp_manager' ? cleanCamps : [],
    assignedInitiativeIds: role === 'initiative_manager' ? cleanInitiatives : [],
  };

  db.users.push(newUser);

  if (role === 'guardian' && newUser.guardianId) {
    const g = db.guardians.find((item) => item.id === newUser.guardianId);
    if (g) g.userId = id;
  }
  if (role === 'camp_manager' && cleanCamps.length > 0) {
    for (const cid of cleanCamps) {
      const c = db.camps.find((camp) => camp.id === cid);
      if (c && !c.managerUserId) c.managerUserId = id;
    }
  }
  if (role === 'initiative_manager' && cleanInitiatives.length > 0) {
    for (const iid of cleanInitiatives) {
      const init = db.initiatives.find((item) => item.id === iid);
      if (init && !init.managerUserId) init.managerUserId = id;
    }
  }

  createNotification({
    userId: id,
    titleAr: 'تم إنشاء حسابك في منصة مدينة البركة',
    titleEn: 'Your Al-Baraka Account Is Ready',
    bodyAr: `تم تفعيل حسابك بصلاحية (${role}).`,
    bodyEn: `Your account has been provisioned with role (${role}).`,
  });

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_USER',
    entityType: 'user',
    entityId: String(id),
    details: `Created user ${cleanEmail} with role ${role}.`,
  });

  saveDb();
  res.status(201).json({ user: toPublicUser(newUser) });
});

router.put('/users/:id', requirePermission('users:manage'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const user = db.users.find((u) => u.id === id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const {
    fullName,
    phone,
    role,
    status,
    preferredLang,
    guardianId,
    assignedCampIds,
    assignedInitiativeIds,
    password,
  } = req.body;

  let shouldRevokeToken = false;

  if (role !== undefined) {
    if (!ALL_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Invalid user role.' });
    }
    if (actor.id === user.id && role !== 'super_admin') {
      return res.status(400).json({ error: 'General Manager cannot demote their own active account.' });
    }
    if (role !== user.role) shouldRevokeToken = true;
    user.role = role;
  }

  if (status !== undefined) {
    if (!['active', 'inactive', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Invalid user status.' });
    }
    if (actor.id === user.id && status !== 'active') {
      return res.status(400).json({ error: 'You cannot deactivate your own account.' });
    }
    if (status !== 'active') shouldRevokeToken = true;
    user.status = status;
  }

  if (fullName) user.fullName = String(fullName).trim();
  if (typeof phone === 'string') user.phone = phone.trim();
  if (preferredLang === 'ar' || preferredLang === 'en') user.preferredLang = preferredLang;

  if (password && String(password).trim().length >= 6) {
    user.passwordHash = hashPassword(String(password));
    shouldRevokeToken = true;
  }

  if (shouldRevokeToken) {
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  }

  if (user.role === 'guardian') {
    if (guardianId !== undefined) {
      user.guardianId = guardianId ? Number(guardianId) : null;
      if (user.guardianId) {
        const g = db.guardians.find((item) => item.id === user.guardianId);
        if (g) g.userId = user.id;
      }
    }
  } else {
    user.guardianId = null;
  }

  if (Array.isArray(assignedCampIds)) {
    const cleanCamps = assignedCampIds.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    user.assignedCampIds = user.role === 'camp_manager' ? cleanCamps : [];
    if (user.role === 'camp_manager') {
      db.camps.forEach((c) => {
        if (cleanCamps.includes(c.id)) {
          c.managerUserId = user.id;
        } else if (c.managerUserId === user.id) {
          c.managerUserId = null;
        }
      });
    }
  }

  if (Array.isArray(assignedInitiativeIds)) {
    const cleanInitiatives = assignedInitiativeIds
      .map(Number)
      .filter((n) => Number.isFinite(n) && n > 0);
    user.assignedInitiativeIds = user.role === 'initiative_manager' ? cleanInitiatives : [];
  }

  // Keep linked employee record synced if present
  const linkedEmp = db.employees.find(
    (e) => e.userId === user.id || e.email.toLowerCase() === user.email.toLowerCase()
  );
  if (linkedEmp) {
    linkedEmp.assignedRole = user.role;
    linkedEmp.fullName = user.fullName;
    if (user.role === 'camp_manager' && user.assignedCampIds?.length) {
      linkedEmp.campId = user.assignedCampIds[0];
    }
  }

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_USER',
    entityType: 'user',
    entityId: String(user.id),
    details: `Updated user ${user.email} (role: ${user.role}, status: ${user.status}).`,
  });
  saveDb();
  res.json({ user: toPublicUser(user) });
});

router.patch('/users/:id/status', requirePermission('users:manage'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const user = db.users.find((u) => u.id === id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { status } = req.body;
  if (!['active', 'inactive', 'suspended'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  if (actor.id === user.id && status !== 'active') {
    return res.status(400).json({ error: 'You cannot deactivate your own active account.' });
  }

  user.status = status;
  if (status !== 'active') {
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  }
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_USER_STATUS',
    entityType: 'user',
    entityId: String(user.id),
    details: `Set account status of ${user.email} to ${status}.`,
  });
  saveDb();
  res.json({ user: toPublicUser(user) });
});

// ============================================================================
// 7.0B CAMPS & CAMP ACTIVITIES (General Manager + Scoped Camp Manager)
// ============================================================================
router.get('/camps', requirePermission('camps:read'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  const visibleCamps =
    actor.role === 'camp_manager'
      ? db.camps.filter((c) => actor.assignedCampIds.includes(c.id))
      : db.camps;

  const visibleCampIds = new Set(visibleCamps.map((c) => c.id));
  const activities = db.campActivities.filter((a) => visibleCampIds.has(a.campId));

  const enriched = visibleCamps.map((c) => {
    const mgr = c.managerUserId ? db.users.find((u) => u.id === c.managerUserId) : null;
    return {
      ...c,
      managerName: mgr?.fullName ?? null,
      familiesCount: db.families.filter((f) => f.campId === c.id && !f.archived).length,
      beneficiariesCount: db.beneficiaries.filter(
        (b) => b.campId === c.id && b.status !== 'archived'
      ).length,
      orphansCount: db.beneficiaries.filter(
        (b) => b.campId === c.id && b.isOrphan && b.status !== 'archived'
      ).length,
      staffCount: db.employees.filter(
        (e) => e.campId === c.id && e.employmentStatus !== 'terminated'
      ).length,
    };
  });

  res.json({ camps: enriched, activities });
});

router.post('/camps', requirePermission('camps:manage_all'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const { nameAr, nameEn, locationAr, locationEn, capacity, managerUserId, status, notes } = req.body;
  if (!nameAr || !locationAr) {
    return res.status(400).json({ error: 'Camp name and location are required.' });
  }

  const id = nextId('camps');
  const mgrId = managerUserId ? Number(managerUserId) : null;
  const camp: Camp = {
    id,
    campCode: `CMP-${String(id).padStart(3, '0')}`,
    nameAr: String(nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    locationAr: String(locationAr).trim(),
    locationEn: String(locationEn || locationAr).trim(),
    managerUserId: mgrId,
    capacity: Math.max(10, Number(capacity) || 100),
    status: (['active', 'inactive', 'archived'].includes(status) ? status : 'active') as Camp['status'],
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString(),
  };
  db.camps.unshift(camp);

  if (mgrId) {
    const mgr = db.users.find((u) => u.id === mgrId);
    if (mgr) {
      mgr.assignedCampIds = Array.from(new Set([...(mgr.assignedCampIds ?? []), id]));
    }
  }

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_CAMP',
    entityType: 'camp',
    entityId: camp.campCode,
    details: `Created camp "${camp.nameEn}".`,
  });
  saveDb();
  res.status(201).json({ camp });
});

router.put('/camps/:id', requirePermission('camps:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const camp = db.camps.find((c) => c.id === id);
  if (!camp) return res.status(404).json({ error: 'Camp not found' });

  if (actor.role === 'camp_manager' && !actor.assignedCampIds.includes(camp.id)) {
    return res.status(403).json({ error: 'Access denied: you may only manage your assigned camps.' });
  }

  if (req.body.nameAr) camp.nameAr = String(req.body.nameAr).trim();
  if (req.body.nameEn) camp.nameEn = String(req.body.nameEn).trim();
  if (req.body.locationAr) camp.locationAr = String(req.body.locationAr).trim();
  if (req.body.locationEn) camp.locationEn = String(req.body.locationEn).trim();
  if (req.body.capacity !== undefined) camp.capacity = Math.max(10, Number(req.body.capacity) || camp.capacity);
  if (['active', 'inactive', 'archived'].includes(req.body.status)) camp.status = req.body.status;
  if (typeof req.body.notes === 'string') camp.notes = req.body.notes.trim();

  // Only General Manager may reassign a camp's manager
  if (actor.role === 'super_admin' && req.body.managerUserId !== undefined) {
    const newMgrId = req.body.managerUserId ? Number(req.body.managerUserId) : null;
    camp.managerUserId = newMgrId;
    if (newMgrId) {
      const mgr = db.users.find((u) => u.id === newMgrId);
      if (mgr) {
        mgr.assignedCampIds = Array.from(new Set([...(mgr.assignedCampIds ?? []), camp.id]));
      }
    }
  }

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_CAMP',
    entityType: 'camp',
    entityId: camp.campCode,
    details: `Updated camp "${camp.nameEn}".`,
  });
  saveDb();
  res.json({ camp });
});

router.post('/camps/:id/activities', requirePermission('camp_activities:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const campId = Number(req.params.id);
  const camp = db.camps.find((c) => c.id === campId);
  if (!camp) return res.status(404).json({ error: 'Camp not found' });

  if (actor.role === 'camp_manager' && !actor.assignedCampIds.includes(camp.id)) {
    return res.status(403).json({ error: 'Access denied: you may only log activities for your assigned camps.' });
  }

  const { titleAr, titleEn, category, activityDate, participantsCount, status, notes } = req.body;
  if (!titleAr || !activityDate) {
    return res.status(400).json({ error: 'Activity title and date are required.' });
  }

  const id = nextId('campActivities');
  const activity = {
    id,
    campId,
    titleAr: String(titleAr).trim(),
    titleEn: String(titleEn || titleAr).trim(),
    category: String(category || 'relief').trim(),
    activityDate: String(activityDate).trim(),
    participantsCount: Math.max(0, Number(participantsCount) || 0),
    status: (status === 'completed' ? 'completed' : 'planned') as 'planned' | 'completed',
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString(),
  };
  db.campActivities.unshift(activity);

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_CAMP_ACTIVITY',
    entityType: 'camp_activity',
    entityId: `${camp.campCode}-ACT-${id}`,
    details: `Logged activity "${activity.titleEn}" in ${camp.campCode}.`,
  });
  saveDb();
  res.status(201).json({ activity });
});

router.patch('/camps/:campId/activities/:activityId', requirePermission('camp_activities:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const campId = Number(req.params.campId);
  const activityId = Number(req.params.activityId);
  if (actor.role === 'camp_manager' && !actor.assignedCampIds.includes(campId)) {
    return res.status(403).json({ error: 'Access denied for unassigned camp.' });
  }
  const act = db.campActivities.find((a) => a.id === activityId && a.campId === campId);
  if (!act) return res.status(404).json({ error: 'Camp activity not found' });
  if (req.body.status === 'planned' || req.body.status === 'completed') act.status = req.body.status;
  if (req.body.participantsCount !== undefined) act.participantsCount = Math.max(0, Number(req.body.participantsCount) || 0);
  if (typeof req.body.notes === 'string') act.notes = req.body.notes.trim();
  saveDb();
  res.json({ activity: act });
});

// ============================================================================
// 7.1 MAIN DASHBOARD ANALYTICS (Role-Tailored & Scoped)
// ============================================================================
router.get('/dashboard', requirePermission('dashboard:view'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  // 1. Guardian — strictly own family, linked children, assistance/sponsorship summary & own requests
  if (actor.role === 'guardian') {
    const myFamily = actor.guardianId
      ? (db.families.find((f) => f.guardianId === actor.guardianId && !f.archived) ?? null)
      : null;
    const myChildren = actor.guardianId
      ? db.beneficiaries.filter(
          (b) => b.guardianId === actor.guardianId && b.status !== 'archived'
        )
      : [];
    const childIds = new Set(myChildren.map((c) => c.id));
    const myChildrenSponsorships = db.sponsorships
      .filter((s) => s.beneficiaryId && childIds.has(s.beneficiaryId))
      .map((s) => ({
        caseCode: s.caseCode,
        sponsorshipType: s.sponsorshipType,
        status: s.status,
        monthlyAmount: s.monthlyAmount,
        currency: s.currency,
        startDate: s.startDate,
      }));
    const myRequests = actor.guardianId
      ? db.guardianRequests.filter((r) => r.guardianId === actor.guardianId)
      : [];

    return res.json({
      scopedRole: 'guardian',
      stats: {
        totalBeneficiaries: myChildren.length,
        totalFamilies: myFamily ? 1 : 0,
        totalOrphans: myChildren.filter((c) => c.isOrphan).length,
        totalGuardians: 1,
        totalEmployees: 0,
        totalCamps: myFamily?.campId ? 1 : 0,
        totalInitiatives: db.initiatives.filter((i) => i.status === 'active').length,
        activeInitiatives: db.initiatives.filter((i) => i.status === 'active').length,
        totalDonationsAmount: 0,
        pendingDonationsCount: 0,
        approvedDonationsCount: 0,
        rejectedDonationsCount: 0,
        activeSponsorshipsCount: myChildrenSponsorships.filter((s) => s.status === 'active').length,
        pendingSponsorshipsCount: myChildrenSponsorships.filter((s) => s.status !== 'active').length,
      },
      myFamily,
      myChildren,
      myChildrenSponsorships,
      myRequests,
      monthlyTrends: [],
      initiativePerformance: [],
      beneficiaryDistribution: [],
      recentActivities: [],
      pendingVerifications: [],
    });
  }

  // 2. Camp Manager — strictly assigned camps only
  if (actor.role === 'camp_manager') {
    const myCamps = db.camps.filter((c) => actor.assignedCampIds.includes(c.id));
    const campBeneficiaries = db.beneficiaries.filter(
      (b) => b.campId && actor.assignedCampIds.includes(b.campId) && b.status !== 'archived'
    );
    const campFamilies = db.families.filter(
      (f) => f.campId && actor.assignedCampIds.includes(f.campId) && !f.archived
    );
    const campGuardians = db.guardians.filter(
      (g) => g.campId && actor.assignedCampIds.includes(g.campId) && g.status !== 'archived'
    );
    const campStaff = db.employees.filter(
      (e) => e.campId && actor.assignedCampIds.includes(e.campId) && e.employmentStatus !== 'terminated'
    );
    const campActs = db.campActivities.filter((a) => actor.assignedCampIds.includes(a.campId));

    const locationCounts = new Map<string, number>();
    for (const b of campBeneficiaries) {
      locationCounts.set(b.generalLocation, (locationCounts.get(b.generalLocation) ?? 0) + 1);
    }

    return res.json({
      scopedRole: 'camp_manager',
      stats: {
        totalBeneficiaries: campBeneficiaries.length,
        totalFamilies: campFamilies.length,
        totalOrphans: campBeneficiaries.filter((b) => b.isOrphan).length,
        totalGuardians: campGuardians.length,
        totalEmployees: campStaff.length,
        totalCamps: myCamps.length,
        campActivitiesCount: campActs.length,
        totalInitiatives: 0,
        activeInitiatives: 0,
        totalDonationsAmount: 0,
        pendingDonationsCount: 0,
        approvedDonationsCount: 0,
        rejectedDonationsCount: 0,
        activeSponsorshipsCount: 0,
        pendingSponsorshipsCount: 0,
      },
      assignedCamps: myCamps,
      campActivities: campActs.slice(0, 8),
      monthlyTrends: [],
      initiativePerformance: [],
      beneficiaryDistribution: Array.from(locationCounts.entries()).map(([location, count]) => ({
        location,
        count,
      })),
      recentActivities: db.auditLogs
        .filter((l) => ['camp', 'camp_activity', 'beneficiary', 'family', 'guardian'].includes(l.entityType))
        .slice(0, 6),
      pendingVerifications: [],
    });
  }

  // 3. Initiative Manager — scoped to assigned initiatives + linked donations
  if (actor.role === 'initiative_manager') {
    const myInitiatives = db.initiatives.filter(
      (i) => i.status !== 'archived' && isInitiativeAssigned(actor, i)
    );
    const myInitIds = new Set(myInitiatives.map((i) => i.id));
    const scopedDonations = db.donations.filter(
      (d) => d.initiativeId && myInitIds.has(d.initiativeId)
    );
    const approvedScoped = scopedDonations.filter((d) => d.verificationStatus === 'Approved');

    return res.json({
      scopedRole: 'initiative_manager',
      stats: {
        totalBeneficiaries: myInitiatives.reduce((s, i) => s + i.beneficiariesReached, 0),
        totalFamilies: 0,
        totalOrphans: 0,
        totalGuardians: 0,
        totalEmployees: 0,
        totalCamps: 0,
        totalInitiatives: myInitiatives.length,
        activeInitiatives: myInitiatives.filter((i) => i.status === 'active').length,
        totalDonationsAmount: approvedScoped.reduce((s, d) => s + d.amount, 0),
        pendingDonationsCount: scopedDonations.filter((d) => d.verificationStatus !== 'Approved' && d.verificationStatus !== 'Rejected').length,
        approvedDonationsCount: approvedScoped.length,
        rejectedDonationsCount: scopedDonations.filter((d) => d.verificationStatus === 'Rejected').length,
        activeSponsorshipsCount: db.sponsorships.filter((s) => s.status === 'active').length,
        pendingSponsorshipsCount: db.sponsorships.filter((s) => s.status !== 'active').length,
      },
      monthlyTrends: [],
      initiativePerformance: myInitiatives.map((i) => ({
        id: i.id,
        titleAr: i.titleAr,
        titleEn: i.titleEn,
        targetAmount: i.targetAmount,
        collectedAmount: i.collectedAmount,
        percent: i.targetAmount > 0 ? Math.min(100, Math.round((i.collectedAmount / i.targetAmount) * 100)) : 0,
      })),
      beneficiaryDistribution: [],
      recentActivities: db.auditLogs
        .filter((l) => ['initiative', 'news', 'volunteer_application'].includes(l.entityType))
        .slice(0, 6),
      pendingVerifications: [],
    });
  }

  // Shared organization aggregates for General Manager, Accountant, Data Entry
  const activeBeneficiaries = db.beneficiaries.filter((b) => b.status !== 'archived');
  const activeFamilies = db.families.filter((f) => !f.archived);
  const activeInitiatives = db.initiatives.filter((i) => i.status === 'active');
  const approvedDonations = db.donations.filter((d) => d.verificationStatus === 'Approved');
  const pendingDonations = db.donations.filter(
    (d) =>
      d.verificationStatus === 'Pending' ||
      d.verificationStatus === 'Processing' ||
      d.verificationStatus === 'Requires Manual Review'
  );
  const rejectedDonations = db.donations.filter((d) => d.verificationStatus === 'Rejected');

  const monthlyMap = new Map<string, number>();
  for (const d of db.donations) {
    const ym = (d.paymentDate || d.createdAt).slice(0, 7);
    if (d.verificationStatus === 'Approved') {
      monthlyMap.set(ym, (monthlyMap.get(ym) ?? 0) + d.amount);
    }
  }
  const monthlyTrends = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, amount]) => ({ month, amount }));

  const initiativePerformance = db.initiatives
    .filter((i) => i.status !== 'archived')
    .map((i) => ({
      id: i.id,
      titleAr: i.titleAr,
      titleEn: i.titleEn,
      targetAmount: i.targetAmount,
      collectedAmount: i.collectedAmount,
      percent: i.targetAmount > 0 ? Math.min(100, Math.round((i.collectedAmount / i.targetAmount) * 100)) : 0,
    }));

  const locationCounts = new Map<string, number>();
  for (const b of activeBeneficiaries) {
    locationCounts.set(b.generalLocation, (locationCounts.get(b.generalLocation) ?? 0) + 1);
  }
  const beneficiaryDistribution = Array.from(locationCounts.entries()).map(([location, count]) => ({
    location,
    count,
  }));

  const canSeeFinance = hasPermission(actor.role as UserRole, 'donations:read');
  const canSeeSocial = hasPermission(actor.role as UserRole, 'beneficiaries:read');

  res.json({
    scopedRole: actor.role,
    stats: {
      totalBeneficiaries: canSeeSocial ? activeBeneficiaries.length : 0,
      totalFamilies: canSeeSocial ? activeFamilies.length : 0,
      totalOrphans: canSeeSocial ? activeBeneficiaries.filter((b) => b.isOrphan).length : 0,
      totalGuardians: canSeeSocial ? db.guardians.filter((g) => g.status !== 'archived').length : 0,
      totalEmployees: actor.role === 'super_admin' ? db.employees.filter((e) => e.employmentStatus !== 'terminated').length : 0,
      totalUsers: actor.role === 'super_admin' ? db.users.length : 0,
      totalCamps: db.camps.filter((c) => c.status !== 'archived').length,
      pendingGuardianRequestsCount: db.guardianRequests.filter((r) => r.status === 'pending' || r.status === 'in_review').length,
      totalInitiatives: db.initiatives.filter((i) => i.status !== 'archived').length,
      activeInitiatives: activeInitiatives.length,
      totalDonationsAmount: canSeeFinance ? approvedDonations.reduce((sum, d) => sum + d.amount, 0) : 0,
      pendingDonationsCount: canSeeFinance ? pendingDonations.length : 0,
      approvedDonationsCount: canSeeFinance ? approvedDonations.length : 0,
      rejectedDonationsCount: canSeeFinance ? rejectedDonations.length : 0,
      activeSponsorshipsCount: canSeeFinance ? db.sponsorships.filter((s) => s.status === 'active').length : 0,
      pendingSponsorshipsCount: canSeeFinance ? db.sponsorships.filter((s) => s.status === 'pending' || s.status === 'available').length : 0,
    },
    monthlyTrends: canSeeFinance ? monthlyTrends : [],
    initiativePerformance: actor.role === 'super_admin' || canSeeFinance ? initiativePerformance : [],
    beneficiaryDistribution: canSeeSocial ? beneficiaryDistribution : [],
    recentActivities:
      actor.role === 'super_admin'
        ? db.auditLogs.slice(0, 8)
        : actor.role === 'accountant'
          ? db.auditLogs.filter((l) => ['donation', 'payment_verification', 'sponsorship'].includes(l.entityType)).slice(0, 8)
          : db.auditLogs.filter((l) => ['beneficiary', 'family', 'guardian', 'guardian_request'].includes(l.entityType)).slice(0, 8),
    pendingVerifications: canSeeFinance
      ? db.paymentVerifications.filter((v) => v.status !== 'Approved' && v.status !== 'Rejected').slice(0, 6)
      : [],
  });
});

// ============================================================================
// 7.2 BENEFICIARIES MANAGEMENT (Camp-scoped for Camp Manager)
// ============================================================================
router.get('/beneficiaries', (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  if (actor.role === 'guardian') {
    if (!actor.guardianId) {
      return res.json({ beneficiaries: [] });
    }
    const scoped = db.beneficiaries.filter(
      (b) => b.guardianId === actor.guardianId && b.status !== 'archived'
    );
    return res.json({ beneficiaries: scoped });
  }

  if (!hasPermission(actor.role as UserRole, 'beneficiaries:read')) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }

  if (actor.role === 'camp_manager') {
    const scoped = db.beneficiaries.filter(
      (b) => b.campId && actor.assignedCampIds.includes(b.campId)
    );
    return res.json({ beneficiaries: scoped });
  }

  res.json({ beneficiaries: db.beneficiaries });
});

router.post('/beneficiaries', requirePermission('beneficiaries:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const {
    fullName,
    nationalId,
    dateOfBirth,
    gender,
    educationalLevel,
    isOrphan,
    familyId,
    guardianId,
    campId,
    generalLocation,
    status,
    notes,
  } = req.body;

  if (!fullName || !nationalId || !dateOfBirth || !gender || !educationalLevel || !generalLocation) {
    res.status(400).json({ error: 'Required beneficiary fields are missing.' });
    return;
  }

  const parsedFamilyId = familyId ? Number(familyId) : null;
  const parsedGuardianId = guardianId ? Number(guardianId) : null;
  const targetFamily = parsedFamilyId ? db.families.find((f) => f.id === parsedFamilyId) : null;
  const targetGuardian = parsedGuardianId ? db.guardians.find((g) => g.id === parsedGuardianId) : null;

  let resolvedCampId: number | null = campId
    ? Number(campId)
    : targetFamily?.campId ?? targetGuardian?.campId ?? null;

  if (actor.role === 'camp_manager') {
    if (!resolvedCampId) resolvedCampId = actor.assignedCampIds[0] ?? null;
    if (!isCampAccessible(actor, resolvedCampId)) {
      return res.status(403).json({ error: 'Access denied: cannot register beneficiaries outside assigned camps.' });
    }
    if (targetFamily && !isCampAccessible(actor, targetFamily.campId)) {
      return res.status(403).json({ error: 'Access denied: selected family belongs to another camp.' });
    }
    if (targetGuardian && !isCampAccessible(actor, targetGuardian.campId)) {
      return res.status(403).json({ error: 'Access denied: selected guardian belongs to another camp.' });
    }
  }

  const cleanNationalId = String(nationalId).trim();
  const duplicate = db.beneficiaries.find(
    (b) => b.nationalId === cleanNationalId && b.status !== 'archived'
  );
  if (duplicate) {
    res.status(409).json({
      error: `Duplicate National ID detected (${cleanNationalId}) — already registered to ${duplicate.beneficiaryCode}.`,
    });
    return;
  }

  const id = nextId('beneficiaries');
  const beneficiary = {
    id,
    beneficiaryCode: `BEN-2026-${String(id).padStart(3, '0')}`,
    fullName: String(fullName).trim(),
    nationalId: cleanNationalId,
    dateOfBirth: String(dateOfBirth).trim(),
    gender: (gender === 'female' ? 'female' : 'male') as 'male' | 'female',
    educationalLevel: String(educationalLevel).trim(),
    isOrphan: Boolean(isOrphan),
    familyId: parsedFamilyId,
    guardianId: parsedGuardianId,
    campId: resolvedCampId,
    generalLocation: String(generalLocation).trim(),
    status: (['active', 'sponsored', 'graduated', 'archived'].includes(status) ? status : 'active') as
      | 'active'
      | 'sponsored'
      | 'graduated'
      | 'archived',
    registrationDate: new Date().toISOString().slice(0, 10),
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString(),
  };

  db.beneficiaries.unshift(beneficiary);
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_BENEFICIARY',
    entityType: 'beneficiary',
    entityId: beneficiary.beneficiaryCode,
    details: `Registered beneficiary ${beneficiary.beneficiaryCode}.`,
  });
  saveDb();
  res.status(201).json({ beneficiary });
});

router.put('/beneficiaries/:id', requirePermission('beneficiaries:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const item = db.beneficiaries.find((b) => b.id === id);
  if (!item) return res.status(404).json({ error: 'Beneficiary not found' });

  if (actor.role === 'camp_manager' && !isCampAccessible(actor, item.campId)) {
    return res.status(403).json({ error: 'Access denied: beneficiary belongs to another camp.' });
  }

  const { fullName, nationalId, dateOfBirth, gender, educationalLevel, isOrphan, familyId, guardianId, campId, generalLocation, status, notes } = req.body;

  if (campId !== undefined) {
    const nextCampId = campId ? Number(campId) : null;
    if (actor.role === 'camp_manager' && !isCampAccessible(actor, nextCampId)) {
      return res.status(403).json({ error: 'Access denied: cannot transfer beneficiary to an unassigned camp.' });
    }
    item.campId = nextCampId;
  }

  if (nationalId && String(nationalId).trim() !== item.nationalId) {
    const dup = db.beneficiaries.find((b) => b.nationalId === String(nationalId).trim() && b.id !== id && b.status !== 'archived');
    if (dup) {
      return res.status(409).json({ error: `Duplicate National ID detected (${nationalId}).` });
    }
    item.nationalId = String(nationalId).trim();
  }
  if (fullName) item.fullName = String(fullName).trim();
  if (dateOfBirth) item.dateOfBirth = String(dateOfBirth).trim();
  if (gender === 'male' || gender === 'female') item.gender = gender;
  if (educationalLevel) item.educationalLevel = String(educationalLevel).trim();
  if (typeof isOrphan === 'boolean') item.isOrphan = isOrphan;
  if (familyId !== undefined) {
    const nextFamilyId = familyId ? Number(familyId) : null;
    if (nextFamilyId && actor.role === 'camp_manager') {
      const targetFamily = db.families.find((f) => f.id === nextFamilyId);
      if (!targetFamily || !isCampAccessible(actor, targetFamily.campId)) {
        return res.status(403).json({ error: 'Access denied: selected family belongs to another camp.' });
      }
    }
    item.familyId = nextFamilyId;
  }
  if (guardianId !== undefined) {
    const nextGuardianId = guardianId ? Number(guardianId) : null;
    if (nextGuardianId && actor.role === 'camp_manager') {
      const targetGuardian = db.guardians.find((g) => g.id === nextGuardianId);
      if (!targetGuardian || !isCampAccessible(actor, targetGuardian.campId)) {
        return res.status(403).json({ error: 'Access denied: selected guardian belongs to another camp.' });
      }
    }
    item.guardianId = nextGuardianId;
  }
  if (generalLocation) item.generalLocation = String(generalLocation).trim();
  if (['active', 'sponsored', 'graduated', 'archived'].includes(status)) item.status = status;
  if (typeof notes === 'string') item.notes = notes.trim();

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_BENEFICIARY',
    entityType: 'beneficiary',
    entityId: item.beneficiaryCode,
    details: `Updated beneficiary record (${item.status}).`,
  });
  saveDb();
  res.json({ beneficiary: item });
});

router.post('/beneficiaries/import', requirePermission('beneficiaries:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
  const requestedCampId = req.body.campId ? Number(req.body.campId) : actor.assignedCampIds[0] ?? 1;

  if (actor.role === 'camp_manager' && !isCampAccessible(actor, requestedCampId)) {
    return res.status(403).json({ error: 'Access denied: cannot import beneficiaries into an unassigned camp.' });
  }

  let imported = 0;
  let skippedDuplicates = 0;

  for (const row of rows.slice(0, 100)) {
    const nationalId = String(row.nationalId || '').trim();
    const fullName = String(row.fullName || '').trim();
    if (!nationalId || !fullName) continue;
    if (db.beneficiaries.some((b) => b.nationalId === nationalId && b.status !== 'archived')) {
      skippedDuplicates += 1;
      continue;
    }
    const id = nextId('beneficiaries');
    db.beneficiaries.unshift({
      id,
      beneficiaryCode: `BEN-2026-${String(id).padStart(3, '0')}`,
      fullName,
      nationalId,
      dateOfBirth: String(row.dateOfBirth || '2016-01-01'),
      gender: row.gender === 'female' ? 'female' : 'male',
      educationalLevel: String(row.educationalLevel || 'المرحلة الابتدائية'),
      isOrphan: row.isOrphan !== false,
      familyId: null,
      guardianId: null,
      campId: requestedCampId,
      generalLocation: String(row.generalLocation || 'القطاع الأوسط'),
      status: 'active',
      registrationDate: new Date().toISOString().slice(0, 10),
      notes: String(row.notes || 'Imported via CSV'),
      createdAt: new Date().toISOString(),
    });
    imported += 1;
  }

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'IMPORT_BENEFICIARIES_CSV',
    entityType: 'beneficiary',
    entityId: 'batch',
    details: `Imported ${imported} records, skipped ${skippedDuplicates} duplicates.`,
  });
  saveDb();
  res.json({ imported, skippedDuplicates });
});

// ============================================================================
// 7.3 FAMILIES MANAGEMENT (Camp-scoped for Camp Manager)
// ============================================================================
router.get('/families', (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  if (actor.role === 'guardian') {
    if (!actor.guardianId) {
      return res.json({ families: [], members: [] });
    }
    const scoped = db.families.filter((f) => f.guardianId === actor.guardianId && !f.archived);
    return res.json({
      families: scoped,
      members: db.familyMembers.filter((m) => scoped.some((f) => f.id === m.familyId)),
    });
  }
  if (!hasPermission(actor.role as UserRole, 'families:read')) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  if (actor.role === 'camp_manager') {
    const scoped = db.families.filter((f) => f.campId && actor.assignedCampIds.includes(f.campId));
    return res.json({
      families: scoped,
      members: db.familyMembers.filter((m) => scoped.some((f) => f.id === m.familyId)),
    });
  }
  res.json({ families: db.families, members: db.familyMembers });
});

router.post('/families', requirePermission('families:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const { headName, guardianId, campId, familySize, childrenCount, generalLocation, humanitarianStatus, housingCondition, assistanceHistory, notes } = req.body;
  if (!headName || !generalLocation) {
    return res.status(400).json({ error: 'Head name and location are required.' });
  }

  const parsedGuardianId = guardianId ? Number(guardianId) : null;
  const g = parsedGuardianId ? db.guardians.find((item) => item.id === parsedGuardianId) : null;
  let resolvedCampId: number | null = campId ? Number(campId) : g?.campId ?? null;

  if (actor.role === 'camp_manager') {
    if (!resolvedCampId) resolvedCampId = actor.assignedCampIds[0] ?? null;
    if (!isCampAccessible(actor, resolvedCampId)) {
      return res.status(403).json({ error: 'Access denied: cannot register families outside assigned camps.' });
    }
    if (g && !isCampAccessible(actor, g.campId)) {
      return res.status(403).json({ error: 'Access denied: selected guardian belongs to another camp.' });
    }
  }

  const id = nextId('families');
  const family = {
    id,
    familyCode: `FAM-2026-${100 + id}`,
    guardianId: parsedGuardianId,
    campId: resolvedCampId,
    headName: String(headName).trim(),
    familySize: Math.max(1, Number(familySize) || 1),
    childrenCount: Math.max(0, Number(childrenCount) || 0),
    generalLocation: String(generalLocation).trim(),
    humanitarianStatus: (['critical', 'high_need', 'stable', 'supported'].includes(humanitarianStatus)
      ? humanitarianStatus
      : 'high_need') as 'critical' | 'high_need' | 'stable' | 'supported',
    housingCondition: String(housingCondition || '').trim(),
    assistanceHistory: String(assistanceHistory || '').trim(),
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString(),
    archived: false,
  };
  db.families.unshift(family);
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_FAMILY',
    entityType: 'family',
    entityId: family.familyCode,
    details: `Registered family ${family.familyCode}.`,
  });
  saveDb();
  res.status(201).json({ family });
});

router.put('/families/:id', requirePermission('families:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const item = db.families.find((f) => f.id === id);
  if (!item) return res.status(404).json({ error: 'Family not found' });

  if (actor.role === 'camp_manager' && !isCampAccessible(actor, item.campId)) {
    return res.status(403).json({ error: 'Access denied: family belongs to another camp.' });
  }
  if (req.body.campId !== undefined) {
    const nextCampId = req.body.campId ? Number(req.body.campId) : null;
    if (actor.role === 'camp_manager' && !isCampAccessible(actor, nextCampId)) {
      return res.status(403).json({ error: 'Access denied: cannot move family to an unassigned camp.' });
    }
    item.campId = nextCampId;
  }

  let nextGuardianId = item.guardianId;
  if (req.body.guardianId !== undefined) {
    nextGuardianId = req.body.guardianId ? Number(req.body.guardianId) : null;
    if (nextGuardianId && actor.role === 'camp_manager') {
      const targetGuardian = db.guardians.find((g) => g.id === nextGuardianId);
      if (!targetGuardian || !isCampAccessible(actor, targetGuardian.campId)) {
        return res.status(403).json({ error: 'Access denied: selected guardian belongs to another camp.' });
      }
    }
  }

  Object.assign(item, {
    headName: req.body.headName ? String(req.body.headName).trim() : item.headName,
    guardianId: nextGuardianId,
    familySize:
      req.body.familySize !== undefined
        ? Math.max(1, Number(req.body.familySize) || item.familySize)
        : item.familySize,
    childrenCount:
      req.body.childrenCount !== undefined
        ? Math.max(0, Number(req.body.childrenCount) || 0)
        : item.childrenCount,
    generalLocation: req.body.generalLocation ? String(req.body.generalLocation).trim() : item.generalLocation,
    humanitarianStatus: ['critical', 'high_need', 'stable', 'supported'].includes(req.body.humanitarianStatus)
      ? req.body.humanitarianStatus
      : item.humanitarianStatus,
    housingCondition:
      typeof req.body.housingCondition === 'string' ? req.body.housingCondition.trim() : item.housingCondition,
    assistanceHistory:
      typeof req.body.assistanceHistory === 'string' ? req.body.assistanceHistory.trim() : item.assistanceHistory,
    notes: typeof req.body.notes === 'string' ? req.body.notes.trim() : item.notes,
    archived: typeof req.body.archived === 'boolean' ? req.body.archived : item.archived,
  });
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_FAMILY',
    entityType: 'family',
    entityId: item.familyCode,
    details: `Updated family record (${item.humanitarianStatus}).`,
  });
  saveDb();
  res.json({ family: item });
});

// ============================================================================
// 7.4 GUARDIANS MANAGEMENT + GUARDIAN SELF-SERVICE REQUESTS
// ============================================================================
router.get('/guardians', (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  if (actor.role === 'guardian') {
    if (!actor.guardianId) {
      return res.json({ guardians: [] });
    }
    const self = db.guardians.filter((g) => g.id === actor.guardianId);
    return res.json({ guardians: self });
  }
  if (!hasPermission(actor.role as UserRole, 'guardians:read')) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  if (actor.role === 'camp_manager') {
    const scoped = db.guardians.filter((g) => g.campId && actor.assignedCampIds.includes(g.campId));
    return res.json({ guardians: scoped });
  }
  res.json({ guardians: db.guardians });
});

router.post('/guardians', requirePermission('guardians:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const { fullName, nationalId, phone, altPhone, relationship, campId, generalLocation } = req.body;
  if (!fullName || !nationalId || !phone || !relationship || !generalLocation) {
    return res.status(400).json({ error: 'All required guardian fields must be provided.' });
  }
  if (db.guardians.some((g) => g.nationalId === String(nationalId).trim() && g.status !== 'archived')) {
    return res.status(409).json({ error: 'A guardian with this National ID is already registered.' });
  }

  let resolvedCampId: number | null = campId ? Number(campId) : null;
  if (actor.role === 'camp_manager') {
    if (!resolvedCampId) resolvedCampId = actor.assignedCampIds[0] ?? null;
    if (!isCampAccessible(actor, resolvedCampId)) {
      return res.status(403).json({ error: 'Access denied: cannot register guardians outside assigned camps.' });
    }
  }

  const id = nextId('guardians');
  const guardian = {
    id,
    userId: null,
    guardianCode: `GRD-2026-${String(id).padStart(3, '0')}`,
    fullName: String(fullName).trim(),
    nationalId: String(nationalId).trim(),
    phone: String(phone).trim(),
    altPhone: String(altPhone || '').trim(),
    relationship: String(relationship).trim(),
    campId: resolvedCampId,
    generalLocation: String(generalLocation).trim(),
    status: 'active' as const,
    createdAt: new Date().toISOString(),
  };
  db.guardians.unshift(guardian);
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_GUARDIAN',
    entityType: 'guardian',
    entityId: guardian.guardianCode,
    details: `Registered guardian ${guardian.guardianCode}.`,
  });
  saveDb();
  res.status(201).json({ guardian });
});

router.put('/guardians/:id', requirePermission('guardians:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const item = db.guardians.find((g) => g.id === id);
  if (!item) return res.status(404).json({ error: 'Guardian not found' });

  if (actor.role === 'camp_manager' && !isCampAccessible(actor, item.campId)) {
    return res.status(403).json({ error: 'Access denied: guardian belongs to another camp.' });
  }
  if (req.body.campId !== undefined) {
    const nextCampId = req.body.campId ? Number(req.body.campId) : null;
    if (actor.role === 'camp_manager' && !isCampAccessible(actor, nextCampId)) {
      return res.status(403).json({ error: 'Access denied: cannot move guardian to an unassigned camp.' });
    }
    item.campId = nextCampId;
  }

  Object.assign(item, {
    fullName: req.body.fullName ? String(req.body.fullName).trim() : item.fullName,
    phone: req.body.phone ? String(req.body.phone).trim() : item.phone,
    altPhone: typeof req.body.altPhone === 'string' ? req.body.altPhone.trim() : item.altPhone,
    relationship: req.body.relationship ? String(req.body.relationship).trim() : item.relationship,
    generalLocation: req.body.generalLocation ? String(req.body.generalLocation).trim() : item.generalLocation,
    status: ['active', 'inactive', 'archived'].includes(req.body.status) ? req.body.status : item.status,
  });
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_GUARDIAN',
    entityType: 'guardian',
    entityId: item.guardianCode,
    details: `Updated guardian record (${item.status}).`,
  });
  saveDb();
  res.json({ guardian: item });
});

router.get('/guardian/requests', (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  if (actor.role === 'guardian') {
    if (!actor.guardianId) {
      return res.json({ requests: [] });
    }
    return res.json({
      requests: db.guardianRequests.filter((r) => r.guardianId === actor.guardianId),
    });
  }
  if (!hasPermission(actor.role as UserRole, 'guardian_requests:manage')) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  if (actor.role === 'camp_manager') {
    const campGuardianIds = new Set(
      db.guardians
        .filter((g) => g.campId && actor.assignedCampIds.includes(g.campId))
        .map((g) => g.id)
    );
    return res.json({
      requests: db.guardianRequests.filter((r) => campGuardianIds.has(r.guardianId)),
    });
  }
  res.json({ requests: db.guardianRequests });
});

router.post('/guardian/requests', requirePermission('guardian:requests'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  if (!actor.guardianId || !actor.id) {
    return res.status(400).json({ error: 'No guardian profile is linked to this account.' });
  }

  const { requestType, subject, details } = req.body;
  if (!subject || !details) {
    return res.status(400).json({ error: 'Request subject and details are required.' });
  }
  const validTypes: GuardianRequest['requestType'][] = [
    'profile_update',
    'assistance',
    'school_support',
    'medical_support',
    'other',
  ];
  const safeType = validTypes.includes(requestType) ? requestType : 'assistance';

  const id = nextId('guardianRequests');
  const now = new Date().toISOString();
  const requestItem: GuardianRequest = {
    id,
    guardianId: actor.guardianId,
    userId: actor.id,
    requestType: safeType,
    subject: String(subject).trim(),
    details: String(details).trim(),
    status: 'pending',
    staffNotes: '',
    createdAt: now,
    updatedAt: now,
  };
  db.guardianRequests.unshift(requestItem);

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'SUBMIT_GUARDIAN_REQUEST',
    entityType: 'guardian_request',
    entityId: String(id),
    details: `Guardian submitted ${safeType} request: ${requestItem.subject}.`,
  });
  saveDb();
  res.status(201).json({ request: requestItem });
});

router.patch('/guardian/requests/:id', requirePermission('guardian_requests:manage'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const reqItem = db.guardianRequests.find((r) => r.id === id);
  if (!reqItem) return res.status(404).json({ error: 'Guardian request not found' });

  const guardian = db.guardians.find((g) => g.id === reqItem.guardianId);
  if (actor.role === 'camp_manager' && !isCampAccessible(actor, guardian?.campId)) {
    return res.status(403).json({ error: 'Access denied: guardian belongs to another camp.' });
  }

  if (['pending', 'in_review', 'approved', 'rejected'].includes(req.body.status)) {
    reqItem.status = req.body.status;
  }
  if (typeof req.body.staffNotes === 'string') {
    reqItem.staffNotes = req.body.staffNotes.trim();
  }
  reqItem.updatedAt = new Date().toISOString();

  createNotification({
    userId: reqItem.userId,
    titleAr: `تحديث حالة طلبك (#${reqItem.id})`,
    titleEn: `Request Status Updated (#${reqItem.id})`,
    bodyAr: `أصبحت حالة طلب "${reqItem.subject}": ${reqItem.status}.`,
    bodyEn: `Your request "${reqItem.subject}" is now: ${reqItem.status}.`,
    relatedEntity: 'guardian_request',
    relatedId: String(reqItem.id),
  });

  saveDb();
  res.json({ request: reqItem });
});

// ============================================================================
// 7.5 EMPLOYEE MANAGEMENT (General Manager full + Camp Manager camp staff)
// ============================================================================
router.get('/employees', requirePermission('employees:read'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const list =
    actor.role === 'camp_manager'
      ? db.employees.filter((e) => e.campId && actor.assignedCampIds.includes(e.campId))
      : db.employees;
  res.json({ employees: list, roles: db.roles, camps: db.camps });
});

router.post('/employees', (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const isGlobalWrite = hasPermission(actor.role as UserRole, 'employees:write');
  const isCampWrite = hasPermission(actor.role as UserRole, 'employees:camp_write');

  if (!isGlobalWrite && !isCampWrite) {
    return res.status(403).json({ error: 'Insufficient permissions for this operation' });
  }

  const { fullName, jobTitle, department, phone, email, assignedRole, campId, joiningDate, initialPassword } = req.body;
  if (!fullName || !jobTitle || !department || !phone || !email) {
    return res.status(400).json({ error: 'All employee fields are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  if (db.employees.some((e) => e.email === cleanEmail)) {
    return res.status(409).json({ error: 'Employee email already exists.' });
  }

  let resolvedCampId: number | null = campId ? Number(campId) : null;
  let safeRole: UserRole = ALL_ROLES.includes(assignedRole) ? assignedRole : 'data_entry';

  if (!isGlobalWrite && isCampWrite) {
    // Camp Manager can only register non-privileged field staff within their own assigned camp
    if (!resolvedCampId) resolvedCampId = actor.assignedCampIds[0] ?? null;
    if (!isCampAccessible(actor, resolvedCampId)) {
      return res.status(403).json({ error: 'Access denied: cannot register staff outside assigned camps.' });
    }
    safeRole = 'data_entry';
  }

  let linkedUserId: number | null = null;
  if (isGlobalWrite && initialPassword && String(initialPassword).length >= 6) {
    if (!db.users.some((u) => u.email === cleanEmail)) {
      linkedUserId = nextId('users');
      db.users.push({
        id: linkedUserId,
        role: safeRole,
        fullName: String(fullName).trim(),
        email: cleanEmail,
        phone: String(phone).trim(),
        status: 'active',
        preferredLang: 'ar',
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword(String(initialPassword)),
        tokenVersion: 0,
        guardianId: null,
        assignedCampIds: safeRole === 'camp_manager' && resolvedCampId ? [resolvedCampId] : [],
        assignedInitiativeIds: [],
      });
    }
  }

  const id = nextId('employees');
  const employee = {
    id,
    userId: linkedUserId,
    employeeCode: `EMP-${String(id).padStart(3, '0')}`,
    fullName: String(fullName).trim(),
    jobTitle: String(jobTitle).trim(),
    department: String(department).trim(),
    phone: String(phone).trim(),
    email: cleanEmail,
    employmentStatus: 'active' as const,
    joiningDate: String(joiningDate || new Date().toISOString().slice(0, 10)),
    assignedRole: safeRole,
    campId: resolvedCampId,
  };
  db.employees.unshift(employee);
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_EMPLOYEE',
    entityType: 'employee',
    entityId: employee.employeeCode,
    details: `Registered employee ${employee.fullName} (${employee.assignedRole}).`,
  });
  saveDb();
  res.status(201).json({ employee });
});

router.put('/employees/:id', (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const isGlobalWrite = hasPermission(actor.role as UserRole, 'employees:write');
  const isCampWrite = hasPermission(actor.role as UserRole, 'employees:camp_write');

  if (!isGlobalWrite && !isCampWrite) {
    return res.status(403).json({ error: 'Insufficient permissions for this operation' });
  }

  const id = Number(req.params.id);
  const item = db.employees.find((e) => e.id === id);
  if (!item) return res.status(404).json({ error: 'Employee not found' });

  if (!isGlobalWrite && isCampWrite && !isCampAccessible(actor, item.campId)) {
    return res.status(403).json({ error: 'Access denied: staff member belongs to another camp.' });
  }

  Object.assign(item, {
    fullName: req.body.fullName ? String(req.body.fullName).trim() : item.fullName,
    jobTitle: req.body.jobTitle ? String(req.body.jobTitle).trim() : item.jobTitle,
    department: req.body.department ? String(req.body.department).trim() : item.department,
    phone: req.body.phone ? String(req.body.phone).trim() : item.phone,
    employmentStatus: ['active', 'on_leave', 'terminated'].includes(req.body.employmentStatus)
      ? req.body.employmentStatus
      : item.employmentStatus,
    assignedRole:
      isGlobalWrite && ALL_ROLES.includes(req.body.assignedRole)
        ? req.body.assignedRole
        : item.assignedRole,
    campId:
      isGlobalWrite && req.body.campId !== undefined
        ? req.body.campId
          ? Number(req.body.campId)
          : null
        : item.campId,
  });
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_EMPLOYEE',
    entityType: 'employee',
    entityId: item.employeeCode,
    details: `Updated employee ${item.fullName} (${item.employmentStatus}).`,
  });
  saveDb();
  res.json({ employee: item });
});

// ============================================================================
// 7.6 INITIATIVES MANAGEMENT (Scoped to assigned initiatives for Initiative Manager)
// ============================================================================
router.get('/initiatives', requirePermission('initiatives:read'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  const visibleInitiatives =
    actor.role === 'initiative_manager'
      ? db.initiatives.filter((i) => isInitiativeAssigned(actor, i))
      : db.initiatives;

  res.json({ initiatives: visibleInitiatives, categories: db.initiativeCategories });
});

router.post('/initiatives', requirePermission('initiatives:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const {
    categorySlug,
    titleAr,
    titleEn,
    descriptionAr,
    descriptionEn,
    coverImage,
    targetAmount,
    budgetAmount,
    beneficiariesTarget,
    locationAr,
    locationEn,
    startDate,
    endDate,
    status,
    isFeatured,
  } = req.body;

  if (!titleAr || !titleEn || !descriptionAr || !targetAmount || !locationAr) {
    return res.status(400).json({ error: 'Required initiative fields are missing.' });
  }

  const id = nextId('initiatives');
  const initiative: Initiative = {
    id,
    categorySlug: String(categorySlug || 'orphan_support'),
    managerUserId: actor.id,
    slug: `initiative-${id}-${Date.now()}`,
    titleAr: String(titleAr).trim(),
    titleEn: String(titleEn).trim(),
    descriptionAr: String(descriptionAr).trim(),
    descriptionEn: String(descriptionEn || titleEn).trim(),
    coverImage:
      String(coverImage || '').trim() ||
      '/src/assets/images/initiative_education_kits_1795710652691.jpg',
    targetAmount: Number(targetAmount),
    collectedAmount: 0,
    budgetAmount: Number(budgetAmount || targetAmount),
    beneficiariesTarget: Number(beneficiariesTarget || 100),
    beneficiariesReached: 0,
    locationAr: String(locationAr).trim(),
    locationEn: String(locationEn || locationAr).trim(),
    startDate: String(startDate || new Date().toISOString().slice(0, 10)),
    endDate: String(endDate || '2027-06-30'),
    status: (['active', 'completed', 'upcoming', 'paused', 'archived'].includes(status)
      ? status
      : 'active') as 'active' | 'completed' | 'upcoming' | 'paused' | 'archived',
    isFeatured: Boolean(isFeatured),
    createdAt: new Date().toISOString(),
  };

  db.initiatives.unshift(initiative);

  if (actor.role === 'initiative_manager' && actor.id) {
    const mgrUser = db.users.find((u) => u.id === actor.id);
    if (mgrUser) {
      mgrUser.assignedInitiativeIds = Array.from(
        new Set([...(mgrUser.assignedInitiativeIds ?? []), id])
      );
    }
  }

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_INITIATIVE',
    entityType: 'initiative',
    entityId: String(id),
    details: `Created initiative "${initiative.titleEn}".`,
  });
  saveDb();
  res.status(201).json({ initiative });
});

router.put('/initiatives/:id', requirePermission('initiatives:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const item = db.initiatives.find((i) => i.id === id);
  if (!item) return res.status(404).json({ error: 'Initiative not found' });

  if (actor.role === 'initiative_manager' && !isInitiativeAssigned(actor, item)) {
    return res.status(403).json({
      error: 'Access denied: you may only update initiatives assigned to you.',
    });
  }

  const nextTarget =
    req.body.targetAmount !== undefined ? Number(req.body.targetAmount) : item.targetAmount;
  const nextBudget =
    req.body.budgetAmount !== undefined ? Number(req.body.budgetAmount) : item.budgetAmount;
  if (!Number.isFinite(nextTarget) || nextTarget <= 0 || !Number.isFinite(nextBudget) || nextBudget < 0) {
    return res.status(400).json({ error: 'Initiative target and budget amounts must be valid positive numbers.' });
  }

  Object.assign(item, {
    categorySlug: req.body.categorySlug ?? item.categorySlug,
    titleAr: req.body.titleAr ? String(req.body.titleAr).trim() : item.titleAr,
    titleEn: req.body.titleEn ? String(req.body.titleEn).trim() : item.titleEn,
    descriptionAr: req.body.descriptionAr ?? item.descriptionAr,
    descriptionEn: req.body.descriptionEn ?? item.descriptionEn,
    targetAmount: nextTarget,
    budgetAmount: nextBudget,
    beneficiariesTarget:
      req.body.beneficiariesTarget !== undefined
        ? Math.max(0, Number(req.body.beneficiariesTarget) || 0)
        : item.beneficiariesTarget,
    beneficiariesReached:
      req.body.beneficiariesReached !== undefined
        ? Math.max(0, Number(req.body.beneficiariesReached) || 0)
        : item.beneficiariesReached,
    locationAr: req.body.locationAr ?? item.locationAr,
    locationEn: req.body.locationEn ?? item.locationEn,
    startDate: req.body.startDate ?? item.startDate,
    endDate: req.body.endDate ?? item.endDate,
    status: ['active', 'completed', 'upcoming', 'paused', 'archived'].includes(req.body.status)
      ? req.body.status
      : item.status,
    isFeatured: typeof req.body.isFeatured === 'boolean' ? req.body.isFeatured : item.isFeatured,
  });

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_INITIATIVE',
    entityType: 'initiative',
    entityId: String(id),
    details: `Updated initiative "${item.titleEn}" (${item.status}).`,
  });
  saveDb();
  res.json({ initiative: item });
});

// ============================================================================
// 7.7 & 7.9 DONATIONS & SMART PAYMENT VERIFICATION QUEUE
// ============================================================================
router.get('/donations', (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  if (hasPermission(actor.role as UserRole, 'donations:read')) {
    return res.json({ donations: db.donations });
  }
  if (hasPermission(actor.role as UserRole, 'donations:read_scoped')) {
    const myInitIds = new Set(
      db.initiatives.filter((i) => isInitiativeAssigned(actor, i)).map((i) => i.id)
    );
    return res.json({
      donations: db.donations.filter((d) => d.initiativeId && myInitIds.has(d.initiativeId)),
    });
  }
  return res.status(403).json({ error: 'Insufficient permissions for donations view' });
});

// Accountant / General Manager manual financial transaction recording
router.post('/donations', requirePermission('donations:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const {
    donorName,
    donorEmail,
    donorPhone,
    initiativeId,
    donationType,
    amount,
    currency,
    paymentMethod,
    transactionReference,
    paymentDate,
    verificationStatus,
    reviewNotes,
  } = req.body;

  if (!donorName || !amount || !paymentMethod || !transactionReference) {
    return res.status(400).json({ error: 'Donor name, amount, method, and reference are required.' });
  }
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than zero.' });
  }

  const parsedInitId = initiativeId ? Number(initiativeId) : null;
  const initiative = parsedInitId ? db.initiatives.find((i) => i.id === parsedInitId) : null;
  const safeStatus: VerificationStatus =
    verificationStatus === 'Approved' ? 'Approved' : 'Pending';

  const donationId = nextId('donations');
  const referenceNumber = `DON-2026-${String(1000 + donationId)}`;
  const now = new Date().toISOString();

  const donation = {
    id: donationId,
    referenceNumber,
    donorUserId: null,
    initiativeId: initiative?.id ?? null,
    initiativeTitleAr: initiative ? initiative.titleAr : 'تبرع عام - مدينة البركة',
    initiativeTitleEn: initiative ? initiative.titleEn : 'General Humanitarian Fund',
    programSlug: initiative?.categorySlug ?? 'general',
    donorName: String(donorName).trim(),
    donorEmail: String(donorEmail || 'finance-entry@albaraka.org').trim().toLowerCase(),
    donorPhone: String(donorPhone || '').trim(),
    donationType: (['one_time', 'sponsorship', 'in_kind', 'zakat'].includes(donationType)
      ? donationType
      : 'one_time') as 'one_time' | 'sponsorship' | 'in_kind' | 'zakat',
    amount: numAmount,
    currency: (['USD', 'ILS', 'JOD', 'EUR'].includes(currency) ? currency : 'USD') as
      | 'USD'
      | 'ILS'
      | 'JOD'
      | 'EUR',
    paymentMethod: String(paymentMethod).trim(),
    transactionReference: String(transactionReference).trim(),
    paymentDate: String(paymentDate || now.slice(0, 10)).trim(),
    verificationStatus: safeStatus,
    reviewedByUserId: safeStatus === 'Approved' ? actor.id : null,
    reviewedAt: safeStatus === 'Approved' ? now : null,
    reviewNotes: String(reviewNotes || 'Recorded by finance administration').trim(),
    createdAt: now,
  };

  db.donations.unshift(donation);
  if (safeStatus === 'Approved' && initiative) {
    initiative.collectedAmount += numAmount;
  }

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'RECORD_FINANCIAL_DONATION',
    entityType: 'donation',
    entityId: referenceNumber,
    details: `Recorded financial entry ${referenceNumber} (${numAmount} ${donation.currency}, ${safeStatus}).`,
  });
  saveDb();
  res.status(201).json({ donation });
});

router.get('/verifications', requirePermission('verifications:read'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);

  const enriched = db.paymentVerifications.map((v) => {
    const donation = db.donations.find((d) => d.id === v.donationId);
    const receipt = db.donationReceipts.find((r) => r.id === v.receiptId);
    const doc = receipt ? db.uploadedDocuments.find((d) => d.id === receipt.documentId) : null;
    const signedReceiptUrl =
      doc && actor.id
        ? `/api/admin/receipts/signed/${signReceiptAccessToken(doc.id, actor.id, 300)}`
        : null;

    return {
      ...v,
      donation,
      originalFilename: doc?.originalFilename ?? 'receipt',
      mimeType: doc?.mimeType ?? 'text/plain',
      signedReceiptUrl,
    };
  });

  res.json({ verifications: enriched, awsConfig: getAwsRuntimeStatus(db.awsConfig) });
});

router.post('/verifications/:id/reprocess', requirePermission('verifications:write'), async (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const v = db.paymentVerifications.find((item) => item.id === id);
  if (!v) return res.status(404).json({ error: 'Verification record not found' });

  const donation = db.donations.find((d) => d.id === v.donationId);
  const receipt = db.donationReceipts.find((r) => r.id === v.receiptId);
  const doc = receipt ? db.uploadedDocuments.find((d) => d.id === receipt.documentId) : null;
  if (!donation) return res.status(404).json({ error: 'Linked donation not found' });

  const isDup = db.donations.some(
    (d) =>
      d.id !== donation.id &&
      d.transactionReference.trim().toUpperCase() === donation.transactionReference.trim().toUpperCase()
  );

  const verificationResult = await runReceiptVerification({
    expectedAmount: donation.amount,
    currency: donation.currency,
    expectedReference: donation.transactionReference,
    paymentDate: donation.paymentDate,
    donorName: donation.donorName,
    paymentMethod: donation.paymentMethod,
    originalFilename: doc?.originalFilename ?? 'receipt.jpg',
    storageKey: doc?.storageKey ?? 'demo_receipt',
    isDuplicateReference: isDup,
    awsConfig: getAwsRuntimeStatus(db.awsConfig),
  });

  v.executionMode = verificationResult.executionMode;
  v.extractedAmount = verificationResult.ocr.extractedAmount;
  v.extractedReference = verificationResult.ocr.extractedReference;
  v.extractedDate = verificationResult.ocr.extractedDate;
  v.ocrConfidence = verificationResult.ocr.ocrConfidence;
  v.rawExtractedText = verificationResult.ocr.rawExtractedText;
  v.ruleChecks = verificationResult.ocr.ruleChecks;
  v.status = verificationResult.initialStatus;
  v.reviewerNotes = verificationResult.ocr.statusReason;

  const previousDonationStatus = donation.verificationStatus;
  donation.verificationStatus = verificationResult.initialStatus;
  if (previousDonationStatus !== 'Approved' && verificationResult.initialStatus === 'Approved' && donation.initiativeId) {
    const init = db.initiatives.find((i) => i.id === donation.initiativeId);
    if (init) init.collectedAmount += donation.amount;
  } else if (previousDonationStatus === 'Approved' && verificationResult.initialStatus !== 'Approved' && donation.initiativeId) {
    const init = db.initiatives.find((i) => i.id === donation.initiativeId);
    if (init) init.collectedAmount = Math.max(0, init.collectedAmount - donation.amount);
  }

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'REPROCESS_OCR',
    entityType: 'payment_verification',
    entityId: v.receiptCode,
    details: `Re-ran receipt analysis (Mode: ${v.executionMode}, Status: ${v.status}, Confidence: ${v.ocrConfidence}%).`,
  });
  saveDb();
  res.json({ verification: v });
});

router.post('/verifications/:id/decision', requirePermission('verifications:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const { status, notes } = req.body as { status?: VerificationStatus; notes?: string };

  const v = db.paymentVerifications.find((item) => item.id === id);
  if (!v) return res.status(404).json({ error: 'Verification record not found' });

  const donation = db.donations.find((d) => d.id === v.donationId);
  if (!donation) return res.status(404).json({ error: 'Linked donation not found' });

  if (
    (donation.donorUserId && actor.id && donation.donorUserId === actor.id) ||
    (actor.email && donation.donorEmail.toLowerCase() === actor.email)
  ) {
    return res.status(403).json({
      error: 'Conflict of interest: A user cannot verify or approve their own donation.',
    });
  }

  const validStatuses: VerificationStatus[] = [
    'Pending',
    'Processing',
    'Approved',
    'Rejected',
    'Requires Manual Review',
  ];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid verification status.' });
  }

  const previousStatus = v.status;
  v.status = status;
  v.reviewerUserId = actor.id;
  v.reviewerNotes = String(notes || '').trim();
  v.verifiedAt = new Date().toISOString();

  donation.verificationStatus = status;
  donation.reviewedByUserId = actor.id;
  donation.reviewedAt = v.verifiedAt;
  donation.reviewNotes = v.reviewerNotes;

  if (previousStatus !== 'Approved' && status === 'Approved' && donation.initiativeId) {
    const init = db.initiatives.find((i) => i.id === donation.initiativeId);
    if (init) init.collectedAmount += donation.amount;
  } else if (previousStatus === 'Approved' && status !== 'Approved' && donation.initiativeId) {
    const init = db.initiatives.find((i) => i.id === donation.initiativeId);
    if (init) init.collectedAmount = Math.max(0, init.collectedAmount - donation.amount);
  }

  if (status === 'Approved' && donation.sponsorshipCaseId) {
    const sp = db.sponsorships.find((s) => s.id === donation.sponsorshipCaseId);
    if (sp && sp.status !== 'active') {
      sp.status = 'active';
      sp.sponsorUserId = donation.donorUserId;
      sp.startDate = new Date().toISOString().slice(0, 10);
    }
  }

  const donorAccount =
    (donation.donorUserId && db.users.find((u) => u.id === donation.donorUserId)) ||
    db.users.find((u) => u.email.toLowerCase() === donation.donorEmail.toLowerCase());

  if (donorAccount) {
    const statusMapAr: Record<VerificationStatus, string> = {
      Approved: 'تم اعتماد تبرعك بنجاح',
      Rejected: 'تم رفض إيصال التبرع',
      'Requires Manual Review': 'تبرعك قيد المراجعة الإضافية',
      Pending: 'تبرعك قيد الانتظار',
      Processing: 'تبرعك قيد المعالجة',
    };
    createNotification({
      userId: donorAccount.id,
      titleAr: `${statusMapAr[status]} (${donation.referenceNumber})`,
      titleEn: `Donation ${status} (${donation.referenceNumber})`,
      bodyAr: v.reviewerNotes
        ? `ملاحظة المراجع المالي: ${v.reviewerNotes}`
        : `تم تحديث حالة تبرعك بمبلغ ${donation.amount} ${donation.currency} إلى: ${status}.`,
      bodyEn: v.reviewerNotes
        ? `Finance reviewer note: ${v.reviewerNotes}`
        : `Your donation of ${donation.amount} ${donation.currency} status is now: ${status}.`,
      relatedEntity: 'donation',
      relatedId: donation.referenceNumber,
    });
  }

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `VERIFICATION_${status.toUpperCase().replace(/\s+/g, '_')}`,
    entityType: 'payment_verification',
    entityId: v.receiptCode,
    details: `Changed ${donation.referenceNumber} from ${previousStatus} to ${status}. Note: ${v.reviewerNotes || 'None'}`,
  });

  saveDb();
  res.json({ verification: v, donation });
});

// ============================================================================
// 7.8 SPONSORSHIPS MANAGEMENT
// ============================================================================
router.get('/sponsorships', requirePermission('sponsorships:read'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const sponsorships =
    actor.role === 'super_admin'
      ? db.sponsorships
      : db.sponsorships.map((s) => ({ ...s, beneficiaryId: null }));
  res.json({ sponsorships, payments: db.sponsorshipPayments });
});

router.post('/sponsorships', requirePermission('sponsorships:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const {
    beneficiaryId,
    sponsorshipType,
    ageRange,
    gender,
    educationalLevelAr,
    educationalLevelEn,
    generalLocationAr,
    generalLocationEn,
    monthlyAmount,
    publicSummaryAr,
    publicSummaryEn,
  } = req.body;

  if (!ageRange || !educationalLevelAr || !generalLocationAr || !monthlyAmount || !publicSummaryAr) {
    return res.status(400).json({ error: 'Required sponsorship case fields are missing.' });
  }

  const id = nextId('sponsorships');
  const sp = {
    id,
    caseCode: `ALBK-ORP-${100 + id}`,
    beneficiaryId: beneficiaryId ? Number(beneficiaryId) : null,
    sponsorUserId: null,
    sponsorshipType: (['comprehensive', 'educational', 'medical', 'nutritional'].includes(sponsorshipType)
      ? sponsorshipType
      : 'comprehensive') as 'comprehensive' | 'educational' | 'medical' | 'nutritional',
    ageRange: String(ageRange).trim(),
    gender: (gender === 'female' ? 'female' : 'male') as 'male' | 'female',
    educationalLevelAr: String(educationalLevelAr).trim(),
    educationalLevelEn: String(educationalLevelEn || educationalLevelAr).trim(),
    generalLocationAr: String(generalLocationAr).trim(),
    generalLocationEn: String(generalLocationEn || generalLocationAr).trim(),
    monthlyAmount: Number(monthlyAmount),
    currency: 'USD' as const,
    status: 'available' as const,
    startDate: null,
    endDate: null,
    publicSummaryAr: String(publicSummaryAr).trim(),
    publicSummaryEn: String(publicSummaryEn || publicSummaryAr).trim(),
    createdAt: new Date().toISOString(),
  };

  db.sponsorships.unshift(sp);
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_SPONSORSHIP_CASE',
    entityType: 'sponsorship',
    entityId: sp.caseCode,
    details: `Created anonymized sponsorship case ${sp.caseCode}.`,
  });
  saveDb();
  res.status(201).json({ sponsorship: sp });
});

router.put('/sponsorships/:id', requirePermission('sponsorships:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const sp = db.sponsorships.find((s) => s.id === id);
  if (!sp) return res.status(404).json({ error: 'Sponsorship case not found' });
  const nextAmount =
    req.body.monthlyAmount !== undefined ? Number(req.body.monthlyAmount) : sp.monthlyAmount;
  if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
    return res.status(400).json({ error: 'Monthly amount must be greater than zero.' });
  }
  Object.assign(sp, {
    status: ['available', 'pending', 'active', 'completed'].includes(req.body.status)
      ? req.body.status
      : sp.status,
    monthlyAmount: nextAmount,
    sponsorUserId: req.body.sponsorUserId !== undefined ? (req.body.sponsorUserId ? Number(req.body.sponsorUserId) : null) : sp.sponsorUserId,
    startDate: req.body.startDate ?? sp.startDate,
    endDate: req.body.endDate ?? sp.endDate,
  });
  saveDb();
  res.json({ sponsorship: sp });
});

// ============================================================================
// NEWS, VOLUNTEERS, CONTACT MESSAGES, AUDIT LOGS, SETTINGS, REPORTS
// ============================================================================
router.get('/news', requirePermission('news:write'), (_req, res) => {
  const db = getDb();
  res.json({ news: db.news });
});

router.post('/news', requirePermission('news:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const { categoryAr, categoryEn, titleAr, titleEn, excerptAr, excerptEn, contentAr, contentEn, coverImage, isFeatured, status } = req.body;
  if (!titleAr || !excerptAr || !contentAr) {
    return res.status(400).json({ error: 'News title, excerpt, and content are required.' });
  }
  const id = nextId('news');
  const article = {
    id,
    slug: `news-${id}-${Date.now()}`,
    categoryAr: String(categoryAr || 'أخبار المؤسسة'),
    categoryEn: String(categoryEn || 'Organization News'),
    titleAr: String(titleAr).trim(),
    titleEn: String(titleEn || titleAr).trim(),
    excerptAr: String(excerptAr).trim(),
    excerptEn: String(excerptEn || excerptAr).trim(),
    contentAr: String(contentAr).trim(),
    contentEn: String(contentEn || contentAr).trim(),
    coverImage: String(coverImage || '/src/assets/images/hero_albaraka_care_1795710651769.jpg'),
    isFeatured: Boolean(isFeatured),
    status: (['published', 'draft', 'archived'].includes(status) ? status : 'published') as 'published' | 'draft' | 'archived',
    publishedAt: new Date().toISOString(),
  };
  db.news.unshift(article);
  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREATE_NEWS',
    entityType: 'news',
    entityId: String(id),
    details: `Published news article "${article.titleEn}".`,
  });
  saveDb();
  res.status(201).json({ article });
});

router.put('/news/:id', requirePermission('news:write'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const item = db.news.find((n) => n.id === id);
  if (!item) return res.status(404).json({ error: 'Article not found' });
  Object.assign(item, {
    titleAr: req.body.titleAr ?? item.titleAr,
    titleEn: req.body.titleEn ?? item.titleEn,
    excerptAr: req.body.excerptAr ?? item.excerptAr,
    excerptEn: req.body.excerptEn ?? item.excerptEn,
    contentAr: req.body.contentAr ?? item.contentAr,
    contentEn: req.body.contentEn ?? item.contentEn,
    status: req.body.status ?? item.status,
    isFeatured: typeof req.body.isFeatured === 'boolean' ? req.body.isFeatured : item.isFeatured,
  });
  saveDb();
  res.json({ article: item });
});

router.get('/volunteers', requirePermission('volunteers:read'), (_req, res) => {
  const db = getDb();
  res.json({ applications: db.volunteerApplications });
});

router.patch('/volunteers/:id', requirePermission('volunteers:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const id = Number(req.params.id);
  const app = db.volunteerApplications.find((v) => v.id === id);
  if (!app) return res.status(404).json({ error: 'Application not found' });
  if (['pending', 'approved', 'rejected', 'waitlisted'].includes(req.body.status)) {
    app.status = req.body.status;
    if (app.userId) {
      createNotification({
        userId: app.userId,
        titleAr: `تحديث حالة طلب التطوع (${app.applicationCode})`,
        titleEn: `Volunteer Application Updated (${app.applicationCode})`,
        bodyAr: `أصبحت حالة طلب التطوع الخاص بك: ${app.status}.`,
        bodyEn: `Your volunteer application status is now: ${app.status}.`,
      });
    }
    addAuditLog({
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'UPDATE_VOLUNTEER_STATUS',
      entityType: 'volunteer_application',
      entityId: app.applicationCode,
      details: `Set status to ${app.status}.`,
    });
    saveDb();
  }
  res.json({ application: app });
});

router.get('/contacts', requirePermission('contacts:read'), (_req, res) => {
  const db = getDb();
  res.json({ messages: db.contactMessages });
});

router.patch('/contacts/:id', requirePermission('contacts:write'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const msg = db.contactMessages.find((m) => m.id === id);
  if (!msg) return res.status(404).json({ error: 'Message not found' });
  if (['new', 'in_progress', 'resolved'].includes(req.body.status)) msg.status = req.body.status;
  if (typeof req.body.adminReply === 'string') msg.adminReply = req.body.adminReply;
  saveDb();
  res.json({ message: msg });
});

router.get('/audit-logs', requirePermission('audit:read'), (_req, res) => {
  const db = getDb();
  res.json({ logs: db.auditLogs });
});

router.get('/settings', requirePermission('settings:write'), (_req, res) => {
  const db = getDb();
  res.json({
    awsConfig: getAwsRuntimeStatus(db.awsConfig),
    paymentMethods: db.paymentMethods,
  });
});

router.put('/settings/aws', requirePermission('settings:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const { region, s3Bucket, lambdaFunction, apiGatewayUrl, sesSender, textractEnabled, confidenceThreshold, requireReferenceMatch, allowAutoApproval } = req.body;

  Object.assign(db.awsConfig, {
    region: region ?? db.awsConfig.region,
    s3Bucket: s3Bucket ?? db.awsConfig.s3Bucket,
    lambdaFunction: lambdaFunction ?? db.awsConfig.lambdaFunction,
    apiGatewayUrl: apiGatewayUrl ?? db.awsConfig.apiGatewayUrl,
    sesSender: sesSender ?? db.awsConfig.sesSender,
    textractEnabled: typeof textractEnabled === 'boolean' ? textractEnabled : db.awsConfig.textractEnabled,
    confidenceThreshold: confidenceThreshold !== undefined ? Math.min(99, Math.max(50, Number(confidenceThreshold))) : db.awsConfig.confidenceThreshold,
    requireReferenceMatch: typeof requireReferenceMatch === 'boolean' ? requireReferenceMatch : db.awsConfig.requireReferenceMatch,
    allowAutoApproval: typeof allowAutoApproval === 'boolean' ? allowAutoApproval : db.awsConfig.allowAutoApproval,
  });

  db.awsConfig = getAwsRuntimeStatus(db.awsConfig);

  addAuditLog({
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'UPDATE_AWS_CONFIG',
    entityType: 'aws_config',
    entityId: '1',
    details: `Updated AWS verification rules (threshold: ${db.awsConfig.confidenceThreshold}%, autoApprove: ${db.awsConfig.allowAutoApproval}).`,
  });
  saveDb();
  res.json({ awsConfig: db.awsConfig });
});

router.put('/settings/payment-methods', requirePermission('settings:write'), (req: AuthedRequest, res) => {
  const db = getDb();
  if (Array.isArray(req.body.paymentMethods)) {
    db.paymentMethods = req.body.paymentMethods;
    saveDb();
  }
  res.json({ paymentMethods: db.paymentMethods });
});

// ============================================================================
// 10. REPORTS & ANALYTICS (Strictly RBAC- & Scope-enforced)
// ============================================================================
router.get('/reports/:type', requirePermission('reports:view'), (req: AuthedRequest, res) => {
  const db = getDb();
  const actor = getActor(req);
  const type = String(req.params.type || 'donations');
  const { status, fromDate, toDate } = req.query;

  const withinDates = (iso: string) => {
    const day = iso.slice(0, 10);
    if (typeof fromDate === 'string' && fromDate && day < fromDate) return false;
    if (typeof toDate === 'string' && toDate && day > toDate) return false;
    return true;
  };

  let rows: Record<string, unknown>[] = [];
  switch (type) {
    case 'beneficiaries':
      if (!hasPermission(actor.role as UserRole, 'beneficiaries:read')) {
        return res.status(403).json({ error: 'Not authorized for beneficiary reports' });
      }
      rows = db.beneficiaries
        .filter((b) =>
          actor.role === 'camp_manager'
            ? Boolean(b.campId && actor.assignedCampIds.includes(b.campId))
            : true
        )
        .filter((b) => (!status || status === 'all' || b.status === status) && withinDates(b.registrationDate))
        .map((b) => ({
          Code: b.beneficiaryCode,
          Name: b.fullName,
          Gender: b.gender,
          Education: b.educationalLevel,
          Location: b.generalLocation,
          CampID: b.campId ?? '-',
          Status: b.status,
          Registered: b.registrationDate,
        }));
      break;
    case 'families':
      if (!hasPermission(actor.role as UserRole, 'families:read')) {
        return res.status(403).json({ error: 'Not authorized for family reports' });
      }
      rows = db.families
        .filter((f) =>
          actor.role === 'camp_manager'
            ? Boolean(f.campId && actor.assignedCampIds.includes(f.campId))
            : true
        )
        .map((f) => ({
          Code: f.familyCode,
          Head: f.headName,
          Size: f.familySize,
          Children: f.childrenCount,
          Location: f.generalLocation,
          CampID: f.campId ?? '-',
          NeedLevel: f.humanitarianStatus,
        }));
      break;
    case 'guardians':
      if (!hasPermission(actor.role as UserRole, 'guardians:read')) {
        return res.status(403).json({ error: 'Not authorized for guardian reports' });
      }
      rows = db.guardians
        .filter((g) =>
          actor.role === 'camp_manager'
            ? Boolean(g.campId && actor.assignedCampIds.includes(g.campId))
            : true
        )
        .map((g) => ({
          Code: g.guardianCode,
          Name: g.fullName,
          Relationship: g.relationship,
          Location: g.generalLocation,
          CampID: g.campId ?? '-',
          Status: g.status,
        }));
      break;
    case 'camps':
      if (!hasPermission(actor.role as UserRole, 'camps:read')) {
        return res.status(403).json({ error: 'Not authorized for camp reports' });
      }
      rows = db.camps
        .filter((c) =>
          actor.role === 'camp_manager' ? actor.assignedCampIds.includes(c.id) : true
        )
        .map((c) => ({
          Code: c.campCode,
          NameAr: c.nameAr,
          NameEn: c.nameEn,
          Location: c.locationEn,
          Capacity: c.capacity,
          Families: db.families.filter((f) => f.campId === c.id && !f.archived).length,
          Beneficiaries: db.beneficiaries.filter((b) => b.campId === c.id && b.status !== 'archived').length,
          Status: c.status,
        }));
      break;
    case 'employees':
      if (!hasPermission(actor.role as UserRole, 'employees:read')) {
        return res.status(403).json({ error: 'Not authorized for employee reports' });
      }
      rows = db.employees
        .filter((e) =>
          actor.role === 'camp_manager'
            ? Boolean(e.campId && actor.assignedCampIds.includes(e.campId))
            : true
        )
        .map((e) => ({
          Code: e.employeeCode,
          Name: e.fullName,
          Title: e.jobTitle,
          Department: e.department,
          Role: e.assignedRole,
          CampID: e.campId ?? '-',
          Status: e.employmentStatus,
        }));
      break;
    case 'initiatives':
      if (!hasPermission(actor.role as UserRole, 'initiatives:read')) {
        return res.status(403).json({ error: 'Not authorized for initiative reports' });
      }
      rows = db.initiatives
        .filter((i) =>
          actor.role === 'initiative_manager' ? isInitiativeAssigned(actor, i) : true
        )
        .filter((i) => !status || status === 'all' || i.status === status)
        .map((i) => ({
          Slug: i.slug,
          TitleAr: i.titleAr,
          TitleEn: i.titleEn,
          Category: i.categorySlug,
          TargetUSD: i.targetAmount,
          CollectedUSD: i.collectedAmount,
          BeneficiariesReached: i.beneficiariesReached,
          Status: i.status,
        }));
      break;
    case 'sponsorships':
      if (!hasPermission(actor.role as UserRole, 'sponsorships:read')) {
        return res.status(403).json({ error: 'Not authorized for sponsorship reports' });
      }
      rows = db.sponsorships
        .filter((s) => !status || status === 'all' || s.status === status)
        .map((s) => ({
          CaseCode: s.caseCode,
          Type: s.sponsorshipType,
          AgeRange: s.ageRange,
          Location: s.generalLocationEn,
          MonthlyUSD: s.monthlyAmount,
          Status: s.status,
        }));
      break;
    case 'verifications':
      if (!hasPermission(actor.role as UserRole, 'verifications:read')) {
        return res.status(403).json({ error: 'Not authorized for verification reports' });
      }
      rows = db.paymentVerifications
        .filter((v) => !status || status === 'all' || v.status === status)
        .map((v) => ({
          ReceiptCode: v.receiptCode,
          Donor: v.donorName,
          ExpectedAmount: v.expectedAmount,
          ExtractedAmount: v.extractedAmount,
          ExpectedRef: v.expectedReference,
          ExtractedRef: v.extractedReference,
          Confidence: `${v.ocrConfidence}%`,
          Mode: v.executionMode,
          Status: v.status,
        }));
      break;
    case 'volunteers':
      if (!hasPermission(actor.role as UserRole, 'volunteers:read')) {
        return res.status(403).json({ error: 'Not authorized for volunteer reports' });
      }
      rows = db.volunteerApplications
        .filter((v) => !status || status === 'all' || v.status === status)
        .map((v) => ({
          Code: v.applicationCode,
          Name: v.fullName,
          Location: v.generalLocation,
          Interest: v.areasOfInterest,
          Availability: v.availability,
          Status: v.status,
        }));
      break;
    case 'monthly_financial':
    case 'donations':
    default: {
      const hasFullDonations = hasPermission(actor.role as UserRole, 'donations:read');
      const hasScopedDonations = hasPermission(actor.role as UserRole, 'donations:read_scoped');
      if (!hasFullDonations && !hasScopedDonations) {
        return res.status(403).json({ error: 'Not authorized for financial donation reports' });
      }
      const myInitIds = hasScopedDonations
        ? new Set(db.initiatives.filter((i) => isInitiativeAssigned(actor, i)).map((i) => i.id))
        : null;
      rows = db.donations
        .filter((d) => (!myInitIds ? true : Boolean(d.initiativeId && myInitIds.has(d.initiativeId))))
        .filter((d) => (!status || status === 'all' || d.verificationStatus === status) && withinDates(d.paymentDate))
        .map((d) => ({
          Reference: d.referenceNumber,
          Donor: d.donorName,
          Initiative: d.initiativeTitleEn,
          Amount: d.amount,
          Currency: d.currency,
          Method: d.paymentMethod,
          TxRef: d.transactionReference,
          PaymentDate: d.paymentDate,
          Status: d.verificationStatus,
        }));
      break;
    }
  }

  res.json({ type, rows });
});

router.get('/docs', requirePermission('dashboard:view'), (_req, res) => {
  const schemaPath = path.resolve(process.cwd(), 'docs', 'mysql_schema.sql');
  const archPath = path.resolve(process.cwd(), 'docs', 'ARCHITECTURE_PHP_AWS.md');
  const mysqlSchema = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, 'utf8') : '';
  const architectureGuide = fs.existsSync(archPath) ? fs.readFileSync(archPath, 'utf8') : '';
  res.json({ mysqlSchema, architectureGuide });
});

export default router;
