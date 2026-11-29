import fs from 'fs';
import path from 'path';
import type {
  AuditLog,
  AwsConfigPublic,
  Beneficiary,
  Camp,
  CampActivity,
  ContactMessage,
  Donation,
  DonationReceipt,
  Employee,
  Family,
  FamilyMember,
  Guardian,
  GuardianRequest,
  Initiative,
  InitiativeCategory,
  NewsArticle,
  NotificationItem,
  PaymentMethodConfig,
  PaymentVerification,
  RoleDefinition,
  SponsorshipCase,
  SponsorshipPayment,
  UploadedDocument,
  UserPublic,
  UserRole,
  VolunteerActivity,
  VolunteerApplication,
} from '../src/types/platform.ts';
import { registerAuthUserLookup, ROLE_PERMISSIONS } from './security.ts';
import { getAwsRuntimeStatus, isAwsConfigured } from './awsAdapter.ts';

export interface StoredUser extends UserPublic {
  passwordHash: string;
  tokenVersion?: number;
  resetTokenHash?: string | null;
  resetExpiresAt?: number | null;
}

export interface DatabaseState {
  adminClaimed: boolean;
  nextIds: Record<string, number>;
  roles: RoleDefinition[];
  users: StoredUser[];
  camps: Camp[];
  campActivities: CampActivity[];
  guardians: Guardian[];
  families: Family[];
  familyMembers: FamilyMember[];
  beneficiaries: Beneficiary[];
  employees: Employee[];
  initiativeCategories: InitiativeCategory[];
  initiatives: Initiative[];
  sponsorships: SponsorshipCase[];
  sponsorshipPayments: SponsorshipPayment[];
  paymentMethods: PaymentMethodConfig[];
  donations: Donation[];
  uploadedDocuments: UploadedDocument[];
  donationReceipts: DonationReceipt[];
  paymentVerifications: PaymentVerification[];
  news: NewsArticle[];
  volunteerApplications: VolunteerApplication[];
  volunteerActivities: VolunteerActivity[];
  guardianRequests: GuardianRequest[];
  contactMessages: ContactMessage[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  awsConfig: AwsConfigPublic;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'albaraka_store.json');
export const RECEIPTS_DIR = path.resolve(process.cwd(), 'uploads', 'receipts');

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(RECEIPTS_DIR)) fs.mkdirSync(RECEIPTS_DIR, { recursive: true });
}

function createInitialState(): DatabaseState {
  const credentialsConfigured = isAwsConfigured();

  const roles: RoleDefinition[] = [
    {
      id: 1,
      slug: 'super_admin',
      nameAr: 'المدير العام / المشرف الأعلى',
      nameEn: 'Super Administrator',
      descriptionAr: 'صلاحيات كاملة لإدارة المنصة والمستخدمين والإعدادات والتقارير.',
      descriptionEn: 'Full access to all platform modules, user roles, AWS settings, and reports.',
      permissions: ROLE_PERMISSIONS.super_admin,
    },
    {
      id: 2,
      slug: 'initiative_manager',
      nameAr: 'مدير المبادرات',
      nameEn: 'Initiative Manager',
      descriptionAr: 'إدارة المبادرات الإنسانية والميزانيات ومتابعة الإنجاز والأخبار.',
      descriptionEn: 'Manage humanitarian initiatives, budgets, progress metrics, and news.',
      permissions: ROLE_PERMISSIONS.initiative_manager,
    },
    {
      id: 3,
      slug: 'accountant',
      nameAr: 'المحاسب / المدير المالي',
      nameEn: 'Accountant / Finance Manager',
      descriptionAr: 'تدقيق التبرعات ومراجعة إيصالات الدفع والتحقق الذكي والتقارير المالية.',
      descriptionEn: 'Verify donations, audit payment receipts, review OCR results, and export financial reports.',
      permissions: ROLE_PERMISSIONS.accountant,
    },
    {
      id: 4,
      slug: 'data_entry',
      nameAr: 'مدخل البيانات',
      nameEn: 'Data Entry Operator',
      descriptionAr: 'تسجيل وتحديث بيانات المستفيدين والأسر والأوصياء مع فحص التكرار.',
      descriptionEn: 'Register and maintain beneficiaries, families, and guardians with duplicate detection.',
      permissions: ROLE_PERMISSIONS.data_entry,
    },
    {
      id: 5,
      slug: 'guardian',
      nameAr: 'ولي الأمر / الوصي',
      nameEn: 'Guardian',
      descriptionAr: 'عرض بيانات الأسرة والأطفال المصرح بهم فقط.',
      descriptionEn: 'Restricted access to authorized family and linked children records only.',
      permissions: ROLE_PERMISSIONS.guardian,
    },
    {
      id: 6,
      slug: 'donor',
      nameAr: 'متبرع',
      nameEn: 'Donor',
      descriptionAr: 'تقديم التبرعات وتتبع حالة التحقق من الإيصالات والإشعارات.',
      descriptionEn: 'Submit donations, track receipt verification status, and view notifications.',
      permissions: ROLE_PERMISSIONS.donor,
    },
    {
      id: 7,
      slug: 'sponsor',
      nameAr: 'كفيل يتيم',
      nameEn: 'Sponsor',
      descriptionAr: 'إدارة الكفالات النشطة ومتابعة الدفعات الشهرية والتقارير الدورية.',
      descriptionEn: 'Manage active orphan sponsorships, monthly payments, and updates.',
      permissions: ROLE_PERMISSIONS.sponsor,
    },
    {
      id: 8,
      slug: 'volunteer',
      nameAr: 'متطوع',
      nameEn: 'Volunteer',
      descriptionAr: 'متابعة حالة طلب التطوع والأنشطة الميدانية.',
      descriptionEn: 'Track volunteer application status and field opportunities.',
      permissions: ROLE_PERMISSIONS.volunteer,
    },
    {
      id: 9,
      slug: 'camp_manager',
      nameAr: 'مدير المخيم',
      nameEn: 'Camp Manager',
      descriptionAr: 'إدارة المخيمات المخصصة والمستفيدين والأسر والأوصياء والأنشطة الميدانية ضمن النطاق المصرح.',
      descriptionEn: 'Manage assigned camps, camp beneficiaries, families, guardians, staff, and camp activities.',
      permissions: ROLE_PERMISSIONS.camp_manager,
    },
  ];

  const camps: Camp[] = [
    {
      id: 1,
      campCode: 'CMP-001',
      nameAr: 'مخيم البركة المركزي',
      nameEn: 'Al-Baraka Central Camp',
      locationAr: 'القطاع الأوسط',
      locationEn: 'Central District',
      managerUserId: null,
      capacity: 350,
      status: 'active',
      notes: 'المخيم الرئيسي لرعاية الأسر والأيتام في القطاع الأوسط.',
      createdAt: '2026-03-01T08:00:00Z',
    },
    {
      id: 2,
      campCode: 'CMP-002',
      nameAr: 'مخيم الأمل - خانيونس',
      nameEn: 'Al-Amal Camp - Khan Younis',
      locationAr: 'خانيونس',
      locationEn: 'Khan Younis',
      managerUserId: null,
      capacity: 220,
      status: 'active',
      notes: 'يستضيف أسر الأيتام في محافظة خانيونس مع نقطة طبية.',
      createdAt: '2026-04-01T08:00:00Z',
    },
    {
      id: 3,
      campCode: 'CMP-003',
      nameAr: 'مخيم النور - رفح',
      nameEn: 'Al-Noor Camp - Rafah',
      locationAr: 'رفح',
      locationEn: 'Rafah',
      managerUserId: null,
      capacity: 180,
      status: 'active',
      notes: 'مركز إيواء ودعم تعليمي للأسر في منطقة رفح.',
      createdAt: '2026-05-01T08:00:00Z',
    },
  ];

  const campActivities: CampActivity[] = [
    {
      id: 1,
      campId: 1,
      titleAr: 'توزيع الطرود الغذائية الأسبوعي - المخيم المركزي',
      titleEn: 'Weekly Food Parcel Distribution - Central Camp',
      category: 'food',
      activityDate: '2026-11-28',
      participantsCount: 140,
      status: 'planned',
      notes: 'إشراف مشترك مع فريق المتطوعين.',
      createdAt: '2026-11-20T09:00:00Z',
    },
    {
      id: 2,
      campId: 1,
      titleAr: 'ورشة الدعم النفسي والتربوي للأطفال',
      titleEn: 'Children Psychosocial Support Workshop',
      category: 'education',
      activityDate: '2026-11-18',
      participantsCount: 65,
      status: 'completed',
      notes: 'مشاركة متميزة من طلبة المرحلة الابتدائية.',
      createdAt: '2026-11-15T10:00:00Z',
    },
    {
      id: 3,
      campId: 2,
      titleAr: 'يوم الفحص الطبي الوقائي للأسر',
      titleEn: 'Preventive Medical Screening Day',
      category: 'healthcare',
      activityDate: '2026-12-02',
      participantsCount: 90,
      status: 'planned',
      notes: 'فحص أطفال الأسر المقيمة في مخيم الأمل.',
      createdAt: '2026-11-22T11:00:00Z',
    },
  ];

  const initiativeCategories: InitiativeCategory[] = [
    { id: 1, slug: 'education', nameAr: 'التعليم', nameEn: 'Education' },
    { id: 2, slug: 'food', nameAr: 'الإغاثة الغذائية', nameEn: 'Food Assistance' },
    { id: 3, slug: 'clothing', nameAr: 'الكسوة', nameEn: 'Clothing' },
    { id: 4, slug: 'healthcare', nameAr: 'الرعاية الصحية', nameEn: 'Healthcare' },
    { id: 5, slug: 'emergency', nameAr: 'الإغاثة الطارئة', nameEn: 'Emergency Relief' },
    { id: 6, slug: 'shelter', nameAr: 'المأوى والشتاء', nameEn: 'Shelter' },
    { id: 7, slug: 'orphan_support', nameAr: 'رعاية الأيتام', nameEn: 'Orphan Support' },
  ];

  const initiatives: Initiative[] = [
    {
      id: 1,
      categorySlug: 'education',
      managerUserId: null,
      slug: 'back-to-school-orphan-kits',
      titleAr: 'الحقيبة المدرسية والمنح التعليمية للأيتام',
      titleEn: 'Back-to-School Kits & Tuition Grants',
      descriptionAr:
        'توفير حقائب مدرسية متكاملة وقرطاسية ورسوم دراسية لطلبة مدينة البركة في المراحل الأساسية والثانوية لضمان استمرارهم في التعليم دون انقطاع.',
      descriptionEn:
        'Providing complete school backpacks, textbooks, stationery, and tuition assistance for orphaned students across primary and secondary grades.',
      coverImage: '/src/assets/images/initiative_education_kits_1795710652691.jpg',
      targetAmount: 25000,
      collectedAmount: 18450,
      budgetAmount: 25000,
      beneficiariesTarget: 420,
      beneficiariesReached: 310,
      locationAr: 'القطاع الأوسط - غزة',
      locationEn: 'Central Governorate',
      startDate: '2026-08-15',
      endDate: '2026-12-30',
      status: 'active',
      isFeatured: true,
      createdAt: '2026-08-15T09:00:00Z',
    },
    {
      id: 2,
      categorySlug: 'food',
      managerUserId: null,
      slug: 'monthly-family-food-baskets',
      titleAr: 'السلال الغذائية الشهرية لأسر الأيتام',
      titleEn: 'Monthly Nutrition & Food Baskets',
      descriptionAr:
        'توزيع طرود غذائية متوازنة تحتوي على المواد الأساسية وزيت الزيتون والبقوليات والحبوب شهريًا للأسر المسجلة والأشد احتياجًا.',
      descriptionEn:
        'Distributing balanced monthly family food parcels containing staple grains, olive oil, lentils, and nutritional essentials to registered households.',
      coverImage: '/src/assets/images/initiative_food_baskets_1795710652788.jpg',
      targetAmount: 40000,
      collectedAmount: 31200,
      budgetAmount: 40000,
      beneficiariesTarget: 650,
      beneficiariesReached: 515,
      locationAr: 'محافظة خانيونس',
      locationEn: 'Khan Younis District',
      startDate: '2026-07-01',
      endDate: '2026-12-31',
      status: 'active',
      isFeatured: true,
      createdAt: '2026-07-01T08:30:00Z',
    },
    {
      id: 3,
      categorySlug: 'healthcare',
      managerUserId: null,
      slug: 'pediatric-clinic-medicine-fund',
      titleAr: 'عيادة الطفل السليم وتوفير الأدوية المزمنة',
      titleEn: 'Pediatric Care Clinic & Essential Medicine',
      descriptionAr:
        'تغطية الفحوصات الطبية الدورية للأطفال الأيتام، الرعاية السنية والنفسية، وتوفير الأدوية الضرورية بالتعاون مع العيادات المجتمعية.',
      descriptionEn:
        'Funding routine pediatric checkups, psychosocial care, dental screening, and essential prescriptions for children in Al-Baraka care.',
      coverImage: '/src/assets/images/initiative_healthcare_clinic_1795710654075.jpg',
      targetAmount: 30000,
      collectedAmount: 19800,
      budgetAmount: 30000,
      beneficiariesTarget: 380,
      beneficiariesReached: 245,
      locationAr: 'مدينة البركة - المجمع الطبي',
      locationEn: 'Al-Baraka Medical Wing',
      startDate: '2026-09-01',
      endDate: '2027-02-28',
      status: 'active',
      isFeatured: true,
      createdAt: '2026-09-01T10:00:00Z',
    },
    {
      id: 4,
      categorySlug: 'clothing',
      managerUserId: null,
      slug: 'winter-warmth-clothing-shelter',
      titleAr: 'حملة دفء الشتاء: الكسوة والبطانيات',
      titleEn: 'Winter Warmth: Clothing & Blankets',
      descriptionAr:
        'تجهيز معاطف شتوية وأحذية وبطانيات صوفية ومستلزمات تدفئة آمنة لحماية الأطفال والأسر المتضررة خلال فصل الشتاء.',
      descriptionEn:
        'Providing winter coats, footwear, heavy wool blankets, and safe heating kits to protect orphan families through winter.',
      coverImage: '/src/assets/images/initiative_winter_shelter_1795710653735.jpg',
      targetAmount: 22000,
      collectedAmount: 14600,
      budgetAmount: 22000,
      beneficiariesTarget: 500,
      beneficiariesReached: 330,
      locationAr: 'شمال ووسط القطاع',
      locationEn: 'North & Central Districts',
      startDate: '2026-10-10',
      endDate: '2027-01-31',
      status: 'active',
      isFeatured: false,
      createdAt: '2026-10-10T08:00:00Z',
    },
    {
      id: 5,
      categorySlug: 'orphan_support',
      managerUserId: null,
      slug: 'psychosocial-learning-clubs',
      titleAr: 'نوادي الدعم النفسي والمهارات الإبداعية',
      titleEn: 'Psychosocial & Creative Learning Clubs',
      descriptionAr:
        'برامج تربوية وأنشطة فنية ورياضية أسبوعية لبناء الثقة بالنفس وتعزيز الاندماج الاجتماعي للأطفال في مدينة البركة.',
      descriptionEn:
        'Weekly educational enrichment, arts, and trauma-informed psychosocial workshops supporting confidence and resilience.',
      coverImage: '/src/assets/images/hero_albaraka_care_1795710651769.jpg',
      targetAmount: 15000,
      collectedAmount: 15000,
      budgetAmount: 15000,
      beneficiariesTarget: 260,
      beneficiariesReached: 260,
      locationAr: 'مقر مدينة البركة',
      locationEn: 'Al-Baraka Campus',
      startDate: '2026-04-01',
      endDate: '2026-10-30',
      status: 'completed',
      isFeatured: false,
      createdAt: '2026-04-01T08:00:00Z',
    },
  ];

  const guardians: Guardian[] = [
    {
      id: 1,
      userId: null,
      guardianCode: 'GRD-2026-001',
      fullName: 'أمينة خليل النجار (نموذج تجريبي)',
      nationalId: '900112233',
      phone: '+970-59-000-1101',
      altPhone: '+970-59-000-1102',
      relationship: 'الأم / Mother',
      campId: 1,
      generalLocation: 'القطاع الأوسط',
      status: 'active',
      createdAt: '2026-03-10T09:00:00Z',
    },
    {
      id: 2,
      userId: null,
      guardianCode: 'GRD-2026-002',
      fullName: 'سالم محمود أبو طه (نموذج تجريبي)',
      nationalId: '900445566',
      phone: '+970-59-000-2201',
      altPhone: '',
      relationship: 'الجد / Grandfather',
      campId: 2,
      generalLocation: 'خانيونس',
      status: 'active',
      createdAt: '2026-04-12T10:15:00Z',
    },
    {
      id: 3,
      userId: null,
      guardianCode: 'GRD-2026-003',
      fullName: 'فاطمة عبد الله المصري (نموذج تجريبي)',
      nationalId: '900778899',
      phone: '+970-59-000-3301',
      altPhone: '+970-59-000-3302',
      relationship: 'الأم / Mother',
      campId: 3,
      generalLocation: 'رفح',
      status: 'active',
      createdAt: '2026-05-04T11:30:00Z',
    },
  ];

  const families: Family[] = [
    {
      id: 1,
      familyCode: 'FAM-2026-101',
      guardianId: 1,
      campId: 1,
      headName: 'أسرة أمينة النجار (تجريبي)',
      familySize: 5,
      childrenCount: 3,
      generalLocation: 'القطاع الأوسط',
      humanitarianStatus: 'high_need',
      housingCondition: 'شقة مستأجرة - بحاجة لدعم الإيجار',
      assistanceHistory: 'سلة غذائية شهرية + حقائب مدرسية',
      notes: 'تتابع الأسرة بانتظام مع القسم الاجتماعي.',
      createdAt: '2026-03-10T09:15:00Z',
      archived: false,
    },
    {
      id: 2,
      familyCode: 'FAM-2026-102',
      guardianId: 2,
      campId: 2,
      headName: 'أسرة سالم أبو طه (تجريبي)',
      familySize: 4,
      childrenCount: 2,
      generalLocation: 'خانيونس',
      humanitarianStatus: 'critical',
      housingCondition: 'سكن مشترك محدود الموارد',
      assistanceHistory: 'رعاية صحية للأطفال + دعم شتوي',
      notes: 'تحتاج متابعة طبية دورية.',
      createdAt: '2026-04-12T10:30:00Z',
      archived: false,
    },
    {
      id: 3,
      familyCode: 'FAM-2026-103',
      guardianId: 3,
      campId: 3,
      headName: 'أسرة فاطمة المصري (تجريبي)',
      familySize: 6,
      childrenCount: 4,
      generalLocation: 'رفح',
      humanitarianStatus: 'supported',
      housingCondition: 'منزل عائلي مستقر نسبيًا',
      assistanceHistory: 'كفالة تعليمية + طرود غذائية',
      notes: 'الأبناء منتظمون في الدراسة.',
      createdAt: '2026-05-04T11:45:00Z',
      archived: false,
    },
  ];

  const beneficiaries: Beneficiary[] = [
    {
      id: 1,
      beneficiaryCode: 'BEN-2026-001',
      fullName: 'يوسف أحمد النجار (نموذج)',
      nationalId: '410000101',
      dateOfBirth: '2016-05-14',
      gender: 'male',
      educationalLevel: 'المرحلة الابتدائية',
      isOrphan: true,
      familyId: 1,
      guardianId: 1,
      campId: 1,
      generalLocation: 'القطاع الأوسط',
      status: 'active',
      registrationDate: '2026-03-12',
      notes: 'متفوق في الرياضيات ومشارك في نادي القراءة.',
      createdAt: '2026-03-12T09:00:00Z',
    },
    {
      id: 2,
      beneficiaryCode: 'BEN-2026-002',
      fullName: 'سلمى أحمد النجار (نموذج)',
      nationalId: '410000102',
      dateOfBirth: '2013-09-22',
      gender: 'female',
      educationalLevel: 'المرحلة الإعدادية',
      isOrphan: true,
      familyId: 1,
      guardianId: 1,
      campId: 1,
      generalLocation: 'القطاع الأوسط',
      status: 'sponsored',
      registrationDate: '2026-03-12',
      notes: 'تتلقى كفالة تعليمية شهرية.',
      createdAt: '2026-03-12T09:10:00Z',
    },
    {
      id: 3,
      beneficiaryCode: 'BEN-2026-003',
      fullName: 'عمر طارق أبو طه (نموذج)',
      nationalId: '410000201',
      dateOfBirth: '2018-02-08',
      gender: 'male',
      educationalLevel: 'رياض الأطفال / الصف الأول',
      isOrphan: true,
      familyId: 2,
      guardianId: 2,
      campId: 2,
      generalLocation: 'خانيونس',
      status: 'active',
      registrationDate: '2026-04-14',
      notes: 'يحتاج إلى متابعة تغذية دورية.',
      createdAt: '2026-04-14T10:00:00Z',
    },
    {
      id: 4,
      beneficiaryCode: 'BEN-2026-004',
      fullName: 'مريم خالد المصري (نموذج)',
      nationalId: '410000301',
      dateOfBirth: '2011-11-03',
      gender: 'female',
      educationalLevel: 'المرحلة الثانوية',
      isOrphan: true,
      familyId: 3,
      guardianId: 3,
      campId: 3,
      generalLocation: 'رفح',
      status: 'active',
      registrationDate: '2026-05-06',
      notes: 'مهتمة بالعلوم والحاسوب.',
      createdAt: '2026-05-06T12:00:00Z',
    },
  ];

  const familyMembers: FamilyMember[] = [
    { id: 1, familyId: 1, beneficiaryId: 1, memberName: 'يوسف (طفل)', relationship: 'ابن', age: 10, healthNotes: 'سليم' },
    { id: 2, familyId: 1, beneficiaryId: 2, memberName: 'سلمى (طفلة)', relationship: 'ابنة', age: 13, healthNotes: 'سليمة' },
    { id: 3, familyId: 2, beneficiaryId: 3, memberName: 'عمر (طفل)', relationship: 'حفيد', age: 8, healthNotes: 'متابعة غذائية' },
    { id: 4, familyId: 3, beneficiaryId: 4, memberName: 'مريم (طالبة)', relationship: 'ابنة', age: 15, healthNotes: 'سليمة' },
  ];

  // Publicly visible orphan sponsorship cases — STRICTLY ANONYMIZED (NO real names, IDs, addresses, or phones)
  const sponsorships: SponsorshipCase[] = [
    {
      id: 1,
      caseCode: 'ALBK-ORP-101',
      beneficiaryId: 1,
      sponsorUserId: null,
      sponsorshipType: 'comprehensive',
      ageRange: '9–11',
      gender: 'male',
      educationalLevelAr: 'المرحلة الابتدائية',
      educationalLevelEn: 'Primary School',
      generalLocationAr: 'القطاع الأوسط',
      generalLocationEn: 'Central District',
      monthlyAmount: 60,
      currency: 'USD',
      status: 'available',
      startDate: null,
      endDate: null,
      publicSummaryAr: 'طفل مجتهد في الصف الرابع الابتدائي، يشارك في أنشطة القراءة والرسم ويحتاج إلى كفالة شاملة تغطي التعليم والغذاء.',
      publicSummaryEn: 'Dedicated 4th-grade student active in reading clubs, seeking comprehensive monthly support covering schooling and nutrition.',
      createdAt: '2026-09-01T09:00:00Z',
    },
    {
      id: 2,
      caseCode: 'ALBK-ORP-102',
      beneficiaryId: 2,
      sponsorUserId: null,
      sponsorshipType: 'educational',
      ageRange: '12–14',
      gender: 'female',
      educationalLevelAr: 'المرحلة الإعدادية',
      educationalLevelEn: 'Middle School',
      generalLocationAr: 'القطاع الأوسط',
      generalLocationEn: 'Central District',
      monthlyAmount: 50,
      currency: 'USD',
      status: 'active',
      startDate: '2026-06-01',
      endDate: '2027-06-01',
      publicSummaryAr: 'طالبة متفوقة في المرحلة الإعدادية، كفالتها الحالية تغطي المستلزمات الدراسية والدروس المساندة.',
      publicSummaryEn: 'High-achieving middle school student currently receiving educational sponsorship for supplies and tutoring.',
      progressNoteAr: 'انتظمت الطالبة في الفصل الدراسي الأول بمعدل 94% وتستفيد من نادي القراءة والدعم التربوي.',
      progressNoteEn: 'Completed term 1 with 94% standing and actively participates in reading & tutoring clubs.',
      createdAt: '2026-06-01T09:00:00Z',
    },
    {
      id: 3,
      caseCode: 'ALBK-ORP-103',
      beneficiaryId: 3,
      sponsorUserId: null,
      sponsorshipType: 'nutritional',
      ageRange: '6–8',
      gender: 'male',
      educationalLevelAr: 'المرحلة الابتدائية',
      educationalLevelEn: 'Early Primary',
      generalLocationAr: 'محافظة خانيونس',
      generalLocationEn: 'Khan Younis',
      monthlyAmount: 55,
      currency: 'USD',
      status: 'available',
      startDate: null,
      endDate: null,
      publicSummaryAr: 'طفل في الصف الثاني الأساسي يقيم في رعاية جده، يحتاج إلى كفالة غذائية وصحية شهرية منتظمة.',
      publicSummaryEn: 'Second-grade boy cared for by his grandfather, seeking monthly nutritional and pediatric support.',
      createdAt: '2026-09-10T09:00:00Z',
    },
    {
      id: 4,
      caseCode: 'ALBK-ORP-104',
      beneficiaryId: 4,
      sponsorUserId: null,
      sponsorshipType: 'educational',
      ageRange: '15–17',
      gender: 'female',
      educationalLevelAr: 'المرحلة الثانوية',
      educationalLevelEn: 'High School',
      generalLocationAr: 'محافظة رفح',
      generalLocationEn: 'Rafah District',
      monthlyAmount: 75,
      currency: 'USD',
      status: 'available',
      startDate: null,
      endDate: null,
      publicSummaryAr: 'طالبة في المرحلة الثانوية تطمح لدراسة البرمجة والعلوم، تسهم الكفالة في تأمين الرسوم والمراجع.',
      publicSummaryEn: 'High school student aspiring to study computer science; sponsorship helps cover tuition and learning tools.',
      createdAt: '2026-09-18T09:00:00Z',
    },
    {
      id: 5,
      caseCode: 'ALBK-ORP-105',
      beneficiaryId: null,
      sponsorUserId: null,
      sponsorshipType: 'medical',
      ageRange: '6–8',
      gender: 'female',
      educationalLevelAr: 'رياض الأطفال',
      educationalLevelEn: 'Kindergarten',
      generalLocationAr: 'مدينة غزة',
      generalLocationEn: 'Gaza City',
      monthlyAmount: 65,
      currency: 'USD',
      status: 'available',
      startDate: null,
      endDate: null,
      publicSummaryAr: 'طفلة في مرحلة رياض الأطفال تحتاج إلى كفالة رعاية صحية ومتابعة طبية شهرية.',
      publicSummaryEn: 'Kindergarten child needing monthly healthcare and developmental checkup sponsorship.',
      createdAt: '2026-10-02T09:00:00Z',
    },
  ];

  const sponsorshipPayments: SponsorshipPayment[] = [
    { id: 1, sponsorshipId: 2, donationId: 2, billingMonth: '2026-10', amount: 50, status: 'paid', paidAt: '2026-10-05T10:00:00Z' },
    { id: 2, sponsorshipId: 2, donationId: null, billingMonth: '2026-11', amount: 50, status: 'pending', paidAt: null },
  ];

  const employees: Employee[] = [
    {
      id: 1,
      userId: null,
      employeeCode: 'EMP-001',
      fullName: 'أمل إسماعيل (فريق الإدارة)',
      jobTitle: 'مديرة المنصة والعمليات',
      department: 'الإدارة التنفيذية',
      phone: '+970-59-100-0001',
      email: 'director@albaraka.org',
      employmentStatus: 'active',
      joiningDate: '2025-01-15',
      assignedRole: 'super_admin',
    },
    {
      id: 2,
      userId: null,
      employeeCode: 'EMP-002',
      fullName: 'ديالا شعث (فريق البرامج)',
      jobTitle: 'مديرة المبادرات الإنسانية',
      department: 'البرامج والمشاريع',
      phone: '+970-59-100-0002',
      email: 'initiatives@albaraka.org',
      employmentStatus: 'active',
      joiningDate: '2025-02-01',
      assignedRole: 'initiative_manager',
    },
    {
      id: 3,
      userId: null,
      employeeCode: 'EMP-003',
      fullName: 'حسام عبد الرحمن',
      jobTitle: 'محاسب التدقيق المالي',
      department: 'الإدارة المالية',
      phone: '+970-59-100-0003',
      email: 'finance@albaraka.org',
      employmentStatus: 'active',
      joiningDate: '2025-03-10',
      assignedRole: 'accountant',
    },
    {
      id: 4,
      userId: null,
      employeeCode: 'EMP-004',
      fullName: 'ندى سمير العكلوك',
      jobTitle: 'أخصائية إدخال البيانات الاجتماعية',
      department: 'الرعاية الاجتماعية',
      phone: '+970-59-100-0004',
      email: 'records@albaraka.org',
      employmentStatus: 'active',
      joiningDate: '2025-04-20',
      assignedRole: 'data_entry',
      campId: null,
    },
    {
      id: 5,
      userId: null,
      employeeCode: 'EMP-005',
      fullName: 'محمود سليم أبو عاصي',
      jobTitle: 'مدير مخيم البركة المركزي',
      department: 'إدارة المخيمات والميدان',
      phone: '+970-59-100-0005',
      email: 'campmanager@albaraka.org',
      employmentStatus: 'active',
      joiningDate: '2025-05-10',
      assignedRole: 'camp_manager',
      campId: 1,
    },
  ];

  const paymentMethods: PaymentMethodConfig[] = [
    {
      id: 'bank_palestine',
      nameAr: 'تحويل بنكي - بنك فلسطين',
      nameEn: 'Bank Transfer - Bank of Palestine',
      instructionsAr: 'يرجى التحويل إلى حساب مدينة البركة وإرفاق صورة أو ملف PDF لإيصال التحويل البنكي.',
      instructionsEn: 'Transfer to Al-Baraka Orphan Care City account and upload your transfer receipt (JPG/PNG/PDF).',
      accountInfo: 'IBAN: PS00PALS00000000123456789 (Demo Account)',
      enabled: true,
    },
    {
      id: 'arab_islamic_bank',
      nameAr: 'تحويل بنكي - البنك الإسلامي العربي',
      nameEn: 'Bank Transfer - Arab Islamic Bank',
      instructionsAr: 'أدخل رقم المرجع البنكي وتاريخ التحويل بدقة لتسهيل المراجعة المالية.',
      instructionsEn: 'Provide exact bank reference number and transfer date for rapid financial review.',
      accountInfo: 'Account: 400-882910-001 (Demo Account)',
      enabled: true,
    },
    {
      id: 'palpay_wallet',
      nameAr: 'محفظة إلكترونية / PalPay (إيصال)',
      nameEn: 'E-Wallet / PalPay Transfer Receipt',
      instructionsAr: 'أرفق لقطة شاشة واضحة لعملية التحويل تحتوي على المبلغ ورقم العملية.',
      instructionsEn: 'Attach a clear transfer confirmation screenshot showing the amount and transaction ID.',
      accountInfo: 'Merchant Code: ALBARAKA-CARE (Demo)',
      enabled: true,
    },
  ];

  const donations: Donation[] = [
    {
      id: 1,
      referenceNumber: 'DON-2026-1001',
      donorUserId: null,
      initiativeId: 1,
      initiativeTitleAr: 'الحقيبة المدرسية والمنح التعليمية للأيتام',
      initiativeTitleEn: 'Back-to-School Kits & Tuition Grants',
      programSlug: 'education',
      donorName: 'طارق محمود السالم',
      donorEmail: 'tariq.donor@example.org',
      donorPhone: '+970-59-555-0101',
      donationType: 'one_time',
      amount: 250,
      currency: 'USD',
      paymentMethod: 'تحويل بنكي - بنك فلسطين',
      transactionReference: 'BOP-884120',
      paymentDate: '2026-11-20',
      verificationStatus: 'Approved',
      reviewedByUserId: null,
      reviewedAt: '2026-11-21T11:15:00Z',
      reviewNotes: 'تمت مطابقة المبلغ والرقم المرجعي مع كشف البنك.',
      createdAt: '2026-11-20T14:20:00Z',
    },
    {
      id: 2,
      referenceNumber: 'DON-2026-1002',
      donorUserId: null,
      initiativeId: 2,
      initiativeTitleAr: 'السلال الغذائية الشهرية لأسر الأيتام',
      initiativeTitleEn: 'Monthly Nutrition & Food Baskets',
      programSlug: 'food',
      donorName: 'سارة عبد الكريم',
      donorEmail: 'sara.sponsor@example.org',
      donorPhone: '+970-59-555-0102',
      donationType: 'one_time',
      amount: 150,
      currency: 'USD',
      paymentMethod: 'تحويل بنكي - البنك الإسلامي العربي',
      transactionReference: 'AIB-993012',
      paymentDate: '2026-11-24',
      verificationStatus: 'Pending',
      reviewedByUserId: null,
      reviewedAt: null,
      reviewNotes: '',
      createdAt: '2026-11-24T09:10:00Z',
    },
    {
      id: 3,
      referenceNumber: 'DON-2026-1003',
      donorUserId: null,
      initiativeId: 3,
      initiativeTitleAr: 'عيادة الطفل السليم وتوفير الأدوية المزمنة',
      initiativeTitleEn: 'Pediatric Care Clinic & Essential Medicine',
      programSlug: 'healthcare',
      donorName: 'مؤسسة الإحسان المجتمعية',
      donorEmail: 'grants@ihsan-demo.org',
      donorPhone: '+970-59-555-0103',
      donationType: 'zakat',
      amount: 500,
      currency: 'USD',
      paymentMethod: 'تحويل بنكي - بنك فلسطين',
      transactionReference: 'BOP-772914',
      paymentDate: '2026-11-25',
      verificationStatus: 'Requires Manual Review',
      reviewedByUserId: null,
      reviewedAt: null,
      reviewNotes: 'تباين طفيف في قراءة الرقم المرجعي المستخرج - يتطلب مراجعة المحاسب.',
      createdAt: '2026-11-25T16:40:00Z',
    },
    {
      id: 4,
      referenceNumber: 'DON-2026-1004',
      donorUserId: null,
      initiativeId: 4,
      initiativeTitleAr: 'حملة دفء الشتاء: الكسوة والبطانيات',
      initiativeTitleEn: 'Winter Warmth: Clothing & Blankets',
      programSlug: 'clothing',
      donorName: 'خالد سامي الدلو (تجريبي)',
      donorEmail: 'khalid.demo@example.org',
      donorPhone: '+970-59-555-0104',
      donationType: 'one_time',
      amount: 120,
      currency: 'USD',
      paymentMethod: 'محفظة إلكترونية / PalPay (إيصال)',
      transactionReference: 'PAL-000912',
      paymentDate: '2026-11-26',
      verificationStatus: 'Rejected',
      reviewedByUserId: null,
      reviewedAt: '2026-11-26T12:15:00Z',
      reviewNotes: 'تم رفض الإيصال لعدم تطابق المبلغ المستخرج مع قيمة التحويل وإلغاء الحوالة.',
      createdAt: '2026-11-26T11:30:00Z',
    },
  ];

  const uploadedDocuments: UploadedDocument[] = [
    {
      id: 1,
      ownerType: 'donation_receipt',
      ownerId: 1,
      originalFilename: 'sample_receipt_bop_884120.txt',
      mimeType: 'text/plain',
      fileSizeBytes: 248,
      storageProvider: 'local_private',
      storageKey: 'demo_receipt_1',
      uploadedByUserId: null,
      createdAt: '2026-11-20T14:20:00Z',
    },
    {
      id: 2,
      ownerType: 'donation_receipt',
      ownerId: 2,
      originalFilename: 'sample_receipt_aib_993012.txt',
      mimeType: 'text/plain',
      fileSizeBytes: 242,
      storageProvider: 'local_private',
      storageKey: 'demo_receipt_2',
      uploadedByUserId: null,
      createdAt: '2026-11-24T09:10:00Z',
    },
    {
      id: 3,
      ownerType: 'donation_receipt',
      ownerId: 3,
      originalFilename: 'sample_receipt_bop_772914.txt',
      mimeType: 'text/plain',
      fileSizeBytes: 256,
      storageProvider: 'local_private',
      storageKey: 'demo_receipt_3',
      uploadedByUserId: null,
      createdAt: '2026-11-25T16:40:00Z',
    },
    {
      id: 4,
      ownerType: 'donation_receipt',
      ownerId: 4,
      originalFilename: 'sample_receipt_void_pal_000912.txt',
      mimeType: 'text/plain',
      fileSizeBytes: 260,
      storageProvider: 'local_private',
      storageKey: 'demo_receipt_4',
      uploadedByUserId: null,
      createdAt: '2026-11-26T11:30:00Z',
    },
  ];

  const donationReceipts: DonationReceipt[] = [
    { id: 1, receiptCode: 'RCP-2026-001', donationId: 1, documentId: 1, uploadStatus: 'uploaded', createdAt: '2026-11-20T14:20:00Z' },
    { id: 2, receiptCode: 'RCP-2026-002', donationId: 2, documentId: 2, uploadStatus: 'uploaded', createdAt: '2026-11-24T09:10:00Z' },
    { id: 3, receiptCode: 'RCP-2026-003', donationId: 3, documentId: 3, uploadStatus: 'uploaded', createdAt: '2026-11-25T16:40:00Z' },
    { id: 4, receiptCode: 'RCP-2026-004', donationId: 4, documentId: 4, uploadStatus: 'uploaded', createdAt: '2026-11-26T11:30:00Z' },
  ];

  const paymentVerifications: PaymentVerification[] = [
    {
      id: 1,
      receiptId: 1,
      receiptCode: 'RCP-2026-001',
      donationId: 1,
      donorName: 'طارق محمود السالم',
      executionMode: 'simulation_mode',
      expectedAmount: 250,
      extractedAmount: 250,
      currency: 'USD',
      expectedReference: 'BOP-884120',
      extractedReference: 'BOP-884120',
      submittedDate: '2026-11-20',
      extractedDate: '2026-11-20',
      ocrConfidence: 97.4,
      rawExtractedText: '[SIMULATED TEXTRACT OUTPUT]\nBANK OF PALESTINE TRANSFER\nREF: BOP-884120\nAMOUNT: 250.00 USD\nDATE: 2026-11-20',
      ruleChecks: {
        amountMatches: true,
        referenceMatches: true,
        dateWithinTolerance: true,
        confidenceAboveThreshold: true,
        noDuplicateReference: true,
      },
      status: 'Approved',
      reviewerUserId: null,
      reviewerNotes: 'تمت المطابقة اليدوية والاعتماد المالي.',
      verifiedAt: '2026-11-21T11:15:00Z',
      createdAt: '2026-11-20T14:20:05Z',
    },
    {
      id: 2,
      receiptId: 2,
      receiptCode: 'RCP-2026-002',
      donationId: 2,
      donorName: 'سارة عبد الكريم',
      executionMode: 'simulation_mode',
      expectedAmount: 150,
      extractedAmount: 150,
      currency: 'USD',
      expectedReference: 'AIB-993012',
      extractedReference: 'AIB-993012',
      submittedDate: '2026-11-24',
      extractedDate: '2026-11-24',
      ocrConfidence: 93.8,
      rawExtractedText: '[SIMULATED TEXTRACT OUTPUT]\nARAB ISLAMIC BANK\nREF: AIB-993012\nAMOUNT: 150.00 USD\nDATE: 2026-11-24',
      ruleChecks: {
        amountMatches: true,
        referenceMatches: true,
        dateWithinTolerance: true,
        confidenceAboveThreshold: true,
        noDuplicateReference: true,
      },
      status: 'Pending',
      reviewerUserId: null,
      reviewerNotes: '',
      verifiedAt: null,
      createdAt: '2026-11-24T09:10:05Z',
    },
    {
      id: 3,
      receiptId: 3,
      receiptCode: 'RCP-2026-003',
      donationId: 3,
      donorName: 'مؤسسة الإحسان المجتمعية',
      executionMode: 'simulation_mode',
      expectedAmount: 500,
      extractedAmount: 500,
      currency: 'USD',
      expectedReference: 'BOP-772914',
      extractedReference: 'BOP-77291?',
      submittedDate: '2026-11-25',
      extractedDate: '2026-11-25',
      ocrConfidence: 76.2,
      rawExtractedText: '[SIMULATED TEXTRACT OUTPUT]\nBANK OF PALESTINE TRANSFER\nREF: BOP-77291? (LOW CONFIDENCE CHAR)\nAMOUNT: 500.00 USD\nDATE: 2026-11-25',
      ruleChecks: {
        amountMatches: true,
        referenceMatches: false,
        dateWithinTolerance: true,
        confidenceAboveThreshold: false,
        noDuplicateReference: true,
      },
      status: 'Requires Manual Review',
      reviewerUserId: null,
      reviewerNotes: 'يتطلب تدقيق المحاسب لعدم تطابق الحرف الأخير من الرقم المرجعي.',
      verifiedAt: null,
      createdAt: '2026-11-25T16:40:05Z',
    },
    {
      id: 4,
      receiptId: 4,
      receiptCode: 'RCP-2026-004',
      donationId: 4,
      donorName: 'خالد سامي الدلو (تجريبي)',
      executionMode: 'simulation_mode',
      expectedAmount: 120,
      extractedAmount: 0,
      currency: 'USD',
      expectedReference: 'PAL-000912',
      extractedReference: 'VOID-000000',
      submittedDate: '2026-11-26',
      extractedDate: '2026-11-26',
      ocrConfidence: 89.6,
      rawExtractedText: '[DEMO SIMULATION OCR OUTPUT]\nPALPAY WALLET TRANSFER\nREF: VOID-000000 (CANCELLED)\nAMOUNT: 0.00 USD\nDATE: 2026-11-26',
      ruleChecks: {
        amountMatches: false,
        referenceMatches: false,
        dateWithinTolerance: true,
        confidenceAboveThreshold: true,
        noDuplicateReference: true,
      },
      status: 'Rejected',
      reviewerUserId: null,
      reviewerNotes: 'تم رفض الإيصال لعدم تطابق المبلغ المستخرج مع قيمة التحويل وإلغاء الحوالة.',
      verifiedAt: '2026-11-26T12:15:00Z',
      createdAt: '2026-11-26T11:30:05Z',
    },
  ];

  const news: NewsArticle[] = [
    {
      id: 1,
      slug: 'albaraka-launches-smart-transparency-platform',
      categoryAr: 'أخبار المؤسسة',
      categoryEn: 'Organization News',
      titleAr: 'مدينة البركة تطلق نظام الإدارة المتكامل والتحقق الذكي من التبرعات',
      titleEn: 'Al-Baraka Launches Integrated Humanitarian Management & Receipt Verification Platform',
      excerptAr:
        'في خطوة لتعزيز الحوكمة والشفافية المالية، دشنت مدينة البركة منصة رقمية موحدة تربط بين برامج الرعاية والتبرعات وآلية التحقق السحابي.',
      excerptEn:
        'Enhancing transparency and operational speed, Al-Baraka introduces a unified digital system linking orphan care records, initiatives, and structured receipt verification.',
      contentAr:
        'أعلنت إدارة مدينة البركة لرعاية الأيتام عن بدء التشغيل التجريبي للمنصة الرقمية المتكاملة التي طُوّرت بالتعاون البحثي مع جامعة الأقصى.\n\nتتيح المنصة للمتبرعين والكفلاء متابعة المبادرات الإنسانية بوضوح كامل، مع رفع إيصالات التحويل البنكي التي تخضع لتدقيق ذكي ومراجعة مالية دقيقة من المحاسبين المعتمدين قبل الاعتماد النهائي، مما يضمن أعلى مستويات الموثوقية وحماية بيانات المستفيدين.',
      contentEn:
        'Al-Baraka Orphan Care City has launched its integrated humanitarian management platform, developed as an applied academic research system with Al-Aqsa University.\n\nDonors and sponsors can browse active initiatives, contribute through bank transfers with receipt upload, and follow real-time verification status reviewed by certified accountants with full audit logging and strict beneficiary privacy protection.',
      coverImage: '/src/assets/images/hero_albaraka_care_1795710651769.jpg',
      isFeatured: true,
      status: 'published',
      publishedAt: '2026-11-18T10:00:00Z',
    },
    {
      id: 2,
      slug: 'autumn-school-kit-distribution-complete',
      categoryAr: 'تقارير الميدان',
      categoryEn: 'Field Reports',
      titleAr: 'توزيع 310 حقائب مدرسية ضمن المرحلة الأولى من حملة العودة للمدارس',
      titleEn: '310 Back-to-School Kits Distributed in Phase One of Education Campaign',
      excerptAr:
        'أتمت فرق مدينة البركة بالتعاون مع المتطوعين تسليم الحقائب واللوازم المدرسية لطلبة المراحل الأساسية في أجواء مفعمة بالأمل.',
      excerptEn:
        'Al-Baraka field teams and volunteers completed the first phase of school kit distribution across primary and middle school students.',
      contentAr:
        'اختتم فريق البرامج التعليمية في مدينة البركة المرحلة الأولى من توزيع الحقيبة المدرسية والمنح التعليمية للأيتام، حيث شملت التجهيزات الكتب الدراسية والقرطاسية والزي المدرسي.\n\nوأكد مدير المبادرات أن المرحلة الثانية ستستهدف تغطية 110 طلاب إضافيين قبل نهاية الفصل الدراسي.',
      contentEn:
        'Our education team concluded phase one of the Back-to-School initiative, delivering backpacks, notebooks, and tuition support to 310 students. Phase two aims to reach an additional 110 students before the end of the term.',
      coverImage: '/src/assets/images/initiative_education_kits_1795710652691.jpg',
      isFeatured: false,
      status: 'published',
      publishedAt: '2026-11-10T09:00:00Z',
    },
    {
      id: 3,
      slug: 'winter-preparedness-campaign-2026',
      categoryAr: 'حملات الإغاثة',
      categoryEn: 'Relief Campaigns',
      titleAr: 'انطلاق حملة دفء الشتاء لتوفير الكسوة والبطانيات لـ 500 مستفيد',
      titleEn: 'Winter Warmth Campaign Launched to Support 500 Beneficiaries',
      excerptAr:
        'تستعد مدينة البركة لتجهيز حزم الشتاء الدافئة للأسر الأشد احتياجًا بدعم من المساهمين وشركاء الخير.',
      excerptEn:
        'Al-Baraka prepares winter clothing bundles and heavy wool blankets for vulnerable households ahead of the cold season.',
      contentAr:
        'انطلقت صباح هذا الأسبوع حملة دفء الشتاء التي تستهدف تأمين ملابس شتوية دافئة وبطانيات صوفية للأيتام وأسرهم.\n\nيمكن للراغبين بالمساهمة اختيار المبادرة من صفحة التبرعات وإرفاق إيصال التحويل لتوجيهه مباشرة إلى مستودعات التوزيع.',
      contentEn:
        'The Winter Warmth campaign kicked off this week to provide coats, blankets, and seasonal kits for 500 beneficiaries. Contributors can support the initiative directly via the donation checkout portal.',
      coverImage: '/src/assets/images/initiative_winter_shelter_1795710653735.jpg',
      isFeatured: false,
      status: 'published',
      publishedAt: '2026-11-02T08:30:00Z',
    },
  ];

  const volunteerApplications: VolunteerApplication[] = [
    {
      id: 1,
      applicationCode: 'VOL-2026-001',
      userId: null,
      fullName: 'ليان محمد الشوا (نموذج)',
      phone: '+970-59-444-1010',
      email: 'layan.vol@example.org',
      age: 24,
      generalLocation: 'مدينة غزة',
      skills: 'تدريس اللغة الإنجليزية والدعم التربوي',
      areasOfInterest: 'التعليم والتدريب',
      previousExperience: 'تطوعت لمدة عام في مراكز محو الأمية للأطفال.',
      availability: '3 أيام أسبوعيًا (صباحًا)',
      notes: 'جاهزة للبدء فورًا.',
      status: 'approved',
      createdAt: '2026-11-05T11:00:00Z',
    },
    {
      id: 2,
      applicationCode: 'VOL-2026-002',
      userId: null,
      fullName: 'أحمد زكي الفرا (نموذج)',
      phone: '+970-59-444-2020',
      email: 'ahmad.vol@example.org',
      age: 27,
      generalLocation: 'خانيونس',
      skills: 'تنظيم اللوجستيات وتوزيع الطرود',
      areasOfInterest: 'الإغاثة الميدانية',
      previousExperience: 'عضو فريق طوارئ محلي لمدة سنتين.',
      availability: 'نهاية الأسبوع والفترات المسائية',
      notes: '',
      status: 'pending',
      createdAt: '2026-11-22T15:30:00Z',
    },
  ];

  const volunteerActivities: VolunteerActivity[] = [
    {
      id: 1,
      volunteerUserId: null,
      applicationCode: 'VOL-2026-001',
      campId: 1,
      titleAr: 'مبادرة نادي القراءة واللغة الإنجليزية للأطفال',
      titleEn: 'Children Reading & English Club Support',
      locationAr: 'مخيم البركة المركزي',
      locationEn: 'Al-Baraka Central Camp',
      scheduledDate: '2026-11-30',
      roleAr: 'منسقة دعم تربوي',
      roleEn: 'Educational Support Facilitator',
      status: 'assigned',
    },
    {
      id: 2,
      volunteerUserId: null,
      applicationCode: null,
      campId: 1,
      titleAr: 'تجهيز وتغليف طرود دفء الشتاء',
      titleEn: 'Winter Warmth Kit Packing & Dispatch',
      locationAr: 'مستودع مدينة البركة المركزي',
      locationEn: 'Al-Baraka Central Logistics Hub',
      scheduledDate: '2026-12-05',
      roleAr: 'فريق التنظيم والتوزيع',
      roleEn: 'Logistics & Distribution Team',
      status: 'upcoming',
    },
  ];

  const guardianRequests: GuardianRequest[] = [
    {
      id: 1,
      guardianId: 1,
      userId: 5,
      requestType: 'school_support',
      subject: 'طلب مستلزمات شتوية وحقيبة إضافية للعام الدراسي',
      details: 'نرجو إدراج الأسرة ضمن الدفعة القادمة لتوزيع المعاطف المدرسية لطفلين في المرحلة الأساسية.',
      status: 'in_review',
      staffNotes: 'تمت مراجعة الطلب مبدئيًا وإدراجه في كشوف مخيم البركة المركزي.',
      createdAt: '2026-11-23T10:00:00Z',
      updatedAt: '2026-11-24T09:00:00Z',
    },
  ];

  const contactMessages: ContactMessage[] = [
    {
      id: 1,
      category: 'partnership',
      senderName: 'د. مروان الحسن',
      senderEmail: 'm.hassan@community-clinic.org',
      senderPhone: '+970-59-333-8080',
      message: 'نرغب بالتنسيق مع العيادة الطبية في مدينة البركة لإجراء يوم فحص نظر مجاني للأطفال.',
      status: 'in_progress',
      adminReply: 'تمت إحالة الطلب إلى مدير المبادرات الصحية للتنسيق.',
      createdAt: '2026-11-19T13:00:00Z',
    },
  ];

  const notifications: NotificationItem[] = [];

  const auditLogs: AuditLog[] = [
    {
      id: 1,
      actorUserId: null,
      actorName: 'System Bootstrap',
      actorRole: 'system',
      action: 'INIT_WORKSPACE',
      entityType: 'platform',
      entityId: '1',
      details: 'Initialized Al-Baraka normalized relational demonstration dataset.',
      createdAt: '2026-11-01T08:00:00Z',
    },
    {
      id: 2,
      actorUserId: null,
      actorName: 'Finance Demo Reviewer',
      actorRole: 'accountant',
      action: 'APPROVE_RECEIPT',
      entityType: 'payment_verification',
      entityId: '1',
      details: 'Approved DON-2026-1001 (250 USD, Ref BOP-884120) after matching bank statement.',
      createdAt: '2026-11-21T11:15:00Z',
    },
  ];

  const awsConfig: AwsConfigPublic = {
    region: process.env.AWS_REGION?.trim() || '',
    s3Bucket: process.env.AWS_S3_BUCKET?.trim() || '',
    lambdaFunction: process.env.AWS_LAMBDA_FUNCTION?.trim() || '',
    apiGatewayUrl: process.env.AWS_API_GATEWAY_URL?.trim() || '',
    sesSender: process.env.AWS_SES_SENDER?.trim() || '',
    textractEnabled: true,
    confidenceThreshold: 88,
    requireReferenceMatch: true,
    allowAutoApproval: false,
    simulationMode: !credentialsConfigured,
    credentialsConfigured,
  };

  return {
    adminClaimed: false,
    nextIds: {
      users: 1,
      camps: 4,
      campActivities: 4,
      guardians: 4,
      families: 4,
      familyMembers: 5,
      beneficiaries: 5,
      employees: 6,
      initiatives: 6,
      sponsorships: 6,
      sponsorshipPayments: 3,
      donations: 5,
      uploadedDocuments: 5,
      donationReceipts: 5,
      paymentVerifications: 5,
      news: 4,
      volunteerApplications: 3,
      volunteerActivities: 3,
      guardianRequests: 2,
      contactMessages: 2,
      notifications: 1,
      auditLogs: 3,
    },
    roles,
    users: [],
    camps,
    campActivities,
    guardians,
    families,
    familyMembers,
    beneficiaries,
    employees,
    initiativeCategories,
    initiatives,
    sponsorships,
    sponsorshipPayments,
    paymentMethods,
    donations,
    uploadedDocuments,
    donationReceipts,
    paymentVerifications,
    news,
    volunteerApplications,
    volunteerActivities,
    guardianRequests,
    contactMessages,
    notifications,
    auditLogs,
    awsConfig,
  };
}

let cachedState: DatabaseState | null = null;

function ensureDemoStateIntegrity(state: DatabaseState): boolean {
  let mutated = false;
  const seed = createInitialState();

  const syncedAws = getAwsRuntimeStatus(state.awsConfig);
  if (JSON.stringify(syncedAws) !== JSON.stringify(state.awsConfig)) {
    state.awsConfig = syncedAws;
    mutated = true;
  }

  // Backfill new collections safely without touching existing user accounts or credentials
  if (!Array.isArray(state.camps)) {
    state.camps = seed.camps;
    state.nextIds.camps = Math.max(state.nextIds.camps ?? 4, 4);
    mutated = true;
  }
  if (!Array.isArray(state.campActivities)) {
    state.campActivities = seed.campActivities;
    state.nextIds.campActivities = Math.max(state.nextIds.campActivities ?? 4, 4);
    mutated = true;
  }
  if (!Array.isArray(state.volunteerActivities)) {
    state.volunteerActivities = seed.volunteerActivities;
    state.nextIds.volunteerActivities = Math.max(state.nextIds.volunteerActivities ?? 3, 3);
    mutated = true;
  }
  if (!Array.isArray(state.guardianRequests)) {
    state.guardianRequests = seed.guardianRequests;
    state.nextIds.guardianRequests = Math.max(state.nextIds.guardianRequests ?? 2, 2);
    mutated = true;
  }

  // Ensure all 9 role definitions exist and match enforced ROLE_PERMISSIONS
  for (const seedRole of seed.roles) {
    const existingRole = state.roles.find((r) => r.slug === seedRole.slug);
    if (!existingRole) {
      state.roles.push(seedRole);
      mutated = true;
    } else if (JSON.stringify(existingRole.permissions) !== JSON.stringify(ROLE_PERMISSIONS[seedRole.slug])) {
      existingRole.permissions = [...ROLE_PERMISSIONS[seedRole.slug]];
      mutated = true;
    }
  }

  // Ensure EMP-005 (camp_manager staff roster entry) exists
  if (!state.employees.some((e) => e.employeeCode === 'EMP-005')) {
    const emp5 = seed.employees.find((e) => e.employeeCode === 'EMP-005');
    if (emp5) {
      state.employees.push(emp5);
      state.nextIds.employees = Math.max(state.nextIds.employees ?? 6, 6);
      mutated = true;
    }
  }

  // Backfill campId on guardians/families/beneficiaries if missing
  for (const g of state.guardians) {
    if (g.campId === undefined) {
      g.campId = g.id === 2 ? 2 : g.id === 3 ? 3 : 1;
      mutated = true;
    }
  }
  for (const f of state.families) {
    if (f.campId === undefined) {
      const g = state.guardians.find((item) => item.id === f.guardianId);
      f.campId = g?.campId ?? (f.id === 2 ? 2 : f.id === 3 ? 3 : 1);
      mutated = true;
    }
  }
  for (const b of state.beneficiaries) {
    if (b.campId === undefined) {
      const fam = state.families.find((item) => item.id === b.familyId);
      b.campId = fam?.campId ?? (b.id === 3 ? 2 : b.id === 4 ? 3 : 1);
      mutated = true;
    }
  }

  // Backfill progress notes on seeded sponsorship #2
  const sp2 = state.sponsorships.find((s) => s.id === 2);
  if (sp2 && !sp2.progressNoteAr) {
    sp2.progressNoteAr = 'انتظمت الطالبة في الفصل الدراسي الأول بمعدل 94% وتستفيد من نادي القراءة والدعم التربوي.';
    sp2.progressNoteEn = 'Completed term 1 with 94% standing and actively participates in reading & tutoring clubs.';
    mutated = true;
  }

  // Backfill non-credential scope links for existing role accounts without altering passwords/emails
  for (const u of state.users) {
    if (u.role === 'initiative_manager' && !Array.isArray(u.assignedInitiativeIds)) {
      u.assignedInitiativeIds = [1, 2, 3, 4];
      mutated = true;
    }
    if (u.role === 'camp_manager' && !Array.isArray(u.assignedCampIds)) {
      u.assignedCampIds = [1];
      const camp1 = state.camps.find((c) => c.id === 1);
      if (camp1 && !camp1.managerUserId) camp1.managerUserId = u.id;
      mutated = true;
    }
    if (u.role === 'volunteer') {
      const act1 = state.volunteerActivities.find((a) => a.applicationCode === 'VOL-2026-001');
      if (act1 && !act1.volunteerUserId) {
        act1.volunteerUserId = u.id;
        mutated = true;
      }
    }
  }

  // Ensure all 4 demonstration verification statuses (Approved, Pending, Requires Manual Review, Rejected) exist
  if (!state.donations.some((d) => d.referenceNumber === 'DON-2026-1004')) {
    const d4 = seed.donations.find((d) => d.referenceNumber === 'DON-2026-1004');
    const doc4 = seed.uploadedDocuments.find((d) => d.id === 4);
    const rcp4 = seed.donationReceipts.find((r) => r.receiptCode === 'RCP-2026-004');
    const pv4 = seed.paymentVerifications.find((v) => v.receiptCode === 'RCP-2026-004');

    const newDonationId = Math.max(state.nextIds.donations ?? 4, 4);
    const newDocId = Math.max(state.nextIds.uploadedDocuments ?? 4, 4);
    const newRcpId = Math.max(state.nextIds.donationReceipts ?? 4, 4);
    const newPvId = Math.max(state.nextIds.paymentVerifications ?? 4, 4);

    if (d4 && doc4 && rcp4 && pv4) {
      state.donations.push({ ...d4, id: newDonationId });
      state.uploadedDocuments.push({ ...doc4, id: newDocId, ownerId: newDonationId });
      state.donationReceipts.push({ ...rcp4, id: newRcpId, donationId: newDonationId, documentId: newDocId });
      state.paymentVerifications.push({ ...pv4, id: newPvId, receiptId: newRcpId, donationId: newDonationId });
      state.nextIds.donations = newDonationId + 1;
      state.nextIds.uploadedDocuments = newDocId + 1;
      state.nextIds.donationReceipts = newRcpId + 1;
      state.nextIds.paymentVerifications = newPvId + 1;
      mutated = true;
    }
  }

  return mutated;
}

export function getDb(): DatabaseState {
  ensureDirs();
  if (cachedState) return cachedState;
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      cachedState = JSON.parse(raw) as DatabaseState;
      if (ensureDemoStateIntegrity(cachedState)) {
        saveDb();
      }
      return cachedState;
    } catch {
      cachedState = createInitialState();
      saveDb();
      return cachedState;
    }
  }
  cachedState = createInitialState();
  saveDb();
  return cachedState;
}

export function saveDb(): void {
  ensureDirs();
  if (!cachedState) return;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(cachedState, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function nextId(entity: string): number {
  const db = getDb();
  const current = db.nextIds[entity] ?? 1;
  db.nextIds[entity] = current + 1;
  return current;
}

export function addAuditLog(params: {
  actorUserId: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}): void {
  const db = getDb();
  db.auditLogs.unshift({
    id: nextId('auditLogs'),
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    details: params.details,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
}

export function createNotification(params: {
  userId: number;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  relatedEntity?: string | null;
  relatedId?: string | null;
}): void {
  const db = getDb();
  db.notifications.unshift({
    id: nextId('notifications'),
    userId: params.userId,
    titleAr: params.titleAr,
    titleEn: params.titleEn,
    bodyAr: params.bodyAr,
    bodyEn: params.bodyEn,
    channel: db.awsConfig.credentialsConfigured ? 'both' : 'in_app',
    isRead: false,
    relatedEntity: params.relatedEntity ?? null,
    relatedId: params.relatedId ?? null,
    createdAt: new Date().toISOString(),
  });
}

// Register live user status, role & tokenVersion lookup for security middleware
registerAuthUserLookup((uid: number) => {
  const user = getDb().users.find((u) => u.id === uid);
  return user
    ? { role: user.role, status: user.status, tokenVersion: user.tokenVersion ?? 0 }
    : null;
});
