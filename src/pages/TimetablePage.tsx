import React, { useEffect, useState } from 'react';
import { Plus, Printer, Trash2, AlertCircle, X, CheckCircle2, Clock } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { DataTable, ColumnDef } from '../components/DataTable.tsx';
import { triggerPrint } from '../utils/exportUtils.ts';

interface TimetableSlot {
  id: number;
  academicYearId: number;
  classId: number;
  subjectId: number;
  teacherId: number;
  classroomId: number;
  dayOfWeek: string;
  periodNumber: number;
  status: 'scheduled' | 'completed' | 'postponed';
  substituteTeacherId: number | null;
  curriculumTopic: string;
  notes: string;
  classRoom: { id: number; nameAr: string; nameEn: string } | null;
  subject: { id: number; nameAr: string; nameEn: string } | null;
  teacher: { id: number; fullNameAr: string; fullNameEn: string } | null;
  substituteTeacher: { id: number; fullNameAr: string; fullNameEn: string } | null;
  classroom: { id: number; nameAr: string; nameEn: string } | null;
}

const DAYS = [
  { key: 'Sun', ar: 'الأحد', en: 'Sunday' },
  { key: 'Mon', ar: 'الإثنين', en: 'Monday' },
  { key: 'Tue', ar: 'الثلاثاء', en: 'Tuesday' },
  { key: 'Wed', ar: 'الأربعاء', en: 'Wednesday' },
  { key: 'Thu', ar: 'الخميس', en: 'Thursday' },
];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];

export const TimetablePage: React.FC = () => {
  const { lang, t, apiFetch, selectedYearId, hasPermission, notify } = useApp();
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [filterClassId, setFilterClassId] = useState<string>('');
  const [filterTeacherId, setFilterTeacherId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const [draggedSlotId, setDraggedSlotId] = useState<number | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string[]>([]);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [form, setForm] = useState({
    classId: '',
    subjectId: '',
    teacherId: '',
    classroomId: '',
    dayOfWeek: 'Sun',
    periodNumber: 1,
    status: 'scheduled',
    substituteTeacherId: '',
    curriculumTopic: '',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedYearId) params.set('academicYearId', String(selectedYearId));
      if (filterClassId) params.set('classId', filterClassId);
      if (filterTeacherId) params.set('teacherId', filterTeacherId);

      const [meta, staffRes, timetableRes] = await Promise.all([
        apiFetch('/api/academic/meta'),
        apiFetch<any[]>('/api/staff'),
        apiFetch<TimetableSlot[]>(`/api/timetable?${params.toString()}`),
      ]);
      setClasses(meta.classes);
      setSubjects(meta.subjects);
      setClassrooms(meta.classrooms);
      setTeachers(staffRes.filter((s) => s.staffType === 'teacher'));
      setSlots(timetableRes);
      if (!filterClassId && !filterTeacherId && meta.classes.length > 0 && viewMode === 'grid') {
        setFilterClassId(String(meta.classes[1]?.id || meta.classes[0]?.id));
      }
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedYearId, filterClassId, filterTeacherId]);

  const openNewSlotModal = (day = 'Sun', period = 1) => {
    setEditingSlot(null);
    setConflictBanner([]);
    setForm({
      classId: filterClassId || String(classes[0]?.id || ''),
      subjectId: String(subjects[0]?.id || ''),
      teacherId: filterTeacherId || String(teachers[0]?.id || ''),
      classroomId: String(classrooms[0]?.id || ''),
      dayOfWeek: day,
      periodNumber: period,
      status: 'scheduled',
      substituteTeacherId: '',
      curriculumTopic: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditSlotModal = (slot: TimetableSlot) => {
    setEditingSlot(slot);
    setConflictBanner([]);
    setForm({
      classId: String(slot.classId),
      subjectId: String(slot.subjectId),
      teacherId: String(slot.teacherId),
      classroomId: String(slot.classroomId),
      dayOfWeek: slot.dayOfWeek,
      periodNumber: slot.periodNumber,
      status: slot.status,
      substituteTeacherId: slot.substituteTeacherId ? String(slot.substituteTeacherId) : '',
      curriculumTopic: slot.curriculumTopic || '',
      notes: slot.notes || '',
    });
    setModalOpen(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setConflictBanner([]);
    try {
      const payload = {
        academicYearId: selectedYearId,
        classId: Number(form.classId),
        subjectId: Number(form.subjectId),
        teacherId: Number(form.teacherId),
        classroomId: Number(form.classroomId),
        dayOfWeek: form.dayOfWeek,
        periodNumber: Number(form.periodNumber),
        status: form.status,
        substituteTeacherId: form.substituteTeacherId ? Number(form.substituteTeacherId) : null,
        curriculumTopic: form.curriculumTopic,
        notes: form.notes,
      };
      if (editingSlot) {
        await apiFetch(`/api/timetable/${editingSlot.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        notify(lang === 'ar' ? 'تم تحديث الحصة بنجاح' : 'Lesson updated', 'success');
      } else {
        await apiFetch('/api/timetable', { method: 'POST', body: JSON.stringify(payload) });
        notify(lang === 'ar' ? 'تمت إضافة الحصة للجدول' : 'Lesson scheduled', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      // Conflict or validation
      notify(err.message, 'error');
      setConflictBanner([err.message]);
    }
  };

  const handleDropOnCell = async (day: string, period: number) => {
    if (!draggedSlotId || !hasPermission('timetable', 'canUpdate')) return;
    setConflictBanner([]);
    try {
      await apiFetch(`/api/timetable/${draggedSlotId}`, {
        method: 'PUT',
        body: JSON.stringify({ dayOfWeek: day, periodNumber: period }),
      });
      notify(lang === 'ar' ? 'تم نقل الحصة بنجاح' : 'Lesson moved', 'success');
      await loadData();
    } catch (err: any) {
      notify(err.message, 'error');
      setConflictBanner([err.message]);
    } finally {
      setDraggedSlotId(null);
    }
  };

  const handleDeleteSlot = async (id: number) => {
    try {
      await apiFetch(`/api/timetable/${id}`, { method: 'DELETE' });
      notify(lang === 'ar' ? 'تم حذف الحصة' : 'Lesson removed', 'info');
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const completedCount = slots.filter((s) => s.status === 'completed').length;
  const curriculumRate = slots.length > 0 ? Math.round((completedCount / slots.length) * 100) : 0;

  const tableColumns: ColumnDef<TimetableSlot>[] = [
    {
      key: 'day',
      header: lang === 'ar' ? 'اليوم والحصة' : 'Day & Period',
      sortable: true,
      sortValue: (s) => `${s.dayOfWeek}-${s.periodNumber}`,
      exportValue: (s) => `${s.dayOfWeek} P${s.periodNumber}`,
      render: (s) => {
        const d = DAYS.find((x) => x.key === s.dayOfWeek);
        return (
          <span className="font-mono-num text-xs">
            {lang === 'ar' ? d?.ar : d?.en} · #{s.periodNumber}
          </span>
        );
      },
    },
    {
      key: 'classRoom',
      header: lang === 'ar' ? 'الفصل' : 'Class',
      exportValue: (s) => (lang === 'ar' ? s.classRoom?.nameAr || '' : s.classRoom?.nameEn || ''),
      render: (s) => <span>{lang === 'ar' ? s.classRoom?.nameAr : s.classRoom?.nameEn}</span>,
    },
    {
      key: 'subject',
      header: lang === 'ar' ? 'المادة' : 'Subject',
      exportValue: (s) => (lang === 'ar' ? s.subject?.nameAr || '' : s.subject?.nameEn || ''),
      render: (s) => <span className="font-semibold">{lang === 'ar' ? s.subject?.nameAr : s.subject?.nameEn}</span>,
    },
    {
      key: 'teacher',
      header: lang === 'ar' ? 'المعلم' : 'Teacher',
      exportValue: (s) => (lang === 'ar' ? s.teacher?.fullNameAr || '' : s.teacher?.fullNameEn || ''),
      render: (s) => (
        <div>
          <div>{lang === 'ar' ? s.teacher?.fullNameAr : s.teacher?.fullNameEn}</div>
          {s.substituteTeacher && (
            <div className="text-[11px] text-amber-600 dark:text-amber-400">
              {lang === 'ar' ? 'بديل:' : 'Sub:'} {lang === 'ar' ? s.substituteTeacher.fullNameAr : s.substituteTeacher.fullNameEn}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'classroom',
      header: lang === 'ar' ? 'القاعة' : 'Classroom',
      exportValue: (s) => (lang === 'ar' ? s.classroom?.nameAr || '' : s.classroom?.nameEn || ''),
      render: (s) => <span>{lang === 'ar' ? s.classroom?.nameAr : s.classroom?.nameEn}</span>,
    },
    {
      key: 'curriculumTopic',
      header: lang === 'ar' ? 'موضوع الدرس' : 'Curriculum Topic',
      exportValue: (s) => s.curriculumTopic,
      render: (s) => <span className="text-xs text-slate-600 dark:text-slate-400">{s.curriculumTopic || '—'}</span>,
    },
    {
      key: 'status',
      header: t.common.status,
      exportValue: (s) => (t.statuses as any)[s.status],
      render: (s) => (
        <span
          className={`text-xs font-semibold ${
            s.status === 'completed'
              ? 'text-emerald-700 dark:text-emerald-400'
              : s.status === 'postponed'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {(t.statuses as any)[s.status]}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.timetable}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? `سحب وإفلات الحصص، كشف التعارضات التلقائي، ومتابعة تنفيذ المناهج (${curriculumRate}% منفذة)`
              : `Drag-and-drop lesson scheduling, automatic conflict detection, and curriculum delivery (${curriculumRate}% completed)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === 'grid' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              {lang === 'ar' ? 'الجدول الأسبوعي' : 'Visual Grid'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === 'table' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              {lang === 'ar' ? 'عرض جدولي' : 'Table View'}
            </button>
          </div>

          {hasPermission('timetable', 'canCreate') && (
            <button
              type="button"
              onClick={() => openNewSlotModal()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة حصة' : 'Schedule Lesson'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={triggerPrint}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t.common.printPdf}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-4 no-print">
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">{lang === 'ar' ? 'تصفية حسب الفصل' : 'Filter by Class'}</label>
          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            <option value="">{t.common.all}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'ar' ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">{lang === 'ar' ? 'تصفية حسب المعلم' : 'Filter by Teacher'}</label>
          <select
            value={filterTeacherId}
            onChange={(e) => setFilterTeacherId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            <option value="">{t.common.all}</option>
            {teachers.map((tc) => (
              <option key={tc.id} value={tc.id}>
                {lang === 'ar' ? tc.fullNameAr : tc.fullNameEn}
              </option>
            ))}
          </select>
        </div>
        <div className="ms-auto text-xs text-slate-500">
          {lang === 'ar'
            ? 'تلميح: اسحب أي حصة وأفلتها في خانة أخرى للتحقق التلقائي من التعارضات.'
            : 'Tip: Drag and drop any lesson card to reschedule with automatic conflict checks.'}
        </div>
      </div>

      {conflictBanner.length > 0 && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-4 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{conflictBanner.join(' · ')}</span>
        </div>
      )}

      {viewMode === 'grid' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto print-container">
          <table className="w-full min-w-[820px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-3 text-start font-semibold text-slate-500 w-24">
                  {lang === 'ar' ? 'الحصة / اليوم' : 'Period / Day'}
                </th>
                {DAYS.map((d) => (
                  <th key={d.key} className="py-3 px-3 text-center font-bold text-slate-700 dark:text-slate-200 border-s border-slate-200 dark:border-slate-800">
                    {lang === 'ar' ? d.ar : d.en}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {PERIODS.map((p) => (
                <tr key={p}>
                  <td className="py-4 px-3 font-mono-num font-bold text-slate-600 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/30">
                    {lang === 'ar' ? `الحصة ${p}` : `Period ${p}`}
                  </td>
                  {DAYS.map((d) => {
                    const cellSlots = slots.filter((s) => s.dayOfWeek === d.key && s.periodNumber === p);
                    return (
                      <td
                        key={d.key}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropOnCell(d.key, p)}
                        className="p-2 border-s border-slate-200 dark:border-slate-800 align-top min-h-[84px] hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        {cellSlots.length === 0 ? (
                          hasPermission('timetable', 'canCreate') ? (
                            <button
                              type="button"
                              onClick={() => openNewSlotModal(d.key, p)}
                              className="w-full h-16 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 hover:border-teal-600 hover:text-teal-700 flex items-center justify-center opacity-50 hover:opacity-100 transition-opacity no-print cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          ) : (
                            <div className="h-16" />
                          )
                        ) : (
                          <div className="space-y-1.5">
                            {cellSlots.map((sl) => (
                              <div
                                key={sl.id}
                                draggable={hasPermission('timetable', 'canUpdate')}
                                onDragStart={() => setDraggedSlotId(sl.id)}
                                onClick={() => openEditSlotModal(sl)}
                                className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                                  sl.status === 'completed'
                                    ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
                                    : sl.status === 'postponed'
                                    ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900'
                                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                    {lang === 'ar' ? sl.subject?.nameAr : sl.subject?.nameEn}
                                  </span>
                                  {sl.status === 'completed' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  ) : sl.status === 'postponed' ? (
                                    <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  ) : null}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                                  {lang === 'ar' ? sl.teacher?.fullNameAr : sl.teacher?.fullNameEn}
                                </div>
                                <div className="text-[10px] text-slate-500 mt-0.5 flex items-center justify-between">
                                  <span>{lang === 'ar' ? sl.classroom?.nameAr : sl.classroom?.nameEn}</span>
                                  <span>{lang === 'ar' ? sl.classRoom?.nameAr : sl.classRoom?.nameEn}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <DataTable
          data={slots}
          columns={tableColumns}
          loading={loading}
          canExport={hasPermission('timetable', 'canExport')}
          exportFileName="academic-timetable"
          searchKeys={(s) =>
            `${s.subject?.nameAr || ''} ${s.teacher?.fullNameAr || ''} ${s.classroom?.nameAr || ''} ${s.curriculumTopic}`
          }
        />
      )}

      {/* Create / Edit Lesson Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSlot}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingSlot ? (lang === 'ar' ? 'تعديل الحصة الدراسية' : 'Edit Lesson Slot') : lang === 'ar' ? 'جدولة حصة جديدة' : 'Schedule New Lesson'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الفصل' : 'Class'}</label>
                <select
                  value={form.classId}
                  onChange={(e) => setForm({ ...form, classId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'المادة' : 'Subject'}</label>
                <select
                  value={form.subjectId}
                  onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {lang === 'ar' ? s.nameAr : s.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'المعلم الأساسي' : 'Teacher'}</label>
                <select
                  value={form.teacherId}
                  onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {teachers.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {lang === 'ar' ? tc.fullNameAr : tc.fullNameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'القاعة' : 'Classroom'}</label>
                <select
                  value={form.classroomId}
                  onChange={(e) => setForm({ ...form, classroomId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {classrooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {lang === 'ar' ? r.nameAr : r.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'اليوم' : 'Day'}</label>
                <select
                  value={form.dayOfWeek}
                  onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {DAYS.map((d) => (
                    <option key={d.key} value={d.key}>
                      {lang === 'ar' ? d.ar : d.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'رقم الحصة' : 'Period'}</label>
                <select
                  value={form.periodNumber}
                  onChange={(e) => setForm({ ...form, periodNumber: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                >
                  {PERIODS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{t.common.status}</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="scheduled">{t.statuses.scheduled}</option>
                  <option value="completed">{t.statuses.completed}</option>
                  <option value="postponed">{t.statuses.postponed}</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'معلم بديل (اختياري)' : 'Substitute Teacher'}</label>
                <select
                  value={form.substituteTeacherId}
                  onChange={(e) => setForm({ ...form, substituteTeacherId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="">--</option>
                  {teachers.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {lang === 'ar' ? tc.fullNameAr : tc.fullNameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-medium mb-1">{lang === 'ar' ? 'موضوع المنهج المنفذ' : 'Curriculum Topic'}</label>
              <input
                type="text"
                value={form.curriculumTopic}
                onChange={(e) => setForm({ ...form, curriculumTopic: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {editingSlot && hasPermission('timetable', 'canDelete') ? (
                <button
                  type="button"
                  onClick={() => handleDeleteSlot(editingSlot.id)}
                  className="px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.common.delete}</span>
                </button>
              ) : (
                <div />
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                  {t.common.cancel}
                </button>
                {(hasPermission('timetable', 'canCreate') || hasPermission('timetable', 'canUpdate')) && (
                  <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white">
                    {t.common.save}
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
