import React, { useEffect, useState } from 'react';
import { Download, Eye, Plus, Search, Upload, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type { Beneficiary, Camp, Family, Guardian } from '../../types/platform.ts';
import { downloadCsv, printReport } from '../../utils/exportUtils.ts';

export const AdminBeneficiaries: React.FC = () => {
  const { lang, user, apiFetch } = usePlatform();
  const [items, setItems] = useState<Beneficiary[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [camps, setCamps] = useState<Camp[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Beneficiary | null>(null);
  const [viewing, setViewing] = useState<Beneficiary | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState('fullName,nationalId,dateOfBirth,gender,educationalLevel,generalLocation\n');

  const [form, setForm] = useState({
    fullName: '',
    nationalId: '',
    dateOfBirth: '2016-01-01',
    gender: 'male' as 'male' | 'female',
    educationalLevel: 'المرحلة الابتدائية',
    isOrphan: true,
    familyId: '',
    guardianId: '',
    campId: '',
    generalLocation: 'القطاع الأوسط',
    status: 'active' as Beneficiary['status'],
    notes: '',
  });

  const canWrite =
    user?.role === 'super_admin' ||
    user?.role === 'data_entry' ||
    user?.role === 'camp_manager';

  const load = async () => {
    const [bRes, fRes, gRes, cRes] = await Promise.all([
      apiFetch('/api/admin/beneficiaries'),
      apiFetch('/api/admin/families').catch(() => null),
      apiFetch('/api/admin/guardians').catch(() => null),
      user?.role !== 'guardian' ? apiFetch('/api/admin/camps').catch(() => null) : Promise.resolve(null),
    ]);
    if (bRes.ok) {
      const bd = await bRes.json();
      setItems(bd.beneficiaries || []);
    }
    if (fRes && fRes.ok) {
      const fd = await fRes.json();
      setFamilies(fd.families || []);
    }
    if (gRes && gRes.ok) {
      const gd = await gRes.json();
      setGuardians(gd.guardians || []);
    }
    if (cRes && cRes.ok) {
      const cd = await cRes.json();
      setCamps(cd.camps || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = items.filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (
        !b.fullName.toLowerCase().includes(q) &&
        !b.beneficiaryCode.toLowerCase().includes(q) &&
        !b.nationalId.includes(q) &&
        !b.generalLocation.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setError(null);
    setForm({
      fullName: '',
      nationalId: '',
      dateOfBirth: '2016-01-01',
      gender: 'male',
      educationalLevel: 'المرحلة الابتدائية',
      isOrphan: true,
      familyId: '',
      guardianId: '',
      campId: user?.role === 'camp_manager' && camps[0] ? String(camps[0].id) : '',
      generalLocation: 'القطاع الأوسط',
      status: 'active',
      notes: '',
    });
    setShowForm(true);
  };

  const openEdit = (b: Beneficiary) => {
    setEditing(b);
    setError(null);
    setForm({
      fullName: b.fullName,
      nationalId: b.nationalId,
      dateOfBirth: b.dateOfBirth,
      gender: b.gender,
      educationalLevel: b.educationalLevel,
      isOrphan: b.isOrphan,
      familyId: b.familyId ? String(b.familyId) : '',
      guardianId: b.guardianId ? String(b.guardianId) : '',
      campId: b.campId ? String(b.campId) : '',
      generalLocation: b.generalLocation,
      status: b.status,
      notes: b.notes,
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const url = editing ? `/api/admin/beneficiaries/${editing.id}` : '/api/admin/beneficiaries';
    const method = editing ? 'PUT' : 'POST';
    const res = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        familyId: form.familyId ? Number(form.familyId) : null,
        guardianId: form.guardianId ? Number(form.guardianId) : null,
        campId: form.campId ? Number(form.campId) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to save beneficiary');
      return;
    }
    await load();
    setShowForm(false);
  };

  const handleArchive = async (b: Beneficiary) => {
    await apiFetch(`/api/admin/beneficiaries/${b.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'archived' }),
    });
    load();
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText.trim().split(/\r?\n/).slice(1);
    const rows = lines
      .map((line) => line.split(',').map((s) => s.trim()))
      .filter((cols) => cols.length >= 2)
      .map((cols) => ({
        fullName: cols[0],
        nationalId: cols[1],
        dateOfBirth: cols[2] || '2016-01-01',
        gender: cols[3] === 'female' ? 'female' : 'male',
        educationalLevel: cols[4] || 'المرحلة الابتدائية',
        generalLocation: cols[5] || 'القطاع الأوسط',
      }));

    const res = await apiFetch('/api/admin/beneficiaries/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rows,
        campId: user?.role === 'camp_manager' && camps[0] ? camps[0].id : undefined,
      }),
    });
    if (res.ok) {
      setShowImport(false);
      load();
    }
  };

  const exportRows = filtered.map((b) => ({
    Code: b.beneficiaryCode,
    Name: b.fullName,
    NationalID: b.nationalId,
    DOB: b.dateOfBirth,
    Gender: b.gender,
    Education: b.educationalLevel,
    Location: b.generalLocation,
    Status: b.status,
    Registered: b.registrationDate,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'إدارة المستفيدين والأيتام' : 'Beneficiaries Management'}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'ar'
              ? 'كشف تلقائي لتكرار رقم الهوية، أرشفة آمنة، واستيراد وتصدير البيانات.'
              : 'Includes National ID duplicate detection, archiving, CSV import, and multi-format export.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={() => downloadCsv('albaraka_beneficiaries.csv', exportRows, false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('albaraka_beneficiaries_excel.csv', exportRows, true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
          <button
            type="button"
            onClick={printReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
          >
            PDF / Print
          </button>
          {canWrite && (
            <>
              <button
                type="button"
                onClick={() => setShowImport(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1A4F7A] text-[#1A4F7A] text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'استيراد CSV' : 'Import CSV'}
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {lang === 'ar' ? 'إضافة مستفيد' : 'Add Beneficiary'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 no-print">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث بالاسم، الرمز، رقم الهوية...' : 'Search name, code, National ID...'}
            className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-300"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="active">{lang === 'ar' ? 'نشط' : 'Active'}</option>
          <option value="sponsored">{lang === 'ar' ? 'مكفول' : 'Sponsored'}</option>
          <option value="graduated">{lang === 'ar' ? 'متخرج' : 'Graduated'}</option>
          <option value="archived">{lang === 'ar' ? 'مؤرشف' : 'Archived'}</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-start">
          <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الرمز' : 'Code'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الاسم الكامل' : 'Full Name'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'رقم الهوية' : 'National ID'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المرحلة' : 'Education'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المخيم / المنطقة' : 'Camp / Location'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-3 text-start no-print">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {filtered.map((b) => {
              const camp = camps.find((c) => c.id === b.campId);
              return (
              <tr key={b.id} className="hover:bg-slate-50/70">
                <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#1A4F7A]">
                  {b.beneficiaryCode}
                </td>
                <td className="py-2.5 px-3 font-semibold text-[#1A2332]">{b.fullName}</td>
                <td className="py-2.5 px-3 font-mono-num text-xs">{b.nationalId}</td>
                <td className="py-2.5 px-3 text-xs">{b.educationalLevel}</td>
                <td className="py-2.5 px-3 text-xs">
                  <div>{b.generalLocation}</div>
                  {camp && <div className="text-[11px] text-[#1A4F7A] font-semibold">{camp.campCode} · {lang === 'ar' ? camp.nameAr : camp.nameEn}</div>}
                </td>
                <td className="py-2.5 px-3 text-xs font-semibold">{b.status}</td>
                <td className="py-2.5 px-3 no-print">
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setViewing(b)}
                      className="text-[#1A4F7A] hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {lang === 'ar' ? 'عرض' : 'View'}
                    </button>
                    {canWrite && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(b)}
                          className="text-[#E07B39] hover:underline cursor-pointer"
                        >
                          {lang === 'ar' ? 'تعديل' : 'Edit'}
                        </button>
                        {b.status !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => handleArchive(b)}
                            className="text-slate-500 hover:text-red-600 cursor-pointer"
                          >
                            {lang === 'ar' ? 'أرشفة' : 'Archive'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-[#1A2332]">
                {editing
                  ? lang === 'ar'
                    ? 'تعديل بيانات المستفيد'
                    : 'Edit Beneficiary'
                  : lang === 'ar'
                  ? 'إضافة مستفيد جديد'
                  : 'Register Beneficiary'}
              </h3>
              <button type="button" onClick={() => setShowForm(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
            <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}</label>
                <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'رقم الهوية *' : 'National ID *'}</label>
                <input required value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'تاريخ الميلاد *' : 'Date of Birth *'}</label>
                <input type="date" required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الجنس' : 'Gender'}</label>
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'male' | 'female' })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="male">{lang === 'ar' ? 'ذكر' : 'Male'}</option>
                  <option value="female">{lang === 'ar' ? 'أنثى' : 'Female'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المرحلة التعليمية *' : 'Education Level *'}</label>
                <input required value={form.educationalLevel} onChange={(e) => setForm({ ...form, educationalLevel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الأسرة المرتبطة' : 'Family'}</label>
                <select value={form.familyId} onChange={(e) => setForm({ ...form, familyId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="">—</option>
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>{f.familyCode} — {f.headName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'ولي الأمر / الوصي' : 'Guardian'}</label>
                <select value={form.guardianId} onChange={(e) => setForm({ ...form, guardianId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="">—</option>
                  {guardians.map((g) => (
                    <option key={g.id} value={g.id}>{g.guardianCode} — {g.fullName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المخيم' : 'Camp'}</label>
                <select value={form.campId} onChange={(e) => setForm({ ...form, campId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  {user?.role !== 'camp_manager' && <option value="">—</option>}
                  {camps.map((c) => (
                    <option key={c.id} value={c.id}>{c.campCode} — {lang === 'ar' ? c.nameAr : c.nameEn}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المنطقة العامة *' : 'Location *'}</label>
                <input required value={form.generalLocation} onChange={(e) => setForm({ ...form, generalLocation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الحالة' : 'Status'}</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Beneficiary['status'] })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="active">active</option>
                  <option value="sponsored">sponsored</option>
                  <option value="graduated">graduated</option>
                  <option value="archived">archived</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'ملاحظات' : 'Notes'}</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer">
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold cursor-pointer">
                  {lang === 'ar' ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 text-sm">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <span className="font-mono-num font-bold text-[#1A4F7A]">{viewing.beneficiaryCode}</span>
              <button type="button" onClick={() => setViewing(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <h3 className="text-lg font-bold">{viewing.fullName}</h3>
            <div className="grid grid-cols-2 gap-2 text-xs bg-[#F5F7FA] p-3 rounded-xl">
              <div><span className="text-slate-500 block">National ID</span><span className="font-mono-num font-semibold">{viewing.nationalId}</span></div>
              <div><span className="text-slate-500 block">DOB</span><span className="font-mono-num">{viewing.dateOfBirth}</span></div>
              <div><span className="text-slate-500 block">Education</span><span>{viewing.educationalLevel}</span></div>
              <div><span className="text-slate-500 block">Location</span><span>{viewing.generalLocation}</span></div>
            </div>
            <p className="text-xs text-slate-600">{viewing.notes || '—'}</p>
          </div>
        </div>
      )}

      {showImport && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCsvImport} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-[#1A2332]">{lang === 'ar' ? 'استيراد مستفيدين عبر CSV' : 'Bulk Import Beneficiaries (CSV)'}</h3>
              <button type="button" onClick={() => setShowImport(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-3 text-xs font-mono-num rounded-xl border border-slate-300"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowImport(false)} className="px-4 py-2 rounded-lg border border-slate-200 text-xs">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#1A4F7A] text-white text-xs font-bold">Import</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
