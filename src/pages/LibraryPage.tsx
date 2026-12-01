import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Plus,
  QrCode,
  BookOpen,
  RotateCcw,
  RefreshCw,
  Search,
  X,
  Printer,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { DataTable, ColumnDef } from '../components/DataTable.tsx';
import { triggerPrint } from '../utils/exportUtils.ts';

export const LibraryPage: React.FC = () => {
  const { lang, t, apiFetch, hasPermission, notify } = useApp();
  const [tab, setTab] = useState<'catalog' | 'circulation' | 'members' | 'reports'>('catalog');
  const [books, setBooks] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [borrowings, setBorrowings] = useState<any[]>([]);
  const [reports, setReports] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [catalogSearch, setCatalogSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');

  // QR Modal
  const [qrBook, setQrBook] = useState<any | null>(null);
  const [qrSvgs, setQrSvgs] = useState<Record<string, string>>({});

  // New Book Modal
  const [bookModal, setBookModal] = useState(false);
  const [bookForm, setBookForm] = useState({
    bookCode: '',
    isbn: '',
    titleAr: '',
    titleEn: '',
    author: '',
    publisher: '',
    publicationYear: 2025,
    edition: 'الأولى',
    language: 'العربية',
    category: 'العلوم الطبيعية',
    subject: '',
    keywords: '',
    shelfLocation: 'A-01',
    totalCopies: 2,
    coverUrl: '/src/assets/images/book_cover_science_1796155235497.jpg',
    description: '',
  });

  // Quick QR Borrow Form
  const [borrowForm, setBorrowForm] = useState({
    qrOrBarcode: '',
    memberId: '',
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    notes: '',
  });

  // New Member Modal
  const [memberModal, setMemberModal] = useState(false);
  const [memberForm, setMemberForm] = useState({
    memberType: 'student',
    fullName: '',
    departmentOrGrade: '',
    phone: '',
    maxBorrowLimit: 3,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [bks, mems, brw, rep] = await Promise.all([
        apiFetch<any[]>('/api/library/books'),
        apiFetch<any[]>('/api/library/members'),
        apiFetch<any[]>('/api/library/borrowings'),
        apiFetch<any>('/api/library/reports'),
      ]);
      setBooks(bks);
      setMembers(mems);
      setBorrowings(brw);
      setReports(rep);
      if (!borrowForm.memberId && mems.length > 0) {
        setBorrowForm((prev) => ({ ...prev, memberId: String(mems[0].id) }));
      }
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openQrModal = async (book: any) => {
    setQrBook(book);
    const map: Record<string, string> = {};
    for (const c of book.copies || []) {
      map[c.barcode] = await QRCode.toDataURL(c.qrCodeData, { width: 140, margin: 1 });
    }
    setQrSvgs(map);
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/library/books', { method: 'POST', body: JSON.stringify(bookForm) });
      notify(lang === 'ar' ? 'تمت فهرسة الكتاب وإصدار رموز QR' : 'Book cataloged with QR codes', 'success');
      setBookModal(false);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleBorrowSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/library/borrow', { method: 'POST', body: JSON.stringify(borrowForm) });
      notify(lang === 'ar' ? 'تمت عملية الإعارة بنجاح' : 'Book borrowed successfully', 'success');
      setBorrowForm((prev) => ({ ...prev, qrOrBarcode: '', notes: '' }));
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleReturn = async (borrowingId: number, outcome: 'returned' | 'damaged' | 'lost' = 'returned') => {
    try {
      await apiFetch(`/api/library/return/${borrowingId}`, {
        method: 'POST',
        body: JSON.stringify({ outcome }),
      });
      notify(lang === 'ar' ? 'تمت معالجة الإرجاع' : 'Return processed', 'success');
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleRenew = async (borrowingId: number) => {
    try {
      await apiFetch(`/api/library/renew/${borrowingId}`, {
        method: 'POST',
        body: JSON.stringify({ extraDays: 7 }),
      });
      notify(lang === 'ar' ? 'تم تمديد فترة الإعارة 7 أيام' : 'Borrowing renewed for 7 days', 'success');
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/library/members', { method: 'POST', body: JSON.stringify(memberForm) });
      notify(lang === 'ar' ? 'تم تسجيل عضو المكتبة' : 'Library member registered', 'success');
      setMemberModal(false);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const categories = Array.from(new Set(books.map((b) => b.category)));
  const filteredBooks = books.filter((b) => {
    if (filterCat && b.category !== filterCat) return false;
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return true;
    return `${b.titleAr} ${b.titleEn} ${b.author} ${b.isbn} ${b.category} ${b.subject} ${b.keywords} ${b.shelfLocation} ${b.bookCode}`
      .toLowerCase()
      .includes(q);
  });

  const borrowingCols: ColumnDef<any>[] = [
    {
      key: 'borrowCode',
      header: lang === 'ar' ? 'رقم الإعارة' : 'Loan #',
      exportValue: (r) => r.borrowCode,
      render: (r) => <span className="font-mono-num text-xs font-bold">{r.borrowCode}</span>,
    },
    {
      key: 'book',
      header: lang === 'ar' ? 'الكتاب والباركود' : 'Book & Barcode',
      exportValue: (r) => `${r.book?.titleAr || ''} (${r.copy?.barcode || ''})`,
      render: (r) => (
        <div>
          <div className="font-medium">{lang === 'ar' ? r.book?.titleAr : r.book?.titleEn}</div>
          <div className="text-[11px] text-slate-500 font-mono-num">{r.copy?.barcode}</div>
        </div>
      ),
    },
    {
      key: 'member',
      header: lang === 'ar' ? 'المستعير' : 'Member',
      exportValue: (r) => r.member?.fullName || '',
      render: (r) => (
        <div>
          <div>{r.member?.fullName}</div>
          <div className="text-[11px] text-slate-500 font-mono-num">{r.member?.memberCode}</div>
        </div>
      ),
    },
    {
      key: 'dates',
      header: lang === 'ar' ? 'الإعارة / الاستحقاق' : 'Borrow / Due',
      exportValue: (r) => `${r.borrowDate} → ${r.dueDate}`,
      render: (r) => (
        <div className="font-mono-num text-xs">
          <div>{r.borrowDate}</div>
          <div className={r.effectiveStatus === 'overdue' ? 'text-rose-600 font-bold' : 'text-slate-500'}>
            {r.dueDate}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: t.common.status,
      exportValue: (r) => (t.statuses as any)[r.effectiveStatus],
      render: (r) => (
        <div className="text-xs">
          <span
            className={`font-semibold ${
              r.effectiveStatus === 'returned'
                ? 'text-emerald-700 dark:text-emerald-400'
                : r.effectiveStatus === 'overdue'
                ? 'text-rose-600'
                : 'text-amber-600'
            }`}
          >
            {(t.statuses as any)[r.effectiveStatus] || r.effectiveStatus}
          </span>
          {r.computedFee > 0 && (
            <div className="font-mono-num text-[11px] text-rose-600">
              {lang === 'ar' ? `غرامة: ${r.computedFee}` : `Fee: ${r.computedFee}`}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: t.common.actions,
      align: 'end',
      render: (r) =>
        (r.status === 'borrowed' || r.status === 'overdue') && hasPermission('library', 'canUpdate') ? (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleReturn(r.id, 'returned')}
              className="px-2.5 py-1 text-xs rounded bg-teal-700 text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{lang === 'ar' ? 'إرجاع' : 'Return'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleRenew(r.id)}
              className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
              title={lang === 'ar' ? 'تجديد' : 'Renew'}
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-400 font-mono-num">{r.returnDate || '—'}</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.library}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'فهرسة الكتب برموز QR، الإعارة والإرجاع السريع، تتبع المتأخرات، وتقارير المكتبة'
              : 'Book cataloging with QR/barcodes, circulation desk, overdue fee calculation, and library reports'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {[
              { id: 'catalog', label: lang === 'ar' ? 'الفهرس والكتب' : 'Catalog' },
              { id: 'circulation', label: lang === 'ar' ? 'الإعارة والإرجاع' : 'Borrow & Return' },
              { id: 'members', label: lang === 'ar' ? 'الأعضاء' : 'Members' },
              { id: 'reports', label: lang === 'ar' ? 'تقارير المكتبة' : 'Reports' },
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

          {hasPermission('library', 'canCreate') && (
            <button
              type="button"
              onClick={() => setBookModal(true)}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'فهرسة كتاب' : 'Catalog Book'}</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: Catalog */}
      {tab === 'catalog' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'ابحث بالعنوان، المؤلف، ISBN، الموضوع، الكلمات المفتاحية، موقع الرف...'
                    : 'Search title, author, ISBN, subject, keywords, shelf location...'
                }
                className="w-full ps-9 pe-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">{lang === 'ar' ? 'كل التصنيفات' : 'All Categories'}</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredBooks.map((bk) => (
              <div key={bk.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex">
                <div className="w-28 shrink-0 bg-slate-100 dark:bg-slate-800 relative">
                  {bk.coverUrl ? (
                    <img
                      src={bk.coverUrl}
                      alt={bk.titleAr}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <BookOpen className="w-8 h-8 text-slate-400" />
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      {bk.bookCode} · {bk.shelfLocation} · {bk.category}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 line-clamp-2">
                      {lang === 'ar' ? bk.titleAr : bk.titleEn}
                    </h3>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{bk.author}</div>
                    <div className="text-[11px] text-slate-400 font-mono-num mt-0.5">ISBN: {bk.isbn}</div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className={`font-mono-num font-bold ${bk.availableCopies > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                      {lang === 'ar' ? `المتاح: ${bk.availableCopies} / ${bk.totalCopies}` : `Available: ${bk.availableCopies} / ${bk.totalCopies}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => openQrModal(bk)}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Borrowing & Returns Desk */}
      {tab === 'circulation' && (
        <div className="space-y-6">
          {hasPermission('library', 'canCreate') && (
            <form
              onSubmit={handleBorrowSubmit}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs"
            >
              <div>
                <label className="block font-medium mb-1">
                  {lang === 'ar' ? 'مسح QR أو باركود النسخة' : 'Scan QR / Copy Barcode'}
                </label>
                <input
                  required
                  value={borrowForm.qrOrBarcode}
                  onChange={(e) => setBorrowForm({ ...borrowForm, qrOrBarcode: e.target.value })}
                  placeholder="LIB-1001-C02"
                  list="available-barcodes"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                />
                <datalist id="available-barcodes">
                  {books.flatMap((b) =>
                    (b.copies || [])
                      .filter((c: any) => c.status === 'available')
                      .map((c: any) => (
                        <option key={c.id} value={c.barcode}>
                          {b.titleAr}
                        </option>
                      ))
                  )}
                </datalist>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'العضو المستعير' : 'Library Member'}</label>
                <select
                  value={borrowForm.memberId}
                  onChange={(e) => setBorrowForm({ ...borrowForm, memberId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.memberCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'تاريخ الإرجاع المتوقع' : 'Due Date'}</label>
                <input
                  type="date"
                  value={borrowForm.dueDate}
                  onChange={(e) => setBorrowForm({ ...borrowForm, dueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'تسجيل إعارة فورية' : 'Issue Loan'}
              </button>
            </form>
          )}

          <DataTable
            data={borrowings}
            columns={borrowingCols}
            loading={loading}
            canExport={hasPermission('library', 'canExport')}
            exportFileName="library-borrowings"
            searchKeys={(r) => `${r.borrowCode} ${r.book?.titleAr || ''} ${r.member?.fullName || ''} ${r.copy?.barcode || ''}`}
          />
        </div>
      )}

      {/* TAB 3: Members */}
      {tab === 'members' && (
        <div className="space-y-4">
          {hasPermission('library', 'canCreate') && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMemberModal(true)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تسجيل عضو جديد' : 'Register Member'}</span>
              </button>
            </div>
          )}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم العضوية' : 'Member Code'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الاسم' : 'Full Name'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الفئة' : 'Type'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الصف / القسم' : 'Grade / Dept'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'ar' ? 'حد الإعارة' : 'Borrow Limit'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-mono-num font-bold">{m.memberCode}</td>
                    <td className="py-3 px-4 font-medium">{m.fullName}</td>
                    <td className="py-3 px-4">{m.memberType === 'student' ? (lang === 'ar' ? 'طالب' : 'Student') : (lang === 'ar' ? 'كادر' : 'Staff')}</td>
                    <td className="py-3 px-4">{m.departmentOrGrade}</td>
                    <td className="py-3 px-4 font-mono-num">{m.maxBorrowLimit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Reports */}
      {tab === 'reports' && reports && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: lang === 'ar' ? 'العناوين' : 'Titles', val: reports.totals.titles },
              { label: lang === 'ar' ? 'إجمالي النسخ' : 'Total Copies', val: reports.totals.totalCopies },
              { label: lang === 'ar' ? 'متاح' : 'Available', val: reports.totals.availableCopies },
              { label: lang === 'ar' ? 'معار' : 'Borrowed', val: reports.totals.borrowedCopies },
              { label: lang === 'ar' ? 'تالف / مفقود' : 'Damaged/Lost', val: reports.totals.damagedOrLostCopies },
              { label: lang === 'ar' ? 'الأعضاء' : 'Members', val: reports.totals.activeMembers },
            ].map((s) => (
              <div key={s.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-[11px] text-slate-500">{s.label}</div>
                <div className="text-xl font-bold font-mono-num mt-1">{s.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-bold mb-3">{lang === 'ar' ? 'الكتب الأكثر استعارة' : 'Most Borrowed Books'}</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {reports.mostBorrowedBooks.map((b: any) => (
                  <div key={b.id} className="py-2.5 flex justify-between">
                    <span>{lang === 'ar' ? b.titleAr : b.titleEn}</span>
                    <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400">{b.borrowCount}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-bold mb-3">{lang === 'ar' ? 'الأعضاء الأكثر نشاطاً' : 'Most Active Members'}</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {reports.mostActiveMembers.map((m: any) => (
                  <div key={m.id} className="py-2.5 flex justify-between">
                    <span>{m.fullName}</span>
                    <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400">{m.borrowCount}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QR Codes Modal */}
      {qrBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4 print-container">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">{lang === 'ar' ? qrBook.titleAr : qrBook.titleEn}</h3>
                <div className="text-xs text-slate-500 font-mono-num">{qrBook.bookCode} · {qrBook.shelfLocation}</div>
              </div>
              <button type="button" onClick={() => setQrBook(null)} className="no-print"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {(qrBook.copies || []).map((c: any) => (
                <div key={c.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-center space-y-2">
                  {qrSvgs[c.barcode] && <img src={qrSvgs[c.barcode]} alt={c.barcode} className="mx-auto w-28 h-28 bg-white p-1 rounded" />}
                  <div className="font-mono-num text-[11px] font-bold">{c.barcode}</div>
                  <div className="text-[10px] text-slate-500">{(t.statuses as any)[c.status] || c.status}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-end no-print">
              <button type="button" onClick={triggerPrint} className="px-4 py-2 text-xs rounded-lg bg-teal-700 text-white font-semibold flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'طباعة ملصقات QR' : 'Print QR Labels'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Catalog Book Modal */}
      {bookModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleAddBook} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-3 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{lang === 'ar' ? 'فهرسة كتاب مكتبي' : 'Catalog Library Book'}</h3>
              <button type="button" onClick={() => setBookModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder={lang === 'ar' ? 'عنوان الكتاب (عربي)' : 'Title (AR)'} value={bookForm.titleAr} onChange={(e) => setBookForm({ ...bookForm, titleAr: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input placeholder={lang === 'ar' ? 'عنوان الكتاب (إنجليزي)' : 'Title (EN)'} value={bookForm.titleEn} onChange={(e) => setBookForm({ ...bookForm, titleEn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder={lang === 'ar' ? 'المؤلف' : 'Author'} value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder="ISBN" value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              <input required placeholder={lang === 'ar' ? 'الناشر' : 'Publisher'} value={bookForm.publisher} onChange={(e) => setBookForm({ ...bookForm, publisher: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder={lang === 'ar' ? 'التصنيف' : 'Category'} value={bookForm.category} onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder={lang === 'ar' ? 'الموضوع' : 'Subject'} value={bookForm.subject} onChange={(e) => setBookForm({ ...bookForm, subject: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
              <input required placeholder={lang === 'ar' ? 'موقع الرف (A-12)' : 'Shelf Location'} value={bookForm.shelfLocation} onChange={(e) => setBookForm({ ...bookForm, shelfLocation: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              <div>
                <label className="block mb-1 text-slate-500">{lang === 'ar' ? 'عدد النسخ' : 'Copies'}</label>
                <input type="number" min={1} value={bookForm.totalCopies} onChange={(e) => setBookForm({ ...bookForm, totalCopies: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
              </div>
              <div>
                <label className="block mb-1 text-slate-500">{lang === 'ar' ? 'تصميم الغلاف' : 'Cover Style'}</label>
                <select value={bookForm.coverUrl} onChange={(e) => setBookForm({ ...bookForm, coverUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <option value="/src/assets/images/book_cover_science_1796155235497.jpg">{lang === 'ar' ? 'علمي (أزرق)' : 'Science'}</option>
                  <option value="/src/assets/images/book_cover_arabic_1796155234554.jpg">{lang === 'ar' ? 'أدبي (أخضر)' : 'Literature'}</option>
                  <option value="/src/assets/images/book_cover_history_1796155235102.jpg">{lang === 'ar' ? 'تاريخي (عنابي)' : 'History'}</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBookModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}

      {/* New Member Modal */}
      {memberModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleAddMember} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-3 text-xs">
            <h3 className="text-sm font-bold">{lang === 'ar' ? 'تسجيل عضو مكتبة' : 'Register Library Member'}</h3>
            <select value={memberForm.memberType} onChange={(e) => setMemberForm({ ...memberForm, memberType: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <option value="student">{lang === 'ar' ? 'طالب' : 'Student'}</option>
              <option value="staff">{lang === 'ar' ? 'معلم / موظف' : 'Staff'}</option>
            </select>
            <input required placeholder={lang === 'ar' ? 'الاسم الكامل' : 'Full Name'} value={memberForm.fullName} onChange={(e) => setMemberForm({ ...memberForm, fullName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input required placeholder={lang === 'ar' ? 'الصف / القسم' : 'Grade / Department'} value={memberForm.departmentOrGrade} onChange={(e) => setMemberForm({ ...memberForm, departmentOrGrade: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="number" min={1} max={10} value={memberForm.maxBorrowLimit} onChange={(e) => setMemberForm({ ...memberForm, maxBorrowLimit: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMemberModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
