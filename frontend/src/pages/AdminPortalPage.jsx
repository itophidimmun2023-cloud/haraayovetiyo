import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Flag,
  FolderTree,
  History,
  MapPin,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { DEFAULT_AI_WEIGHTS, DEFAULT_FAQS } from '../data/categoriesAndContent.js';
import { ALL_NEPAL_LOCATIONS, NEPAL_PROVINCES, SAFE_MEETING_HUBS } from '../data/nepalLocations.js';
import { db } from '../lib/firebase.js';
import { apiUrl } from '../lib/api.js';
import {
  deleteReportWithSecret,
  fetchAdminUsers,
  fetchAllMatchesAdmin,
  fetchAllReportsAdmin,
  fetchAuditLogsAdmin,
  fetchFlagsAdmin,
  getTypeBadgeClasses,
  moderateReportAdmin,
  deleteCategoryAdmin,
  fetchAdminCategories,
  updateCategoryAdmin,
  writeAuditLog,
} from '../lib/firestoreService.js';

export const AdminPortalPage = () => {
  const { user, isAdmin } = useAuth();
  const location = useLocation();

  const activeSection = useMemo(() => {
    const p = location.pathname;
    if (p.includes('/users')) return 'users';
    if (p.includes('/reports')) return 'reports';
    if (p.includes('/missing-persons')) return 'missing';
    if (p.includes('/categories')) return 'categories';
    if (p.includes('/locations')) return 'locations';
    if (p.includes('/ai-settings')) return 'ai';
    if (p.includes('/cms')) return 'cms';
    if (p.includes('/flags')) return 'flags';
    if (p.includes('/audit-logs')) return 'audit';
    return 'overview';
  }, [location.pathname]);

  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [flags, setFlags] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [stories, setStories] = useState([]);

  const [weights, setWeights] = useState(DEFAULT_AI_WEIGHTS);
  const [thresholds, setThresholds] = useState({ strong: 72, possible: 48 });

  const [newCatEn, setNewCatEn] = useState('');
  const [newCatNe, setNewCatNe] = useState('');
  const [newCatSubs, setNewCatSubs] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState('');
  const [categoryIsActive, setCategoryIsActive] = useState(true);

  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState('USER');

  const [faqJson, setFaqJson] = useState(JSON.stringify(DEFAULT_FAQS, null, 2));
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState('');
  const [exportingFormat, setExportingFormat] = useState('');

  const notify = (msg) => {
    setBanner(msg);
    setTimeout(() => setBanner(''), 4000);
  };

  const handleExportReports = async (format) => {
    setExportingFormat(format);
    try {
      if (format === 'pdf') {
        const { exportReportsToPdf } = await import('../lib/reportExports.js');
        await exportReportsToPdf(reports);
      } else {
        const { exportReportsToExcel } = await import('../lib/reportExports.js');
        await exportReportsToExcel(reports);
      }
    } catch (error) {
      console.error(`Failed to export reports as ${format.toUpperCase()}:`, error);
      notify(`Could not export reports as ${format.toUpperCase()}. Please try again.`);
    } finally {
      setExportingFormat('');
    }
  };

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      const [repList, usrList, mList, catList, flagList, logList, cfgSnap, storySnap, faqSnap] =
        await Promise.all([
          fetchAllReportsAdmin(120),
          fetchAdminUsers(),
          fetchAllMatchesAdmin(),
          fetchAdminCategories(),
          fetchFlagsAdmin(),
          fetchAuditLogsAdmin(),
          getDoc(doc(db, 'appSettings', 'matching_config')).catch(() => null),
          getDocs(query(collection(db, 'successStories'), limit(40))).catch(() => null),
          getDoc(doc(db, 'siteContent', 'faqs')).catch(() => null),
        ]);
      setReports(repList);
      setUsers(usrList);
      setMatches(mList);
      setCategories(catList);
      setFlags(flagList);
      setAuditLogs(logList);
      if (cfgSnap?.exists()) {
        const cfg = cfgSnap.data();
        if (cfg.weights) setWeights(cfg.weights);
        if (cfg.thresholds) setThresholds(cfg.thresholds);
      }
      if (storySnap) {
        setStories(storySnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      if (faqSnap?.exists()) {
        const items = faqSnap.data()?.data?.items;
        if (items) setFaqJson(JSON.stringify(items, null, 2));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadAllAdminData();
    } else {
      setLoading(false);
    }
  }, [isAdmin]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 space-y-4">
          <ShieldCheck className="w-10 h-10 text-red-500 mx-auto" />
          <h1 className="text-xl font-bold text-[#17233D]">Super Admin Access Required</h1>
          <p className="text-sm text-slate-600">
            This portal is restricted to verified Haraayo Vetiyo administrators and moderators.
          </p>
          <Link
            to="/dashboard"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold"
          >
            Go to User Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const provinceChartData = useMemo(() => {
    const counts = new Map();
    for (const p of NEPAL_PROVINCES) {
      counts.set(p.name, { name: p.name.replace(' Province', ''), lost: 0, found: 0 });
    }
    for (const r of reports) {
      const entry = counts.get(r.province) || { name: r.province, lost: 0, found: 0 };
      if (r.type === 'LOST' || r.type === 'MISSING_PERSON') entry.lost += 1;
      else entry.found += 1;
      counts.set(r.province, entry);
    }
    return Array.from(counts.values());
  }, [reports]);

  const statusChartData = useMemo(
    () => [
      { name: 'Lost', value: reports.filter((r) => r.type === 'LOST').length, color: '#FFB454' },
      { name: 'Found', value: reports.filter((r) => r.type === 'FOUND').length, color: '#13A89E' },
      { name: 'Missing', value: reports.filter((r) => r.type === 'MISSING_PERSON').length, color: '#EF4444' },
      { name: 'Returned', value: reports.filter((r) => r.status === 'RETURNED').length, color: '#2457C5' },
    ],
    [reports]
  );

  const nepalStats = useMemo(
    () => ({
      provinces: NEPAL_PROVINCES.length,
      districts: NEPAL_PROVINCES.reduce((acc, p) => acc + p.districts.length, 0),
      localLevels: ALL_NEPAL_LOCATIONS.length,
    }),
    []
  );

  const handleUpdateUserRole = async (target, nextRole) => {
    await updateDoc(doc(db, 'userProfiles', target.uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    if (nextRole === 'ADMIN' || nextRole === 'MODERATOR' || nextRole === 'SUPER_ADMIN') {
      await setDoc(doc(db, 'admins', target.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'admins', target.uid)).catch(() => undefined);
    }
    await writeAuditLog({
      actorId: user.uid,
      actorEmail: user.email || '',
      action: 'USER_ROLE_CHANGE',
      targetType: 'USER',
      targetId: target.uid,
      summary: `Updated ${target.displayName} role to ${nextRole}`,
    });
    setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u)));
    notify(`Updated ${target.displayName} role to ${nextRole}.`);
  };

  const handleCreateUserAdmin = async (e) => {
    e.preventDefault();
    if (!newEmail.trim() || !newPassword.trim() || !newDisplayName.trim()) return;
    try {
      const token = await getIdToken();
      const resp = await fetch(apiUrl('/api/admin/users'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          email: newEmail.trim(),
          password: newPassword.trim(),
          displayName: newDisplayName.trim(),
          role: newRole,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || 'Failed to create user account');
      setShowCreateUserModal(false);
      setNewEmail('');
      setNewPassword('');
      setNewDisplayName('');
      setNewRole('USER');
      await loadAllAdminData();
      notify(`Successfully created user account for ${newDisplayName}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  const handleToggleSuspend = async (target) => {
    const nextSusp = !target.isSuspended;
    await updateDoc(doc(db, 'userProfiles', target.uid), {
      isSuspended: nextSusp,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorId: user.uid,
      actorEmail: user.email || '',
      action: nextSusp ? 'USER_SUSPENDED' : 'USER_ACTIVATED',
      targetType: 'USER',
      targetId: target.uid,
      summary: `${nextSusp ? 'Suspended' : 'Activated'} user ${target.displayName}`,
    });
    setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, isSuspended: nextSusp } : u)));
    notify(`${target.displayName} ${nextSusp ? 'suspended' : 'reactivated'}.`);
  };

  const handleModerate = async (repId, status) => {
    await moderateReportAdmin(repId, status, user.uid, user.email || '');
    setReports((prev) => prev.map((r) => (r.id === repId ? { ...r, moderationStatus: status } : r)));
    notify(`Report updated to ${status}.`);
  };

  const navItems = [
    { to: '/admin', key: 'overview', label: 'Analytics Overview', icon: BarChart3, end: true },
    { to: '/admin/reports', key: 'reports', label: `Reports (${reports.length})`, icon: FileText },
    { to: '/admin/missing-persons', key: 'missing', label: 'Missing Persons Desk', icon: ShieldCheck },
    { to: '/admin/users', key: 'users', label: `Users (${users.length})`, icon: Users },
    { to: '/admin/categories', key: 'categories', label: 'Categories', icon: FolderTree },
    { to: '/admin/locations', key: 'locations', label: 'Nepal Locations', icon: MapPin },
    { to: '/admin/ai-settings', key: 'ai', label: 'AI Weights & Metrics', icon: Sliders },
    { to: '/admin/cms', key: 'cms', label: 'CMS & Stories', icon: Sparkles },
    { to: '/admin/flags', key: 'flags', label: `Flags (${flags.length})`, icon: Flag },
    { to: '/admin/audit-logs', key: 'audit', label: 'Audit Logs', icon: History },
  ];

  const missingReports = reports.filter((r) => r.type === 'MISSING_PERSON' || r.type === 'FOUND_PERSON');

  return (
    <div className="max-w-7xl mx-auto min-w-0 px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#2457C5]">
            Super Admin Portal
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#17233D] mt-0.5 break-words">
            Haraayo Vetiyo Operations & Moderation
          </h1>
        </div>
        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExportReports('pdf')}
            disabled={Boolean(exportingFormat)}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#17233D] hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{exportingFormat === 'pdf' ? 'Exporting PDF…' : 'Export PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportReports('excel')}
            disabled={Boolean(exportingFormat)}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#17233D] hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{exportingFormat === 'excel' ? 'Exporting Excel…' : 'Export Excel'}</span>
          </button>
        </div>
      </div>

      {banner && (
        <div className="mb-5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/30 px-4 py-3 text-sm text-[#0F766E] font-medium">
          {banner}
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="min-w-0 lg:col-span-3">
          <nav
            aria-label="Super Admin Portal sections"
            className="flex max-w-full gap-2 overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white p-2 lg:flex-col lg:gap-1 lg:overflow-visible"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex shrink-0 items-center gap-2.5 whitespace-nowrap px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors lg:w-full ${
                      isActive ? 'bg-[#2457C5] text-white' : 'text-slate-600 hover:bg-slate-50 hover:text-[#17233D]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main className="lg:col-span-9 space-y-6">
          {loading ? (
            <div className="h-72 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ) : activeSection === 'overview' ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Reports', value: reports.length, sub: `${reports.filter((r) => r.moderationStatus === 'PENDING').length} pending` },
                  { label: 'Registered Users', value: users.length, sub: `${users.filter((u) => u.verified).length} verified` },
                  { label: 'AI Matches Logged', value: matches.length, sub: `${matches.filter((m) => m.status === 'CONFIRMED').length} confirmed` },
                  { label: 'Open Safety Flags', value: flags.filter((f) => f.status === 'OPEN').length, sub: 'Moderation queue' },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200 p-5">
                    <div className="text-2xl font-bold text-[#17233D] tabular-nums">{kpi.value}</div>
                    <div className="text-xs font-medium text-slate-600 mt-1">{kpi.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{kpi.sub}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 p-5">
                  <h2 className="text-sm font-bold text-[#17233D] mb-4">
                    Reports by Nepal Province (Lost vs Found)
                  </h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={provinceChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="lost" name="Lost" fill="#FFB454" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="found" name="Found" fill="#13A89E" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-5">
                  <h2 className="text-sm font-bold text-[#17233D] mb-4">Report Breakdown</h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={75}
                          paddingAngle={3}
                        >
                          {statusChartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          ) : activeSection === 'reports' || activeSection === 'missing' ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#17233D]">
                  {activeSection === 'missing'
                    ? `Missing & Found Persons Moderation (${missingReports.length})`
                    : `All Platform Reports (${reports.length})`}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="bg-[#F7F9FC] text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Report</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Moderation</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeSection === 'missing' ? missingReports : reports).map((rep) => (
                      <tr key={rep.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <Link to={`/reports/${rep.id}`} className="font-semibold text-[#17233D] hover:text-[#2457C5]">
                            {rep.title}
                          </Link>
                          <div className="font-mono text-[11px] text-slate-400">{rep.reportCode} · {rep.ownerName}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded font-semibold ${getTypeBadgeClasses(rep.type)}`}>
                            {rep.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {rep.district}, {rep.province}
                        </td>
                        <td className="px-4 py-3 font-medium text-[#17233D]">{rep.moderationStatus}</td>
                        <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleModerate(rep.id, 'APPROVED')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#13A89E]/15 text-[#0F766E] font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerate(rep.id, 'SUSPENDED')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-100 text-amber-800 font-semibold"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Suspend</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteReportWithSecret(rep.id);
                              await writeAuditLog({
                                actorId: user.uid,
                                actorEmail: user.email || '',
                                action: 'REPORT_DELETED',
                                targetType: 'REPORT',
                                targetId: rep.id,
                                summary: `Deleted report ${rep.reportCode}`,
                              });
                              setReports((prev) => prev.filter((x) => x.id !== rep.id));
                              notify('Report deleted.');
                            }}
                            className="p-1 rounded text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : activeSection === 'users' ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#17233D]">User Management &amp; Role Assignments</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateUserModal(true)}
                  className="px-4 py-2 rounded-xl bg-[#2457C5] text-white text-xs font-semibold"
                >
                  + Create User Account
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="bg-[#F7F9FC] text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Member</th>
                      <th className="px-4 py-3">Province / District</th>
                      <th className="px-4 py-3">Trust</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.uid}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#17233D]">{u.displayName}</div>
                          <div className="font-mono text-[10px] text-slate-400">{u.uid}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {u.district ? `${u.district}, ${u.province}` : 'Nepal'}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-semibold">{u.trustScore}</td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            onChange={(e) => handleUpdateUserRole(u, e.target.value)}
                            className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                          >
                            <option value="USER">USER</option>
                            <option value="MODERATOR">MODERATOR</option>
                            <option value="ADMIN">ADMIN</option>
                            <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => handleToggleSuspend(u)}
                            className={`px-2.5 py-1 rounded text-xs font-semibold ${
                              u.isSuspended ? 'bg-[#13A89E]/15 text-[#0F766E]' : 'bg-red-50 text-red-600'
                            }`}
                          >
                            {u.isSuspended ? 'Activate' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : activeSection === 'categories' ? (
            <div className="space-y-5">
              {editingCategoryId && (
                <div className="text-sm font-semibold text-[#2457C5]">
                  Editing {categories.find((category) => category.id === editingCategoryId)?.nameEn || 'category'}
                </div>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const catId =
                    editingCategoryId ||
                    newCatEn.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                  if (!catId) {
                    notify('Category name must contain English letters or numbers.');
                    return;
                  }
                  const existingCategory = categories.find((category) => category.id === catId);
                  if (!editingCategoryId && existingCategory) {
                    notify('That category already exists. Use Edit to change it.');
                    return;
                  }
                  try {
                    await updateCategoryAdmin(
                      catId,
                      {
                        nameEn: newCatEn.trim(),
                        nameNe: newCatNe.trim(),
                        subcategories: newCatSubs.split(',').map((s) => s.trim()).filter(Boolean),
                        isActive: categoryIsActive,
                        sortOrder: existingCategory?.sortOrder ?? categories.length + 1,
                      },
                      user.uid,
                      user.email || ''
                    );
                    setCategories(await fetchAdminCategories());
                    setNewCatEn('');
                    setNewCatNe('');
                    setNewCatSubs('');
                    setEditingCategoryId('');
                    setCategoryIsActive(true);
                    notify(editingCategoryId ? 'Category updated.' : 'Category created.');
                  } catch (error) {
                    console.error('Failed to save category:', error);
                    notify(error instanceof Error ? error.message : 'Failed to save category.');
                  }
                }}
                className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={newCatEn}
                  onChange={(e) => setNewCatEn(e.target.value)}
                  placeholder="Category Name (English)"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={newCatNe}
                  onChange={(e) => setNewCatNe(e.target.value)}
                  placeholder="नेपाली नाम"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  value={newCatSubs}
                  onChange={(e) => setNewCatSubs(e.target.value)}
                  placeholder="Subcategories (comma separated)"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={categoryIsActive}
                      onChange={(e) => setCategoryIsActive(e.target.checked)}
                    />
                    Active
                  </label>
                  <div className="flex gap-2">
                    {editingCategoryId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategoryId('');
                          setNewCatEn('');
                          setNewCatNe('');
                          setNewCatSubs('');
                          setCategoryIsActive(true);
                        }}
                        className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                      >
                        Cancel
                      </button>
                    )}
                    <button type="submit" className="px-4 py-2 rounded-lg bg-[#2457C5] text-white text-xs font-semibold">
                      {editingCategoryId ? 'Update Category' : 'Create Category'}
                    </button>
                  </div>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.map((cat) => (
                  <div key={cat.id} className="bg-white rounded-xl border border-slate-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-sm text-[#17233D]">
                          {cat.nameEn} · {cat.nameNe}
                        </div>
                        <span className={`mt-1 inline-block text-[10px] font-semibold ${cat.isActive === false ? 'text-slate-400' : 'text-[#0F766E]'}`}>
                          {cat.isActive === false ? 'Inactive' : 'Active'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${cat.nameEn}`}
                          onClick={() => {
                            setEditingCategoryId(cat.id);
                            setNewCatEn(cat.nameEn || '');
                            setNewCatNe(cat.nameNe || '');
                            setNewCatSubs((cat.subcategories || []).join(', '));
                            setCategoryIsActive(cat.isActive !== false);
                          }}
                          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#2457C5]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${cat.nameEn}`}
                          onClick={async () => {
                            const confirmed = window.confirm(
                              `Permanently delete "${cat.nameEn}"? Existing reports will keep their category label.`
                            );
                            if (!confirmed) return;
                            try {
                              await deleteCategoryAdmin(cat.id, user.uid, user.email || '');
                              setCategories(await fetchAdminCategories());
                              if (editingCategoryId === cat.id) {
                                setEditingCategoryId('');
                                setNewCatEn('');
                                setNewCatNe('');
                                setNewCatSubs('');
                                setCategoryIsActive(true);
                              }
                              notify('Category deleted.');
                            } catch (error) {
                              console.error('Failed to delete category:', error);
                              notify(error instanceof Error ? error.message : 'Failed to delete category.');
                            }
                          }}
                          className="p-2 rounded-lg text-red-500 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {(cat.subcategories || []).join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeSection === 'locations' ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#17233D]">
                  Nepal Official Administrative Hierarchy ({nepalStats.provinces} Provinces · {nepalStats.districts} Districts · {nepalStats.localLevels} Local Levels)
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {NEPAL_PROVINCES.map((p) => (
                  <div key={p.id} className="rounded-xl border border-slate-200 p-4 bg-[#F7F9FC]">
                    <div className="font-bold text-sm text-[#17233D]">
                      {p.name} ({p.nameNe})
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Capital: {p.capital} · {p.districts.length} Districts ·{' '}
                      {p.districts.reduce((acc, d) => acc + d.localLevels.length, 0)} Local Levels
                    </div>
                    <div className="mt-2 text-xs text-slate-600">
                      {p.districts.map((d) => d.name).join(', ')}
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-slate-100">
                <h3 className="text-sm font-bold text-[#17233D] mb-2">Safe Public Meeting Hubs Registry</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.entries(SAFE_MEETING_HUBS).map(([dist, hubs]) => (
                    <div key={dist} className="p-3 rounded-lg border border-slate-200 text-xs">
                      <span className="font-bold text-[#2457C5]">{dist}:</span>{' '}
                      <span className="text-slate-600">{hubs.join(' · ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : activeSection === 'ai' ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <h2 className="text-base font-bold text-[#17233D]">AI Matching Signal Weights & Thresholds</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {Object.entries(weights).map(([k, val]) => (
                  <div key={k}>
                    <label className="block text-xs font-medium text-slate-600 capitalize mb-1">
                      {k} Weight (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
                    />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Strong Match Threshold (%)</label>
                  <input
                    type="number"
                    min={50}
                    max={95}
                    value={thresholds.strong}
                    onChange={(e) => setThresholds({ ...thresholds, strong: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Possible Match Threshold (%)</label>
                  <input
                    type="number"
                    min={20}
                    max={80}
                    value={thresholds.possible}
                    onChange={(e) => setThresholds({ ...thresholds, possible: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await setDoc(doc(db, 'appSettings', 'matching_config'), {
                    weights,
                    thresholds,
                    updatedAt: serverTimestamp(),
                  });
                  await writeAuditLog({
                    actorId: user.uid,
                    actorEmail: user.email || '',
                    action: 'AI_CONFIG_UPDATE',
                    targetType: 'SETTINGS',
                    targetId: 'matching_config',
                    summary: 'Updated Gemini AI matching weights and thresholds',
                  });
                  notify('AI matching configuration saved to Firestore.');
                }}
                className="px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8]"
              >
                Save AI Weights
              </button>
            </div>
          ) : activeSection === 'cms' ? (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-[#17233D]">Reunion Stories Moderation ({stories.length})</h2>
                {stories.map((s) => (
                  <div key={s.id} className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-[#17233D]">{s.title}</div>
                      <div className="text-xs text-slate-500">By {s.authorName} · {s.moderationStatus}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateDoc(doc(db, 'successStories', s.id), { moderationStatus: 'APPROVED' });
                          setStories((prev) => prev.map((x) => (x.id === s.id ? { ...x, moderationStatus: 'APPROVED' } : x)));
                          notify('Story approved.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#13A89E]/15 text-[#0F766E] text-xs font-semibold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateDoc(doc(db, 'successStories', s.id), { moderationStatus: 'REJECTED' });
                          setStories((prev) => prev.map((x) => (x.id === s.id ? { ...x, moderationStatus: 'REJECTED' } : x)));
                          notify('Story rejected.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-[#17233D]">Bilingual FAQ CMS JSON</h2>
                <textarea
                  rows={10}
                  value={faqJson}
                  onChange={(e) => setFaqJson(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const parsed = JSON.parse(faqJson);
                    await setDoc(doc(db, 'siteContent', 'faqs'), {
                      slug: 'faqs',
                      titleEn: 'Frequently Asked Questions',
                      titleNe: 'बारम्बार सोधिने प्रश्नहरू',
                      data: { items: parsed },
                      updatedAt: serverTimestamp(),
                    });
                    notify('CMS FAQs updated.');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold"
                >
                  Publish FAQ Updates
                </button>
              </div>
            </div>
          ) : activeSection === 'flags' ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h2 className="text-base font-bold text-[#17233D]">Flagged Reports, AI Matches & Support Desk</h2>
              {flags.length === 0 ? (
                <p className="text-sm text-slate-500">No flags or abuse reports.</p>
              ) : (
                flags.map((f) => (
                  <div key={String(f.id)} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-[#2457C5]">
                        {String(f.targetType)} · {String(f.targetId)} · {String(f.status)}
                      </div>
                      <div className="font-semibold text-sm text-[#17233D] mt-0.5">{String(f.reason)}</div>
                      {f.details ? <p className="text-xs text-slate-600 mt-1">{String(f.details)}</p> : null}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'reportsAndFlags', String(f.id)), { status: 'RESOLVED' });
                        setFlags((prev) => prev.map((x) => (x.id === f.id ? { ...x, status: 'RESOLVED' } : x)));
                        notify('Flag marked resolved.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#13A89E]/15 text-[#0F766E] text-xs font-semibold shrink-0"
                    >
                      Resolve
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-200">
                <h2 className="text-base font-bold text-[#17233D]">System Audit Logs</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <div key={String(log.id)} className="px-5 py-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-[#2457C5]">{String(log.action)}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-[#17233D]">{String(log.summary)}</span>
                    </div>
                    <div className="text-slate-400">{String(log.actorEmail || log.actorId)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {showCreateUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-md w-full bg-white rounded-2xl p-6 border border-slate-200 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-[#17233D]">Create New User Account</h3>
            <form onSubmit={handleCreateUserAdmin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="e.g. Suman Limbu"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. suman@example.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="USER">USER</option>
                  <option value="MODERATOR">MODERATOR</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateUserModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateUserAdmin}
                  className="px-5 py-2 rounded-xl bg-[#2457C5] text-white text-xs font-semibold"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
