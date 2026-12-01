import React, { useEffect, useState } from 'react';
import { Plus, Upload, Edit3, Trash2, X, User } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { DataTable, ColumnDef } from '../components/DataTable.tsx';
import { parseSpreadsheetFile } from '../utils/exportUtils.ts';

export const PeoplePage: React.FC = () => {
  const { lang, t, apiFetch, selectedYearId, hasPermission, notify } = useApp();
  const [tab, setTab] = useState<'students' | 'staff'>('students');
  const [students, setStudents] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterGrade, setFilterGrade] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterStaffType, setFilterStaffType] = useState('');

  // Student Modal
  const [stuModal, setStuModal] = useState(false);
  const [editingStu, setEditingStu] = useState<any | null>(null);
  const [stuForm, setStuForm] = useState({
    studentCode: '',
    fullNameAr: '',
    fullNameEn: '',
    dateOfBirth: '2010-01-01',
    gender: 'male',
    gradeId: '',
    classId: '',
    parentName: '',
    parentRelation: 'الأب',
    parentPhone: '',
    parentEmail: '',
    enrollmentStatus: 'enrolled',
    notes: '',
  });

  // Staff Modal
  const [staffModal, setStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const [staffForm, setStaffForm] = useState({
    employeeCode: '',
    fullNameAr: '',
    fullNameEn: '',
    staffType: 'teacher',
    jobTitleAr: '',
    jobTitleEn: '',
    department: '',
    subjectsTaught: '',
    responsibilities: '',
    phone: '',
    email: '',
    employmentStatus: 'active',
  });

  // Import Students Modal
  const [importModal, setImportModal] = useState(false);
  const [importData, setImportData] = useState<{ headers: string[]; rows: Record<string, string>[] } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [meta, stus, stf] = await Promise.all([
        apiFetch('/api/academic/meta'),
        apiFetch<any[]>('/api/students'),
        apiFetch<any[]>('/api/staff'),
      ]);
      setGrades(meta.grades);
      setClasses(meta.classes);
      setStudents(stus);
      setStaff(stf);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredStudents = students.filter((s) => {
    if (filterGrade && s.gradeId !== Number(filterGrade)) return false;
    if (filterClass && s.classId !== Number(filterClass)) return false;
    return true;
  });

  const filteredStaff = staff.filter((st) => {
    if (filterStaffType && st.staffType !== filterStaffType) return false;
    return true;
  });

  const openNewStudent = () => {
    setEditingStu(null);
    setStuForm({
      studentCode: '',
      fullNameAr: '',
      fullNameEn: '',
      dateOfBirth: '2010-01-01',
      gender: 'male',
      gradeId: String(grades[0]?.id || ''),
      classId: String(classes[0]?.id || ''),
      parentName: '',
      parentRelation: 'الأب',
      parentPhone: '',
      parentEmail: '',
      enrollmentStatus: 'enrolled',
      notes: '',
    });
    setStuModal(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...stuForm, academicYearId: selectedYearId };
      if (editingStu) {
        await apiFetch(`/api/students/${editingStu.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/api/students', { method: 'POST', body: JSON.stringify(payload) });
      }
      notify(lang === 'ar' ? 'تم حفظ بيانات الطالب' : 'Student saved', 'success');
      setStuModal(false);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteStudent = async (id: number) => {
    try {
      await apiFetch(`/api/students/${id}`, { method: 'DELETE' });
      notify(lang === 'ar' ? 'تم حذف سجل الطالب' : 'Student deleted', 'info');
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...staffForm,
        subjectsTaught: staffForm.subjectsTaught
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
      };
      if (editingStaff) {
        await apiFetch(`/api/staff/${editingStaff.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/api/staff', { method: 'POST', body: JSON.stringify(payload) });
      }
      notify(lang === 'ar' ? 'تم حفظ بيانات الموظف' : 'Staff member saved', 'success');
      setStaffModal(false);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteStaff = async (id: number) => {
    try {
      await apiFetch(`/api/staff/${id}`, { method: 'DELETE' });
      notify(lang === 'ar' ? 'تم حذف سجل الموظف' : 'Staff deleted', 'info');
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleImportStudentsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await parseSpreadsheetFile(file);
    setImportData(parsed);
  };

  const executeStudentImport = async () => {
    if (!importData || !selectedYearId) return;
    try {
      const rows = importData.rows.map((r) => ({
        studentCode: r.studentCode || r['الرقم الطلابي'] || '',
        fullNameAr: r.fullNameAr || r['الاسم'] || r.name || Object.values(r)[0] || '',
        fullNameEn: r.fullNameEn || r.name || '',
        parentName: r.parentName || r['ولي الأمر'] || 'ولي الأمر',
        parentPhone: r.parentPhone || r['الجوال'] || '+966500000000',
      }));
      const res = await apiFetch<{ insertedCount: number; skippedCount: number }>('/api/students/import', {
        method: 'POST',
        body: JSON.stringify({
          rows,
          academicYearId: selectedYearId,
          defaultGradeId: grades[0]?.id,
          defaultClassId: classes[0]?.id,
        }),
      });
      notify(
        lang === 'ar' ? `تم استيراد ${res.insertedCount} طالب بنجاح` : `Imported ${res.insertedCount} students`,
        'success'
      );
      setImportModal(false);
      setImportData(null);
      await loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const studentCols: ColumnDef<any>[] = [
    {
      key: 'studentCode',
      header: lang === 'ar' ? 'الرقم الطلابي' : 'Student ID',
      sortable: true,
      sortValue: (s) => s.studentCode,
      exportValue: (s) => s.studentCode,
      render: (s) => <span className="font-mono-num text-xs font-semibold">{s.studentCode}</span>,
    },
    {
      key: 'fullNameAr',
      header: lang === 'ar' ? 'الاسم الكامل' : 'Full Name',
      sortable: true,
      sortValue: (s) => (lang === 'ar' ? s.fullNameAr : s.fullNameEn),
      exportValue: (s) => (lang === 'ar' ? s.fullNameAr : s.fullNameEn),
      render: (s) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
            <User className="w-4 h-4 text-slate-500" />
          </div>
          <div>
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {lang === 'ar' ? s.fullNameAr : s.fullNameEn}
            </div>
            <div className="text-[11px] text-slate-500 font-mono-num">{s.dateOfBirth}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'class',
      header: lang === 'ar' ? 'الصف والفصل' : 'Grade & Class',
      exportValue: (s) => `${s.grade?.nameAr || ''} - ${s.classRoom?.nameAr || ''}`,
      render: (s) => (
        <span className="text-xs">
          {lang === 'ar' ? s.grade?.nameAr : s.grade?.nameEn} · {lang === 'ar' ? s.classRoom?.nameAr : s.classRoom?.nameEn}
        </span>
      ),
    },
    {
      key: 'parent',
      header: lang === 'ar' ? 'ولي الأمر والتواصل' : 'Guardian & Contact',
      exportValue: (s) => `${s.parentName} (${s.parentPhone})`,
      render: (s) => (
        <div className="text-xs">
          <div>{s.parentName}</div>
          <div className="font-mono-num text-slate-500">{s.parentPhone}</div>
        </div>
      ),
    },
    {
      key: 'enrollmentStatus',
      header: t.common.status,
      exportValue: (s) => (t.statuses as any)[s.enrollmentStatus],
      render: (s) => (
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          {(t.statuses as any)[s.enrollmentStatus] || s.enrollmentStatus}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t.common.actions,
      align: 'end',
      render: (s) => (
        <div className="inline-flex items-center gap-1">
          {hasPermission('students', 'canUpdate') && (
            <button
              type="button"
              onClick={() => {
                setEditingStu(s);
                setStuForm({
                  studentCode: s.studentCode,
                  fullNameAr: s.fullNameAr,
                  fullNameEn: s.fullNameEn,
                  dateOfBirth: s.dateOfBirth,
                  gender: s.gender,
                  gradeId: String(s.gradeId),
                  classId: String(s.classId),
                  parentName: s.parentName,
                  parentRelation: s.parentRelation,
                  parentPhone: s.parentPhone,
                  parentEmail: s.parentEmail || '',
                  enrollmentStatus: s.enrollmentStatus,
                  notes: s.notes || '',
                });
                setStuModal(true);
              }}
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          {hasPermission('students', 'canDelete') && (
            <button
              type="button"
              onClick={() => handleDeleteStudent(s.id)}
              className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const staffCols: ColumnDef<any>[] = [
    {
      key: 'employeeCode',
      header: lang === 'ar' ? 'الرقم الوظيفي' : 'Employee ID',
      sortable: true,
      sortValue: (s) => s.employeeCode,
      exportValue: (s) => s.employeeCode,
      render: (s) => <span className="font-mono-num text-xs font-semibold">{s.employeeCode}</span>,
    },
    {
      key: 'fullNameAr',
      header: lang === 'ar' ? 'الاسم والمسمى' : 'Name & Title',
      sortable: true,
      sortValue: (s) => (lang === 'ar' ? s.fullNameAr : s.fullNameEn),
      exportValue: (s) => (lang === 'ar' ? s.fullNameAr : s.fullNameEn),
      render: (s) => (
        <div>
          <div className="font-medium">{lang === 'ar' ? s.fullNameAr : s.fullNameEn}</div>
          <div className="text-[11px] text-slate-500">{lang === 'ar' ? s.jobTitleAr : s.jobTitleEn}</div>
        </div>
      ),
    },
    {
      key: 'department',
      header: lang === 'ar' ? 'القسم والمواد' : 'Department & Subjects',
      exportValue: (s) => `${s.department} ${(s.subjectsTaught || []).join(', ')}`,
      render: (s) => (
        <div className="text-xs">
          <div>{s.department}</div>
          {s.subjectsTaught?.length > 0 && (
            <div className="text-slate-500 mt-0.5">{s.subjectsTaught.join(' · ')}</div>
          )}
        </div>
      ),
    },
    {
      key: 'contact',
      header: lang === 'ar' ? 'التواصل' : 'Contact',
      exportValue: (s) => `${s.phone} ${s.email}`,
      render: (s) => (
        <div className="text-xs font-mono-num">
          <div>{s.phone}</div>
          <div className="text-slate-500">{s.email}</div>
        </div>
      ),
    },
    {
      key: 'employmentStatus',
      header: t.common.status,
      exportValue: (s) => (t.statuses as any)[s.employmentStatus],
      render: (s) => (
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          {(t.statuses as any)[s.employmentStatus] || s.employmentStatus}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t.common.actions,
      align: 'end',
      render: (s) => (
        <div className="inline-flex items-center gap-1">
          {hasPermission('staff', 'canUpdate') && (
            <button
              type="button"
              onClick={() => {
                setEditingStaff(s);
                setStaffForm({
                  employeeCode: s.employeeCode,
                  fullNameAr: s.fullNameAr,
                  fullNameEn: s.fullNameEn,
                  staffType: s.staffType,
                  jobTitleAr: s.jobTitleAr,
                  jobTitleEn: s.jobTitleEn,
                  department: s.department,
                  subjectsTaught: (s.subjectsTaught || []).join(', '),
                  responsibilities: s.responsibilities || '',
                  phone: s.phone || '',
                  email: s.email || '',
                  employmentStatus: s.employmentStatus,
                });
                setStaffModal(true);
              }}
              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          {hasPermission('staff', 'canDelete') && (
            <button
              type="button"
              onClick={() => handleDeleteStaff(s.id)}
              className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.students}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'إدارة سجلات الطلبة وأولياء الأمور والكادر التعليمي والإداري'
              : 'Centralized student, guardian, teacher, and administrative staff directory'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('students')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                tab === 'students' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              {lang === 'ar' ? `الطلبة (${students.length})` : `Students (${students.length})`}
            </button>
            {hasPermission('staff', 'canRead') && (
              <button
                type="button"
                onClick={() => setTab('staff')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  tab === 'staff' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
                }`}
              >
                {lang === 'ar' ? `المعلمون والموظفون (${staff.length})` : `Teachers & Staff (${staff.length})`}
              </button>
            )}
          </div>

          {tab === 'students' && hasPermission('students', 'canCreate') && (
            <>
              <button
                type="button"
                onClick={() => setImportModal(true)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t.common.importExcel}</span>
              </button>
              <button
                type="button"
                onClick={openNewStudent}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تسجيل طالب' : 'Add Student'}</span>
              </button>
            </>
          )}

          {tab === 'staff' && hasPermission('staff', 'canCreate') && (
            <button
              type="button"
              onClick={() => {
                setEditingStaff(null);
                setStaffForm({
                  employeeCode: '',
                  fullNameAr: '',
                  fullNameEn: '',
                  staffType: 'teacher',
                  jobTitleAr: '',
                  jobTitleEn: '',
                  department: '',
                  subjectsTaught: '',
                  responsibilities: '',
                  phone: '',
                  email: '',
                  employmentStatus: 'active',
                });
                setStaffModal(true);
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة معلم / موظف' : 'Add Staff Member'}</span>
            </button>
          )}
        </div>
      </div>

      {tab === 'students' ? (
        <DataTable
          data={filteredStudents}
          columns={studentCols}
          loading={loading}
          canExport={hasPermission('students', 'canExport')}
          exportFileName="students-directory"
          searchKeys={(s) => `${s.fullNameAr} ${s.fullNameEn} ${s.studentCode} ${s.parentName} ${s.parentPhone}`}
          extraControls={
            <div className="flex items-center gap-2">
              <select
                value={filterGrade}
                onChange={(e) => setFilterGrade(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="">{lang === 'ar' ? 'كل الصفوف' : 'All Grades'}</option>
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {lang === 'ar' ? g.nameAr : g.nameEn}
                  </option>
                ))}
              </select>
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="">{lang === 'ar' ? 'كل الفصول' : 'All Classes'}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
          }
        />
      ) : (
        <DataTable
          data={filteredStaff}
          columns={staffCols}
          loading={loading}
          canExport={hasPermission('staff', 'canExport')}
          exportFileName="staff-directory"
          searchKeys={(s) => `${s.fullNameAr} ${s.fullNameEn} ${s.employeeCode} ${s.department} ${s.jobTitleAr}`}
          extraControls={
            <select
              value={filterStaffType}
              onChange={(e) => setFilterStaffType(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">{t.common.all}</option>
              <option value="teacher">{lang === 'ar' ? 'المعلمون' : 'Teachers'}</option>
              <option value="admin">{lang === 'ar' ? 'الإداريون' : 'Administrative Staff'}</option>
            </select>
          }
        />
      )}

      {/* Student Form Modal */}
      {stuModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStudent}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingStu ? t.common.edit : lang === 'ar' ? 'تسجيل طالب جديد' : 'Register Student'}</h3>
              <button type="button" onClick={() => setStuModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الاسم بالعربية' : 'Arabic Name'}</label>
                <input
                  required
                  value={stuForm.fullNameAr}
                  onChange={(e) => setStuForm({ ...stuForm, fullNameAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Name'}</label>
                <input
                  value={stuForm.fullNameEn}
                  onChange={(e) => setStuForm({ ...stuForm, fullNameEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الصف' : 'Grade'}</label>
                <select
                  value={stuForm.gradeId}
                  onChange={(e) => setStuForm({ ...stuForm, gradeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {lang === 'ar' ? g.nameAr : g.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الفصل' : 'Class'}</label>
                <select
                  value={stuForm.classId}
                  onChange={(e) => setStuForm({ ...stuForm, classId: e.target.value })}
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
                <label className="block font-medium mb-1">{lang === 'ar' ? 'تاريخ الميلاد' : 'Date of Birth'}</label>
                <input
                  type="date"
                  value={stuForm.dateOfBirth}
                  onChange={(e) => setStuForm({ ...stuForm, dateOfBirth: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم ولي الأمر' : 'Parent / Guardian'}</label>
                <input
                  required
                  value={stuForm.parentName}
                  onChange={(e) => setStuForm({ ...stuForm, parentName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'هاتف ولي الأمر' : 'Parent Phone'}</label>
                <input
                  required
                  value={stuForm.parentPhone}
                  onChange={(e) => setStuForm({ ...stuForm, parentPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{t.common.status}</label>
                <select
                  value={stuForm.enrollmentStatus}
                  onChange={(e) => setStuForm({ ...stuForm, enrollmentStatus: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="enrolled">{t.statuses.enrolled}</option>
                  <option value="transferred">{t.statuses.transferred}</option>
                  <option value="graduated">{t.statuses.graduated}</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStuModal(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                {t.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white">
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Staff Form Modal */}
      {staffModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStaff}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingStaff ? t.common.edit : lang === 'ar' ? 'إضافة موظف / معلم' : 'Add Teacher / Staff'}</h3>
              <button type="button" onClick={() => setStaffModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الاسم بالعربية' : 'Arabic Name'}</label>
                <input
                  required
                  value={staffForm.fullNameAr}
                  onChange={(e) => setStaffForm({ ...staffForm, fullNameAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Name'}</label>
                <input
                  value={staffForm.fullNameEn}
                  onChange={(e) => setStaffForm({ ...staffForm, fullNameEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'التصنيف' : 'Type'}</label>
                <select
                  value={staffForm.staffType}
                  onChange={(e) => setStaffForm({ ...staffForm, staffType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="teacher">{lang === 'ar' ? 'معلم' : 'Teacher'}</option>
                  <option value="admin">{lang === 'ar' ? 'إداري' : 'Administrative'}</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'المسمى الوظيفي' : 'Job Title'}</label>
                <input
                  required
                  value={staffForm.jobTitleAr}
                  onChange={(e) => setStaffForm({ ...staffForm, jobTitleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'القسم' : 'Department'}</label>
                <input
                  required
                  value={staffForm.department}
                  onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'المواد المسندة (مفصولة بفاصلة)' : 'Subjects Taught'}</label>
                <input
                  value={staffForm.subjectsTaught}
                  onChange={(e) => setStaffForm({ ...staffForm, subjectsTaught: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الهاتف' : 'Phone'}</label>
                <input
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</label>
                <input
                  type="email"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStaffModal(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                {t.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white">
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Students Modal */}
      {importModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{lang === 'ar' ? 'استيراد الطلبة من ملف Excel' : 'Import Students from Excel'}</h3>
              <button type="button" onClick={() => setImportModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportStudentsFile} className="text-xs w-full" />
            {importData && (
              <div className="text-xs text-slate-600 dark:text-slate-300 font-mono-num">
                {lang === 'ar' ? `عدد السجلات المكتشفة: ${importData.rows.length}` : `Detected rows: ${importData.rows.length}`}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setImportModal(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={!importData}
                onClick={executeStudentImport}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white disabled:opacity-40"
              >
                {lang === 'ar' ? 'استيراد' : 'Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
