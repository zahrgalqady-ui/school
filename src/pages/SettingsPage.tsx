import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Trash2, ShieldCheck, Megaphone } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';

export const SettingsPage: React.FC = () => {
  const { lang, t, apiFetch, hasPermission, notify, refreshProfile } = useApp();
  const [tab, setTab] = useState<'general' | 'rbac' | 'users' | 'audit' | 'data'>('general');
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [roles, setRoles] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState({ titleAr: '', messageAr: '', severity: 'info' });
  const [confirmClear, setConfirmClear] = useState(false);

  const loadAll = async () => {
    try {
      const [setRes, rolesRes, usersRes, auditRes] = await Promise.all([
        apiFetch<Record<string, string>>('/api/settings'),
        hasPermission('users', 'canRead') ? apiFetch<any[]>('/api/roles') : Promise.resolve([]),
        hasPermission('users', 'canRead') ? apiFetch<any[]>('/api/users') : Promise.resolve([]),
        hasPermission('settings', 'canRead') ? apiFetch<any[]>('/api/audit-logs') : Promise.resolve([]),
      ]);
      setSettings(setRes);
      setRoles(rolesRes);
      setUsersList(usersRes);
      setAuditLogs(auditRes);
      if (!selectedRoleId && rolesRes.length > 0) setSelectedRoleId(rolesRes[0].id);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
      notify(lang === 'ar' ? 'تم حفظ إعدادات المدرسة' : 'Settings saved', 'success');
      await refreshProfile();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleTogglePerm = async (roleId: number, perm: any, field: string) => {
    if (!hasPermission('users', 'canUpdate')) return;
    try {
      const next = { ...perm, [field]: !perm[field] };
      await apiFetch(`/api/roles/${roleId}/permissions`, {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      await loadAll();
      await refreshProfile();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleUserRoleChange = async (userId: number, roleId: number) => {
    try {
      await apiFetch(`/api/users/${userId}`, { method: 'PATCH', body: JSON.stringify({ roleId }) });
      notify(lang === 'ar' ? 'تم تحديث صلاحية المستخدم' : 'User role updated', 'success');
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const backup = await apiFetch('/api/admin/backup');
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `edumanage-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify(lang === 'ar' ? 'تم تحميل النسخة الاحتياطية' : 'Backup downloaded', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/notifications', {
        method: 'POST',
        body: JSON.stringify({
          titleAr: announcement.titleAr,
          titleEn: announcement.titleAr,
          messageAr: announcement.messageAr,
          messageEn: announcement.messageAr,
          category: 'announcement',
          severity: announcement.severity,
        }),
      });
      setAnnouncement({ titleAr: '', messageAr: '', severity: 'info' });
      notify(lang === 'ar' ? 'تم إرسال الإعلان لجميع المستخدمين' : 'Announcement published', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const activeRole = roles.find((r) => r.id === selectedRoleId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.settings}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'إعدادات المدرسة، مصفوفة الصلاحيات (RBAC)، إدارة المستخدمين، سجل التدقيق، والنسخ الاحتياطي'
              : 'School configuration, RBAC permission matrix, user access, audit logs, and backups'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          {[
            { id: 'general', label: lang === 'ar' ? 'إعدادات المدرسة' : 'General' },
            ...(hasPermission('users', 'canRead') ? [{ id: 'rbac', label: lang === 'ar' ? 'الأدوار والصلاحيات' : 'RBAC Matrix' }] : []),
            ...(hasPermission('users', 'canRead') ? [{ id: 'users', label: lang === 'ar' ? 'المستخدمون' : 'Users' }] : []),
            { id: 'audit', label: lang === 'ar' ? 'سجل التدقيق' : 'Audit Logs' },
            { id: 'data', label: lang === 'ar' ? 'البيانات والنسخ الاحتياطي' : 'Backup & Data' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                tab === item.id ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: General Settings & Announcements */}
      {tab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveSettings} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
            <h2 className="text-sm font-bold">{lang === 'ar' ? 'الإعدادات الأساسية والسياسات' : 'School Configuration & Policies'}</h2>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم المدرسة (عربي)' : 'School Name (AR)'}</label>
              <input value={settings.school_name_ar || ''} onChange={(e) => setSettings({ ...settings, school_name_ar: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم المدرسة (إنجليزي)' : 'School Name (EN)'}</label>
              <input value={settings.school_name_en || ''} onChange={(e) => setSettings({ ...settings, school_name_en: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'حد تنبيه الغياب' : 'Absence Alert Limit'}</label>
                <input type="number" value={settings.absence_alert_threshold || '3'} onChange={(e) => setSettings({ ...settings, absence_alert_threshold: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'أيام الإعارة' : 'Max Borrow Days'}</label>
                <input type="number" value={settings.library_max_borrow_days || '14'} onChange={(e) => setSettings({ ...settings, library_max_borrow_days: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'غرامة التأخير/يوم' : 'Overdue Fee/Day'}</label>
                <input type="number" value={settings.library_overdue_fee_per_day || '2'} onChange={(e) => setSettings({ ...settings, library_overdue_fee_per_day: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              </div>
            </div>
            {hasPermission('settings', 'canUpdate') && (
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{t.common.save}</button>
            )}
          </form>

          {hasPermission('settings', 'canUpdate') && (
            <form onSubmit={handlePublishAnnouncement} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span>{lang === 'ar' ? 'نشر تعميم / إعلان مدرسي' : 'Publish School Announcement'}</span>
              </h2>
              <input required placeholder={lang === 'ar' ? 'عنوان الإعلان' : 'Announcement Title'} value={announcement.titleAr} onChange={(e) => setAnnouncement({ ...announcement, titleAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <textarea required rows={3} placeholder={lang === 'ar' ? 'نص التعميم...' : 'Announcement details...'} value={announcement.messageAr} onChange={(e) => setAnnouncement({ ...announcement, messageAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{lang === 'ar' ? 'إرسال الإعلان' : 'Send Notification'}</button>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: RBAC Matrix */}
      {tab === 'rbac' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>{lang === 'ar' ? 'مصفوفة صلاحيات الأدوار' : 'Role Permissions Matrix'}</span>
            </div>
            <select
              value={selectedRoleId ?? ''}
              onChange={(e) => setSelectedRoleId(Number(e.target.value))}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'ar' ? r.nameAr : r.nameEn}
                </option>
              ))}
            </select>
          </div>

          {activeRole && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الوحدة' : 'Module'}</th>
                    <th className="py-2.5 px-3 text-center">{lang === 'ar' ? 'قراءة' : 'Read'}</th>
                    <th className="py-2.5 px-3 text-center">{lang === 'ar' ? 'إنشاء' : 'Create'}</th>
                    <th className="py-2.5 px-3 text-center">{lang === 'ar' ? 'تعديل' : 'Update'}</th>
                    <th className="py-2.5 px-3 text-center">{lang === 'ar' ? 'حذف' : 'Delete'}</th>
                    <th className="py-2.5 px-3 text-center">{lang === 'ar' ? 'اعتماد' : 'Approve'}</th>
                    <th className="py-2.5 px-3 text-center">{lang === 'ar' ? 'تصدير' : 'Export'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeRole.permissions.map((perm: any) => (
                    <tr key={perm.module}>
                      <td className="py-2.5 px-3 font-medium">{(t.nav as any)[perm.module] || perm.module}</td>
                      {['canRead', 'canCreate', 'canUpdate', 'canDelete', 'canApprove', 'canExport'].map((field) => (
                        <td key={field} className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={perm[field]}
                            disabled={!hasPermission('users', 'canUpdate')}
                            onChange={() => handleTogglePerm(activeRole.id, perm, field)}
                            className="w-4 h-4 accent-teal-700 cursor-pointer"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Users */}
      {tab === 'users' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المستخدم' : 'User'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الدور الوظيفي' : 'Assigned Role'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {usersList.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4 font-medium">{u.fullName}</td>
                  <td className="py-3 px-4 font-mono-num text-slate-500">{u.email}</td>
                  <td className="py-3 px-4">
                    <select
                      value={u.roleId}
                      disabled={!hasPermission('users', 'canUpdate')}
                      onChange={(e) => handleUserRoleChange(u.id, Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id} className="dark:bg-slate-900">
                          {lang === 'ar' ? r.nameAr : r.nameEn}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: Audit Logs */}
      {tab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الوقت' : 'Timestamp'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المستخدم' : 'User'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'العملية' : 'Action'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التفاصيل' : 'Details'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 font-mono-num text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="py-2.5 px-4 font-medium">{log.userName}</td>
                  <td className="py-2.5 px-4 font-mono-num text-teal-700 dark:text-teal-400">{log.action}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: Data Backup & Demo Reset */}
      {tab === 'data' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 text-xs">
          <h2 className="text-sm font-bold">{lang === 'ar' ? 'النسخ الاحتياطي وإدارة البيانات التجريبية' : 'Backup & Demo Data Management'}</h2>
          <div className="flex flex-wrap gap-3">
            {hasPermission('settings', 'canExport') && (
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-4 py-2.5 rounded-lg bg-teal-700 text-white font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تصدير نسخة احتياطية كاملة (JSON)' : 'Download Full JSON Backup'}</span>
              </button>
            )}
            {hasPermission('settings', 'canUpdate') && (
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/api/admin/seed-demo', { method: 'POST' });
                  notify(lang === 'ar' ? 'تمت إعادة تهيئة البيانات التجريبية' : 'Demo data restored', 'success');
                }}
                className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{lang === 'ar' ? 'استعادة البيانات التجريبية' : 'Restore Demo School Data'}</span>
              </button>
            )}
            {hasPermission('settings', 'canDelete') && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-4 py-2.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تفريغ البيانات التجريبية لبدء بيانات المدرسة الفعلية' : 'Clear Demo Data for Production'}</span>
              </button>
            )}
          </div>
          {confirmClear && (
            <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-3">
              <div className="font-semibold text-rose-700 dark:text-rose-300">
                {lang === 'ar'
                  ? 'هل أنت متأكد من مسح جميع البيانات التجريبية التشغيلية والبدء بقاعدة بيانات نظيفة لمدرستك؟'
                  : 'Are you sure you want to clear all operational demo records to start with clean school data?'}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmClear(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700">{t.common.cancel}</button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/admin/clear-demo', { method: 'POST' });
                    setConfirmClear(false);
                    notify(lang === 'ar' ? 'تم تفريغ البيانات التجريبية بنجاح' : 'Operational data cleared', 'info');
                  }}
                  className="px-3 py-1.5 rounded bg-rose-600 text-white font-semibold"
                >
                  {lang === 'ar' ? 'تأكيد التفريغ' : 'Confirm Clear'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
