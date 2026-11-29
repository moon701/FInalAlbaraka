export type Lang = 'ar' | 'en';

export type UserRole =
  | 'super_admin'
  | 'initiative_manager'
  | 'camp_manager'
  | 'accountant'
  | 'data_entry'
  | 'guardian'
  | 'donor'
  | 'sponsor'
  | 'volunteer';

export type VerificationStatus =
  | 'Pending'
  | 'Processing'
  | 'Approved'
  | 'Rejected'
  | 'Requires Manual Review';

export interface RoleDefinition {
  id: number;
  slug: UserRole;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  permissions: string[];
}

export interface UserPublic {
  id: number;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  status: 'active' | 'inactive' | 'suspended';
  preferredLang: Lang;
  createdAt: string;
  guardianId?: number | null;
  assignedCampIds?: number[];
  assignedInitiativeIds?: number[];
}

export interface Camp {
  id: number;
  campCode: string;
  nameAr: string;
  nameEn: string;
  locationAr: string;
  locationEn: string;
  managerUserId: number | null;
  capacity: number;
  status: 'active' | 'inactive' | 'archived';
  notes: string;
  createdAt: string;
}

export interface CampActivity {
  id: number;
  campId: number;
  titleAr: string;
  titleEn: string;
  category: string;
  activityDate: string;
  participantsCount: number;
  status: 'planned' | 'completed';
  notes: string;
  createdAt: string;
}

export interface GuardianRequest {
  id: number;
  guardianId: number;
  userId: number;
  requestType: 'profile_update' | 'assistance' | 'school_support' | 'medical_support' | 'other';
  subject: string;
  details: string;
  status: 'pending' | 'in_review' | 'approved' | 'rejected';
  staffNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface VolunteerActivity {
  id: number;
  volunteerUserId: number | null;
  applicationCode: string | null;
  campId?: number | null;
  titleAr: string;
  titleEn: string;
  locationAr: string;
  locationEn: string;
  scheduledDate: string;
  roleAr: string;
  roleEn: string;
  status: 'upcoming' | 'assigned' | 'completed';
}

export interface InitiativeCategory {
  id: number;
  slug: string;
  nameAr: string;
  nameEn: string;
}

export interface Initiative {
  id: number;
  categorySlug: string;
  managerUserId: number | null;
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  coverImage: string;
  targetAmount: number;
  collectedAmount: number;
  budgetAmount: number;
  beneficiariesTarget: number;
  beneficiariesReached: number;
  locationAr: string;
  locationEn: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'completed' | 'upcoming' | 'paused' | 'archived';
  isFeatured: boolean;
  createdAt: string;
}

export interface SponsorshipCase {
  id: number;
  caseCode: string;
  beneficiaryId: number | null;
  sponsorUserId: number | null;
  sponsorshipType: 'comprehensive' | 'educational' | 'medical' | 'nutritional';
  ageRange: string;
  gender: 'male' | 'female';
  educationalLevelAr: string;
  educationalLevelEn: string;
  generalLocationAr: string;
  generalLocationEn: string;
  monthlyAmount: number;
  currency: 'USD' | 'ILS' | 'JOD' | 'EUR';
  status: 'available' | 'pending' | 'active' | 'completed';
  startDate: string | null;
  endDate: string | null;
  publicSummaryAr: string;
  publicSummaryEn: string;
  progressNoteAr?: string;
  progressNoteEn?: string;
  createdAt: string;
}

export interface SponsorshipPayment {
  id: number;
  sponsorshipId: number;
  donationId: number | null;
  billingMonth: string;
  amount: number;
  status: 'paid' | 'pending' | 'overdue';
  paidAt: string | null;
}

export interface Beneficiary {
  id: number;
  beneficiaryCode: string;
  fullName: string;
  nationalId: string;
  dateOfBirth: string;
  gender: 'male' | 'female';
  educationalLevel: string;
  isOrphan: boolean;
  familyId: number | null;
  guardianId: number | null;
  campId?: number | null;
  generalLocation: string;
  status: 'active' | 'sponsored' | 'graduated' | 'archived';
  registrationDate: string;
  notes: string;
  createdAt: string;
}

export interface FamilyMember {
  id: number;
  familyId: number;
  beneficiaryId: number | null;
  memberName: string;
  relationship: string;
  age: number;
  healthNotes: string;
}

export interface Family {
  id: number;
  familyCode: string;
  guardianId: number | null;
  campId?: number | null;
  headName: string;
  familySize: number;
  childrenCount: number;
  generalLocation: string;
  humanitarianStatus: 'critical' | 'high_need' | 'stable' | 'supported';
  housingCondition: string;
  assistanceHistory: string;
  notes: string;
  createdAt: string;
  archived: boolean;
}

export interface Guardian {
  id: number;
  userId: number | null;
  guardianCode: string;
  fullName: string;
  nationalId: string;
  phone: string;
  altPhone: string;
  relationship: string;
  campId?: number | null;
  generalLocation: string;
  status: 'active' | 'pending_review' | 'archived';
  createdAt: string;
}

export interface Employee {
  id: number;
  userId: number | null;
  employeeCode: string;
  fullName: string;
  jobTitle: string;
  department: string;
  phone: string;
  email: string;
  employmentStatus: 'active' | 'on_leave' | 'terminated';
  joiningDate: string;
  assignedRole: UserRole;
  campId?: number | null;
}

export interface PaymentMethodConfig {
  id: string;
  nameAr: string;
  nameEn: string;
  instructionsAr: string;
  instructionsEn: string;
  accountInfo: string;
  enabled: boolean;
}

export interface Donation {
  id: number;
  referenceNumber: string;
  donorUserId: number | null;
  initiativeId: number | null;
  initiativeTitleAr: string;
  initiativeTitleEn: string;
  programSlug: string;
  sponsorshipCaseId?: number | null;
  donorName: string;
  donorEmail: string;
  donorPhone: string;
  donationType: 'one_time' | 'sponsorship' | 'in_kind' | 'zakat';
  amount: number;
  currency: 'USD' | 'ILS' | 'JOD' | 'EUR';
  paymentMethod: string;
  transactionReference: string;
  paymentDate: string;
  verificationStatus: VerificationStatus;
  reviewedByUserId: number | null;
  reviewedAt: string | null;
  reviewNotes: string;
  createdAt: string;
}

export interface UploadedDocument {
  id: number;
  ownerType: 'donation_receipt' | 'family_doc' | 'beneficiary_doc' | 'initiative_media';
  ownerId: number;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  storageProvider: 'local_private' | 'aws_s3_private';
  storageKey: string;
  uploadedByUserId: number | null;
  createdAt: string;
}

export interface DonationReceipt {
  id: number;
  receiptCode: string;
  donationId: number;
  documentId: number;
  uploadStatus: 'uploaded' | 'failed';
  createdAt: string;
}

export interface PaymentVerification {
  id: number;
  receiptId: number;
  receiptCode: string;
  donationId: number;
  donorName: string;
  executionMode: 'aws_textract_lambda' | 'simulation_mode';
  expectedAmount: number;
  extractedAmount: number | null;
  currency: string;
  expectedReference: string;
  extractedReference: string | null;
  submittedDate: string;
  extractedDate: string | null;
  ocrConfidence: number;
  rawExtractedText: string;
  ruleChecks: {
    amountMatches: boolean;
    referenceMatches: boolean;
    dateWithinTolerance: boolean;
    confidenceAboveThreshold: boolean;
    noDuplicateReference: boolean;
  };
  status: VerificationStatus;
  reviewerUserId: number | null;
  reviewerNotes: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface NewsArticle {
  id: number;
  slug: string;
  categoryAr: string;
  categoryEn: string;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
  contentAr: string;
  contentEn: string;
  coverImage: string;
  isFeatured: boolean;
  status: 'published' | 'draft' | 'archived';
  publishedAt: string;
}

export interface VolunteerApplication {
  id: number;
  applicationCode: string;
  userId: number | null;
  fullName: string;
  phone: string;
  email: string;
  age: number;
  generalLocation: string;
  skills: string;
  areasOfInterest: string;
  previousExperience: string;
  availability: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected' | 'waitlisted';
  createdAt: string;
}

export interface ContactMessage {
  id: number;
  category: 'general' | 'complaint' | 'suggestion' | 'partnership' | 'volunteer' | 'other';
  senderName: string;
  senderEmail: string;
  senderPhone: string;
  message: string;
  status: 'new' | 'in_progress' | 'resolved';
  adminReply: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  channel: 'in_app' | 'aws_ses_email' | 'both';
  isRead: boolean;
  relatedEntity: string | null;
  relatedId: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  actorUserId: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface AwsConfigPublic {
  region: string;
  s3Bucket: string;
  lambdaFunction: string;
  apiGatewayUrl: string;
  sesSender: string;
  textractEnabled: boolean;
  confidenceThreshold: number;
  requireReferenceMatch: boolean;
  allowAutoApproval: boolean;
  simulationMode: boolean;
  credentialsConfigured: boolean;
}
