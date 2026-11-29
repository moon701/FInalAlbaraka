import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import {
  addAuditLog,
  createNotification,
  getDb,
  nextId,
  RECEIPTS_DIR,
  saveDb,
} from '../store.ts';
import type { AuthedRequest } from '../security.ts';
import { runReceiptVerification, storeReceiptFile } from '../awsAdapter.ts';
import type { Donation } from '../../src/types/platform.ts';

const router = Router();

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      if (!fs.existsSync(RECEIPTS_DIR)) fs.mkdirSync(RECEIPTS_DIR, { recursive: true });
      cb(null, RECEIPTS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.bin';
      const safeExt = ['.jpg', '.jpeg', '.png', '.pdf'].includes(ext) ? ext : '.bin';
      cb(null, `rcpt_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB max
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype.toLowerCase())) {
      cb(new Error('Unsupported receipt format. Allowed: JPG, JPEG, PNG, PDF.'));
      return;
    }
    cb(null, true);
  },
});

// Public homepage aggregated stats (computed dynamically from store)
router.get('/stats', (_req, res) => {
  const db = getDb();
  const activeInitiatives = db.initiatives.filter((i) => i.status === 'active').length;
  const approvedDonationsTotal = db.donations
    .filter((d) => d.verificationStatus === 'Approved')
    .reduce((sum, d) => sum + d.amount, 0);
  const initiativesCollectedTotal = db.initiatives.reduce((sum, i) => sum + i.collectedAmount, 0);
  const activeSponsors = db.sponsorships.filter((s) => s.status === 'active').length;
  const totalBeneficiaries =
    db.beneficiaries.filter((b) => b.status !== 'archived').length +
    db.initiatives.reduce((sum, i) => sum + i.beneficiariesReached, 0);

  res.json({
    isDemonstrationData: true,
    beneficiariesCount: totalBeneficiaries,
    registeredOrphansCount: db.beneficiaries.filter((b) => b.isOrphan && b.status !== 'archived').length,
    activeInitiativesCount: activeInitiatives,
    activeSponsorsCount: activeSponsors + 42, // includes historical sponsored cohort baseline
    totalDonationsUsd: approvedDonationsTotal + initiativesCollectedTotal,
  });
});

router.get('/initiatives', (req, res) => {
  const db = getDb();
  const { category, location, status, search } = req.query;
  let items = db.initiatives.filter((i) => i.status !== 'archived');

  if (typeof category === 'string' && category && category !== 'all') {
    items = items.filter((i) => i.categorySlug === category);
  }
  if (typeof status === 'string' && status && status !== 'all') {
    items = items.filter((i) => i.status === status);
  }
  if (typeof location === 'string' && location && location !== 'all') {
    items = items.filter(
      (i) =>
        i.locationAr.includes(location) ||
        i.locationEn.toLowerCase().includes(location.toLowerCase())
    );
  }
  if (typeof search === 'string' && search.trim()) {
    const q = search.trim().toLowerCase();
    items = items.filter(
      (i) =>
        i.titleAr.toLowerCase().includes(q) ||
        i.titleEn.toLowerCase().includes(q) ||
        i.descriptionAr.toLowerCase().includes(q) ||
        i.descriptionEn.toLowerCase().includes(q)
    );
  }

  res.json({
    categories: db.initiativeCategories,
    initiatives: items,
  });
});

// Public Anonymized Orphan Sponsorships — strictly scrubs any internal beneficiaryId/sponsorUserId
router.get('/sponsorships', (req, res) => {
  const db = getDb();
  const { ageRange, gender, location, status, education } = req.query;
  let items = db.sponsorships.map((s) => ({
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
    publicSummaryAr: s.publicSummaryAr,
    publicSummaryEn: s.publicSummaryEn,
  }));

  if (typeof ageRange === 'string' && ageRange && ageRange !== 'all') {
    items = items.filter((s) => s.ageRange === ageRange);
  }
  if (typeof gender === 'string' && gender && gender !== 'all') {
    items = items.filter((s) => s.gender === gender);
  }
  if (typeof status === 'string' && status && status !== 'all') {
    items = items.filter((s) => s.status === status);
  }
  if (typeof location === 'string' && location && location !== 'all') {
    items = items.filter(
      (s) =>
        s.generalLocationAr.includes(location) ||
        s.generalLocationEn.toLowerCase().includes(location.toLowerCase())
    );
  }
  if (typeof education === 'string' && education && education !== 'all') {
    items = items.filter(
      (s) =>
        s.educationalLevelAr.includes(education) ||
        s.educationalLevelEn.toLowerCase().includes(education.toLowerCase())
    );
  }

  res.json({ sponsorships: items });
});

router.get('/payment-methods', (_req, res) => {
  const db = getDb();
  res.json({
    paymentMethods: db.paymentMethods.filter((m) => m.enabled),
  });
});

// Submit Donation + Private Receipt Upload + Smart Verification Trigger
router.post('/donations', (req: AuthedRequest, res) => {
  upload.single('receipt')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Invalid receipt upload' });
      return;
    }

    const db = getDb();
    const {
      donorName,
      donorEmail,
      donorPhone,
      donationType,
      initiativeId,
      programSlug,
      sponsorshipCaseId,
      amount,
      currency,
      paymentMethod,
      transactionReference,
      paymentDate,
    } = req.body;

    if (!donorName || !donorEmail || !donorPhone || !amount || !paymentMethod || !transactionReference || !paymentDate) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      res.status(400).json({ error: 'All required donation fields must be completed.' });
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      res.status(400).json({ error: 'Donation amount must be greater than zero.' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Please upload a valid payment receipt (JPG, PNG, or PDF).' });
      return;
    }

    const parsedInitId = initiativeId ? Number(initiativeId) : null;
    const initiative = parsedInitId
      ? db.initiatives.find((i) => i.id === parsedInitId)
      : null;

    const parsedSpId = sponsorshipCaseId ? Number(sponsorshipCaseId) : null;
    if (parsedSpId !== null) {
      const spCase = db.sponsorships.find((s) => s.id === parsedSpId);
      if (!spCase || spCase.status === 'active' || spCase.status === 'completed') {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(400).json({ error: 'Selected sponsorship case is not available.' });
        return;
      }
    }

    const donationId = nextId('donations');
    const referenceNumber = `DON-2026-${String(1000 + donationId)}`;

    const isDuplicateReference = db.donations.some(
      (d) => d.transactionReference.trim().toUpperCase() === String(transactionReference).trim().toUpperCase()
    );

    const newDonation: Donation = {
      id: donationId,
      referenceNumber,
      donorUserId: req.auth?.uid ?? null,
      initiativeId: initiative ? initiative.id : null,
      initiativeTitleAr: initiative ? initiative.titleAr : 'تبرع عام - مدينة البركة',
      initiativeTitleEn: initiative ? initiative.titleEn : 'General Humanitarian Fund',
      programSlug: String(programSlug || 'general'),
      sponsorshipCaseId: parsedSpId,
      donorName: String(donorName).trim(),
      donorEmail: String(donorEmail).trim().toLowerCase(),
      donorPhone: String(donorPhone).trim(),
      donationType: (['one_time', 'sponsorship', 'in_kind', 'zakat'].includes(donationType)
        ? donationType
        : 'one_time') as 'one_time' | 'sponsorship' | 'in_kind' | 'zakat',
      amount: numericAmount,
      currency: (['USD', 'ILS', 'JOD', 'EUR'].includes(currency) ? currency : 'USD') as
        | 'USD'
        | 'ILS'
        | 'JOD'
        | 'EUR',
      paymentMethod: String(paymentMethod).trim(),
      transactionReference: String(transactionReference).trim(),
      paymentDate: String(paymentDate).trim(),
      verificationStatus: 'Pending',
      reviewedByUserId: null,
      reviewedAt: null,
      reviewNotes: '',
      createdAt: new Date().toISOString(),
    };

    const storedFile = await storeReceiptFile({
      localFilePath: req.file.path,
      localFilename: req.file.filename,
      originalFilename: req.file.originalname,
      mimeType: req.file.mimetype,
      donationReference: referenceNumber,
      awsConfig: db.awsConfig,
    });

    const docId = nextId('uploadedDocuments');
    db.uploadedDocuments.push({
      id: docId,
      ownerType: 'donation_receipt',
      ownerId: donationId,
      originalFilename: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSizeBytes: req.file.size,
      storageProvider: storedFile.storageProvider,
      storageKey: storedFile.storageKey,
      uploadedByUserId: req.auth?.uid ?? null,
      createdAt: new Date().toISOString(),
    });

    const receiptId = nextId('donationReceipts');
    const receiptCode = `RCP-2026-${String(receiptId).padStart(3, '0')}`;
    db.donationReceipts.push({
      id: receiptId,
      receiptCode,
      donationId,
      documentId: docId,
      uploadStatus: 'uploaded',
      createdAt: new Date().toISOString(),
    });

    // Run Smart Payment Verification (Demo Mode simulation or optional AWS Lambda/Textract)
    const verificationResult = await runReceiptVerification({
      expectedAmount: numericAmount,
      currency: newDonation.currency,
      expectedReference: newDonation.transactionReference,
      paymentDate: newDonation.paymentDate,
      donorName: newDonation.donorName,
      paymentMethod: newDonation.paymentMethod,
      originalFilename: req.file.originalname,
      storageKey: storedFile.storageKey,
      isDuplicateReference,
      awsConfig: db.awsConfig,
    });

    const initialStatus = verificationResult.initialStatus;
    newDonation.verificationStatus = initialStatus;
    if (initialStatus === 'Approved' || initialStatus === 'Rejected') {
      newDonation.reviewedAt = new Date().toISOString();
      newDonation.reviewNotes = verificationResult.ocr.statusReason;
    }

    if (initialStatus === 'Approved') {
      if (initiative) {
        initiative.collectedAmount += numericAmount;
      }
      if (newDonation.sponsorshipCaseId) {
        const sp = db.sponsorships.find((s) => s.id === newDonation.sponsorshipCaseId);
        if (sp && sp.status !== 'active') {
          sp.status = 'active';
          sp.sponsorUserId = newDonation.donorUserId;
          sp.startDate = new Date().toISOString().slice(0, 10);
        }
      }
    }

    db.donations.unshift(newDonation);

    const verificationId = nextId('paymentVerifications');
    db.paymentVerifications.unshift({
      id: verificationId,
      receiptId,
      receiptCode,
      donationId,
      donorName: newDonation.donorName,
      executionMode: verificationResult.executionMode,
      expectedAmount: numericAmount,
      extractedAmount: verificationResult.ocr.extractedAmount,
      currency: newDonation.currency,
      expectedReference: newDonation.transactionReference,
      extractedReference: verificationResult.ocr.extractedReference,
      submittedDate: newDonation.paymentDate,
      extractedDate: verificationResult.ocr.extractedDate,
      ocrConfidence: verificationResult.ocr.ocrConfidence,
      rawExtractedText: verificationResult.ocr.rawExtractedText,
      ruleChecks: verificationResult.ocr.ruleChecks,
      status: initialStatus,
      reviewerUserId: null,
      reviewerNotes: verificationResult.ocr.statusReason,
      verifiedAt: initialStatus === 'Approved' || initialStatus === 'Rejected' ? new Date().toISOString() : null,
      createdAt: new Date().toISOString(),
    });

    // Notify donor (if signed in) and Accountants/Super Admins
    if (req.auth?.uid) {
      createNotification({
        userId: req.auth.uid,
        titleAr: `تم استلام تبرعك (${referenceNumber})`,
        titleEn: `Donation Received (${referenceNumber})`,
        bodyAr: `تم استلام إيصال التبرع بمبلغ ${numericAmount} ${newDonation.currency} وهو الآن قيد المراجعة المالية.`,
        bodyEn: `Your donation receipt of ${numericAmount} ${newDonation.currency} has been received and is pending verification.`,
        relatedEntity: 'donation',
        relatedId: referenceNumber,
      });
    }

    db.users
      .filter((u) => u.role === 'accountant' || u.role === 'super_admin')
      .forEach((staff) => {
        createNotification({
          userId: staff.id,
          titleAr: `إيصال تبرع جديد بانتظار التدقيق (${receiptCode})`,
          titleEn: `New Receipt Pending Verification (${receiptCode})`,
          bodyAr: `تبرع بمبلغ ${numericAmount} ${newDonation.currency} من ${newDonation.donorName} بانتظار المراجعة.`,
          bodyEn: `A donation of ${numericAmount} ${newDonation.currency} from ${newDonation.donorName} requires financial verification.`,
          relatedEntity: 'payment_verification',
          relatedId: String(verificationId),
        });
      });

    addAuditLog({
      actorUserId: req.auth?.uid ?? null,
      actorName: newDonation.donorName,
      actorRole: req.auth?.role ?? 'public_donor',
      action: 'SUBMIT_DONATION',
      entityType: 'donation',
      entityId: referenceNumber,
      details: `Submitted ${numericAmount} ${newDonation.currency} via ${newDonation.paymentMethod}; receipt ${receiptCode} queued as ${initialStatus}.`,
    });

    saveDb();

    res.status(201).json({
      donation: {
        referenceNumber: newDonation.referenceNumber,
        donorName: newDonation.donorName,
        initiativeTitleAr: newDonation.initiativeTitleAr,
        initiativeTitleEn: newDonation.initiativeTitleEn,
        amount: newDonation.amount,
        currency: newDonation.currency,
        paymentMethod: newDonation.paymentMethod,
        verificationStatus: newDonation.verificationStatus,
        receiptCode,
        createdAt: newDonation.createdAt,
      },
    });
  });
});

// Public Donation Confirmation Lookup by Reference (minimal non-sensitive fields only)
router.get('/donations/confirmation/:referenceNumber', (req, res) => {
  const db = getDb();
  const ref = String(req.params.referenceNumber || '').trim().toUpperCase();
  const donation = db.donations.find((d) => d.referenceNumber.toUpperCase() === ref);
  if (!donation) {
    res.status(404).json({ error: 'Donation reference not found' });
    return;
  }
  const receipt = db.donationReceipts.find((r) => r.donationId === donation.id);
  res.json({
    donation: {
      referenceNumber: donation.referenceNumber,
      donorName: donation.donorName,
      initiativeTitleAr: donation.initiativeTitleAr,
      initiativeTitleEn: donation.initiativeTitleEn,
      amount: donation.amount,
      currency: donation.currency,
      paymentMethod: donation.paymentMethod,
      verificationStatus: donation.verificationStatus,
      receiptCode: receipt?.receiptCode ?? 'PENDING',
      createdAt: donation.createdAt,
    },
  });
});

router.get('/news', (_req, res) => {
  const db = getDb();
  const published = db.news
    .filter((n) => n.status === 'published')
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  res.json({ news: published });
});

router.post('/volunteers', (req: AuthedRequest, res) => {
  const db = getDb();
  const {
    fullName,
    phone,
    email,
    age,
    generalLocation,
    skills,
    areasOfInterest,
    previousExperience,
    availability,
    notes,
  } = req.body;

  if (!fullName || !phone || !email || !age || !generalLocation || !skills || !areasOfInterest || !availability) {
    res.status(400).json({ error: 'Please complete all required volunteer fields.' });
    return;
  }

  const numAge = Number(age);
  if (!Number.isFinite(numAge) || numAge < 16 || numAge > 85) {
    res.status(400).json({ error: 'Applicant age must be between 16 and 85.' });
    return;
  }

  const id = nextId('volunteerApplications');
  const applicationCode = `VOL-2026-${String(id).padStart(3, '0')}`;
  const app = {
    id,
    applicationCode,
    userId: req.auth?.uid ?? null,
    fullName: String(fullName).trim(),
    phone: String(phone).trim(),
    email: String(email).trim().toLowerCase(),
    age: numAge,
    generalLocation: String(generalLocation).trim(),
    skills: String(skills).trim(),
    areasOfInterest: String(areasOfInterest).trim(),
    previousExperience: String(previousExperience || '').trim(),
    availability: String(availability).trim(),
    notes: String(notes || '').trim(),
    status: 'pending' as const,
    createdAt: new Date().toISOString(),
  };

  db.volunteerApplications.unshift(app);
  addAuditLog({
    actorUserId: req.auth?.uid ?? null,
    actorName: app.fullName,
    actorRole: req.auth?.role ?? 'public_visitor',
    action: 'SUBMIT_VOLUNTEER_APPLICATION',
    entityType: 'volunteer_application',
    entityId: applicationCode,
    details: `Submitted volunteer application in ${app.areasOfInterest}.`,
  });
  saveDb();

  res.status(201).json({ applicationCode, status: app.status, createdAt: app.createdAt });
});

router.get('/volunteers/status', (req, res) => {
  const db = getDb();
  const code = String(req.query.code || '').trim().toUpperCase();
  const email = String(req.query.email || '').trim().toLowerCase();
  if (!code || !email) {
    res.status(400).json({ error: 'Application code and email are required.' });
    return;
  }
  const match = db.volunteerApplications.find(
    (v) => v.applicationCode.toUpperCase() === code && v.email.toLowerCase() === email
  );
  if (!match) {
    res.status(404).json({ error: 'No matching volunteer application found.' });
    return;
  }
  res.json({
    applicationCode: match.applicationCode,
    fullName: match.fullName,
    areasOfInterest: match.areasOfInterest,
    status: match.status,
    createdAt: match.createdAt,
  });
});

router.post('/contact', (req, res) => {
  const db = getDb();
  const { category, senderName, senderEmail, senderPhone, message } = req.body;
  if (!senderName || !senderEmail || !message) {
    res.status(400).json({ error: 'Name, email, and message are required.' });
    return;
  }
  const validCat = ['general', 'complaint', 'suggestion', 'partnership', 'volunteer', 'other'].includes(
    category
  )
    ? category
    : 'general';

  const id = nextId('contactMessages');
  db.contactMessages.unshift({
    id,
    category: validCat,
    senderName: String(senderName).trim(),
    senderEmail: String(senderEmail).trim().toLowerCase(),
    senderPhone: String(senderPhone || '').trim(),
    message: String(message).trim(),
    status: 'new',
    adminReply: '',
    createdAt: new Date().toISOString(),
  });
  saveDb();
  res.status(201).json({ id, status: 'new' });
});

// Smart Assistant powered by Gemini API (server-side)
router.post('/assistant', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  const { message, lang, history } = req.body as {
    message?: string;
    lang?: 'ar' | 'en';
    history?: Array<{ role: 'user' | 'model'; text: string }>;
  };

  if (!message || typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  const db = getDb();
  const activeInitiativesSummary = db.initiatives
    .filter((i) => i.status === 'active')
    .map(
      (i) =>
        `- ${lang === 'en' ? i.titleEn : i.titleAr} (Target: $${i.targetAmount}, Collected: $${i.collectedAmount}, Location: ${lang === 'en' ? i.locationEn : i.locationAr})`
    )
    .join('\n');

  const availableCasesCount = db.sponsorships.filter((s) => s.status === 'available').length;

  const systemInstruction = `You are the official Smart Humanitarian Assistant for Al-Baraka Orphan Care City (مدينة البركة لرعاية الأيتام).
Respond warmly, concisely, and accurately in ${lang === 'en' ? 'English' : 'Arabic'}.
Platform context (public non-sensitive data only):
Active Initiatives:
${activeInitiativesSummary}

Available Orphan Sponsorship Cases (anonymized): ${availableCasesCount} cases open on the Orphan Sponsorship page.
Donation & Verification Workflow:
1. Donors select an initiative or program on the Donation Checkout page, complete bank transfer / e-wallet details, and upload a receipt (JPG, PNG, or PDF).
2. Receipts enter "Pending" status and go through Smart Receipt Verification (AWS S3 -> Lambda -> Textract architecture, currently running in simulation mode when AWS credentials are unset) plus mandatory Accountant human review.
3. Volunteer applications can be submitted on the Volunteer Registration page and tracked via Application Code + Email.

STRICT PRIVACY & ACCURACY RULES:
- NEVER reveal private beneficiary names, national IDs, addresses, or phone numbers.
- NEVER invent or guess the verification status of any specific user's donation—instruct them to check the Donation Confirmation page or log into their Donor account.
- Keep answers well-structured and helpful.`;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const formattedHistory = Array.isArray(history)
      ? history.slice(-6).map((h) => ({
          role: h.role === 'model' ? 'model' : 'user',
          parts: [{ text: String(h.text).slice(0, 1000) }],
        }))
      : [];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        ...formattedHistory,
        { role: 'user', parts: [{ text: message.trim().slice(0, 1500) }] },
      ],
      config: {
        systemInstruction,
      },
    });

    res.json({
      reply: response.text ?? (lang === 'en' ? 'How can I assist you today?' : 'كيف يمكنني مساعدتك اليوم؟'),
    });
  } catch (err) {
    console.error('Gemini assistant error:', err);
    res.status(502).json({
      error:
        lang === 'en'
          ? 'Unable to reach the Smart Assistant service right now. Please try again shortly.'
          : 'تعذر الاتصال بالمساعد الذكي حاليًا، يرجى المحاولة بعد قليل.',
    });
  }
});

export default router;
