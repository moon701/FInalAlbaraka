import React, { useEffect, useState } from 'react';
import { Cloud, Download, FileCode2, Plus, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type {
  AuditLog,
  AwsConfigPublic,
  ContactMessage,
  NewsArticle,
  PaymentMethodConfig,
  VolunteerApplication,
} from '../../types/platform.ts';
import { downloadCsv, printReport } from '../../utils/exportUtils.ts';

export const AdminOperationsReports: React.FC<{
  section: 'reports' | 'news' | 'volunteers' | 'contacts' | 'audit' | 'aws' | 'docs';
}> = ({ section }) => {
  const { lang, user, apiFetch } = usePlatform();

  const allReportOptions = [
    { id: 'donations', label: lang === 'ar' ? 'تقرير التبرعات' : 'Donation Report' },
    { id: 'verifications', label: lang === 'ar' ? 'تقرير التحقق من الدفع' : 'Payment Verification Report' },
    { id: 'monthly_financial', label: lang === 'ar' ? 'التقرير المالي الشهري' : 'Monthly Financial Report' },
    { id: 'initiatives', label: lang === 'ar' ? 'تقرير المبادرات' : 'Initiative Report' },
    { id: 'sponsorships', label: lang === 'ar' ? 'تقرير الكفالات' : 'Sponsorship Report' },
    { id: 'camps', label: lang === 'ar' ? 'تقرير المخيمات' : 'Camp Report' },
    { id: 'beneficiaries', label: lang === 'ar' ? 'تقرير المستفيدين' : 'Beneficiary Report' },
    { id: 'families', label: lang === 'ar' ? 'تقرير الأسر' : 'Family Report' },
    { id: 'guardians', label: lang === 'ar' ? 'تقرير الأوصياء' : 'Guardian Report' },
    { id: 'employees', label: lang === 'ar' ? 'تقرير الموظفين' : 'Employee Report' },
    { id: 'volunteers', label: lang === 'ar' ? 'تقرير المتطوعين' : 'Volunteer Report' },
  ];

  const allowedReportsByRole: Record<string, string[]> = {
    super_admin: allReportOptions.map((o) => o.id),
    initiative_manager: ['initiatives', 'donations', 'sponsorships', 'volunteers'],
    camp_manager: ['camps', 'beneficiaries', 'families', 'guardians', 'employees', 'volunteers'],
    accountant: ['donations', 'verifications', 'monthly_financial', 'sponsorships'],
    data_entry: ['beneficiaries', 'families', 'guardians', 'camps', 'volunteers'],
  };

  const allowedIds = allowedReportsByRole[user?.role || ''] || [];
  const reportOptions = allReportOptions.filter((o) => allowedIds.includes(o.id));
  const defaultReportId = reportOptions[0]?.id || 'donations';

  // Reports state
  const [reportType, setReportType] = useState(defaultReportId);
  const [reportStatus, setReportStatus] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reportRows, setReportRows] = useState<Record<string, unknown>[]>([]);
  const [reportError, setReportError] = useState<string | null>(null);

  // Content & Ops state
  const [newsList, setNewsList] = useState<NewsArticle[]>([]);
  const [showNewsForm, setShowNewsForm] = useState(false);
  const [newsForm, setNewsForm] = useState({
    categoryAr: 'أخبار المؤسسة',
    categoryEn: 'Organization News',
    titleAr: '',
    titleEn: '',
    excerptAr: '',
    excerptEn: '',
    contentAr: '',
    contentEn: '',
    isFeatured: false,
  });

  const [volunteers, setVolunteers] = useState<VolunteerApplication[]>([]);
  const [contacts, setContacts] = useState<ContactMessage[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // AWS & Payment Methods state
  const [awsConfig, setAwsConfig] = useState<AwsConfigPublic | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>([]);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Academic Docs
  const [docs, setDocs] = useState<{ mysqlSchema: string; architectureGuide: string }>({
    mysqlSchema: '',
    architectureGuide: '',
  });
  const [docTab, setDocTab] = useState<'arch' | 'sql'>('arch');

  const loadReport = async (explicitType?: string) => {
    const targetType = explicitType || reportType;
    setReportError(null);
    const params = new URLSearchParams();
    if (reportStatus !== 'all') params.set('status', reportStatus);
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    const r = await apiFetch(`/api/admin/reports/${targetType}?${params.toString()}`);
    const d = await r.json();
    if (!r.ok) {
      setReportRows([]);
      setReportError(d.error || 'Not authorized for this report');
    } else {
      setReportRows(d.rows || []);
    }
  };

  const loadSection = async () => {
    setSavedBanner(null);
    if (section === 'reports') {
      const effectiveType = allowedIds.includes(reportType) ? reportType : defaultReportId;
      if (effectiveType !== reportType) setReportType(effectiveType);
      await loadReport(effectiveType);
    } else if (section === 'news') {
      const r = await apiFetch('/api/admin/news');
      if (r.ok) setNewsList((await r.json()).news || []);
    } else if (section === 'volunteers') {
      const r = await apiFetch('/api/admin/volunteers');
      if (r.ok) setVolunteers((await r.json()).applications || []);
    } else if (section === 'contacts') {
      const r = await apiFetch('/api/admin/contacts');
      if (r.ok) setContacts((await r.json()).messages || []);
    } else if (section === 'audit') {
      const r = await apiFetch('/api/admin/audit-logs');
      if (r.ok) setAuditLogs((await r.json()).logs || []);
    } else if (section === 'aws') {
      const r = await apiFetch('/api/admin/settings');
      if (r.ok) {
        const d = await r.json();
        setAwsConfig(d.awsConfig);
        setPaymentMethods(d.paymentMethods || []);
      }
    } else if (section === 'docs') {
      const r = await apiFetch('/api/admin/docs');
      if (r.ok) setDocs(await r.json());
    }
  };

  useEffect(() => {
    loadSection();
  }, [section]);

  useEffect(() => {
    if (section === 'reports') {
      const effectiveType = allowedIds.includes(reportType) ? reportType : defaultReportId;
      if (effectiveType !== reportType) {
        setReportType(effectiveType);
        return;
      }
      loadReport(effectiveType);
    }
  }, [reportType, reportStatus, fromDate, toDate, user?.role]);

  if (section === 'reports') {
    const headers = reportRows.length > 0 ? Object.keys(reportRows[0]) : [];

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'مركز التقارير والتحليلات' : 'Reports & Analytics Center'}
          </h2>
          <div className="flex gap-2 no-print">
            <button
              type="button"
              onClick={() => downloadCsv(`albaraka_${reportType}_report.csv`, reportRows, false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() => downloadCsv(`albaraka_${reportType}_excel.csv`, reportRows, true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
            <button
              type="button"
              onClick={printReport}
              className="px-3 py-2 rounded-lg bg-[#1A4F7A] text-white text-xs font-semibold cursor-pointer"
            >
              PDF / Print
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 no-print">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
          >
            {reportOptions.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
          <select
            value={reportStatus}
            onChange={(e) => setReportStatus(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
          >
            <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
            <option value="Approved">Approved</option>
            <option value="Pending">Pending</option>
            <option value="Requires Manual Review">Requires Manual Review</option>
            <option value="Rejected">Rejected</option>
            <option value="active">active</option>
          </select>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300" />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300" />
        </div>

        {reportError ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {reportError}
          </div>
        ) : reportRows.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'لا توجد سجلات مطابقة لمعايير التقرير.' : 'No rows match the selected filters.'}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <div className="px-4 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-500 tabular-nums">
              {lang === 'ar' ? `عدد السجلات: ${reportRows.length}` : `Total Rows: ${reportRows.length}`}
            </div>
            <table className="w-full text-xs text-start">
              <thead className="bg-[#F5F7FA] border-b border-slate-200 text-slate-600">
                <tr>
                  {headers.map((h) => (
                    <th key={h} className="py-2.5 px-3 text-start">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {reportRows.map((row, idx) => (
                  <tr key={idx}>
                    {headers.map((h) => (
                      <td key={h} className="py-2.5 px-3">{String(row[h] ?? '—')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (section === 'news') {
    const handleCreateNews = async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await apiFetch('/api/admin/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newsForm),
      });
      if (res.ok) {
        setShowNewsForm(false);
        loadSection();
      }
    };

    const toggleArchive = async (n: NewsArticle) => {
      await apiFetch(`/api/admin/news/${n.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: n.status === 'published' ? 'archived' : 'published' }),
      });
      loadSection();
    };

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#1A2332]">{lang === 'ar' ? 'إدارة الأخبار' : 'News Management'}</h2>
          <button type="button" onClick={() => setShowNewsForm(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer">
            <Plus className="w-4 h-4" /> {lang === 'ar' ? 'نشر خبر' : 'Add Article'}
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {newsList.map((n) => (
            <div key={n.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">{n.categoryAr} · {n.publishedAt.slice(0, 10)} · {n.status}</div>
                <div className="font-bold text-sm text-[#1A2332]">{lang === 'ar' ? n.titleAr : n.titleEn}</div>
              </div>
              <button type="button" onClick={() => toggleArchive(n)} className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer">
                {n.status === 'published' ? (lang === 'ar' ? 'أرشفة' : 'Archive') : (lang === 'ar' ? 'نشر' : 'Publish')}
              </button>
            </div>
          ))}
        </div>

        {showNewsForm && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold">{lang === 'ar' ? 'خبر جديد' : 'Publish News Article'}</h3>
                <button type="button" onClick={() => setShowNewsForm(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={handleCreateNews} className="space-y-3 text-sm">
                <input required placeholder="Title (AR) *" value={newsForm.titleAr} onChange={(e) => setNewsForm({ ...newsForm, titleAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <input placeholder="Title (EN)" value={newsForm.titleEn} onChange={(e) => setNewsForm({ ...newsForm, titleEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <input required placeholder="Excerpt (AR) *" value={newsForm.excerptAr} onChange={(e) => setNewsForm({ ...newsForm, excerptAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <textarea required rows={3} placeholder="Content (AR) *" value={newsForm.contentAr} onChange={(e) => setNewsForm({ ...newsForm, contentAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowNewsForm(false)} className="px-4 py-2 rounded-lg border border-slate-200">Cancel</button>
                  <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold">Publish</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (section === 'volunteers') {
    const updateVol = async (id: number, status: string) => {
      await apiFetch(`/api/admin/volunteers/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      loadSection();
    };
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-bold text-[#1A2332]">{lang === 'ar' ? 'طلبات التطوع' : 'Volunteer Applications'}</h2>
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-3 text-start">Code</th>
                <th className="py-3 px-3 text-start">Name</th>
                <th className="py-3 px-3 text-start">Interest</th>
                <th className="py-3 px-3 text-start">Availability</th>
                <th className="py-3 px-3 text-start">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {volunteers.map((v) => (
                <tr key={v.id}>
                  <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#1A4F7A]">{v.applicationCode}</td>
                  <td className="py-2.5 px-3 font-semibold">{v.fullName}</td>
                  <td className="py-2.5 px-3 text-xs">{v.areasOfInterest}</td>
                  <td className="py-2.5 px-3 text-xs">{v.availability}</td>
                  <td className="py-2.5 px-3">
                    {user?.role === 'super_admin' || user?.role === 'initiative_manager' ? (
                      <select value={v.status} onChange={(e) => updateVol(v.id, e.target.value)} className="px-2 py-1 rounded border border-slate-300 bg-white text-xs">
                        <option value="pending">pending</option>
                        <option value="approved">approved</option>
                        <option value="waitlisted">waitlisted</option>
                        <option value="rejected">rejected</option>
                      </select>
                    ) : (
                      <span className="px-2 py-1 rounded bg-slate-100 text-slate-700 text-xs font-semibold">{v.status}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (section === 'contacts') {
    const updateMsg = async (id: number, status: string) => {
      await apiFetch(`/api/admin/contacts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      loadSection();
    };
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-bold text-[#1A2332]">{lang === 'ar' ? 'رسائل الزوار والشراكات' : 'Contact Messages Inbox'}</h2>
        <div className="space-y-3">
          {contacts.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-[#1A4F7A]">{c.category} · {c.senderName} ({c.senderEmail})</span>
                {user?.role === 'super_admin' || user?.role === 'initiative_manager' ? (
                  <select value={c.status} onChange={(e) => updateMsg(c.id, e.target.value)} className="px-2 py-1 rounded border border-slate-300 bg-white text-xs">
                    <option value="new">new</option>
                    <option value="in_progress">in_progress</option>
                    <option value="resolved">resolved</option>
                  </select>
                ) : (
                  <span className="px-2 py-1 rounded bg-slate-100 text-slate-700 text-xs font-semibold">{c.status}</span>
                )}
              </div>
              <p className="text-sm text-[#263445]">{c.message}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'audit') {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-bold text-[#1A2332]">{lang === 'ar' ? 'سجل التدقيق الأمني والمالي' : 'System Audit Logs'}</h2>
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-[#F5F7FA] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-3 text-start">Timestamp</th>
                <th className="py-3 px-3 text-start">Actor</th>
                <th className="py-3 px-3 text-start">Role</th>
                <th className="py-3 px-3 text-start">Action</th>
                <th className="py-3 px-3 text-start">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-3 font-mono-num text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="py-2.5 px-3 font-semibold">{l.actorName}</td>
                  <td className="py-2.5 px-3 text-[#1A4F7A]">{l.actorRole}</td>
                  <td className="py-2.5 px-3 font-mono-num font-bold">{l.action}</td>
                  <td className="py-2.5 px-3 text-slate-600">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (section === 'aws' && awsConfig) {
    const saveAws = async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await apiFetch('/api/admin/settings/aws', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(awsConfig),
      });
      if (res.ok) setSavedBanner(lang === 'ar' ? 'تم حفظ إعدادات AWS وقواعد التحقق.' : 'AWS configuration and verification rules saved.');
    };

    const saveMethods = async () => {
      const res = await apiFetch('/api/admin/settings/payment-methods', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethods }),
      });
      if (res.ok) setSavedBanner(lang === 'ar' ? 'تم تحديث وسائل الدفع.' : 'Payment methods updated.');
    };

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2.5">
          <Cloud className="w-6 h-6 text-[#1A4F7A]" />
          <div>
            <h2 className="text-xl font-bold text-[#1A2332]">
              {lang === 'ar' ? 'إعدادات التكامل السحابي AWS ووسائل الدفع' : 'AWS Integration & Payment Settings'}
            </h2>
            <p className="text-xs text-slate-500">
              {awsConfig.simulationMode
                ? 'Simulation Mode Active — AWS secret keys remain strictly server-side in environment variables.'
                : 'AWS Credentials Detected on Server.'}
            </p>
          </div>
        </div>

        {savedBanner && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            {savedBanner}
          </div>
        )}

        <form onSubmit={saveAws} className="bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">AWS Region (Optional in Demo Mode)</label>
            <input value={awsConfig.region} placeholder="e.g. eu-west-1" onChange={(e) => setAwsConfig({ ...awsConfig, region: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Private S3 Bucket (Optional in Demo Mode)</label>
            <input value={awsConfig.s3Bucket} placeholder="e.g. albaraka-private-receipts" onChange={(e) => setAwsConfig({ ...awsConfig, s3Bucket: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Lambda Function (Optional in Demo Mode)</label>
            <input value={awsConfig.lambdaFunction} placeholder="e.g. albaraka-receipt-textract-verifier" onChange={(e) => setAwsConfig({ ...awsConfig, lambdaFunction: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">API Gateway Endpoint (Optional in Demo Mode)</label>
            <input value={awsConfig.apiGatewayUrl} placeholder="https://...execute-api...amazonaws.com/prod" onChange={(e) => setAwsConfig({ ...awsConfig, apiGatewayUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Amazon SES Verified Sender (Optional in Demo Mode)</label>
            <input value={awsConfig.sesSender} placeholder="notifications@your-domain.org" onChange={(e) => setAwsConfig({ ...awsConfig, sesSender: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">OCR Confidence Threshold (%)</label>
            <input type="number" min={50} max={99} value={awsConfig.confidenceThreshold} onChange={(e) => setAwsConfig({ ...awsConfig, confidenceThreshold: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums" />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={awsConfig.requireReferenceMatch} onChange={(e) => setAwsConfig({ ...awsConfig, requireReferenceMatch: e.target.checked })} />
            <span>Require Exact Transaction Reference Match</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={awsConfig.allowAutoApproval} onChange={(e) => setAwsConfig({ ...awsConfig, allowAutoApproval: e.target.checked })} />
            <span>Allow Auto-Approval Only When All Rules Pass (Default: Off / Manual Accountant Review)</span>
          </label>
          <div className="md:col-span-2 flex justify-end">
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white text-xs font-bold cursor-pointer">
              {lang === 'ar' ? 'حفظ إعدادات AWS' : 'Save AWS Configuration'}
            </button>
          </div>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-base font-bold text-[#1A2332]">{lang === 'ar' ? 'وسائل الدفع المفعلة' : 'Configurable Payment Methods'}</h3>
            <button type="button" onClick={saveMethods} className="px-4 py-1.5 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer">
              {lang === 'ar' ? 'حفظ الوسائل' : 'Save Methods'}
            </button>
          </div>
          <div className="space-y-3">
            {paymentMethods.map((m, idx) => (
              <div key={m.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-4 text-sm">
                <div>
                  <div className="font-bold">{lang === 'ar' ? m.nameAr : m.nameEn}</div>
                  <div className="text-xs text-slate-500 font-mono-num">{m.accountInfo}</div>
                </div>
                <label className="flex items-center gap-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={m.enabled}
                    onChange={(e) => {
                      const next = [...paymentMethods];
                      next[idx] = { ...m, enabled: e.target.checked };
                      setPaymentMethods(next);
                    }}
                  />
                  <span>{m.enabled ? 'Enabled' : 'Disabled'}</span>
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Academic Docs & Schema Viewer
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileCode2 className="w-5 h-5 text-[#1A4F7A]" />
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'التوثيق الأكاديمي ومخطط MySQL / PHP 8' : 'Academic Architecture & MySQL 8.0 Schema'}
          </h2>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setDocTab('arch')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${docTab === 'arch' ? 'bg-[#1A4F7A] text-white' : 'bg-white border border-slate-200'}`}>
            PHP 8 / AWS Architecture
          </button>
          <button type="button" onClick={() => setDocTab('sql')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${docTab === 'sql' ? 'bg-[#1A4F7A] text-white' : 'bg-white border border-slate-200'}`}>
            MySQL 23-Table DDL
          </button>
        </div>
      </div>
      <pre className="bg-[#1A2332] text-slate-100 rounded-2xl p-6 text-xs font-mono-num overflow-x-auto max-h-[70vh] leading-relaxed whitespace-pre-wrap" dir="ltr">
        {docTab === 'arch' ? docs.architectureGuide : docs.mysqlSchema}
      </pre>
    </div>
  );
};
