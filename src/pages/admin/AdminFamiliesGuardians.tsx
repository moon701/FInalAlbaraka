import React, { useEffect, useState } from 'react';
import { Download, Plus, Search, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type { Camp, Family, FamilyMember, Guardian } from '../../types/platform.ts';
import { downloadCsv, printReport } from '../../utils/exportUtils.ts';

export const AdminFamiliesGuardians: React.FC<{ section: 'families' | 'guardians' }> = ({
  section,
}) => {
  const { lang, user, apiFetch } = usePlatform();
  const [families, setFamilies] = useState<Family[]>([]);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [camps, setCamps] = useState<Camp[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [famForm, setFamForm] = useState({
    headName: '',
    guardianId: '',
    campId: '',
    familySize: 4,
    childrenCount: 2,
    generalLocation: 'القطاع الأوسط',
    humanitarianStatus: 'high_need' as Family['humanitarianStatus'],
    housingCondition: '',
    assistanceHistory: '',
    notes: '',
  });

  const [grdForm, setGrdForm] = useState({
    fullName: '',
    nationalId: '',
    phone: '',
    altPhone: '',
    relationship: 'الأم / Mother',
    campId: '',
    generalLocation: 'القطاع الأوسط',
  });

  const canWrite =
    user?.role === 'super_admin' ||
    user?.role === 'data_entry' ||
    user?.role === 'camp_manager';

  const load = async () => {
    const [fRes, gRes, cRes] = await Promise.all([
      apiFetch('/api/admin/families').catch(() => null),
      apiFetch('/api/admin/guardians').catch(() => null),
      user?.role !== 'guardian' ? apiFetch('/api/admin/camps').catch(() => null) : Promise.resolve(null),
    ]);
    if (fRes && fRes.ok) {
      const fd = await fRes.json();
      setFamilies(fd.families || []);
      setMembers(fd.members || []);
    }
    if (gRes && gRes.ok) {
      const gd = await gRes.json();
      setGuardians(gd.guardians || []);
    }
    if (cRes && cRes.ok) {
      const cd = await cRes.json();
      const loadedCamps: Camp[] = cd.camps || [];
      setCamps(loadedCamps);
      if (user?.role === 'camp_manager' && loadedCamps[0]) {
        setFamForm((prev) => ({ ...prev, campId: prev.campId || String(loadedCamps[0].id) }));
        setGrdForm((prev) => ({ ...prev, campId: prev.campId || String(loadedCamps[0].id) }));
      }
    }
  };

  useEffect(() => {
    load();
  }, [section]);

  const handleSaveFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await apiFetch('/api/admin/families', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...famForm,
        guardianId: famForm.guardianId ? Number(famForm.guardianId) : null,
        campId: famForm.campId ? Number(famForm.campId) : null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || 'Failed to save family');
      return;
    }
    setShowForm(false);
    load();
  };

  const handleSaveGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await apiFetch('/api/admin/guardians', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...grdForm,
        campId: grdForm.campId ? Number(grdForm.campId) : null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || 'Failed to save guardian');
      return;
    }
    setShowForm(false);
    load();
  };

  if (section === 'families') {
    const filtered = families.filter((f) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        f.familyCode.toLowerCase().includes(q) ||
        f.headName.toLowerCase().includes(q) ||
        f.generalLocation.toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'إدارة الأسر المسجلة' : 'Families Management'}
          </h2>
          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'albaraka_families.csv',
                  filtered.map((f) => ({
                    Code: f.familyCode,
                    Head: f.headName,
                    Size: f.familySize,
                    Children: f.childrenCount,
                    Location: f.generalLocation,
                    Status: f.humanitarianStatus,
                  })),
                  true
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV / Excel
            </button>
            <button
              type="button"
              onClick={printReport}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
            >
              PDF / Print
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setShowForm(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {lang === 'ar' ? 'تسجيل أسرة' : 'Register Family'}
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3 no-print">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث برمز الأسرة أو اسم المعيل أو المنطقة...' : 'Search family code, head, location...'}
              className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((f) => {
            const famMembers = members.filter((m) => m.familyId === f.id);
            const g = guardians.find((item) => item.id === f.guardianId);
            const camp = camps.find((c) => c.id === f.campId);
            return (
              <div key={f.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-num font-bold text-[#1A4F7A]">
                    {f.familyCode} {camp ? `· ${camp.campCode}` : ''}
                  </span>
                  <span className="font-semibold text-[#E07B39]">{f.humanitarianStatus}</span>
                </div>
                <h3 className="text-base font-bold text-[#1A2332]">{f.headName}</h3>
                <div className="grid grid-cols-3 gap-2 text-xs bg-[#F5F7FA] p-3 rounded-lg tabular-nums">
                  <div>
                    <span className="text-slate-500 block">{lang === 'ar' ? 'الأفراد' : 'Size'}</span>
                    <span className="font-bold">{f.familySize}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">{lang === 'ar' ? 'الأطفال' : 'Children'}</span>
                    <span className="font-bold">{f.childrenCount}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">{lang === 'ar' ? 'المنطقة' : 'Location'}</span>
                    <span className="font-bold">{f.generalLocation}</span>
                  </div>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  {camp && (
                    <div>
                      <span className="font-semibold">{lang === 'ar' ? 'المخيم:' : 'Camp:'}</span>{' '}
                      {lang === 'ar' ? camp.nameAr : camp.nameEn}
                    </div>
                  )}
                  <div>
                    <span className="font-semibold">{lang === 'ar' ? 'الوصي المرتبط:' : 'Guardian:'}</span>{' '}
                    {g ? `${g.fullName} (${g.guardianCode})` : '—'}
                  </div>
                  <div>
                    <span className="font-semibold">{lang === 'ar' ? 'سجل المساعدات:' : 'Assistance:'}</span>{' '}
                    {f.assistanceHistory || '—'}
                  </div>
                  {famMembers.length > 0 && (
                    <div className="pt-1">
                      <span className="font-semibold">{lang === 'ar' ? 'أفراد الأسرة:' : 'Members:'}</span>{' '}
                      {famMembers.map((m) => `${m.memberName} (${m.age})`).join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {showForm && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-[#1A2332]">{lang === 'ar' ? 'تسجيل أسرة جديدة' : 'Register Family'}</h3>
                <button type="button" onClick={() => setShowForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              {error && <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg">{error}</div>}
              <form onSubmit={handleSaveFamily} className="space-y-3 text-sm">
                <input required placeholder={lang === 'ar' ? 'اسم رب/معيل الأسرة *' : 'Head of Family *'} value={famForm.headName} onChange={(e) => setFamForm({ ...famForm, headName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" min={1} value={famForm.familySize} onChange={(e) => setFamForm({ ...famForm, familySize: Number(e.target.value) })} placeholder="Size" className="px-3 py-2 rounded-lg border border-slate-300" />
                  <input type="number" min={0} value={famForm.childrenCount} onChange={(e) => setFamForm({ ...famForm, childrenCount: Number(e.target.value) })} placeholder="Children" className="px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <select value={famForm.guardianId} onChange={(e) => setFamForm({ ...famForm, guardianId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="">{lang === 'ar' ? 'اختر الوصي (اختياري)' : 'Select Guardian (optional)'}</option>
                  {guardians.map((g) => <option key={g.id} value={g.id}>{g.guardianCode} — {g.fullName}</option>)}
                </select>
                <select value={famForm.campId} onChange={(e) => setFamForm({ ...famForm, campId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  {user?.role !== 'camp_manager' && <option value="">{lang === 'ar' ? 'اختر المخيم (اختياري)' : 'Select Camp (optional)'}</option>}
                  {camps.map((c) => <option key={c.id} value={c.id}>{c.campCode} — {lang === 'ar' ? c.nameAr : c.nameEn}</option>)}
                </select>
                <input required placeholder={lang === 'ar' ? 'المنطقة العامة *' : 'Location *'} value={famForm.generalLocation} onChange={(e) => setFamForm({ ...famForm, generalLocation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <select value={famForm.humanitarianStatus} onChange={(e) => setFamForm({ ...famForm, humanitarianStatus: e.target.value as Family['humanitarianStatus'] })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                  <option value="critical">critical</option>
                  <option value="high_need">high_need</option>
                  <option value="stable">stable</option>
                  <option value="supported">supported</option>
                </select>
                <input placeholder={lang === 'ar' ? 'سجل المساعدات' : 'Assistance History'} value={famForm.assistanceHistory} onChange={(e) => setFamForm({ ...famForm, assistanceHistory: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold cursor-pointer">Save</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Guardians Section
  const filteredG = guardians.filter((g) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return g.fullName.toLowerCase().includes(q) || g.guardianCode.toLowerCase().includes(q) || g.nationalId.includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#1A2332]">
          {lang === 'ar' ? 'إدارة الأوصياء وأولياء الأمور' : 'Guardians Management'}
        </h2>
        <div className="flex gap-2 no-print">
          {canWrite && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowForm(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'ar' ? 'تسجيل وصي' : 'Add Guardian'}
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-start">
          <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الرمز' : 'Code'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الاسم' : 'Name'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الهوية' : 'National ID'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الهاتف' : 'Phone'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'صلة القرابة' : 'Relationship'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المخيم / المنطقة' : 'Camp / Location'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {filteredG.map((g) => {
              const camp = camps.find((c) => c.id === g.campId);
              return (
              <tr key={g.id}>
                <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#1A4F7A]">{g.guardianCode}</td>
                <td className="py-2.5 px-3 font-semibold">{g.fullName}</td>
                <td className="py-2.5 px-3 font-mono-num text-xs">{g.nationalId}</td>
                <td className="py-2.5 px-3 text-xs">{g.phone}</td>
                <td className="py-2.5 px-3 text-xs">{g.relationship}</td>
                <td className="py-2.5 px-3 text-xs">
                  <div>{g.generalLocation}</div>
                  {camp && <div className="text-[11px] text-[#1A4F7A] font-semibold">{camp.campCode} · {lang === 'ar' ? camp.nameAr : camp.nameEn}</div>}
                </td>
                <td className="py-2.5 px-3 text-xs font-semibold">{g.status}</td>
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
              <h3 className="font-bold text-[#1A2332]">{lang === 'ar' ? 'تسجيل ولي أمر / وصي' : 'Register Guardian'}</h3>
              <button type="button" onClick={() => setShowForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {error && <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg">{error}</div>}
            <form onSubmit={handleSaveGuardian} className="space-y-3 text-sm">
              <input required placeholder={lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'} value={grdForm.fullName} onChange={(e) => setGrdForm({ ...grdForm, fullName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder={lang === 'ar' ? 'رقم الهوية *' : 'National ID *'} value={grdForm.nationalId} onChange={(e) => setGrdForm({ ...grdForm, nationalId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num" />
              <input required placeholder={lang === 'ar' ? 'رقم الهاتف *' : 'Phone *'} value={grdForm.phone} onChange={(e) => setGrdForm({ ...grdForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <input placeholder={lang === 'ar' ? 'هاتف بديل' : 'Alt Phone'} value={grdForm.altPhone} onChange={(e) => setGrdForm({ ...grdForm, altPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <input required placeholder={lang === 'ar' ? 'صلة القرابة *' : 'Relationship *'} value={grdForm.relationship} onChange={(e) => setGrdForm({ ...grdForm, relationship: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <select value={grdForm.campId} onChange={(e) => setGrdForm({ ...grdForm, campId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                {user?.role !== 'camp_manager' && <option value="">{lang === 'ar' ? 'اختر المخيم (اختياري)' : 'Select Camp (optional)'}</option>}
                {camps.map((c) => <option key={c.id} value={c.id}>{c.campCode} — {lang === 'ar' ? c.nameAr : c.nameEn}</option>)}
              </select>
              <input required placeholder={lang === 'ar' ? 'المنطقة العامة *' : 'Location *'} value={grdForm.generalLocation} onChange={(e) => setGrdForm({ ...grdForm, generalLocation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              <div className="flex justify-end gap-2 pt-2">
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
