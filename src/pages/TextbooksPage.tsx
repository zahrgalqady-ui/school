import React, { useEffect, useState } from 'react';
import { Plus, PackagePlus, Send, Printer, AlertTriangle, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { DataTable, ColumnDef } from '../components/DataTable.tsx';
import { triggerPrint } from '../utils/exportUtils.ts';

export const TextbooksPage: React.FC = () => {
  const { lang, t, apiFetch, selectedYearId, hasPermission, notify } = useApp();
  const [tab, setTab] = useState<'inventory' | 'distributions'>('inventory');
  const [books, setBooks] = useState<any[]>([]);
  const [distributions, setDistributions] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [newBookModal, setNewBookModal] = useState(false);
  const [bookForm, setBookForm] = useState({
    titleAr: '',
    titleEn: '',
    isbn: '',
    subjectName: '',
    gradeName: '',
    edition: '2025-2026',
    publisher: '',
    totalStock: 50,
    minThreshold: 15,
  });

  const [distModal, setDistModal] = useState(false);
  const [distForm, setDistForm] = useState({
    textbookId: '',
    classId: '',
    selectedStudentIds: [] as number[],
    quantity: 1,
    notes: '',
  });

  const [receiptModal, setReceiptModal] = useState<any | null>(null);
  const [restockTarget, setRestockTarget] = useState<any | null>(null);
  const [restockQty, setRestockQty] = useState(20);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tb, ds, stus, meta] = await Promise.all([
        apiFetch<any[]>('/api/textbooks'),
        apiFetch<any[]>('/api/textbooks/distributions'),
        apiFetch<any[]>('/api/students'),
        apiFetch<any>('/api/academic/meta'),
      ]);
      setBooks(tb);
      setDistributions(ds);
      setStudents(stus);
      setClasses(meta.classes);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const shortages = books.filter((b) => b.isLowStock);

  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/textbooks', { method: 'POST', body: JSON.stringify(bookForm) });
      notify(lang === 'ar' ? 'تمت إضافة المقرر للمخزون' : 'Textbook added', 'success');
      setNewBookModal(false);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    try {
      await apiFetch(`/api/textbooks/${restockTarget.id}/restock`, {
        method: 'POST',
        body: JSON.stringify({ quantity: restockQty }),
      });
      notify(lang === 'ar' ? 'تم توريد الكمية للمخزون' : 'Inventory restocked', 'success');
      setRestockTarget(null);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDistribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedYearId) return;
    try {
      const res = await apiFetch<{ createdReceipts: any[]; skippedDuplicates: number }>('/api/textbooks/distribute', {
        method: 'POST',
        body: JSON.stringify({
          textbookId: Number(distForm.textbookId),
          studentIds: distForm.selectedStudentIds,
          academicYearId: selectedYearId,
          quantity: distForm.quantity,
          notes: distForm.notes,
        }),
      });
      notify(
        lang === 'ar'
          ? `تم إصدار ${res.createdReceipts.length} سند تسليم (تم تجاهل ${res.skippedDuplicates} مكرر)`
          : `Issued ${res.createdReceipts.length} receipts (${res.skippedDuplicates} duplicates skipped)`,
        'success'
      );
      setDistModal(false);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleUpdateCondition = async (distId: number, conditionStatus: string) => {
    try {
      await apiFetch(`/api/textbooks/distributions/${distId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ conditionStatus }),
      });
      notify(lang === 'ar' ? 'تم تحديث حالة الكتاب' : 'Status updated', 'success');
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const invCols: ColumnDef<any>[] = [
    {
      key: 'titleAr',
      header: lang === 'ar' ? 'المقرر الدراسي' : 'Textbook Title',
      sortable: true,
      sortValue: (b) => b.titleAr,
      exportValue: (b) => (lang === 'ar' ? b.titleAr : b.titleEn),
      render: (b) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{lang === 'ar' ? b.titleAr : b.titleEn}</div>
          <div className="text-[11px] text-slate-500 font-mono-num">
            {b.isbn} · {b.subjectName} · {b.gradeName}
          </div>
        </div>
      ),
    },
    {
      key: 'totalStock',
      header: lang === 'ar' ? 'إجمالي المخزون' : 'Total Stock',
      sortable: true,
      sortValue: (b) => b.totalStock,
      exportValue: (b) => b.totalStock,
      render: (b) => <span className="font-mono-num">{b.totalStock}</span>,
    },
    {
      key: 'distributedQty',
      header: lang === 'ar' ? 'الموزع' : 'Distributed',
      sortable: true,
      sortValue: (b) => b.distributedQty,
      exportValue: (b) => b.distributedQty,
      render: (b) => <span className="font-mono-num text-teal-700 dark:text-teal-400">{b.distributedQty}</span>,
    },
    {
      key: 'damaged',
      header: lang === 'ar' ? 'تالف / مفقود' : 'Damaged / Missing',
      exportValue: (b) => `${b.damagedQty}/${b.missingQty}`,
      render: (b) => <span className="font-mono-num text-slate-500">{b.damagedQty} / {b.missingQty}</span>,
    },
    {
      key: 'remainingQty',
      header: lang === 'ar' ? 'المتبقي المتاح' : 'Remaining',
      sortable: true,
      sortValue: (b) => b.remainingQty,
      exportValue: (b) => b.remainingQty,
      render: (b) => (
        <span className={`font-mono-num font-bold ${b.isLowStock ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
          {b.remainingQty} {b.isLowStock ? (lang === 'ar' ? '· نقص' : '· Low') : ''}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t.common.actions,
      align: 'end',
      render: (b) => (
        <div className="inline-flex items-center gap-1.5">
          {hasPermission('textbooks', 'canUpdate') && (
            <button
              type="button"
              onClick={() => setRestockTarget(b)}
              className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'توريد' : 'Restock'}</span>
            </button>
          )}
          {hasPermission('textbooks', 'canCreate') && (
            <button
              type="button"
              onClick={() => {
                setDistForm({
                  textbookId: String(b.id),
                  classId: String(classes[0]?.id || ''),
                  selectedStudentIds: [],
                  quantity: 1,
                  notes: '',
                });
                setDistModal(true);
              }}
              className="px-2.5 py-1 text-xs rounded bg-teal-700 text-white inline-flex items-center gap-1"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'صرف' : 'Distribute'}</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  const distCols: ColumnDef<any>[] = [
    {
      key: 'receiptNumber',
      header: lang === 'ar' ? 'رقم السند' : 'Receipt #',
      sortable: true,
      sortValue: (d) => d.receiptNumber,
      exportValue: (d) => d.receiptNumber,
      render: (d) => <span className="font-mono-num text-xs font-bold">{d.receiptNumber}</span>,
    },
    {
      key: 'student',
      header: lang === 'ar' ? 'الطالب' : 'Student',
      exportValue: (d) => d.student?.fullNameAr || '',
      render: (d) => (
        <div>
          <div className="font-medium">{lang === 'ar' ? d.student?.fullNameAr : d.student?.fullNameEn}</div>
          <div className="text-[11px] text-slate-500 font-mono-num">{d.student?.studentCode}</div>
        </div>
      ),
    },
    {
      key: 'textbook',
      header: lang === 'ar' ? 'المقرر' : 'Textbook',
      exportValue: (d) => d.textbook?.titleAr || '',
      render: (d) => <span>{lang === 'ar' ? d.textbook?.titleAr : d.textbook?.titleEn}</span>,
    },
    {
      key: 'conditionStatus',
      header: t.common.status,
      exportValue: (d) => (t.statuses as any)[d.conditionStatus],
      render: (d) => (
        <select
          value={d.conditionStatus}
          disabled={!hasPermission('textbooks', 'canUpdate')}
          onChange={(e) => handleUpdateCondition(d.id, e.target.value)}
          className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent"
        >
          {['issued', 'returned', 'damaged', 'missing', 'replaced'].map((st) => (
            <option key={st} value={st} className="dark:bg-slate-900">
              {(t.statuses as any)[st]}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'actions',
      header: lang === 'ar' ? 'إيصال التسليم' : 'Receipt',
      align: 'end',
      render: (d) => (
        <button
          type="button"
          onClick={() => setReceiptModal(d)}
          className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'السند' : 'Receipt'}</span>
        </button>
      ),
    },
  ];

  const classStudentsForDist = students.filter((s) => !distForm.classId || s.classId === Number(distForm.classId));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.textbooks}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'مخزون الكتب المدرسية، التوريد، الصرف للطلبة بسندات رسمية، ومراقبة العجز'
              : 'Textbook stock control, incoming purchases, duplicate-safe student distribution, and receipts'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('inventory')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                tab === 'inventory' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              {lang === 'ar' ? 'المخزون' : 'Inventory'}
            </button>
            <button
              type="button"
              onClick={() => setTab('distributions')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                tab === 'distributions' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              {lang === 'ar' ? `سندات الصرف (${distributions.length})` : `Distributions (${distributions.length})`}
            </button>
          </div>
          {hasPermission('textbooks', 'canCreate') && (
            <button
              type="button"
              onClick={() => setNewBookModal(true)}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة مقرر' : 'Add Textbook'}</span>
            </button>
          )}
        </div>
      </div>

      {shortages.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl p-4 flex items-center gap-3 text-xs text-amber-800 dark:text-amber-300 no-print">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'ar'
              ? `تنبيه نقص مخزون: ${shortages.map((s) => `${s.titleAr} (${s.remainingQty})`).join(' · ')}`
              : `Low Stock Alert: ${shortages.map((s) => `${s.titleEn} (${s.remainingQty})`).join(' · ')}`}
          </span>
        </div>
      )}

      {tab === 'inventory' ? (
        <DataTable
          data={books}
          columns={invCols}
          loading={loading}
          canExport={hasPermission('textbooks', 'canExport')}
          exportFileName="textbook-inventory"
          searchKeys={(b) => `${b.titleAr} ${b.titleEn} ${b.isbn} ${b.subjectName} ${b.gradeName}`}
        />
      ) : (
        <DataTable
          data={distributions}
          columns={distCols}
          loading={loading}
          canExport={hasPermission('textbooks', 'canExport')}
          exportFileName="textbook-distributions"
          searchKeys={(d) => `${d.receiptNumber} ${d.student?.fullNameAr || ''} ${d.textbook?.titleAr || ''}`}
        />
      )}

      {/* New Textbook Modal */}
      {newBookModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateBook} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{lang === 'ar' ? 'تسجيل مقرر دراسي جديد' : 'Register Textbook'}</h3>
              <button type="button" onClick={() => setNewBookModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder={lang === 'ar' ? 'العنوان بالعربية' : 'Title (AR)'} value={bookForm.titleAr} onChange={(e) => setBookForm({ ...bookForm, titleAr: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input placeholder={lang === 'ar' ? 'العنوان بالإنجليزية' : 'Title (EN)'} value={bookForm.titleEn} onChange={(e) => setBookForm({ ...bookForm, titleEn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder="ISBN" value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              <input required placeholder={lang === 'ar' ? 'المادة' : 'Subject'} value={bookForm.subjectName} onChange={(e) => setBookForm({ ...bookForm, subjectName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder={lang === 'ar' ? 'الصف الدراسي' : 'Grade'} value={bookForm.gradeName} onChange={(e) => setBookForm({ ...bookForm, gradeName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder={lang === 'ar' ? 'الناشر' : 'Publisher'} value={bookForm.publisher} onChange={(e) => setBookForm({ ...bookForm, publisher: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <div>
                <label className="block mb-1 text-slate-500">{lang === 'ar' ? 'الكمية الواردة' : 'Initial Stock'}</label>
                <input type="number" min={0} value={bookForm.totalStock} onChange={(e) => setBookForm({ ...bookForm, totalStock: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              </div>
              <div>
                <label className="block mb-1 text-slate-500">{lang === 'ar' ? 'حد التنبيه الأدنى' : 'Min Threshold'}</label>
                <input type="number" min={1} value={bookForm.minThreshold} onChange={(e) => setBookForm({ ...bookForm, minThreshold: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewBookModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleRestock} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-sm w-full p-6 space-y-4 text-xs">
            <h3 className="text-sm font-bold">{lang === 'ar' ? 'توريد كمية جديدة للمخزون' : 'Restock Textbook'}</h3>
            <div className="text-slate-500">{lang === 'ar' ? restockTarget.titleAr : restockTarget.titleEn}</div>
            <input type="number" min={1} value={restockQty} onChange={(e) => setRestockQty(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRestockTarget(null)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}

      {/* Distribute Modal */}
      {distModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleDistribute} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{lang === 'ar' ? 'صرف مقرر دراسي للطلبة' : 'Distribute Textbook to Students'}</h3>
              <button type="button" onClick={() => setDistModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'تصفية بالفصل' : 'Filter by Class'}</label>
              <select
                value={distForm.classId}
                onChange={(e) => setDistForm({ ...distForm, classId: e.target.value, selectedStudentIds: [] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="">{t.common.all}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{lang === 'ar' ? c.nameAr : c.nameEn}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium">{lang === 'ar' ? 'اختر الطلبة المستلمين:' : 'Select Students:'}</span>
              <button
                type="button"
                onClick={() => setDistForm({ ...distForm, selectedStudentIds: classStudentsForDist.map((s) => s.id) })}
                className="text-teal-700 dark:text-teal-400 hover:underline"
              >
                {lang === 'ar' ? 'تحديد الكل' : 'Select All'}
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
              {classStudentsForDist.map((s) => {
                const checked = distForm.selectedStudentIds.includes(s.id);
                return (
                  <label key={s.id} className="flex items-center gap-2.5 p-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setDistForm((prev) => ({
                          ...prev,
                          selectedStudentIds: checked
                            ? prev.selectedStudentIds.filter((x) => x !== s.id)
                            : [...prev.selectedStudentIds, s.id],
                        }));
                      }}
                    />
                    <span>{lang === 'ar' ? s.fullNameAr : s.fullNameEn}</span>
                    <span className="ms-auto font-mono-num text-slate-400">{s.studentCode}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDistModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">{t.common.cancel}</button>
              <button type="submit" disabled={distForm.selectedStudentIds.length === 0} className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold disabled:opacity-40">
                {lang === 'ar' ? `صرف (${distForm.selectedStudentIds.length})` : `Issue (${distForm.selectedStudentIds.length})`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 print-container text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="text-sm font-bold">{lang === 'ar' ? 'سند استلام مقرر دراسي' : 'Textbook Distribution Receipt'}</div>
                <div className="font-mono-num text-teal-700 dark:text-teal-400 font-bold">{receiptModal.receiptNumber}</div>
              </div>
              <button type="button" onClick={() => setReceiptModal(null)} className="no-print"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الطالب:' : 'Student:'}</span><span className="font-semibold">{receiptModal.student?.fullNameAr}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الرقم الطلابي:' : 'Student Code:'}</span><span className="font-mono-num">{receiptModal.student?.studentCode}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'المقرر:' : 'Textbook:'}</span><span className="font-semibold">{receiptModal.textbook?.titleAr}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الكمية:' : 'Quantity:'}</span><span className="font-mono-num">{receiptModal.quantity}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{lang === 'ar' ? 'الموظف المسلم:' : 'Issued By:'}</span><span>{receiptModal.distributedByName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{t.common.date}:</span><span className="font-mono-num">{new Date(receiptModal.distributedAt).toLocaleDateString()}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 no-print">
              <button type="button" onClick={triggerPrint} className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5" />
                <span>{t.common.printPdf}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
