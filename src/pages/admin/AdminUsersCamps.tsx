import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Edit3, Plus, Shield, Tent, Users, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type {
  Camp,
  CampActivity,
  GuardianRequest,
  RoleDefinition,
  UserPublic,
  UserRole,
} from '../../types/platform.ts';
import { ALL_USER_ROLES, getRoleLabel, ROLE_META } from '../../utils/roleLabels.ts';

interface EnrichedCamp extends Camp {
  managerName?: string | null;
  familiesCount?: number;
  beneficiariesCount?: number;
  orphansCount?: number;
  staffCount?: number;
}

export const AdminUsersCamps: React.FC<{
  section: 'users' | 'camps' | 'guardian_requests';
}> = ({ section }) => {
  const { lang, user, apiFetch } = usePlatform();

  // Users & Roles state
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [camps, setCamps] = useState<EnrichedCamp[]>([]);
  const [activities, setActivities] = useState<CampActivity[]>([]);
  const [initiatives, setInitiatives] = useState<Array<{ id: number; titleAr: string; titleEn: string }>>([]);
  const [guardians, setGuardians] = useState<Array<{ id: number; guardianCode: string; fullName: string }>>([]);
  const [guardianRequests, setGuardianRequests] = useState<GuardianRequest[]>([]);

  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUser, setEditingUser] = useState<UserPublic | null>(null);
  const [showCampForm, setShowCampForm] = useState(false);
  const [editingCamp, setEditingCamp] = useState<EnrichedCamp | null>(null);
  const [showActivityCampId, setShowActivityCampId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [userForm, setUserForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'donor' as UserRole,
    status: 'active' as UserPublic['status'],
    preferredLang: 'ar' as 'ar' | 'en',
    guardianId: '',
    assignedCampIds: [] as number[],
    assignedInitiativeIds: [] as number[],
  });

  const [campForm, setCampForm] = useState({
    nameAr: '',
    nameEn: '',
    locationAr: '',
    locationEn: '',
    capacity: 200,
    managerUserId: '',
    status: 'active' as Camp['status'],
    notes: '',
  });

  const [actForm, setActForm] = useState({
    titleAr: '',
    titleEn: '',
    category: 'relief',
    activityDate: new Date().toISOString().slice(0, 10),
    participantsCount: 50,
    status: 'planned' as 'planned' | 'completed',
    notes: '',
  });

  const load = async () => {
    setError(null);
    if (section === 'users') {
      const r = await apiFetch('/api/admin/users');
      if (r.ok) {
        const d = await r.json();
        setUsers(d.users || []);
        setRoles(d.roles || []);
        setCamps(d.camps || []);
        setInitiatives(d.initiatives || []);
        setGuardians(d.guardians || []);
      }
    } else if (section === 'camps') {
      const r = await apiFetch('/api/admin/camps');
      if (r.ok) {
        const d = await r.json();
        setCamps(d.camps || []);
        setActivities(d.activities || []);
      }
      if (user?.role === 'super_admin') {
        const ur = await apiFetch('/api/admin/users?role=camp_manager').catch(() => null);
        if (ur && ur.ok) {
          const ud = await ur.json();
          setUsers(ud.users || []);
        }
      }
    } else {
      const r = await apiFetch('/api/admin/guardian/requests');
      if (r.ok) {
        const d = await r.json();
        setGuardianRequests(d.requests || []);
      }
    }
  };

  useEffect(() => {
    setShowUserForm(false);
    setShowCampForm(false);
    setShowActivityCampId(null);
    load();
  }, [section]);

  // ========== USERS & ROLES VIEW (General Manager Only) ==========
  if (section === 'users') {
    const filteredUsers = users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.phone.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const openCreateUser = () => {
      setEditingUser(null);
      setError(null);
      setUserForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        role: 'camp_manager',
        status: 'active',
        preferredLang: 'ar',
        guardianId: '',
        assignedCampIds: [],
        assignedInitiativeIds: [],
      });
      setShowUserForm(true);
    };

    const openEditUser = (u: UserPublic) => {
      setEditingUser(u);
      setError(null);
      setUserForm({
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        password: '',
        role: u.role,
        status: u.status,
        preferredLang: u.preferredLang,
        guardianId: u.guardianId ? String(u.guardianId) : '',
        assignedCampIds: u.assignedCampIds || [],
        assignedInitiativeIds: u.assignedInitiativeIds || [],
      });
      setShowUserForm(true);
    };

    const handleSaveUser = async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      const url = editingUser ? `/api/admin/users/${editingUser.id}` : '/api/admin/users';
      const method = editingUser ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...userForm,
          guardianId: userForm.guardianId ? Number(userForm.guardianId) : null,
        }),
      });
      const d = await res.json();
      if (!res.ok) return setError(d.error || 'Failed to save user');
      setShowUserForm(false);
      await load();
    };

    const toggleUserStatus = async (u: UserPublic) => {
      const nextStatus = u.status === 'active' ? 'inactive' : 'active';
      const res = await apiFetch(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || 'Could not update status');
        return;
      }
      await load();
    };

    const toggleIdInList = (list: number[], id: number) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1A2332]">
              {lang === 'ar' ? 'إدارة المستخدمين والأدوار التسعة' : 'Users & 9-Role Permissions Management'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'ar'
                ? 'إنشاء وتعديل وتفعيل/تعطيل الحسابات وتحديد نطاق المخيمات والمبادرات لكل مستخدم.'
                : 'Provision accounts across all 9 roles, assign camp/initiative scope, and manage account status.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateUser}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {lang === 'ar' ? 'إضافة مستخدم جديد' : 'Add User Account'}
          </button>
        </div>

        {error && !showUserForm && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
        )}

        {/* Role Overview Cards */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
          {ALL_USER_ROLES.map((rSlug) => {
            const count = users.filter((u) => u.role === rSlug).length;
            const active = roleFilter === rSlug;
            return (
              <button
                key={rSlug}
                type="button"
                onClick={() => setRoleFilter(active ? 'all' : rSlug)}
                className={`p-2.5 rounded-xl border text-start transition-colors cursor-pointer ${
                  active ? 'border-[#1A4F7A] bg-[#EAF2F8]' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-lg font-extrabold text-[#1A4F7A] tabular-nums">{count}</div>
                <div className="text-[11px] font-semibold text-[#1A2332] truncate">
                  {getRoleLabel(rSlug, lang)}
                </div>
              </button>
            );
          })}
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث بالاسم أو البريد أو الهاتف...' : 'Search name, email, phone...'}
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
          >
            <option value="all">{lang === 'ar' ? 'كل الأدوار (9)' : 'All Roles (9)'}</option>
            {ALL_USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {getRoleLabel(r, lang)} ({r})
              </option>
            ))}
          </select>
        </div>

        {/* Users Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-3 text-start">ID</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الاسم' : 'Full Name'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الدور الوظيفي' : 'Role'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'النطاق المخصص' : 'Assigned Scope'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono-num text-xs text-slate-500">#{u.id}</td>
                  <td className="py-2.5 px-3 font-semibold text-[#1A2332]">{u.fullName}</td>
                  <td className="py-2.5 px-3 font-mono-num text-xs">{u.email}</td>
                  <td className="py-2.5 px-3">
                    <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold ${ROLE_META[u.role]?.badgeClass || 'bg-slate-100'}`}>
                      {getRoleLabel(u.role, lang)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">
                    {u.role === 'camp_manager' && (u.assignedCampIds?.length ? `Camps: ${u.assignedCampIds.join(', ')}` : '—')}
                    {u.role === 'initiative_manager' && (u.assignedInitiativeIds?.length ? `Initiatives: ${u.assignedInitiativeIds.join(', ')}` : 'All/Creator')}
                    {u.role === 'guardian' && (u.guardianId ? `Guardian #${u.guardianId}` : 'Unlinked')}
                    {u.role !== 'camp_manager' && u.role !== 'initiative_manager' && u.role !== 'guardian' && '—'}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={`text-xs font-bold ${u.status === 'active' ? 'text-emerald-700' : 'text-red-600'}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="text-[#1A4F7A] hover:underline font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        {lang === 'ar' ? 'تعديل' : 'Edit'}
                      </button>
                      {user?.id !== u.id && (
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u)}
                          className={`hover:underline font-semibold cursor-pointer ${u.status === 'active' ? 'text-red-600' : 'text-emerald-700'}`}
                        >
                          {u.status === 'active'
                            ? lang === 'ar' ? 'تعطيل' : 'Deactivate'
                            : lang === 'ar' ? 'تفعيل' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Role Permissions Summary Table */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1A4F7A]" />
            <h3 className="text-base font-bold text-[#1A2332]">
              {lang === 'ar' ? 'مصفوفة الصلاحيات المفعّلة في الخادم' : 'Enforced Server Role Permissions'}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {roles.map((r) => (
              <div key={r.slug} className="p-3.5 rounded-xl border border-slate-200 bg-[#F5F7FA]/60 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#1A2332]">{lang === 'ar' ? r.nameAr : r.nameEn}</span>
                  <span className="font-mono-num text-[11px] text-[#1A4F7A]">{r.slug}</span>
                </div>
                <p className="text-[11px] text-slate-600">{lang === 'ar' ? r.descriptionAr : r.descriptionEn}</p>
                <div className="text-[10px] font-mono-num text-slate-500 pt-1">
                  {r.permissions.join(' · ')}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Create/Edit User Modal */}
        {showUserForm && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-2">
                <h3 className="font-bold text-[#1A2332]">
                  {editingUser
                    ? lang === 'ar' ? `تعديل حساب: ${editingUser.email}` : `Edit User: ${editingUser.email}`
                    : lang === 'ar' ? 'إنشاء حساب مستخدم جديد' : 'Create User Account'}
                </h3>
                <button type="button" onClick={() => setShowUserForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              {error && <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg">{error}</div>}
              <form onSubmit={handleSaveUser} className="space-y-3 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}</label>
                    <input required value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'البريد الإلكتروني *' : 'Email *'}</label>
                    <input
                      type="email"
                      required
                      disabled={Boolean(editingUser)}
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الدور *' : 'Role *'}</label>
                    <select
                      value={userForm.role}
                      onChange={(e) => setUserForm({ ...userForm, role: e.target.value as UserRole })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      {ALL_USER_ROLES.map((r) => (
                        <option key={r} value={r}>{getRoleLabel(r, lang)} ({r})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الحالة' : 'Status'}</label>
                    <select
                      value={userForm.status}
                      onChange={(e) => setUserForm({ ...userForm, status: e.target.value as UserPublic['status'] })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="active">active</option>
                      <option value="inactive">inactive</option>
                      <option value="suspended">suspended</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الهاتف' : 'Phone'}</label>
                    <input value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {editingUser
                        ? lang === 'ar' ? 'كلمة مرور جديدة (اختياري)' : 'New Password (optional)'
                        : lang === 'ar' ? 'كلمة المرور * (6+ أحرف)' : 'Password * (min 6 chars)'}
                    </label>
                    <input
                      type="password"
                      required={!editingUser}
                      minLength={6}
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>

                {userForm.role === 'camp_manager' && (
                  <div className="p-3 rounded-xl bg-[#F5F7FA] space-y-2">
                    <div className="text-xs font-bold text-[#1A2332]">
                      {lang === 'ar' ? 'المخيمات المخصصة لمدير المخيم:' : 'Assigned Camps:'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {camps.map((c) => (
                        <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={userForm.assignedCampIds.includes(c.id)}
                            onChange={() =>
                              setUserForm({
                                ...userForm,
                                assignedCampIds: toggleIdInList(userForm.assignedCampIds, c.id),
                              })
                            }
                          />
                          <span>{c.campCode} — {lang === 'ar' ? c.nameAr : c.nameEn}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {userForm.role === 'initiative_manager' && (
                  <div className="p-3 rounded-xl bg-[#F5F7FA] space-y-2">
                    <div className="text-xs font-bold text-[#1A2332]">
                      {lang === 'ar' ? 'المبادرات المصرح بإدارتها:' : 'Assigned Initiatives:'}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 text-xs max-h-36 overflow-y-auto">
                      {initiatives.map((init) => (
                        <label key={init.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={userForm.assignedInitiativeIds.includes(init.id)}
                            onChange={() =>
                              setUserForm({
                                ...userForm,
                                assignedInitiativeIds: toggleIdInList(userForm.assignedInitiativeIds, init.id),
                              })
                            }
                          />
                          <span className="truncate">#{init.id} — {lang === 'ar' ? init.titleAr : init.titleEn}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {userForm.role === 'guardian' && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'ربط بسجل الوصي' : 'Linked Guardian Record'}</label>
                    <select
                      value={userForm.guardianId}
                      onChange={(e) => setUserForm({ ...userForm, guardianId: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">—</option>
                      {guardians.map((g) => (
                        <option key={g.id} value={g.id}>{g.guardianCode} — {g.fullName}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowUserForm(false)} className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer">
                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold cursor-pointer">
                    {lang === 'ar' ? 'حفظ المستخدم' : 'Save User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ========== CAMPS & CAMP ACTIVITIES VIEW ==========
  if (section === 'camps') {
    const isGM = user?.role === 'super_admin';
    const canEditCamp = user?.role === 'super_admin' || user?.role === 'camp_manager';

    const openCreateCamp = () => {
      setEditingCamp(null);
      setCampForm({
        nameAr: '',
        nameEn: '',
        locationAr: '',
        locationEn: '',
        capacity: 200,
        managerUserId: '',
        status: 'active',
        notes: '',
      });
      setShowCampForm(true);
    };

    const openEditCamp = (c: EnrichedCamp) => {
      setEditingCamp(c);
      setCampForm({
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        locationAr: c.locationAr,
        locationEn: c.locationEn,
        capacity: c.capacity,
        managerUserId: c.managerUserId ? String(c.managerUserId) : '',
        status: c.status,
        notes: c.notes,
      });
      setShowCampForm(true);
    };

    const handleSaveCamp = async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      const url = editingCamp ? `/api/admin/camps/${editingCamp.id}` : '/api/admin/camps';
      const method = editingCamp ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...campForm,
          managerUserId: campForm.managerUserId ? Number(campForm.managerUserId) : null,
        }),
      });
      const d = await res.json();
      if (!res.ok) return setError(d.error || 'Failed to save camp');
      setShowCampForm(false);
      await load();
    };

    const handleCreateActivity = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!showActivityCampId) return;
      const res = await apiFetch(`/api/admin/camps/${showActivityCampId}/activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(actForm),
      });
      if (res.ok) {
        setShowActivityCampId(null);
        await load();
      }
    };

    const toggleActivityStatus = async (act: CampActivity) => {
      await apiFetch(`/api/admin/camps/${act.campId}/activities/${act.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: act.status === 'completed' ? 'planned' : 'completed' }),
      });
      await load();
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1A2332]">
              {lang === 'ar' ? 'إدارة المخيمات والأنشطة الميدانية' : 'Camps & Field Activities'}
            </h2>
            <p className="text-xs text-slate-500">
              {user?.role === 'camp_manager'
                ? lang === 'ar'
                  ? 'تعرض هذه الصفحة المخيمات المخصصة لحسابك فقط مع إدارة أنشطتها.'
                  : 'Scoped strictly to the camps assigned to your Camp Manager account.'
                : lang === 'ar'
                ? 'إدارة المخيمات، السعة الاستيعابية، مديري المخيمات، والأنشطة الميدانية.'
                : 'Manage camps, capacities, camp managers, and scheduled field activities.'}
            </p>
          </div>
          {isGM && (
            <button
              type="button"
              onClick={openCreateCamp}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'ar' ? 'إضافة مخيم' : 'Add Camp'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {camps.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-num font-bold text-[#1A4F7A] inline-flex items-center gap-1">
                  <Tent className="w-3.5 h-3.5" /> {c.campCode}
                </span>
                <span className="font-semibold text-emerald-700">{c.status}</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1A2332]">{lang === 'ar' ? c.nameAr : c.nameEn}</h3>
                <div className="text-xs text-slate-500">{lang === 'ar' ? c.locationAr : c.locationEn}</div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs bg-[#F5F7FA] p-2.5 rounded-lg tabular-nums">
                <div><span className="text-slate-500 block">{lang === 'ar' ? 'الأسر' : 'Families'}</span><span className="font-bold">{c.familiesCount ?? 0}</span></div>
                <div><span className="text-slate-500 block">{lang === 'ar' ? 'المستفيدون' : 'Beneficiaries'}</span><span className="font-bold">{c.beneficiariesCount ?? 0}</span></div>
                <div><span className="text-slate-500 block">{lang === 'ar' ? 'السعة' : 'Capacity'}</span><span className="font-bold">{c.capacity}</span></div>
              </div>
              <div className="text-xs text-slate-600">
                <span className="font-semibold">{lang === 'ar' ? 'المشرف:' : 'Manager:'}</span>{' '}
                {c.managerName || (lang === 'ar' ? 'غير معين' : 'Unassigned')}
              </div>
              {canEditCamp && (
                <div className="flex items-center gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => openEditCamp(c)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-[#1A4F7A] font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    {lang === 'ar' ? 'تعديل المخيم' : 'Edit Camp'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActForm({
                        titleAr: '',
                        titleEn: '',
                        category: 'relief',
                        activityDate: new Date().toISOString().slice(0, 10),
                        participantsCount: 50,
                        status: 'planned',
                        notes: '',
                      });
                      setShowActivityCampId(c.id);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1A4F7A] text-white font-semibold cursor-pointer"
                  >
                    + {lang === 'ar' ? 'نشاط' : 'Activity'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Camp Activities Table */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#E07B39]" />
            <h3 className="text-base font-bold text-[#1A2332]">
              {lang === 'ar' ? 'سجل أنشطة المخيمات' : 'Camp Activities Log'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المخيم' : 'Camp'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'النشاط' : 'Activity'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المشاركون' : 'Participants'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {activities.map((a) => {
                  const camp = camps.find((c) => c.id === a.campId);
                  return (
                    <tr key={a.id}>
                      <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#1A4F7A]">
                        {camp?.campCode || `#${a.campId}`}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{lang === 'ar' ? a.titleAr : a.titleEn}</td>
                      <td className="py-2.5 px-3 font-mono-num text-xs">{a.activityDate}</td>
                      <td className="py-2.5 px-3 text-xs">{a.participantsCount}</td>
                      <td className="py-2.5 px-3 text-xs">
                        {canEditCamp ? (
                          <button
                            type="button"
                            onClick={() => toggleActivityStatus(a)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                              a.status === 'completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" /> {a.status}
                          </button>
                        ) : (
                          a.status
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {showCampForm && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold">{editingCamp ? (lang === 'ar' ? 'تعديل المخيم' : 'Edit Camp') : (lang === 'ar' ? 'إنشاء مخيم جديد' : 'New Camp')}</h3>
                <button type="button" onClick={() => setShowCampForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              {error && <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg">{error}</div>}
              <form onSubmit={handleSaveCamp} className="space-y-3 text-sm">
                <input required placeholder={lang === 'ar' ? 'اسم المخيم (عربي) *' : 'Camp Name (AR) *'} value={campForm.nameAr} onChange={(e) => setCampForm({ ...campForm, nameAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <input placeholder={lang === 'ar' ? 'اسم المخيم (إنجليزي)' : 'Camp Name (EN)'} value={campForm.nameEn} onChange={(e) => setCampForm({ ...campForm, nameEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <div className="grid grid-cols-2 gap-3">
                  <input required placeholder={lang === 'ar' ? 'الموقع (عربي) *' : 'Location (AR) *'} value={campForm.locationAr} onChange={(e) => setCampForm({ ...campForm, locationAr: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                  <input type="number" min={10} placeholder="Capacity" value={campForm.capacity} onChange={(e) => setCampForm({ ...campForm, capacity: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                {isGM && (
                  <select value={campForm.managerUserId} onChange={(e) => setCampForm({ ...campForm, managerUserId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    <option value="">{lang === 'ar' ? 'اختر مدير المخيم (اختياري)' : 'Assign Camp Manager (optional)'}</option>
                    {users.map((u) => <option key={u.id} value={u.id}>{u.fullName} ({u.email})</option>)}
                  </select>
                )}
                <textarea rows={2} placeholder={lang === 'ar' ? 'ملاحظات' : 'Notes'} value={campForm.notes} onChange={(e) => setCampForm({ ...campForm, notes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowCampForm(false)} className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold cursor-pointer">Save</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showActivityCampId !== null && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold">{lang === 'ar' ? 'إضافة نشاط للمخيم' : 'Log Camp Activity'}</h3>
                <button type="button" onClick={() => setShowActivityCampId(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={handleCreateActivity} className="space-y-3 text-sm">
                <input required placeholder={lang === 'ar' ? 'عنوان النشاط (عربي) *' : 'Activity Title (AR) *'} value={actForm.titleAr} onChange={(e) => setActForm({ ...actForm, titleAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <input placeholder={lang === 'ar' ? 'عنوان النشاط (إنجليزي)' : 'Activity Title (EN)'} value={actForm.titleEn} onChange={(e) => setActForm({ ...actForm, titleEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <div className="grid grid-cols-2 gap-3">
                  <input type="date" required value={actForm.activityDate} onChange={(e) => setActForm({ ...actForm, activityDate: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300" />
                  <input type="number" min={0} placeholder="Participants" value={actForm.participantsCount} onChange={(e) => setActForm({ ...actForm, participantsCount: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <textarea rows={2} placeholder={lang === 'ar' ? 'ملاحظات' : 'Notes'} value={actForm.notes} onChange={(e) => setActForm({ ...actForm, notes: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowActivityCampId(null)} className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold cursor-pointer">Save Activity</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ========== GUARDIAN REQUESTS REVIEW (Staff: GM / Camp Manager / Data Entry) ==========
  const handleUpdateGuardianRequest = async (id: number, status: GuardianRequest['status']) => {
    await apiFetch(`/api/admin/guardian/requests/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Users className="w-5 h-5 text-[#1A4F7A]" />
        <h2 className="text-xl font-bold text-[#1A2332]">
          {lang === 'ar' ? 'طلبات أولياء الأمور والأوصياء' : 'Guardian Update & Assistance Requests'}
        </h2>
      </div>
      <div className="space-y-3">
        {guardianRequests.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'لا توجد طلبات مسجلة حاليًا.' : 'No guardian requests found.'}
          </div>
        ) : (
          guardianRequests.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-num font-bold text-[#1A4F7A]">
                  REQ-#{r.id} · Guardian #{r.guardianId} · {r.requestType}
                </span>
                <select
                  value={r.status}
                  onChange={(e) => handleUpdateGuardianRequest(r.id, e.target.value as GuardianRequest['status'])}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="pending">pending</option>
                  <option value="in_review">in_review</option>
                  <option value="approved">approved</option>
                  <option value="rejected">rejected</option>
                </select>
              </div>
              <h3 className="text-sm font-bold text-[#1A2332]">{r.subject}</h3>
              <p className="text-xs text-slate-600">{r.details}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
