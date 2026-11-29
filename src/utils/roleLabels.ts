import type { Lang, UserRole } from '../types/platform.ts';

export const ROLE_META: Record<
  UserRole,
  { nameAr: string; nameEn: string; badgeClass: string; environment: 'admin' | 'portal' }
> = {
  super_admin: {
    nameAr: 'المدير العام',
    nameEn: 'General Manager',
    badgeClass: 'bg-[#1A2332] text-white',
    environment: 'admin',
  },
  initiative_manager: {
    nameAr: 'مدير المبادرات',
    nameEn: 'Initiative Manager',
    badgeClass: 'bg-sky-100 text-sky-900',
    environment: 'admin',
  },
  camp_manager: {
    nameAr: 'مدير المخيم',
    nameEn: 'Camp Manager',
    badgeClass: 'bg-teal-100 text-teal-900',
    environment: 'admin',
  },
  accountant: {
    nameAr: 'المحاسب المالي',
    nameEn: 'Accountant',
    badgeClass: 'bg-emerald-100 text-emerald-900',
    environment: 'admin',
  },
  data_entry: {
    nameAr: 'مدخل البيانات',
    nameEn: 'Data Entry Operator',
    badgeClass: 'bg-indigo-100 text-indigo-900',
    environment: 'admin',
  },
  guardian: {
    nameAr: 'ولي الأمر / الوصي',
    nameEn: 'Guardian',
    badgeClass: 'bg-amber-100 text-amber-900',
    environment: 'admin',
  },
  donor: {
    nameAr: 'متبرع',
    nameEn: 'Donor',
    badgeClass: 'bg-orange-100 text-orange-900',
    environment: 'portal',
  },
  sponsor: {
    nameAr: 'كفيل يتيم',
    nameEn: 'Sponsor',
    badgeClass: 'bg-purple-100 text-purple-900',
    environment: 'portal',
  },
  volunteer: {
    nameAr: 'متطوع',
    nameEn: 'Volunteer',
    badgeClass: 'bg-slate-100 text-slate-800',
    environment: 'portal',
  },
};

export const ALL_USER_ROLES: UserRole[] = [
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

export function getRoleLabel(role: UserRole | string, lang: Lang): string {
  const meta = ROLE_META[role as UserRole];
  if (!meta) return role;
  return lang === 'ar' ? meta.nameAr : meta.nameEn;
}
