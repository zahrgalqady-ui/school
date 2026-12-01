import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  History,
  AlertTriangle,
  Upload,
  Printer,
  Edit3,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { DataTable, ColumnDef } from '../components/DataTable.tsx';
import { parseSpreadsheetFile, triggerPrint } from '../utils/exportUtils.ts';

interface ClassItem {
  id: number;
  nameAr: string;
  nameEn: string;
  gradeId: number;
}

interface StudentItem {
  id: number;
  studentCode: string;
  fullNameAr: string;
  fullNameEn: string;
  classId: number;
  gradeId: number;
}

interface AttendanceRecord {
  id: number;
  studentId: number;
  classId: number;
  date: string;
  status: string;
  reason: string;
  documentNote: string;
  student: StudentItem | null;
  classRoom: ClassItem | null;
  auditTrail: Array<{
    id: number;
    previousStatus: string;
    newStatus: string;
    changeReason: string;
    changedByName: string;
    changedAt: string;
  }>;
}

interface StudentStat {
  studentId: number;
  studentCode: string;
  fullNameAr: string;
  fullNameEn: string;
  classNameAr: string;
  classNameEn: string;
  totalDays: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  earlyDeparture: number;
  attendanceRate: number;
  absenceRate: number;
  excessiveAlert: boolean;
}

const STATUS_OPTIONS = ['present', 'absent', 'late', 'excused', 'early_departure'] as const;

export const AttendancePage: React.FC = () => {
  const { lang, t, apiFetch, selectedYearId, hasPermission, notify } = useApp();
  const [tab, setTab] = useState<'rollcall' | 'records' | 'alerts' | 'import'>('rollcall');
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [analytics, setAnalytics] = useState<{ threshold: number; studentStats: StudentStat[]; alerts: StudentStat[] }>({
    threshold: 3,
    studentStats: [],
    alerts: [],
  });
  const [loading, setLoading] = useState(true);

  // Rollcall state
  const [rollDate, setRollDate] = useState(new Date().toISOString().slice(0, 10));
  const [rollClassId, setRollClassId] = useState<number | ''>('');
  const [rollEntries, setRollEntries] = useState<
    Record<number, { status: string; reason: string; documentNote: string }>
  >({});
  const [savingRoll, setSavingRoll] = useState(false);

  // Filter state
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Edit & Audit modal
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [editStatus, setEditStatus] = useState('present');
  const [editReason, setEditReason] = useState('');
  const [editDoc, setEditDoc] = useState('');
  const [auditModalRec, setAuditModalRec] = useState<AttendanceRecord | null>(null);

  // Excel import state
  const [importPreview, setImportPreview] = useState<{ headers: string[]; rows: Record<string, string>[] } | null>(null);
  const [colMap, setColMap] = useState({ studentCode: '', date: '', status: '', reason: '' });

  const loadAll = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      if (filterClassId) params.set('classId', filterClassId);
      if (filterStatus) params.set('status', filterStatus);

      const [meta, stus, recs, ana] = await Promise.all([
        apiFetch<{ classes: ClassItem[] }>('/api/academic/meta'),
        apiFetch<StudentItem[]>('/api/students'),
        apiFetch<AttendanceRecord[]>(`/api/attendance?${params.toString()}`),
        apiFetch<{ threshold: number; studentStats: StudentStat[]; alerts: StudentStat[] }>('/api/attendance/analytics'),
      ]);
      setClasses(meta.classes);
      setStudents(stus);
      setRecords(recs);
      setAnalytics(ana);
      if (!rollClassId && meta.classes.length > 0) {
        setRollClassId(meta.classes[0].id);
      }
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [dateFrom, dateTo, filterClassId, filterStatus]);

  // Populate rollcall defaults from existing records for selected class & date
  useEffect(() => {
    if (!rollClassId) return;
    const classStudents = students.filter((s) => s.classId === Number(rollClassId));
    const existingForDate = records.filter((r) => r.date === rollDate && r.classId === Number(rollClassId));
    const map: Record<number, { status: string; reason: string; documentNote: string }> = {};
    for (const s of classStudents) {
      const match = existingForDate.find((r) => r.studentId === s.id);
      map[s.id] = {
        status: match?.status || 'present',
        reason: match?.reason || '',
        documentNote: match?.documentNote || '',
      };
    }
    setRollEntries(map);
  }, [rollClassId, rollDate, students, records]);

  const classStudents = useMemo(
    () => students.filter((s) => s.classId === Number(rollClassId)),
    [students, rollClassId]
  );

  const setAllStatus = (st: string) => {
    setRollEntries((prev) => {
      const next = { ...prev };
      for (const s of classStudents) {
        next[s.id] = { ...(next[s.id] || { reason: '', documentNote: '' }), status: st };
      }
      return next;
    });
  };

  const handleSaveRollcall = async () => {
    if (!rollClassId || !selectedYearId) return;
    setSavingRoll(true);
    try {
      const entries = classStudents.map((s) => ({
        studentId: s.id,
        status: rollEntries[s.id]?.status || 'present',
        reason: rollEntries[s.id]?.reason || '',
        documentNote: rollEntries[s.id]?.documentNote || '',
      }));
      await apiFetch('/api/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify({
          date: rollDate,
          classId: Number(rollClassId),
          academicYearId: selectedYearId,
          entries,
        }),
      });
      notify(lang === 'ar' ? 'تم حفظ سجل الحضور بنجاح' : 'Attendance saved successfully', 'success');
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSavingRoll(false);
    }
  };

  const handleUpdateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    try {
      await apiFetch(`/api/attendance/${editingRecord.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: editStatus,
          reason: editReason,
          documentNote: editDoc,
          changeReason: editReason || 'تعديل حالة الحضور',
        }),
      });
      notify(lang === 'ar' ? 'تم تحديث السجل وتوثيق سجل التغييرات' : 'Record updated with audit trail', 'success');
      setEditingRecord(null);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      setImportPreview(parsed);
      setColMap({
        studentCode: parsed.headers.find((h) => /code|id|رقم/i.test(h)) || parsed.headers[0] || '',
        date: parsed.headers.find((h) => /date|تاريخ/i.test(h)) || parsed.headers[1] || '',
        status: parsed.headers.find((h) => /status|حالة/i.test(h)) || parsed.headers[2] || '',
        reason: parsed.headers.find((h) => /reason|سبب/i.test(h)) || '',
      });
    } catch {
      notify(lang === 'ar' ? 'تعذر قراءة الملف' : 'Failed to parse file', 'error');
    }
  };

  const executeImport = async () => {
    if (!importPreview || !selectedYearId) return;
    try {
      const mapped = importPreview.rows.map((r) => ({
        studentCode: r[colMap.studentCode],
        date: r[colMap.date] || rollDate,
        status: r[colMap.status] || 'present',
        reason: colMap.reason ? r[colMap.reason] : '',
      }));
      const res = await apiFetch<{ imported: number; duplicates: number; notFound: number }>('/api/attendance/import', {
        method: 'POST',
        body: JSON.stringify({ rows: mapped, academicYearId: selectedYearId }),
      });
      notify(
        lang === 'ar'
          ? `تم استيراد ${res.imported} سجل (مكرر: ${res.duplicates} · غير موجود: ${res.notFound})`
          : `Imported ${res.imported} (Duplicates skipped: ${res.duplicates}, Not found: ${res.notFound})`,
        'success'
      );
      setImportPreview(null);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const recordColumns: ColumnDef<AttendanceRecord>[] = [
    {
      key: 'date',
      header: t.common.date,
      sortable: true,
      sortValue: (r) => r.date,
      exportValue: (r) => r.date,
      render: (r) => <span className="font-mono-num text-xs">{r.date}</span>,
    },
    {
      key: 'student',
      header: lang === 'ar' ? 'الطالب' : 'Student',
      sortable: true,
      sortValue: (r) => (lang === 'ar' ? r.student?.fullNameAr || '' : r.student?.fullNameEn || ''),
      exportValue: (r) => (lang === 'ar' ? r.student?.fullNameAr || '' : r.student?.fullNameEn || ''),
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">
            {lang === 'ar' ? r.student?.fullNameAr : r.student?.fullNameEn}
          </div>
          <div className="text-[11px] text-slate-500 font-mono-num">{r.student?.studentCode}</div>
        </div>
      ),
    },
    {
      key: 'classRoom',
      header: lang === 'ar' ? 'الفصل' : 'Class',
      exportValue: (r) => (lang === 'ar' ? r.classRoom?.nameAr || '' : r.classRoom?.nameEn || ''),
      render: (r) => <span>{lang === 'ar' ? r.classRoom?.nameAr : r.classRoom?.nameEn}</span>,
    },
    {
      key: 'status',
      header: t.common.status,
      sortable: true,
      sortValue: (r) => r.status,
      exportValue: (r) => (t.statuses as any)[r.status] || r.status,
      render: (r) => (
        <span
          className={`text-xs font-semibold ${
            r.status === 'present'
              ? 'text-emerald-700 dark:text-emerald-400'
              : r.status === 'absent'
              ? 'text-rose-600 dark:text-rose-400'
              : r.status === 'late'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-sky-700 dark:text-sky-400'
          }`}
        >
          {(t.statuses as any)[r.status] || r.status}
        </span>
      ),
    },
    {
      key: 'reason',
      header: lang === 'ar' ? 'السبب والوثيقة' : 'Reason & Doc',
      exportValue: (r) => `${r.reason} ${r.documentNote}`.trim(),
      render: (r) => (
        <div className="text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">
          {r.reason || '—'} {r.documentNote ? `· ${r.documentNote}` : ''}
        </div>
      ),
    },
    {
      key: 'actions',
      header: t.common.actions,
      align: 'end',
      render: (r) => (
        <div className="inline-flex items-center gap-2">
          {hasPermission('attendance', 'canUpdate') && (
            <button
              type="button"
              onClick={() => {
                setEditingRecord(r);
                setEditStatus(r.status);
                setEditReason(r.reason);
                setEditDoc(r.documentNote);
              }}
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title={t.common.edit}
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setAuditModalRec(r)}
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 relative"
            title={lang === 'ar' ? 'سجل التعديلات' : 'Audit Trail'}
          >
            <History className="w-4 h-4" />
            {r.auditTrail?.length > 0 && (
              <span className="font-mono-num text-[10px] text-teal-700 dark:text-teal-400 ms-0.5">
                {r.auditTrail.length}
              </span>
            )}
          </button>
        </div>
      ),
    },
  ];

  const statColumns: ColumnDef<StudentStat>[] = [
    {
      key: 'fullNameAr',
      header: lang === 'ar' ? 'الطالب' : 'Student',
      sortable: true,
      sortValue: (s) => (lang === 'ar' ? s.fullNameAr : s.fullNameEn),
      exportValue: (s) => (lang === 'ar' ? s.fullNameAr : s.fullNameEn),
      render: (s) => (
        <div>
          <div className="font-medium">{lang === 'ar' ? s.fullNameAr : s.fullNameEn}</div>
          <div className="text-[11px] text-slate-500 font-mono-num">{s.studentCode}</div>
        </div>
      ),
    },
    {
      key: 'class',
      header: lang === 'ar' ? 'الفصل' : 'Class',
      exportValue: (s) => (lang === 'ar' ? s.classNameAr : s.classNameEn),
      render: (s) => <span>{lang === 'ar' ? s.classNameAr : s.classNameEn}</span>,
    },
    {
      key: 'present',
      header: t.statuses.present,
      sortable: true,
      sortValue: (s) => s.present,
      exportValue: (s) => s.present,
      render: (s) => <span className="font-mono-num text-emerald-700 dark:text-emerald-400">{s.present}</span>,
    },
    {
      key: 'absent',
      header: t.statuses.absent,
      sortable: true,
      sortValue: (s) => s.absent,
      exportValue: (s) => s.absent,
      render: (s) => (
        <span className={`font-mono-num font-bold ${s.excessiveAlert ? 'text-rose-600 dark:text-rose-400' : ''}`}>
          {s.absent}
        </span>
      ),
    },
    {
      key: 'late',
      header: t.statuses.late,
      sortable: true,
      sortValue: (s) => s.late,
      exportValue: (s) => s.late,
      render: (s) => <span className="font-mono-num text-amber-600 dark:text-amber-400">{s.late}</span>,
    },
    {
      key: 'attendanceRate',
      header: lang === 'ar' ? 'نسبة الحضور' : 'Attendance %',
      sortable: true,
      sortValue: (s) => s.attendanceRate,
      exportValue: (s) => `${s.attendanceRate}%`,
      render: (s) => <span className="font-mono-num font-semibold">{s.attendanceRate}%</span>,
    },
    {
      key: 'alert',
      header: lang === 'ar' ? 'التنبيه' : 'Alert',
      exportValue: (s) => (s.excessiveAlert ? 'Alert' : 'Normal'),
      render: (s) =>
        s.excessiveAlert ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تجاوز الحد' : 'Threshold Exceeded'}</span>
          </span>
        ) : (
          <span className="text-xs text-slate-400">{lang === 'ar' ? 'منتظم' : 'Normal'}</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.attendance}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'التحضير اليومي الجماعي، تتبع الأعذار، سجل التعديلات، وتنبيهات الغياب المتكرر'
              : 'Bulk class roll-call, excuse tracking, audit trails, and repeated absence alerts'}
          </p>
        </div>

        {/* Segmented Tab Control */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          {[
            { id: 'rollcall', label: lang === 'ar' ? 'التحضير اليومي' : 'Daily Roll-Call' },
            { id: 'records', label: lang === 'ar' ? 'السجلات والتدقيق' : 'Records & Audit' },
            { id: 'alerts', label: lang === 'ar' ? `التحليلات والتنبيهات (${analytics.alerts.length})` : `Analytics & Alerts (${analytics.alerts.length})` },
            { id: 'import', label: t.common.importExcel },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Daily Bulk Roll-Call */}
      {tab === 'rollcall' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden print-container">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 no-print">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{t.common.date}</label>
                <input
                  type="date"
                  value={rollDate}
                  onChange={(e) => setRollDate(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{lang === 'ar' ? 'الفصل الدراسي' : 'Class'}</label>
                <select
                  value={rollClassId}
                  onChange={(e) => setRollClassId(Number(e.target.value))}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasPermission('attendance', 'canCreate') && (
                <>
                  <button
                    type="button"
                    onClick={() => setAllStatus('present')}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {lang === 'ar' ? 'تحديد الكل حاضر' : 'Mark All Present'}
                  </button>
                  <button
                    type="button"
                    disabled={savingRoll || classStudents.length === 0}
                    onClick={handleSaveRollcall}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckSquare className="w-4 h-4" />
                    <span>{savingRoll ? t.common.loading : t.common.save}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={triggerPrint}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'كشف طباعة' : 'Printable Sheet'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الرقم الطلابي' : 'Student ID'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'اسم الطالب' : 'Student Name'}</th>
                  <th className="py-3 px-4 text-start">{t.common.status}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'السبب' : 'Reason'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'مستند داعم' : 'Supporting Doc'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {classStudents.map((stu) => {
                  const val = rollEntries[stu.id] || { status: 'present', reason: '', documentNote: '' };
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-500">{stu.studentCode}</td>
                      <td className="py-3 px-4 font-medium">{lang === 'ar' ? stu.fullNameAr : stu.fullNameEn}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {STATUS_OPTIONS.map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={!hasPermission('attendance', 'canCreate')}
                              onClick={() =>
                                setRollEntries((prev) => ({
                                  ...prev,
                                  [stu.id]: { ...val, status: st },
                                }))
                              }
                              className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                                val.status === st
                                  ? st === 'present'
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : st === 'absent'
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : st === 'late'
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-sky-700 text-white border-sky-700'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {(t.statuses as any)[st]}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={val.reason}
                          disabled={!hasPermission('attendance', 'canCreate')}
                          onChange={(e) =>
                            setRollEntries((prev) => ({
                              ...prev,
                              [stu.id]: { ...val, reason: e.target.value },
                            }))
                          }
                          placeholder={lang === 'ar' ? 'سبب الغياب / التأخر...' : 'Reason...'}
                          className="w-full min-w-[140px] px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={val.documentNote}
                          disabled={!hasPermission('attendance', 'canCreate')}
                          onChange={(e) =>
                            setRollEntries((prev) => ({
                              ...prev,
                              [stu.id]: { ...val, documentNote: e.target.value },
                            }))
                          }
                          placeholder={lang === 'ar' ? 'رقم التقرير / العذر' : 'Doc ref...'}
                          className="w-full min-w-[130px] px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Records & Audit Trail */}
      {tab === 'records' && (
        <DataTable
          data={records}
          columns={recordColumns}
          loading={loading}
          canExport={hasPermission('attendance', 'canExport')}
          exportFileName="attendance-records"
          searchKeys={(r) => `${r.student?.fullNameAr || ''} ${r.student?.fullNameEn || ''} ${r.student?.studentCode || ''} ${r.reason}`}
          extraControls={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
              />
              <select
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="">{t.common.all}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="">{t.common.all}</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {(t.statuses as any)[st]}
                  </option>
                ))}
              </select>
            </div>
          }
        />
      )}

      {/* TAB 3: Analytics & Excessive Absence Alerts */}
      {tab === 'alerts' && (
        <div className="space-y-6">
          {analytics.alerts.length > 0 && (
            <div className="bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl p-5">
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-sm mb-3">
                <AlertTriangle className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? `تنبيهات الغياب المتكرر (الحد المعتمد: ${analytics.threshold} أيام غياب)`
                    : `Excessive Absence Alerts (Threshold: ${analytics.threshold} absences)`}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {analytics.alerts.map((al) => (
                  <div key={al.studentId} className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 rounded-lg p-3.5 text-xs">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {lang === 'ar' ? al.fullNameAr : al.fullNameEn}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {lang === 'ar' ? al.classNameAr : al.classNameEn} · <span className="font-mono-num">{al.studentCode}</span>
                    </div>
                    <div className="mt-2 font-mono-num text-rose-600 dark:text-rose-400 font-semibold">
                      {lang === 'ar' ? `إجمالي الغياب: ${al.absent} أيام (${al.absenceRate}%)` : `Total Absences: ${al.absent} (${al.absenceRate}%)`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DataTable
            data={analytics.studentStats}
            columns={statColumns}
            loading={loading}
            canExport={hasPermission('attendance', 'canExport')}
            exportFileName="attendance-summary-report"
            searchKeys={(s) => `${s.fullNameAr} ${s.fullNameEn} ${s.studentCode}`}
          />
        </div>
      )}

      {/* TAB 4: Excel Import with Column Mapping */}
      {tab === 'import' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            <div>
              <h2 className="text-sm font-bold">{lang === 'ar' ? 'استيراد سجلات الحضور من ملف Excel / CSV' : 'Import Attendance from Excel / CSV'}</h2>
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'يتم التحقق من عدم وجود سجلات مكررة لنفس الطالب في نفس اليوم الدراسي.'
                  : 'Automatically validates and prevents duplicate records for the same student on the same day.'}
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{lang === 'ar' ? 'اختيار ملف Excel أو CSV' : 'Choose Excel / CSV File'}</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelFile} className="hidden" />
          </label>

          {importPreview && (
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                {[
                  { key: 'studentCode', label: lang === 'ar' ? 'عمود الرقم الطلابي' : 'Student Code Column' },
                  { key: 'date', label: lang === 'ar' ? 'عمود التاريخ' : 'Date Column' },
                  { key: 'status', label: lang === 'ar' ? 'عمود الحالة' : 'Status Column' },
                  { key: 'reason', label: lang === 'ar' ? 'عمود السبب' : 'Reason Column' },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-slate-500 mb-1">{f.label}</label>
                    <select
                      value={(colMap as any)[f.key]}
                      onChange={(e) => setColMap((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="">--</option>
                      {importPreview.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="text-xs text-slate-500 font-mono-num">
                {lang === 'ar' ? `عدد الصفوف الجاهزة للاستيراد: ${importPreview.rows.length}` : `Rows ready: ${importPreview.rows.length}`}
              </div>
              <button
                type="button"
                onClick={executeImport}
                className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                {lang === 'ar' ? 'تنفيذ الاستيراد' : 'Confirm Import'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateRecord}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{lang === 'ar' ? 'تعديل سجل الحضور' : 'Edit Attendance Record'}</h3>
              <button type="button" onClick={() => setEditingRecord(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-500">
              {lang === 'ar' ? editingRecord.student?.fullNameAr : editingRecord.student?.fullNameEn} ·{' '}
              <span className="font-mono-num">{editingRecord.date}</span>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t.common.status}</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {(t.statuses as any)[st]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'سبب التعديل / الغياب' : 'Reason'}</label>
              <input
                type="text"
                required
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{lang === 'ar' ? 'مرجع الوثيقة الداعمة' : 'Document Reference'}</label>
              <input
                type="text"
                value={editDoc}
                onChange={(e) => setEditDoc(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingRecord(null)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                {t.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white">
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Audit Trail Modal */}
      {auditModalRec && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{lang === 'ar' ? 'سجل التعديلات (Audit Trail)' : 'Attendance Audit Trail'}</h3>
              <button type="button" onClick={() => setAuditModalRec(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto text-xs">
              {!auditModalRec.auditTrail?.length ? (
                <div className="py-6 text-center text-slate-500">
                  {lang === 'ar' ? 'لم يتم تعديل هذا السجل منذ إنشائه.' : 'No modifications recorded for this entry.'}
                </div>
              ) : (
                auditModalRec.auditTrail.map((a) => (
                  <div key={a.id} className="py-3 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold">
                        {(t.statuses as any)[a.previousStatus] || a.previousStatus} → {(t.statuses as any)[a.newStatus] || a.newStatus}
                      </span>
                      <span className="font-mono-num text-slate-400">{new Date(a.changedAt).toLocaleString()}</span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      {a.changeReason} · {a.changedByName}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
