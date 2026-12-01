import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { exportToCsv, exportToExcel, triggerPrint } from '../utils/exportUtils.ts';

type ReportCategory = 'attendance' | 'strategic_plan' | 'requests' | 'textbooks' | 'library';

export const ReportsPage: React.FC = () => {
  const { lang, t, apiFetch, hasPermission, notify } = useApp();
  const [category, setCategory] = useState<ReportCategory>('attendance');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadReport = async () => {
    setLoading(true);
    try {
      if (category === 'attendance') {
        const params = new URLSearchParams();
        if (dateFrom) params.set('dateFrom', dateFrom);
        if (dateTo) params.set('dateTo', dateTo);
        const data = await apiFetch<any[]>(`/api/attendance?${params.toString()}`);
        setRows(
          data.map((r) => ({
            id: r.id,
            code: r.student?.studentCode || '',
            name: lang === 'ar' ? r.student?.fullNameAr : r.student?.fullNameEn,
            group: lang === 'ar' ? r.classRoom?.nameAr : r.classRoom?.nameEn,
            date: r.date,
            status: (t.statuses as any)[r.status] || r.status,
            metric: r.reason || '—',
          }))
        );
      } else if (category === 'strategic_plan') {
        const plans = await apiFetch<any[]>('/api/strategic-plans');
        const objs = plans.flatMap((p) => p.goals.flatMap((g: any) => g.objectives));
        setRows(
          objs
            .filter((o) => !departmentFilter || o.department.includes(departmentFilter))
            .map((o) => ({
              id: o.id,
              code: o.kpiName,
              name: lang === 'ar' ? o.titleAr : o.titleEn,
              group: o.department,
              date: o.endDate,
              status: (t.statuses as any)[o.status] || o.status,
              metric: `${o.actualValue} / ${o.targetValue} (${o.progressPercent}%)`,
            }))
        );
      } else if (category === 'requests') {
        const reqs = await apiFetch<any[]>('/api/requests');
        setRows(
          reqs
            .filter((r) => !departmentFilter || r.department.includes(departmentFilter))
            .map((r) => ({
              id: r.id,
              code: r.referenceNumber,
              name: r.title,
              group: r.department,
              date: r.submittedAt.slice(0, 10),
              status: (t.statuses as any)[r.status] || r.status,
              metric: r.requesterName,
            }))
        );
      } else if (category === 'textbooks') {
        const tbs = await apiFetch<any[]>('/api/textbooks');
        setRows(
          tbs.map((b) => ({
            id: b.id,
            code: b.isbn,
            name: lang === 'ar' ? b.titleAr : b.titleEn,
            group: b.gradeName,
            date: b.edition,
            status: b.isLowStock ? (lang === 'ar' ? 'نقص مخزون' : 'Low Stock') : lang === 'ar' ? 'متوفر' : 'OK',
            metric: `${b.distributedQty} / ${b.totalStock} (${lang === 'ar' ? 'متبقي' : 'Rem'}: ${b.remainingQty})`,
          }))
        );
      } else if (category === 'library') {
        const brws = await apiFetch<any[]>('/api/library/borrowings');
        setRows(
          brws.map((r) => ({
            id: r.id,
            code: r.borrowCode,
            name: lang === 'ar' ? r.book?.titleAr : r.book?.titleEn,
            group: r.member?.fullName || '',
            date: r.dueDate,
            status: (t.statuses as any)[r.effectiveStatus] || r.effectiveStatus,
            metric: r.computedFee > 0 ? `${r.computedFee}` : '—',
          }))
        );
      }
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [category, dateFrom, dateTo, departmentFilter, lang]);

  const exportRows = rows.map((r) => ({
    Code: r.code,
    Title: r.name,
    DepartmentOrClass: r.group,
    Date: r.date,
    Status: r.status,
    Metric: r.metric,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.reports}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'مركز التقارير الموحد المستخرج مباشرة من قاعدة البيانات مع دعم التصدير والطباعة'
              : 'Unified reporting center generated from live PostgreSQL records with Excel, CSV, and PDF print export'}
          </p>
        </div>

        {hasPermission('reports', 'canExport') && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportToExcel(exportRows, category, `edumanage-${category}-report`)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.common.exportExcel}</span>
            </button>
            <button
              type="button"
              onClick={() => exportToCsv(exportRows, `edumanage-${category}-report`)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.common.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={triggerPrint}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.common.printPdf}</span>
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-3 no-print text-xs">
        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
          {[
            { id: 'attendance', label: t.nav.attendance },
            { id: 'strategic_plan', label: t.nav.strategic_plan },
            { id: 'requests', label: t.nav.requests },
            { id: 'textbooks', label: t.nav.textbooks },
            { id: 'library', label: t.nav.library },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id as ReportCategory)}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                category === c.id ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
        />
        <input
          type="text"
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          placeholder={lang === 'ar' ? 'تصفية بالقسم...' : 'Filter by department...'}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        />
      </div>

      {/* Report Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto print-container">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs">
          <span className="font-bold">{(t.nav as any)[category]}</span>
          <span className="font-mono-num text-slate-500">
            {t.common.total}: {rows.length}
          </span>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الرمز / المرجع' : 'Code / Ref'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'البيان' : 'Title / Item'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'القسم / الفصل' : 'Group / Dept'}</th>
              <th className="py-3 px-4 text-start">{t.common.date}</th>
              <th className="py-3 px-4 text-start">{t.common.status}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المؤشر / التفاصيل' : 'Metric / Detail'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">{t.common.loading}</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">{t.common.emptyTitle}</td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-mono-num font-semibold">{r.code}</td>
                  <td className="py-3 px-4 font-medium">{r.name}</td>
                  <td className="py-3 px-4">{r.group}</td>
                  <td className="py-3 px-4 font-mono-num">{r.date}</td>
                  <td className="py-3 px-4 font-semibold">{r.status}</td>
                  <td className="py-3 px-4 font-mono-num text-slate-600 dark:text-slate-400">{r.metric}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
