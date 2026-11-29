import React, { useEffect, useState } from 'react';
import { Pencil, Plus, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type {
  Camp,
  Employee,
  Initiative,
  InitiativeCategory,
  SponsorshipCase,
  UserRole,
} from '../../types/platform.ts';
import { getRoleLabel } from '../../utils/roleLabels.ts';

export const AdminInitiativesSponsorships: React.FC<{
  section: 'initiatives' | 'sponsorships' | 'employees';
}> = ({ section }) => {
  const { lang, user, apiFetch } = usePlatform();

  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [categories, setCategories] = useState<InitiativeCategory[]>([]);
  const [sponsorships, setSponsorships] = useState<SponsorshipCase[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [camps, setCamps] = useState<Camp[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingInit, setEditingInit] = useState<Initiative | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [initForm, setInitForm] = useState({
    categorySlug: 'education',
    titleAr: '',
    titleEn: '',
    descriptionAr: '',
    descriptionEn: '',
    targetAmount: 15000,
    budgetAmount: 15000,
    beneficiariesTarget: 200,
    beneficiariesReached: 0,
    locationAr: 'القطاع الأوسط',
    locationEn: 'Central District',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2027-06-30',
    status: 'active' as Initiative['status'],
    isFeatured: true,
    coverImage: '/src/assets/images/initiative_education_kits_1795710652691.jpg',
  });

  const [spForm, setSpForm] = useState({
    sponsorshipType: 'comprehensive' as SponsorshipCase['sponsorshipType'],
    ageRange: '9–11',
    gender: 'male' as 'male' | 'female',
    educationalLevelAr: 'المرحلة الابتدائية',
    educationalLevelEn: 'Primary School',
    generalLocationAr: 'القطاع الأوسط',
    generalLocationEn: 'Central District',
    monthlyAmount: 60,
    publicSummaryAr: '',
    publicSummaryEn: '',
  });

  const [empForm, setEmpForm] = useState({
    fullName: '',
    jobTitle: '',
    department: '',
    phone: '',
    email: '',
    assignedRole: 'data_entry' as UserRole,
    campId: '',
    initialPassword: '',
  });

  const load = async () => {
    if (section === 'initiatives') {
      const r = await apiFetch('/api/admin/initiatives');
      if (r.ok) {
        const d = await r.json();
        setInitiatives(d.initiatives || []);
        setCategories(d.categories || []);
      }
    } else if (section === 'sponsorships') {
      const r = await apiFetch('/api/admin/sponsorships');
      if (r.ok) {
        const d = await r.json();
        setSponsorships(d.sponsorships || []);
      }
    } else {
      const r = await apiFetch('/api/admin/employees');
      if (r.ok) {
        const d = await r.json();
        setEmployees(d.employees || []);
        const loadedCamps: Camp[] = d.camps || [];
        setCamps(loadedCamps);
        if (user?.role === 'camp_manager' && loadedCamps[0]) {
          setEmpForm((prev) => ({
            ...prev,
            assignedRole: 'data_entry',
            campId: prev.campId || String(loadedCamps[0].id),
          }));
        }
      }
    }
  };

  useEffect(() => {
    setShowForm(false);
    setEditingInit(null);
    setError(null);
    load();
  }, [section]);

  const openCreateInit = () => {
    setEditingInit(null);
    setError(null);
    setInitForm({
      categorySlug: categories[0]?.slug || 'education',
      titleAr: '',
      titleEn: '',
      descriptionAr: '',
      descriptionEn: '',
      targetAmount: 15000,
      budgetAmount: 15000,
      beneficiariesTarget: 200,
      beneficiariesReached: 0,
      locationAr: 'القطاع الأوسط',
      locationEn: 'Central District',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '2027-06-30',
      status: 'active',
      isFeatured: true,
      coverImage: '/src/assets/images/initiative_education_kits_1795710652691.jpg',
    });
    setShowForm(true);
  };

  const openEditInit = (item: Initiative) => {
    setEditingInit(item);
    setError(null);
    setInitForm({
      categorySlug: item.categorySlug,
      titleAr: item.titleAr,
      titleEn: item.titleEn,
      descriptionAr: item.descriptionAr,
      descriptionEn: item.descriptionEn,
      targetAmount: item.targetAmount,
      budgetAmount: item.budgetAmount,
      beneficiariesTarget: item.beneficiariesTarget,
      beneficiariesReached: item.beneficiariesReached,
      locationAr: item.locationAr,
      locationEn: item.locationEn,
      startDate: item.startDate,
      endDate: item.endDate,
      status: item.status,
      isFeatured: item.isFeatured,
      coverImage: item.coverImage,
    });
    setShowForm(true);
  };

  const handleSaveInitiative = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const url = editingInit ? `/api/admin/initiatives/${editingInit.id}` : '/api/admin/initiatives';
    const method = editingInit ? 'PUT' : 'POST';
    const res = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(initForm),
    });
    const d = await res.json();
    if (!res.ok) return setError(d.error || 'Failed');
    setShowForm(false);
    setEditingInit(null);
    load();
  };

  const handleArchiveInitiative = async (id: number) => {
    const res = await apiFetch(`/api/admin/initiatives/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'archived' }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || 'Operation denied');
      return;
    }
    load();
  };

  const handleCreateSponsorship = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await apiFetch('/api/admin/sponsorships', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(spForm),
    });
    const d = await res.json();
    if (!res.ok) return setError(d.error || 'Failed');
    setShowForm(false);
    load();
  };

  const handleUpdateSponsorshipStatus = async (id: number, status: SponsorshipCase['status']) => {
    await apiFetch(`/api/admin/sponsorships/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    load();
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await apiFetch('/api/admin/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...empForm,
        campId: empForm.campId ? Number(empForm.campId) : null,
      }),
    });
    const d = await res.json();
    if (!res.ok) return setError(d.error || 'Failed');
    setShowForm(false);
    load();
  };

  if (section === 'initiatives') {
    const canWrite = user?.role === 'super_admin' || user?.role === 'initiative_manager';
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#1A2332]">
              {lang === 'ar' ? 'إدارة المبادرات الإنسانية' : 'Initiatives Management'}
            </h2>
            {user?.role === 'initiative_manager' && (
              <p className="text-xs text-[#1A4F7A] mt-0.5">
                {lang === 'ar'
                  ? 'نطاق الإدارة: المبادرات المسندة إليك أو المنشأة من حسابك.'
                  : 'Scope: initiatives assigned to or created by your account.'}
              </p>
            )}
          </div>
          {canWrite && (
            <button
              type="button"
              onClick={openCreateInit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'ar' ? 'إنشاء مبادرة' : 'Create Initiative'}
            </button>
          )}
        </div>
        {error && !showForm && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المبادرة' : 'Initiative'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الفئة' : 'Category'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'التمويل' : 'Funding'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المستفيدون' : 'Beneficiaries'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {initiatives.map((i) => (
                <tr key={i.id}>
                  <td className="py-2.5 px-3 font-semibold">{lang === 'ar' ? i.titleAr : i.titleEn}</td>
                  <td className="py-2.5 px-3 text-xs">{i.categorySlug}</td>
                  <td className="py-2.5 px-3 text-xs">
                    ${i.collectedAmount.toLocaleString()} / ${i.targetAmount.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-xs">
                    {i.beneficiariesReached} / {i.beneficiariesTarget}
                  </td>
                  <td className="py-2.5 px-3 text-xs font-bold">{i.status}</td>
                  <td className="py-2.5 px-3 text-xs">
                    {canWrite && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditInit(i)}
                          className="inline-flex items-center gap-1 text-[#1A4F7A] hover:underline cursor-pointer font-semibold"
                        >
                          <Pencil className="w-3 h-3" />
                          {lang === 'ar' ? 'تحديث' : 'Update'}
                        </button>
                        {i.status !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => handleArchiveInitiative(i.id)}
                            className="text-red-600 hover:underline cursor-pointer"
                          >
                            {lang === 'ar' ? 'أرشفة' : 'Archive'}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showForm && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-[#1A2332]">
                  {editingInit
                    ? lang === 'ar'
                      ? 'تحديث المبادرة والميزانية والتقدم'
                      : 'Update Initiative, Budget & Progress'
                    : lang === 'ar'
                    ? 'إنشاء مبادرة إنسانية جديدة'
                    : 'New Initiative'}
                </h3>
                <button type="button" onClick={() => setShowForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              {error && <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg">{error}</div>}
              <form onSubmit={handleSaveInitiative} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <select value={initForm.categorySlug} onChange={(e) => setInitForm({ ...initForm, categorySlug: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{lang === 'ar' ? c.nameAr : c.nameEn}</option>)}
                </select>
                <input required placeholder={lang === 'ar' ? 'العنوان بالعربية *' : 'Title (Arabic) *'} value={initForm.titleAr} onChange={(e) => setInitForm({ ...initForm, titleAr: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                <input required placeholder={lang === 'ar' ? 'العنوان بالإنجليزية *' : 'Title (English) *'} value={initForm.titleEn} onChange={(e) => setInitForm({ ...initForm, titleEn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                <textarea required rows={2} placeholder={lang === 'ar' ? 'الوصف بالعربية *' : 'Description (Arabic) *'} value={initForm.descriptionAr} onChange={(e) => setInitForm({ ...initForm, descriptionAr: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
                <textarea rows={2} placeholder={lang === 'ar' ? 'الوصف بالإنجليزية' : 'Description (English)'} value={initForm.descriptionEn} onChange={(e) => setInitForm({ ...initForm, descriptionEn: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300" />
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">{lang === 'ar' ? 'المبلغ المستهدف ($)' : 'Target USD'}</label>
                  <input type="number" required value={initForm.targetAmount} onChange={(e) => setInitForm({ ...initForm, targetAmount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">{lang === 'ar' ? 'الميزانية المعتمدة ($)' : 'Budget USD'}</label>
                  <input type="number" required value={initForm.budgetAmount} onChange={(e) => setInitForm({ ...initForm, budgetAmount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">{lang === 'ar' ? 'المستفيدون المستهدفون' : 'Beneficiaries Target'}</label>
                  <input type="number" required value={initForm.beneficiariesTarget} onChange={(e) => setInitForm({ ...initForm, beneficiariesTarget: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">{lang === 'ar' ? 'المستفيدون المحققون' : 'Beneficiaries Reached'}</label>
                  <input type="number" min={0} value={initForm.beneficiariesReached} onChange={(e) => setInitForm({ ...initForm, beneficiariesReached: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <input required placeholder={lang === 'ar' ? 'الموقع بالعربية *' : 'Location (AR) *'} value={initForm.locationAr} onChange={(e) => setInitForm({ ...initForm, locationAr: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                <input placeholder={lang === 'ar' ? 'الموقع بالإنجليزية' : 'Location (EN)'} value={initForm.locationEn} onChange={(e) => setInitForm({ ...initForm, locationEn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                <select value={initForm.status} onChange={(e) => setInitForm({ ...initForm, status: e.target.value as Initiative['status'] })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="active">active</option>
                  <option value="upcoming">upcoming</option>
                  <option value="paused">paused</option>
                  <option value="completed">completed</option>
                  <option value="archived">archived</option>
                </select>
                <select value={initForm.coverImage} onChange={(e) => setInitForm({ ...initForm, coverImage: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs">
                  <option value="/src/assets/images/initiative_education_kits_1795710652691.jpg">Education Kits Photo</option>
                  <option value="/src/assets/images/initiative_food_baskets_1795710652788.jpg">Food Baskets Photo</option>
                  <option value="/src/assets/images/initiative_healthcare_clinic_1795710654075.jpg">Healthcare Clinic Photo</option>
                  <option value="/src/assets/images/initiative_winter_shelter_1795710653735.jpg">Winter Relief Photo</option>
                </select>
                <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold cursor-pointer">Save Initiative</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (section === 'sponsorships') {
    const canWrite = user?.role === 'super_admin';
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'إدارة حالات الكفالة' : 'Sponsorship Management'}
          </h2>
          {canWrite && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'ar' ? 'إنشاء حالة كفالة' : 'New Case'}
            </button>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-3 text-start">Case Code</th>
                <th className="py-3 px-3 text-start">Type</th>
                <th className="py-3 px-3 text-start">Age / Gender</th>
                <th className="py-3 px-3 text-start">Location</th>
                <th className="py-3 px-3 text-start">Monthly</th>
                <th className="py-3 px-3 text-start">Status</th>
                {canWrite && <th className="py-3 px-3 text-start">Update</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sponsorships.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#1A4F7A]">{s.caseCode}</td>
                  <td className="py-2.5 px-3 text-xs">{s.sponsorshipType}</td>
                  <td className="py-2.5 px-3 text-xs">{s.ageRange} · {s.gender}</td>
                  <td className="py-2.5 px-3 text-xs">{lang === 'ar' ? s.generalLocationAr : s.generalLocationEn}</td>
                  <td className="py-2.5 px-3 font-bold">${s.monthlyAmount}</td>
                  <td className="py-2.5 px-3 text-xs font-semibold">{s.status}</td>
                  {canWrite && (
                    <td className="py-2.5 px-3 text-xs">
                      <select
                        value={s.status}
                        onChange={(e) => handleUpdateSponsorshipStatus(s.id, e.target.value as SponsorshipCase['status'])}
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                      >
                        <option value="available">available</option>
                        <option value="pending">pending</option>
                        <option value="active">active</option>
                        <option value="completed">completed</option>
                      </select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showForm && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-[#1A2332]">{lang === 'ar' ? 'إنشاء ملف كفالة مجهول الهوية' : 'Create Anonymized Sponsorship Case'}</h3>
                <button type="button" onClick={() => setShowForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              {error && <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg">{error}</div>}
              <form onSubmit={handleCreateSponsorship} className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <select value={spForm.sponsorshipType} onChange={(e) => setSpForm({ ...spForm, sponsorshipType: e.target.value as SponsorshipCase['sponsorshipType'] })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    <option value="comprehensive">comprehensive</option>
                    <option value="educational">educational</option>
                    <option value="medical">medical</option>
                    <option value="nutritional">nutritional</option>
                  </select>
                  <input required value={spForm.ageRange} onChange={(e) => setSpForm({ ...spForm, ageRange: e.target.value })} placeholder="Age Range (e.g. 9–11)" className="px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select value={spForm.gender} onChange={(e) => setSpForm({ ...spForm, gender: e.target.value as 'male' | 'female' })} className="px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    <option value="male">male</option>
                    <option value="female">female</option>
                  </select>
                  <input type="number" required value={spForm.monthlyAmount} onChange={(e) => setSpForm({ ...spForm, monthlyAmount: Number(e.target.value) })} placeholder="Monthly USD" className="px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <input required value={spForm.educationalLevelAr} onChange={(e) => setSpForm({ ...spForm, educationalLevelAr: e.target.value })} placeholder="Education (AR)" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <input required value={spForm.generalLocationAr} onChange={(e) => setSpForm({ ...spForm, generalLocationAr: e.target.value })} placeholder="General Location (AR)" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <textarea required rows={2} value={spForm.publicSummaryAr} onChange={(e) => setSpForm({ ...spForm, publicSummaryAr: e.target.value })} placeholder="Public Summary (No real names or IDs)" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-200">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold">Create</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Employees Section
  const canAddStaff = user?.role === 'super_admin' || user?.role === 'camp_manager';
  const isGlobalManager = user?.role === 'super_admin';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'إدارة الموظفين والصلاحيات' : 'Employees & Staff'}
          </h2>
          {user?.role === 'camp_manager' && (
            <p className="text-xs text-[#1A4F7A] mt-0.5">
              {lang === 'ar'
                ? 'طاقم العمل الميداني ضمن المخيمات المسندة إليك فقط.'
                : 'Field staff strictly within your assigned camp(s).'}
            </p>
          )}
        </div>
        {canAddStaff && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {lang === 'ar' ? 'تسجيل موظف' : 'Add Employee'}
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-start">
          <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-3 text-start">ID</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الاسم' : 'Name'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المسمى' : 'Job Title'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المخيم' : 'Camp'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'البريد' : 'Email'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الدور' : 'Role'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {employees.map((e) => {
              const camp = camps.find((c) => c.id === e.campId);
              return (
                <tr key={e.id}>
                  <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#1A4F7A]">{e.employeeCode}</td>
                  <td className="py-2.5 px-3 font-semibold">{e.fullName}</td>
                  <td className="py-2.5 px-3 text-xs">{e.jobTitle} ({e.department})</td>
                  <td className="py-2.5 px-3 text-xs">{camp ? `${camp.campCode} · ${lang === 'ar' ? camp.nameAr : camp.nameEn}` : 'HQ'}</td>
                  <td className="py-2.5 px-3 text-xs">{e.email}</td>
                  <td className="py-2.5 px-3 text-xs font-semibold text-[#1A4F7A]">{getRoleLabel(e.assignedRole, lang)}</td>
                  <td className="py-2.5 px-3 text-xs">{e.employmentStatus}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-[#1A2332]">{lang === 'ar' ? 'تسجيل موظف جديد' : 'Register Employee'}</h3>
              <button type="button" onClick={() => setShowForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {error && <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg">{error}</div>}
            <form onSubmit={handleCreateEmployee} className="space-y-3 text-sm">
              <input required placeholder="Full Name *" value={empForm.fullName} onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder="Job Title *" value={empForm.jobTitle} onChange={(e) => setEmpForm({ ...empForm, jobTitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder="Department *" value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder="Phone *" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <input required type="email" placeholder="Email *" value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              {camps.length > 0 && (
                <select value={empForm.campId} onChange={(e) => setEmpForm({ ...empForm, campId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  {isGlobalManager && <option value="">{lang === 'ar' ? 'الإدارة العامة (HQ)' : 'Headquarters (No specific camp)'}</option>}
                  {camps.map((c) => <option key={c.id} value={c.id}>{c.campCode} — {lang === 'ar' ? c.nameAr : c.nameEn}</option>)}
                </select>
              )}
              {isGlobalManager ? (
                <>
                  <select value={empForm.assignedRole} onChange={(e) => setEmpForm({ ...empForm, assignedRole: e.target.value as UserRole })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    <option value="initiative_manager">{getRoleLabel('initiative_manager', lang)}</option>
                    <option value="camp_manager">{getRoleLabel('camp_manager', lang)}</option>
                    <option value="accountant">{getRoleLabel('accountant', lang)}</option>
                    <option value="data_entry">{getRoleLabel('data_entry', lang)}</option>
                    <option value="super_admin">{getRoleLabel('super_admin', lang)}</option>
                  </select>
                  <input type="password" placeholder="Optional Login Password (min 6 chars)" value={empForm.initialPassword} onChange={(e) => setEmpForm({ ...empForm, initialPassword: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </>
              ) : (
                <div className="p-2.5 rounded-lg bg-[#EAF2F8] text-xs text-[#1A4F7A]">
                  {lang === 'ar' ? 'الدور المسموح لطاقم المخيم: مدخل بيانات ميداني' : 'Assigned camp staff role: Field Data Entry'}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold cursor-pointer">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
