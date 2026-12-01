import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  roles,
  permissions,
  academicYears,
  grades,
  subjects,
  classrooms,
  staffMembers,
  classes,
  students,
  attendanceRecords,
  attendanceAuditTrail,
  timetables,
  strategicPlans,
  strategicGoals,
  strategicObjectives,
  strategicActivities,
  administrativeRequests,
  requestHistory,
  textbooks,
  textbookDistributions,
  libraryBooks,
  bookCopies,
  libraryMembers,
  borrowingRecords,
  notifications,
  systemSettings,
  users,
} from './schema.ts';

export const MODULES = [
  'dashboard',
  'students',
  'staff',
  'attendance',
  'timetable',
  'strategic_plan',
  'requests',
  'textbooks',
  'library',
  'reports',
  'users',
  'settings',
] as const;

type PermTuple = [boolean, boolean, boolean, boolean, boolean, boolean]; // create, read, update, delete, approve, export

const ROLE_DEFINITIONS: Array<{
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  perms: Record<(typeof MODULES)[number], PermTuple>;
}> = [
  {
    code: 'super_admin',
    nameAr: 'مدير النظام العام',
    nameEn: 'Super Administrator',
    descriptionAr: 'صلاحيات كاملة لإدارة النظام والمستخدمين والإعدادات',
    descriptionEn: 'Full system access, user/permission management, and configuration',
    perms: {
      dashboard: [true, true, true, true, true, true],
      students: [true, true, true, true, true, true],
      staff: [true, true, true, true, true, true],
      attendance: [true, true, true, true, true, true],
      timetable: [true, true, true, true, true, true],
      strategic_plan: [true, true, true, true, true, true],
      requests: [true, true, true, true, true, true],
      textbooks: [true, true, true, true, true, true],
      library: [true, true, true, true, true, true],
      reports: [true, true, true, true, true, true],
      users: [true, true, true, true, true, true],
      settings: [true, true, true, true, true, true],
    },
  },
  {
    code: 'principal',
    nameAr: 'مدير المدرسة',
    nameEn: 'School Principal',
    descriptionAr: 'الاطلاع على كافة التقارير ومتابعة الخطة الاستراتيجية والاعتمادات',
    descriptionEn: 'All school reports, strategic monitoring, and administrative approvals',
    perms: {
      dashboard: [false, true, false, false, false, true],
      students: [false, true, false, false, false, true],
      staff: [false, true, false, false, false, true],
      attendance: [false, true, false, false, true, true],
      timetable: [false, true, false, false, true, true],
      strategic_plan: [true, true, true, false, true, true],
      requests: [true, true, true, false, true, true],
      textbooks: [false, true, false, false, true, true],
      library: [false, true, false, false, false, true],
      reports: [false, true, false, false, false, true],
      users: [false, true, false, false, false, false],
      settings: [false, true, true, false, false, false],
    },
  },
  {
    code: 'vice_principal',
    nameAr: 'وكيل المدرسة',
    nameEn: 'Vice Principal',
    descriptionAr: 'الإشراف على الحضور والغياب وإدارة الجدول المدرسي والمتابعة الإدارية',
    descriptionEn: 'Attendance supervision, timetable management, and admin follow-up',
    perms: {
      dashboard: [false, true, false, false, false, true],
      students: [true, true, true, false, false, true],
      staff: [false, true, true, false, false, true],
      attendance: [true, true, true, true, true, true],
      timetable: [true, true, true, true, true, true],
      strategic_plan: [false, true, true, false, false, true],
      requests: [true, true, true, false, true, true],
      textbooks: [false, true, true, false, false, true],
      library: [false, true, false, false, false, true],
      reports: [false, true, false, false, false, true],
      users: [false, false, false, false, false, false],
      settings: [false, true, false, false, false, false],
    },
  },
  {
    code: 'teacher',
    nameAr: 'معلم',
    nameEn: 'Teacher',
    descriptionAr: 'عرض الفصول المسندة وتسجيل الحضور والاطلاع على الجدول وتقديم الطلبات',
    descriptionEn: 'View assigned classes, record attendance, view timetable, submit requests',
    perms: {
      dashboard: [false, true, false, false, false, false],
      students: [false, true, false, false, false, false],
      staff: [false, false, false, false, false, false],
      attendance: [true, true, true, false, false, false],
      timetable: [false, true, true, false, false, false],
      strategic_plan: [false, true, false, false, false, false],
      requests: [true, true, false, false, false, false],
      textbooks: [false, true, false, false, false, false],
      library: [false, true, false, false, false, false],
      reports: [false, true, false, false, false, false],
      users: [false, false, false, false, false, false],
      settings: [false, false, false, false, false, false],
    },
  },
  {
    code: 'librarian',
    nameAr: 'أمين المكتبة',
    nameEn: 'Librarian',
    descriptionAr: 'إدارة فهرس المكتبة وعمليات الإعارة والإرجاع وجرد المكتبة',
    descriptionEn: 'Manage library catalog, borrowing, returning, and library inventory',
    perms: {
      dashboard: [false, true, false, false, false, false],
      students: [false, true, false, false, false, false],
      staff: [false, true, false, false, false, false],
      attendance: [false, false, false, false, false, false],
      timetable: [false, false, false, false, false, false],
      strategic_plan: [false, false, false, false, false, false],
      requests: [true, true, false, false, false, false],
      textbooks: [false, true, false, false, false, false],
      library: [true, true, true, true, true, true],
      reports: [false, true, false, false, false, true],
      users: [false, false, false, false, false, false],
      settings: [false, false, false, false, false, false],
    },
  },
  {
    code: 'admin_staff',
    nameAr: 'موظف إداري',
    nameEn: 'Administrative Staff',
    descriptionAr: 'معالجة الطلبات المسندة وإدارة بيانات الطلاب وتوزيع الكتب المدرسية',
    descriptionEn: 'Manage assigned requests, student/staff records, and textbook distribution',
    perms: {
      dashboard: [false, true, false, false, false, true],
      students: [true, true, true, false, false, true],
      staff: [true, true, true, false, false, true],
      attendance: [false, true, false, false, false, true],
      timetable: [false, true, false, false, false, false],
      strategic_plan: [false, false, false, false, false, false],
      requests: [true, true, true, false, false, true],
      textbooks: [true, true, true, true, true, true],
      library: [false, true, false, false, false, false],
      reports: [false, true, false, false, false, true],
      users: [false, false, false, false, false, false],
      settings: [false, false, false, false, false, false],
    },
  },
  {
    code: 'dept_head',
    nameAr: 'رئيس قسم',
    nameEn: 'Department Head',
    descriptionAr: 'إدارة أنشطة القسم ومتابعة الأهداف الاستراتيجية وإعداد تقارير القسم',
    descriptionEn: 'Manage departmental activities, monitor strategic objectives, generate reports',
    perms: {
      dashboard: [false, true, false, false, false, true],
      students: [false, true, false, false, false, true],
      staff: [false, true, false, false, false, true],
      attendance: [false, true, false, false, false, true],
      timetable: [true, true, true, false, false, true],
      strategic_plan: [true, true, true, false, true, true],
      requests: [true, true, true, false, true, true],
      textbooks: [false, true, false, false, false, true],
      library: [false, true, false, false, false, false],
      reports: [false, true, false, false, false, true],
      users: [false, false, false, false, false, false],
      settings: [false, false, false, false, false, false],
    },
  },
];

let seedPromise: Promise<void> | null = null;
let seededChecked = false;

export async function ensureSeeded(): Promise<void> {
  if (seededChecked) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [{ value: roleCount }] = await db.select({ value: count() }).from(roles);
        if (roleCount === 0) {
          await seedRolesAndPermissions();
          const [{ value: yearCount }] = await db.select({ value: count() }).from(academicYears);
          if (yearCount === 0) {
            await seedDemoSchoolData();
          }
        }
        seededChecked = true;
      } catch (err) {
        seedPromise = null;
        console.error('Seed check failed:', err);
        throw new Error('Failed to initialize database defaults.', { cause: err });
      }
    })();
  }
  return seedPromise;
}

export async function seedRolesAndPermissions() {
  for (const r of ROLE_DEFINITIONS) {
    const existing = await db.select().from(roles).where(eq(roles.code, r.code));
    let roleId: number;
    if (existing.length > 0) {
      roleId = existing[0].id;
    } else {
      const [inserted] = await db
        .insert(roles)
        .values({
          code: r.code,
          nameAr: r.nameAr,
          nameEn: r.nameEn,
          descriptionAr: r.descriptionAr,
          descriptionEn: r.descriptionEn,
          isSystem: true,
        })
        .returning();
      roleId = inserted.id;
    }

    for (const mod of MODULES) {
      const [c, rd, u, d, a, ex] = r.perms[mod];
      await db
        .insert(permissions)
        .values({
          roleId,
          module: mod,
          canCreate: c,
          canRead: rd,
          canUpdate: u,
          canDelete: d,
          canApprove: a,
          canExport: ex,
        })
        .onConflictDoNothing();
    }
  }
}

export async function seedDemoSchoolData() {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  const fourDaysAgo = new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const overdueDate = new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10);

  // Settings
  const defaultSettings = [
    { key: 'school_name_ar', value: 'مدرسة المستقبل النموذجية' },
    { key: 'school_name_en', value: 'Al-Mustaqbal Model Academy' },
    { key: 'absence_alert_threshold', value: '3' },
    { key: 'library_max_borrow_days', value: '14' },
    { key: 'library_overdue_fee_per_day', value: '2' },
    { key: 'library_fee_enabled', value: 'true' },
    { key: 'academic_events', value: JSON.stringify([
      { id: 'ev1', date: nextWeek, titleAr: 'اختبارات منتصف الفصل الدراسي الأول', titleEn: 'Midterm Examinations Week', type: 'exam' },
      { id: 'ev2', date: new Date(Date.now() + 12 * 86400000).toISOString().slice(0, 10), titleAr: 'اجتماع مجلس الآباء والمعلمين', titleEn: 'Parent-Teacher Council Meeting', type: 'meeting' },
      { id: 'ev3', date: new Date(Date.now() + 18 * 86400000).toISOString().slice(0, 10), titleAr: 'المراجعة الربع سنوية للخطة الاستراتيجية', titleEn: 'Quarterly Strategic Plan Review', type: 'strategic' },
    ]) },
  ];
  for (const s of defaultSettings) {
    await db
      .insert(systemSettings)
      .values(s)
      .onConflictDoUpdate({ target: systemSettings.key, set: { value: s.value } });
  }

  // Academic Years
  const [ayCurrent] = await db
    .insert(academicYears)
    .values({
      name: '2025-2026',
      semester: 'الفصل الدراسي الأول',
      startDate: '2025-09-01',
      endDate: '2026-06-15',
      workingDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
      periodsPerDay: 7,
      periodDurationMinutes: 45,
      isCurrent: true,
    })
    .returning();

  await db.insert(academicYears).values({
    name: '2024-2025',
    semester: 'الفصل الدراسي الثاني',
    startDate: '2024-09-01',
    endDate: '2025-06-15',
    workingDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
    periodsPerDay: 7,
    periodDurationMinutes: 45,
    isCurrent: false,
  });

  // Grades
  const insertedGrades = await db
    .insert(grades)
    .values([
      { nameAr: 'الصف التاسع', nameEn: 'Grade 9', levelOrder: 9, stage: 'middle' },
      { nameAr: 'الصف العاشر', nameEn: 'Grade 10', levelOrder: 10, stage: 'high' },
      { nameAr: 'الصف الحادي عشر', nameEn: 'Grade 11', levelOrder: 11, stage: 'high' },
      { nameAr: 'الصف الثاني عشر', nameEn: 'Grade 12', levelOrder: 12, stage: 'high' },
    ])
    .returning();

  // Subjects
  const insertedSubjects = await db
    .insert(subjects)
    .values([
      { code: 'MATH-101', nameAr: 'الرياضيات', nameEn: 'Mathematics', department: 'العلوم والرياضيات', weeklyHours: 5 },
      { code: 'PHYS-102', nameAr: 'الفيزياء', nameEn: 'Physics', department: 'العلوم والرياضيات', weeklyHours: 4 },
      { code: 'ARAB-103', nameAr: 'اللغة العربية', nameEn: 'Arabic Language', department: 'اللغة العربية', weeklyHours: 5 },
      { code: 'ENGL-104', nameAr: 'اللغة الإنجليزية', nameEn: 'English Language', department: 'اللغات الأجنبية', weeklyHours: 4 },
      { code: 'CHEM-105', nameAr: 'الكيمياء', nameEn: 'Chemistry', department: 'العلوم والرياضيات', weeklyHours: 3 },
      { code: 'HIST-106', nameAr: 'التاريخ والحضارة', nameEn: 'History', department: 'الدراسات الاجتماعية', weeklyHours: 2 },
      { code: 'COMP-107', nameAr: 'علوم الحاسب', nameEn: 'Computer Science', department: 'التقنية والبرمجة', weeklyHours: 3 },
    ])
    .returning();

  // Classrooms
  const insertedRooms = await db
    .insert(classrooms)
    .values([
      { code: 'R-101', nameAr: 'قاعة 101', nameEn: 'Room 101', building: 'المبنى الأكاديمي أ', capacity: 32, roomType: 'classroom' },
      { code: 'R-102', nameAr: 'قاعة 102', nameEn: 'Room 102', building: 'المبنى الأكاديمي أ', capacity: 32, roomType: 'classroom' },
      { code: 'R-201', nameAr: 'قاعة 201', nameEn: 'Room 201', building: 'المبنى الأكاديمي ب', capacity: 30, roomType: 'classroom' },
      { code: 'R-202', nameAr: 'قاعة 202', nameEn: 'Room 202', building: 'المبنى الأكاديمي ب', capacity: 30, roomType: 'classroom' },
      { code: 'LAB-1', nameAr: 'مختبر العلوم', nameEn: 'Science Lab', building: 'جناح المختبرات', capacity: 28, roomType: 'lab' },
      { code: 'CS-1', nameAr: 'معمل الحاسب', nameEn: 'Computer Lab', building: 'جناح التقنية', capacity: 30, roomType: 'lab' },
    ])
    .returning();

  // Staff & Teachers
  const insertedStaff = await db
    .insert(staffMembers)
    .values([
      {
        employeeCode: 'EMP-1001',
        fullNameAr: 'د. عبد الرحمن المنصور',
        fullNameEn: 'Dr. Abdulrahman Al-Mansour',
        staffType: 'admin',
        jobTitleAr: 'مدير المدرسة',
        jobTitleEn: 'School Principal',
        department: 'الإدارة العليا',
        subjectsTaught: [],
        responsibilities: 'الإشراف العام والخطة الاستراتيجية والاعتمادات النهائية',
        phone: '+966501112233',
        email: 'principal@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1002',
        fullNameAr: 'أ. خالد بن سعد الدوسري',
        fullNameEn: 'Khalid Al-Dosari',
        staffType: 'teacher',
        jobTitleAr: 'معلم أول رياضيات',
        jobTitleEn: 'Senior Math Teacher',
        department: 'العلوم والرياضيات',
        subjectsTaught: ['الرياضيات'],
        responsibilities: 'تدريس الصف العاشر والحادي عشر ورئيس لجنة الأولمبياد',
        phone: '+966502223344',
        email: 'khalid.math@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1003',
        fullNameAr: 'أ. فاطمة عبد الله الزهراني',
        fullNameEn: 'Fatima Al-Zahrani',
        staffType: 'teacher',
        jobTitleAr: 'معلمة الفيزياء',
        jobTitleEn: 'Physics Teacher',
        department: 'العلوم والرياضيات',
        subjectsTaught: ['الفيزياء'],
        responsibilities: 'الإشراف على مختبر الفيزياء وتنفيذ التجارب العملية',
        phone: '+966503334455',
        email: 'fatima.phys@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1004',
        fullNameAr: 'أ. محمد إبراهيم العتيبي',
        fullNameEn: 'Mohammed Al-Otaibi',
        staffType: 'teacher',
        jobTitleAr: 'رئيس قسم اللغة العربية',
        jobTitleEn: 'Arabic Dept. Head',
        department: 'اللغة العربية',
        subjectsTaught: ['اللغة العربية'],
        responsibilities: 'إدارة قسم اللغة العربية ومبادرة القراءة المدرسية',
        phone: '+966504445566',
        email: 'm.otaibi@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1005',
        fullNameAr: 'أ. نورة سلمان القحطاني',
        fullNameEn: 'Noura Al-Qahtani',
        staffType: 'teacher',
        jobTitleAr: 'معلمة اللغة الإنجليزية',
        jobTitleEn: 'English Teacher',
        department: 'اللغات الأجنبية',
        subjectsTaught: ['اللغة الإنجليزية'],
        responsibilities: 'تدريس اللغة الإنجليزية ونادي المحادثة',
        phone: '+966505556677',
        email: 'noura.eng@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1006',
        fullNameAr: 'أ. طارق حسن الشهري',
        fullNameEn: 'Tariq Al-Shehri',
        staffType: 'teacher',
        jobTitleAr: 'معلم علوم الحاسب',
        jobTitleEn: 'Computer Science Teacher',
        department: 'التقنية والبرمجة',
        subjectsTaught: ['علوم الحاسب'],
        responsibilities: 'إدارة معامل الحاسب وتدريب فريق الروبوت',
        phone: '+966506667788',
        email: 'tariq.cs@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1007',
        fullNameAr: 'أ. سارة علي الغامدي',
        fullNameEn: 'Sara Al-Ghamdi',
        staffType: 'teacher',
        jobTitleAr: 'معلمة الكيمياء',
        jobTitleEn: 'Chemistry Teacher',
        department: 'العلوم والرياضيات',
        subjectsTaught: ['الكيمياء'],
        responsibilities: 'تدريس الكيمياء وسلامة المختبرات',
        phone: '+966507778899',
        email: 'sara.chem@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1008',
        fullNameAr: 'أ. ماجد ناصر الحربي',
        fullNameEn: 'Majed Al-Harbi',
        staffType: 'admin',
        jobTitleAr: 'وكيل الشؤون الطلابية',
        jobTitleEn: 'Vice Principal (Students)',
        department: 'الإدارة الطلابية',
        subjectsTaught: [],
        responsibilities: 'متابعة الانضباط والحضور والجدول المدرسي',
        phone: '+966508889900',
        email: 'majed.vp@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1009',
        fullNameAr: 'أ. هند يوسف المطيري',
        fullNameEn: 'Hind Al-Mutairi',
        staffType: 'admin',
        jobTitleAr: 'أمينة المكتبة المركزية',
        jobTitleEn: 'Chief Librarian',
        department: 'المكتبة ومصادر التعلم',
        subjectsTaught: [],
        responsibilities: 'الفهرسة والإعارة ومراقبة الجرد المكتبي',
        phone: '+966509990011',
        email: 'hind.lib@edumanage.edu',
        employmentStatus: 'active',
      },
      {
        employeeCode: 'EMP-1010',
        fullNameAr: 'أ. فهد سعود السبيعي',
        fullNameEn: 'Fahad Al-Subaie',
        staffType: 'admin',
        jobTitleAr: 'منسق الكتب والمخازن',
        jobTitleEn: 'Administrative & Textbook Officer',
        department: 'الشؤون الإدارية',
        subjectsTaught: [],
        responsibilities: 'توزيع المقررات الدراسية ومتابعة المخزون والطلبات',
        phone: '+966501234567',
        email: 'fahad.admin@edumanage.edu',
        employmentStatus: 'active',
      },
    ])
    .returning();

  // Classes
  const insertedClasses = await db
    .insert(classes)
    .values([
      { academicYearId: ayCurrent.id, gradeId: insertedGrades[0].id, nameAr: 'التاسع - أ', nameEn: '9-A', section: 'أ', capacity: 30, homeroomTeacherId: insertedStaff[3].id },
      { academicYearId: ayCurrent.id, gradeId: insertedGrades[1].id, nameAr: 'العاشر - أ', nameEn: '10-A', section: 'أ', capacity: 30, homeroomTeacherId: insertedStaff[1].id },
      { academicYearId: ayCurrent.id, gradeId: insertedGrades[1].id, nameAr: 'العاشر - ب', nameEn: '10-B', section: 'ب', capacity: 30, homeroomTeacherId: insertedStaff[4].id },
      { academicYearId: ayCurrent.id, gradeId: insertedGrades[2].id, nameAr: 'الحادي عشر - أ', nameEn: '11-A', section: 'أ', capacity: 28, homeroomTeacherId: insertedStaff[2].id },
      { academicYearId: ayCurrent.id, gradeId: insertedGrades[2].id, nameAr: 'الحادي عشر - ب', nameEn: '11-B', section: 'ب', capacity: 28, homeroomTeacherId: insertedStaff[6].id },
      { academicYearId: ayCurrent.id, gradeId: insertedGrades[3].id, nameAr: 'الثاني عشر - أ', nameEn: '12-A', section: 'أ', capacity: 28, homeroomTeacherId: insertedStaff[5].id },
    ])
    .returning();

  // Students (18 realistic students)
  const studentRows = [
    { code: 'STU-2026-001', ar: 'عمر خالد السالم', en: 'Omar Khalid Al-Salem', dob: '2010-03-14', gender: 'male', gradeIdx: 1, classIdx: 1, parent: 'خالد السالم', phone: '+966551001001' },
    { code: 'STU-2026-002', ar: 'ليان عبد الله الفهد', en: 'Layan Abdullah Al-Fahad', dob: '2010-05-22', gender: 'female', gradeIdx: 1, classIdx: 1, parent: 'عبد الله الفهد', phone: '+966551001002' },
    { code: 'STU-2026-003', ar: 'يوسف أحمد الراشد', en: 'Yousef Ahmed Al-Rashid', dob: '2010-07-09', gender: 'male', gradeIdx: 1, classIdx: 1, parent: 'أحمد الراشد', phone: '+966551001003' },
    { code: 'STU-2026-004', ar: 'ريم محمد العلي', en: 'Reem Mohammed Al-Ali', dob: '2010-11-01', gender: 'female', gradeIdx: 1, classIdx: 2, parent: 'محمد العلي', phone: '+966551001004' },
    { code: 'STU-2026-005', ar: 'فيصل تركي الشمري', en: 'Faisal Turki Al-Shammari', dob: '2010-01-19', gender: 'male', gradeIdx: 1, classIdx: 2, parent: 'تركي الشمري', phone: '+966551001005' },
    { code: 'STU-2026-006', ar: 'جنى ناصر البقمي', en: 'Jana Nasser Al-Baqami', dob: '2010-08-25', gender: 'female', gradeIdx: 1, classIdx: 2, parent: 'ناصر البقمي', phone: '+966551001006' },
    { code: 'STU-2026-007', ar: 'سلطان فهد العنزي', en: 'Sultan Fahad Al-Anazi', dob: '2009-04-12', gender: 'male', gradeIdx: 2, classIdx: 3, parent: 'فهد العنزي', phone: '+966551001007' },
    { code: 'STU-2026-008', ar: 'دانة سعد المالكي', en: 'Dana Saad Al-Malki', dob: '2009-09-18', gender: 'female', gradeIdx: 2, classIdx: 3, parent: 'سعد المالكي', phone: '+966551001008' },
    { code: 'STU-2026-009', ar: 'زياد ماجد السليمان', en: 'Ziad Majed Al-Sulaiman', dob: '2009-12-03', gender: 'male', gradeIdx: 2, classIdx: 3, parent: 'ماجد السليمان', phone: '+966551001009' },
    { code: 'STU-2026-010', ar: 'مها عبد العزيز التميمي', en: 'Maha Abdulaziz Al-Tamimi', dob: '2009-06-27', gender: 'female', gradeIdx: 2, classIdx: 4, parent: 'عبد العزيز التميمي', phone: '+966551001010' },
    { code: 'STU-2026-011', ar: 'أنس راشد الحازمي', en: 'Anas Rashed Al-Hazmi', dob: '2009-02-15', gender: 'male', gradeIdx: 2, classIdx: 4, parent: 'راشد الحازمي', phone: '+966551001011' },
    { code: 'STU-2026-012', ar: 'شهد إبراهيم الماجد', en: 'Shahad Ibrahim Al-Majed', dob: '2009-10-10', gender: 'female', gradeIdx: 2, classIdx: 4, parent: 'إبراهيم الماجد', phone: '+966551001012' },
    { code: 'STU-2026-013', ar: 'عبد الملك صالح النعيم', en: 'Abdulmalik Saleh Al-Naeem', dob: '2008-03-08', gender: 'male', gradeIdx: 3, classIdx: 5, parent: 'صالح النعيم', phone: '+966551001013' },
    { code: 'STU-2026-014', ar: 'تالا وليد العسيري', en: 'Tala Waleed Al-Asiri', dob: '2008-07-19', gender: 'female', gradeIdx: 3, classIdx: 5, parent: 'وليد العسيري', phone: '+966551001014' },
    { code: 'STU-2026-015', ar: 'تميم بندر الدخيل', en: 'Tamim Bandar Al-Dakheel', dob: '2008-11-29', gender: 'male', gradeIdx: 3, classIdx: 5, parent: 'بندر الدخيل', phone: '+966551001015' },
    { code: 'STU-2026-016', ar: 'غلا طارق المري', en: 'Ghala Tariq Al-Marri', dob: '2011-01-21', gender: 'female', gradeIdx: 0, classIdx: 0, parent: 'طارق المري', phone: '+966551001016' },
    { code: 'STU-2026-017', ar: 'باسل هاني الجابر', en: 'Basel Hani Al-Jaber', dob: '2011-05-04', gender: 'male', gradeIdx: 0, classIdx: 0, parent: 'هاني الجابر', phone: '+966551001017' },
    { code: 'STU-2026-018', ar: 'لمار سعيد البلوي', en: 'Lamar Saeed Al-Balawi', dob: '2011-09-11', gender: 'female', gradeIdx: 0, classIdx: 0, parent: 'سعيد البلوي', phone: '+966551001018' },
  ];

  const insertedStudents = await db
    .insert(students)
    .values(
      studentRows.map((s) => ({
        studentCode: s.code,
        fullNameAr: s.ar,
        fullNameEn: s.en,
        dateOfBirth: s.dob,
        gender: s.gender,
        academicYearId: ayCurrent.id,
        gradeId: insertedGrades[s.gradeIdx].id,
        classId: insertedClasses[s.classIdx].id,
        parentName: s.parent,
        parentRelation: 'ولي الأمر',
        parentPhone: s.phone,
        parentEmail: `${s.code.toLowerCase()}@parents.edumanage.edu`,
        enrollmentStatus: 'enrolled',
      }))
    )
    .returning();

  // Attendance records across last 5 days
  const dates = [fourDaysAgo, threeDaysAgo, twoDaysAgo, yesterday, today];
  const attInserts: Array<typeof attendanceRecords.$inferInsert> = [];
  for (let dIdx = 0; dIdx < dates.length; dIdx++) {
    const dt = dates[dIdx];
    for (let sIdx = 0; sIdx < insertedStudents.length; sIdx++) {
      const stu = insertedStudents[sIdx];
      let status = 'present';
      let reason = '';
      // Give student index 2 (يوسف) and index 4 (فيصل) repeated absences to trigger real alert logic
      if (sIdx === 2 && dIdx >= 1) {
        status = 'absent';
        reason = 'غياب غير مبرر متكرر';
      } else if (sIdx === 4 && dIdx >= 2) {
        status = 'absent';
        reason = dIdx === 4 ? 'ظرف عائلي' : 'بدون عذر';
      } else if (dIdx === 4 && sIdx === 7) {
        status = 'late';
        reason = 'تأخر صباحي 15 دقيقة';
      } else if (dIdx === 4 && sIdx === 10) {
        status = 'excused';
        reason = 'تقرير طبي مرفق';
      } else if (dIdx === 3 && sIdx === 13) {
        status = 'early_departure';
        reason = 'انصراف مبكر بموافقة ولي الأمر';
      } else if (dIdx === 1 && sIdx === 9) {
        status = 'late';
        reason = 'ازدحام مروري';
      }
      attInserts.push({
        studentId: stu.id,
        classId: stu.classId,
        academicYearId: ayCurrent.id,
        date: dt,
        status,
        reason,
        documentNote: status === 'excused' ? 'تقرير مستوصف الرعاية رقم 4412' : '',
      });
    }
  }
  const insertedAtt = await db.insert(attendanceRecords).values(attInserts).returning();

  if (insertedAtt.length > 0) {
    await db.insert(attendanceAuditTrail).values({
      attendanceRecordId: insertedAtt[0].id,
      studentId: insertedAtt[0].studentId,
      previousStatus: 'absent',
      newStatus: 'present',
      changeReason: 'حضور متأخر تم توثيقه لدى الإشراف',
      changedByName: 'وكيل المدرسة',
    });
  }

  // Timetable Slots (Sun - Thu)
  const slotDefs = [
    { classIdx: 1, subIdx: 0, teachIdx: 1, roomIdx: 1, day: 'Sun', period: 1, status: 'completed', topic: 'الدوال الخطية وتمثيلها' },
    { classIdx: 1, subIdx: 1, teachIdx: 2, roomIdx: 4, day: 'Sun', period: 2, status: 'completed', topic: 'قوانين نيوتن للحركة' },
    { classIdx: 1, subIdx: 2, teachIdx: 3, roomIdx: 1, day: 'Sun', period: 3, status: 'scheduled', topic: 'البلاغة والتشبيه' },
    { classIdx: 1, subIdx: 3, teachIdx: 4, roomIdx: 1, day: 'Mon', period: 1, status: 'scheduled', topic: 'Academic Essay Structure' },
    { classIdx: 1, subIdx: 6, teachIdx: 5, roomIdx: 5, day: 'Mon', period: 2, status: 'completed', topic: 'مقدمة في الخوارزميات' },
    { classIdx: 1, subIdx: 4, teachIdx: 6, roomIdx: 4, day: 'Tue', period: 1, status: 'postponed', topic: 'الروابط الكيميائية' },
    { classIdx: 1, subIdx: 0, teachIdx: 1, roomIdx: 1, day: 'Wed', period: 1, status: 'scheduled', topic: 'المعادلات التربيعية' },
    { classIdx: 1, subIdx: 2, teachIdx: 3, roomIdx: 1, day: 'Thu', period: 2, status: 'scheduled', topic: 'النحو: المبتدأ والخبر' },
    { classIdx: 2, subIdx: 2, teachIdx: 3, roomIdx: 2, day: 'Sun', period: 1, status: 'completed', topic: 'النصوص الأدبية' },
    { classIdx: 2, subIdx: 3, teachIdx: 4, roomIdx: 2, day: 'Sun', period: 2, status: 'scheduled', topic: 'Reading Comprehension' },
    { classIdx: 3, subIdx: 0, teachIdx: 1, roomIdx: 3, day: 'Sun', period: 2, status: 'completed', topic: 'التفاضل والمشتقات' },
    { classIdx: 3, subIdx: 1, teachIdx: 2, roomIdx: 4, day: 'Mon', period: 1, status: 'scheduled', topic: 'الكهرومغناطيسية' },
  ];
  await db.insert(timetables).values(
    slotDefs.map((sl) => ({
      academicYearId: ayCurrent.id,
      classId: insertedClasses[sl.classIdx].id,
      subjectId: insertedSubjects[sl.subIdx].id,
      teacherId: insertedStaff[sl.teachIdx].id,
      classroomId: insertedRooms[sl.roomIdx].id,
      dayOfWeek: sl.day,
      periodNumber: sl.period,
      status: sl.status,
      curriculumTopic: sl.topic,
    }))
  );

  // Strategic Plan
  const [plan] = await db
    .insert(strategicPlans)
    .values({
      titleAr: 'الخطة الاستراتيجية للتميز المؤسسي 2025–2028',
      titleEn: 'Institutional Excellence Strategic Plan 2025–2028',
      visionAr: 'ريادة تعليمية ملهمة تبني جيلاً مبدعاً متمكناً معرفياً وقيمياً ورقمياً.',
      visionEn: 'Inspiring educational leadership cultivating creative, knowledgeable, and digitally fluent learners.',
      missionAr: 'توفير بيئة تعلم ذكية ومبتكرة ترتكز على جودة التدريس والشراكة المجتمعية والحوكمة الرشيدة.',
      missionEn: 'Delivering a smart, innovative learning environment anchored in teaching quality, community partnership, and sound governance.',
      academicYearId: ayCurrent.id,
      startDate: '2025-09-01',
      endDate: '2028-06-30',
      isActive: true,
    })
    .returning();

  const [goal1, goal2, goal3] = await db
    .insert(strategicGoals)
    .values([
      { planId: plan.id, code: 'SG-01', titleAr: 'رفع جودة نواتج التعلم والانضباط المدرسي', titleEn: 'Elevate Learning Outcomes & Attendance Discipline', category: 'التحصيل الأكاديمي' },
      { planId: plan.id, code: 'SG-02', titleAr: 'التحول الرقمي وتطوير البنية التقنية', titleEn: 'Digital Transformation & Infrastructure', category: 'التقنية والابتكار' },
      { planId: plan.id, code: 'SG-03', titleAr: 'تعزيز ثقافة القراءة واستثمار مصادر التعلم', titleEn: 'Reading Culture & Library Engagement', category: 'المكتبة والأنشطة' },
    ])
    .returning();

  const insertedObjectives = await db
    .insert(strategicObjectives)
    .values([
      {
        goalId: goal1.id,
        titleAr: 'رفع نسبة الحضور اليومي للطلبة إلى 96%',
        titleEn: 'Increase daily student attendance rate to 96%',
        description: 'تقليص الغياب المتكرر عبر التنبيه المبكر والتواصل المباشر مع أولياء الأمور',
        category: 'الانضباط الطلابي',
        responsiblePerson: 'أ. ماجد الحربي',
        department: 'الإدارة الطلابية',
        startDate: '2025-09-01',
        endDate: '2026-05-30',
        kpiName: 'معدل الحضور اليومي',
        kpiUnit: '%',
        targetValue: 96,
        actualValue: 91.5,
        progressPercent: 85,
        status: 'in_progress',
        obstacles: 'تأخر بعض الطلبة خلال الأسابيع الممطرة',
        correctiveActions: 'تفعيل رسائل التنبيه المبكر وجدولة لقاءات أولياء الأمور',
        evidenceNote: 'تقرير الحضور الشهري الموثق رقم ATT-Q1',
      },
      {
        goalId: goal1.id,
        titleAr: 'إتمام 100% من خطط المناهج وفق الجدول الزمني',
        titleEn: 'Achieve 100% on-schedule curriculum delivery',
        description: 'متابعة الحصص المنفذة والمؤجلة وتعويض الفاقد التعليمي أسبوعياً',
        category: 'الشؤون التعليمية',
        responsiblePerson: 'أ. خالد الدوسري',
        department: 'العلوم والرياضيات',
        startDate: '2025-09-01',
        endDate: '2026-06-01',
        kpiName: 'نسبة تنفيذ المناهج',
        kpiUnit: '%',
        targetValue: 100,
        actualValue: 82,
        progressPercent: 82,
        status: 'in_progress',
        obstacles: 'تأجيل حصتين عمليتين لصيانة المختبر',
        correctiveActions: 'جدولة حصص تعويضية مع معلمين بدلاء',
        evidenceNote: 'سجل متابعة الجدول المدرسي',
      },
      {
        goalId: goal2.id,
        titleAr: 'أتمتة كافة المعاملات الإدارية والطلبات إلكترونياً',
        titleEn: 'Digitize 100% of administrative request workflows',
        description: 'اعتماد المنصة الرقمية في جميع المراسلات والاعتمادات الإدارية',
        category: 'الحوكمة الرقمية',
        responsiblePerson: 'أ. فهد السبيعي',
        department: 'الشؤون الإدارية',
        startDate: '2025-09-15',
        endDate: '2026-03-01',
        kpiName: 'نسبة المعاملات المؤتمتة',
        kpiUnit: '%',
        targetValue: 100,
        actualValue: 100,
        progressPercent: 100,
        status: 'completed',
        obstacles: 'لا توجد عوائق حالية',
        correctiveActions: 'تم تدريب جميع الموظفين',
        evidenceNote: 'دليل اعتماد التحول الرقمي رقم DIG-2026',
      },
      {
        goalId: goal3.id,
        titleAr: 'تحقيق 450 عملية إعارة مكتبية خلال الفصل',
        titleEn: 'Reach 450 library book loans per semester',
        description: 'تشجيع الطلبة والمعلمين على الاستعارة والبحث العلمي باستخدام رموز QR',
        category: 'مصادر التعلم',
        responsiblePerson: 'أ. هند المطيري',
        department: 'المكتبة ومصادر التعلم',
        startDate: '2025-09-10',
        endDate: '2026-01-20',
        kpiName: 'إجمالي الإعارات الفصلية',
        kpiUnit: 'كتاب',
        targetValue: 450,
        actualValue: 265,
        progressPercent: 59,
        status: 'delayed',
        obstacles: 'انخفاض الإقبال قبل فترة الاختبارات',
        correctiveActions: 'إطلاق مسابقة نجم القراءة الشهري',
        evidenceNote: 'تقرير حركة الإعارة الشهري',
      },
    ])
    .returning();

  await db.insert(strategicActivities).values([
    { objectiveId: insertedObjectives[0].id, titleAr: 'إطلاق تنبيهات الغياب التلقائية عند 3 أيام', titleEn: 'Launch automatic 3-day absence alerts', responsiblePerson: 'أ. ماجد الحربي', dueDate: '2025-10-15', isCompleted: true },
    { objectiveId: insertedObjectives[0].id, titleAr: 'عقد ورش توعوية لأولياء الأمور', titleEn: 'Hold parent awareness workshops', responsiblePerson: 'أ. ماجد الحربي', dueDate: nextWeek, isCompleted: false },
    { objectiveId: insertedObjectives[2].id, titleAr: 'تفعيل التوقيع والاعتماد الإلكتروني متعدد المستويات', titleEn: 'Enable multi-level digital approvals', responsiblePerson: 'أ. فهد السبيعي', dueDate: '2025-11-01', isCompleted: true },
    { objectiveId: insertedObjectives[3].id, titleAr: 'تزويد المكتبة بـ 120 عنواناً حديثاً', titleEn: 'Add 120 new titles to library catalog', responsiblePerson: 'أ. هند المطيري', dueDate: '2025-11-30', isCompleted: true },
  ]);

  // Administrative Requests
  const insertedRequests = await db
    .insert(administrativeRequests)
    .values([
      {
        referenceNumber: 'REQ-2026-0001',
        title: 'صيانة أجهزة العرض الذكية في مختبر العلوم',
        requestType: 'maintenance',
        department: 'الصيانة والمرافق',
        priority: 'high',
        status: 'under_review',
        description: 'تعطل جهاز العرض التفاعلي في مختبر العلوم ويحتاج إلى استبدال العدسة قبل تجارب الأسبوع القادم.',
        requesterName: 'أ. فاطمة الزهراني',
        assignedTo: 'الصيانة والمرافق',
        approvalLevel: 1,
      },
      {
        referenceNumber: 'REQ-2026-0002',
        title: 'طلب توفير 25 نسخة إضافية من كتاب الرياضيات للصف العاشر',
        requestType: 'equipment',
        department: 'الشؤون الإدارية',
        priority: 'urgent',
        status: 'approved',
        description: 'بسبب التحاق طلاب منقولين جدد، نرجو اعتماد طلب شراء 25 نسخة إضافية لتغطية العجز.',
        requesterName: 'أ. فهد السبيعي',
        assignedTo: 'إدارة المشتريات',
        approvalLevel: 2,
      },
      {
        referenceNumber: 'REQ-2026-0003',
        title: 'إفادة تعريف بالانتظام الدراسي للطالب عمر السالم',
        requestType: 'student',
        department: 'الإدارة الطلابية',
        priority: 'medium',
        status: 'completed',
        description: 'طلب ولي أمر الطالب إصدار خطاب تعريف مصدق للالتحاق بالمسابقة العلمية.',
        requesterName: 'أ. ماجد الحربي',
        assignedTo: 'شؤون الطلاب',
        approvalLevel: 2,
        resolvedAt: new Date(),
      },
      {
        referenceNumber: 'REQ-2026-0004',
        title: 'طلب إجازة اضطرارية لمدة يومين',
        requestType: 'leave',
        department: 'الموارد البشرية',
        priority: 'medium',
        status: 'submitted',
        description: 'التقدم بطلب إجازة ليومي الأربعاء والخميس مع تكليف المعلم البديل أ. سارة الغامدي.',
        requesterName: 'أ. خالد الدوسري',
        assignedTo: 'وكيل المدرسة',
        approvalLevel: 1,
      },
      {
        referenceNumber: 'REQ-2026-0005',
        title: 'موافقة على تنظيم رحلة علمية إلى واحة العلوم',
        requestType: 'approval',
        department: 'النشاط الطلابي',
        priority: 'high',
        status: 'in_progress',
        description: 'تنظيم زيارة ميدانية لطلبة الصف الحادي عشر يوم الخميس القادم.',
        requesterName: 'أ. طارق الشهري',
        assignedTo: 'مدير المدرسة',
        approvalLevel: 2,
      },
    ])
    .returning();

  await db.insert(requestHistory).values([
    { requestId: insertedRequests[0].id, actionType: 'status_change', fromStatus: 'submitted', toStatus: 'under_review', comment: 'تمت إحالة الطلب لفريق الصيانة للمعاينة الميدانية', actorName: 'أ. ماجد الحربي' },
    { requestId: insertedRequests[1].id, actionType: 'approval', fromStatus: 'under_review', toStatus: 'approved', comment: 'موافقة مدير المدرسة على الصرف الفوري', actorName: 'د. عبد الرحمن المنصور' },
    { requestId: insertedRequests[2].id, actionType: 'status_change', fromStatus: 'approved', toStatus: 'completed', comment: 'تم تسليم الخطاب لولي الأمر', actorName: 'أ. فهد السبيعي' },
  ]);

  // Textbooks & Distributions
  const insertedTextbooks = await db
    .insert(textbooks)
    .values([
      {
        titleAr: 'الرياضيات المتقدمة - الصف العاشر',
        titleEn: 'Advanced Mathematics - Grade 10',
        isbn: '978-603-01-4410-1',
        subjectId: insertedSubjects[0].id,
        subjectName: 'الرياضيات',
        gradeId: insertedGrades[1].id,
        gradeName: 'الصف العاشر',
        edition: '2025-2026',
        publisher: 'دار المعرفة التربوية',
        totalStock: 75,
        distributedQty: 62,
        damagedQty: 2,
        missingQty: 1,
        minThreshold: 15,
      },
      {
        titleAr: 'الفيزياء التطبيقية - الصف العاشر',
        titleEn: 'Applied Physics - Grade 10',
        isbn: '978-603-01-4411-8',
        subjectId: insertedSubjects[1].id,
        subjectName: 'الفيزياء',
        gradeId: insertedGrades[1].id,
        gradeName: 'الصف العاشر',
        edition: '2025-2026',
        publisher: 'دار المعرفة التربوية',
        totalStock: 80,
        distributedQty: 55,
        damagedQty: 1,
        missingQty: 0,
        minThreshold: 15,
      },
      {
        titleAr: 'اللغة العربية والبلاغة - الصف الحادي عشر',
        titleEn: 'Arabic Rhetoric - Grade 11',
        isbn: '978-603-01-4412-5',
        subjectId: insertedSubjects[2].id,
        subjectName: 'اللغة العربية',
        gradeId: insertedGrades[2].id,
        gradeName: 'الصف الحادي عشر',
        edition: '2025-2026',
        publisher: 'مطبعة البيان',
        totalStock: 60,
        distributedQty: 52,
        damagedQty: 0,
        missingQty: 0,
        minThreshold: 12,
      },
      {
        titleAr: 'الكيمياء العضوية - الصف الثاني عشر',
        titleEn: 'Organic Chemistry - Grade 12',
        isbn: '978-603-01-4413-2',
        subjectId: insertedSubjects[4].id,
        subjectName: 'الكيمياء',
        gradeId: insertedGrades[3].id,
        gradeName: 'الصف الثاني عشر',
        edition: '2025-2026',
        publisher: 'دار العلوم الحديثة',
        totalStock: 50,
        distributedQty: 28,
        damagedQty: 0,
        missingQty: 0,
        minThreshold: 10,
      },
      {
        titleAr: 'أساسيات علوم الحاسب والبرمجة',
        titleEn: 'Computer Science Foundations',
        isbn: '978-603-01-4414-9',
        subjectId: insertedSubjects[6].id,
        subjectName: 'علوم الحاسب',
        gradeId: insertedGrades[0].id,
        gradeName: 'الصف التاسع',
        edition: '2025-2026',
        publisher: 'مكتبة التقنية',
        totalStock: 90,
        distributedQty: 40,
        damagedQty: 1,
        missingQty: 0,
        minThreshold: 15,
      },
    ])
    .returning();

  await db.insert(textbookDistributions).values([
    { receiptNumber: 'TBX-2026-0001', textbookId: insertedTextbooks[0].id, studentId: insertedStudents[0].id, academicYearId: ayCurrent.id, quantity: 1, conditionStatus: 'issued', distributedByName: 'أ. فهد السبيعي' },
    { receiptNumber: 'TBX-2026-0002', textbookId: insertedTextbooks[0].id, studentId: insertedStudents[1].id, academicYearId: ayCurrent.id, quantity: 1, conditionStatus: 'issued', distributedByName: 'أ. فهد السبيعي' },
    { receiptNumber: 'TBX-2026-0003', textbookId: insertedTextbooks[1].id, studentId: insertedStudents[0].id, academicYearId: ayCurrent.id, quantity: 1, conditionStatus: 'issued', distributedByName: 'أ. فهد السبيعي' },
    { receiptNumber: 'TBX-2026-0004', textbookId: insertedTextbooks[2].id, studentId: insertedStudents[6].id, academicYearId: ayCurrent.id, quantity: 1, conditionStatus: 'issued', distributedByName: 'أ. فهد السبيعي' },
  ]);

  // Library Catalog + Copies + Members + Borrowing
  const insertedLibBooks = await db
    .insert(libraryBooks)
    .values([
      {
        bookCode: 'LIB-1001',
        isbn: '978-977-09-3101-1',
        titleAr: 'مبادئ الفيزياء الكونية والكون المتوسع',
        titleEn: 'Principles of Cosmic Physics',
        author: 'د. طارق المنصوري',
        publisher: 'دار الشروق العلمية',
        publicationYear: 2023,
        edition: 'الثالثة',
        language: 'العربية',
        category: 'العلوم الطبيعية',
        subject: 'الفيزياء',
        keywords: 'فيزياء, فضاء, طاقة, كوانتم',
        shelfLocation: 'A-12',
        totalCopies: 3,
        availableCopies: 2,
        coverUrl: '/src/assets/images/book_cover_science_1796155235497.jpg',
        description: 'مرجع شامل لطلبة المرحلة الثانوية في مبادئ الفيزياء الحديثة وتطبيقاتها المعاصرة.',
      },
      {
        bookCode: 'LIB-1002',
        isbn: '978-9953-87-204-2',
        titleAr: 'البيان والتبيين في روائع الأدب العربي',
        titleEn: 'Masterpieces of Arabic Literature',
        author: 'د. سليم الحداد',
        publisher: 'الدار العربية للكتاب',
        publicationYear: 2022,
        edition: 'الثانية',
        language: 'العربية',
        category: 'الأدب واللغة',
        subject: 'اللغة العربية',
        keywords: 'أدب, بلاغة, شعر, تراث',
        shelfLocation: 'B-04',
        totalCopies: 3,
        availableCopies: 2,
        coverUrl: '/src/assets/images/book_cover_arabic_1796155234554.jpg',
        description: 'مختارات أدبية ونقدية مع تحليل بلاغي ميسر للطلبة والباحثين.',
      },
      {
        bookCode: 'LIB-1003',
        isbn: '978-603-82-1190-5',
        titleAr: 'تاريخ الحضارات والعمارة الإسلامية',
        titleEn: 'History of Civilizations & Architecture',
        author: 'أ. د. ناصر العجلان',
        publisher: 'مؤسسة التراث',
        publicationYear: 2024,
        edition: 'الأولى',
        language: 'العربية',
        category: 'التاريخ والجغرافيا',
        subject: 'التاريخ',
        keywords: 'حضارة, تاريخ, عمارة, أندلس',
        shelfLocation: 'C-08',
        totalCopies: 2,
        availableCopies: 1,
        coverUrl: '/src/assets/images/book_cover_history_1796155235102.jpg',
        description: 'استعراض موثق لتطور العلوم والفنون المعمارية عبر العصور.',
      },
      {
        bookCode: 'LIB-1004',
        isbn: '978-0-13-468599-1',
        titleAr: 'هندسة البرمجيات والخوارزميات الذكية',
        titleEn: 'Smart Algorithms & Software Engineering',
        author: 'Robert Martin & K. Al-Salem',
        publisher: 'TechPress Academic',
        publicationYear: 2024,
        edition: 'Fourth',
        language: 'English',
        category: 'علوم الحاسب',
        subject: 'البرمجة',
        keywords: 'algorithms, software, python, AI',
        shelfLocation: 'D-01',
        totalCopies: 2,
        availableCopies: 2,
        coverUrl: '/src/assets/images/book_cover_science_1796155235497.jpg',
        description: 'Comprehensive guide to data structures, algorithm analysis, and clean software design.',
      },
    ])
    .returning();

  const copyRows: Array<typeof bookCopies.$inferInsert> = [];
  for (const bk of insertedLibBooks) {
    for (let i = 1; i <= bk.totalCopies; i++) {
      const isBorrowed = i === 1 && bk.availableCopies < bk.totalCopies;
      copyRows.push({
        bookId: bk.id,
        barcode: `${bk.bookCode}-C0${i}`,
        qrCodeData: `EDUMANAGE:BOOK:${bk.bookCode}-C0${i}`,
        status: isBorrowed ? 'borrowed' : 'available',
        conditionNote: 'حالة ممتازة',
      });
    }
  }
  const insertedCopies = await db.insert(bookCopies).values(copyRows).returning();

  const insertedMembers = await db
    .insert(libraryMembers)
    .values([
      { memberCode: 'MEM-S-001', memberType: 'student', studentId: insertedStudents[0].id, fullName: insertedStudents[0].fullNameAr, departmentOrGrade: 'الصف العاشر - أ', phone: insertedStudents[0].parentPhone, maxBorrowLimit: 3 },
      { memberCode: 'MEM-S-002', memberType: 'student', studentId: insertedStudents[1].id, fullName: insertedStudents[1].fullNameAr, departmentOrGrade: 'الصف العاشر - أ', phone: insertedStudents[1].parentPhone, maxBorrowLimit: 3 },
      { memberCode: 'MEM-S-003', memberType: 'student', studentId: insertedStudents[6].id, fullName: insertedStudents[6].fullNameAr, departmentOrGrade: 'الصف الحادي عشر - أ', phone: insertedStudents[6].parentPhone, maxBorrowLimit: 3 },
      { memberCode: 'MEM-T-001', memberType: 'staff', staffId: insertedStaff[1].id, fullName: insertedStaff[1].fullNameAr, departmentOrGrade: 'العلوم والرياضيات', phone: insertedStaff[1].phone || '', maxBorrowLimit: 6 },
    ])
    .returning();

  // Borrowings: 1 active, 1 overdue, 1 returned, 1 overdue
  const borrowedCopy1 = insertedCopies.find((c) => c.barcode === 'LIB-1001-C01')!;
  const borrowedCopy2 = insertedCopies.find((c) => c.barcode === 'LIB-1002-C01')!;
  const borrowedCopy3 = insertedCopies.find((c) => c.barcode === 'LIB-1003-C01')!;
  const returnedCopy4 = insertedCopies.find((c) => c.barcode === 'LIB-1004-C01')!;

  await db.insert(borrowingRecords).values([
    {
      borrowCode: 'BRW-2026-0001',
      copyId: borrowedCopy1.id,
      bookId: borrowedCopy1.bookId,
      memberId: insertedMembers[0].id,
      borrowDate: fourDaysAgo,
      dueDate: nextWeek,
      status: 'borrowed',
      issuedByName: 'أ. هند المطيري',
    },
    {
      borrowCode: 'BRW-2026-0002',
      copyId: borrowedCopy2.id,
      bookId: borrowedCopy2.bookId,
      memberId: insertedMembers[1].id,
      borrowDate: '2026-11-10',
      dueDate: overdueDate,
      status: 'overdue',
      overdueFee: 10,
      issuedByName: 'أ. هند المطيري',
      notes: 'متأخر 5 أيام عن موعد الإرجاع',
    },
    {
      borrowCode: 'BRW-2026-0003',
      copyId: borrowedCopy3.id,
      bookId: borrowedCopy3.bookId,
      memberId: insertedMembers[2].id,
      borrowDate: '2026-11-12',
      dueDate: overdueDate,
      status: 'overdue',
      overdueFee: 10,
      issuedByName: 'أ. هند المطيري',
    },
    {
      borrowCode: 'BRW-2026-0004',
      copyId: returnedCopy4.id,
      bookId: returnedCopy4.bookId,
      memberId: insertedMembers[3].id,
      borrowDate: '2026-11-01',
      dueDate: '2026-11-15',
      returnDate: '2026-11-14',
      status: 'returned',
      issuedByName: 'أ. هند المطيري',
    },
  ]);

  // Notifications
  await db.insert(notifications).values([
    {
      titleAr: 'تنبيه غياب متكرر: الطالب يوسف أحمد الراشد',
      titleEn: 'Repeated Absence Alert: Yousef Ahmed Al-Rashid',
      messageAr: 'تجاوز الطالب يوسف الراشد (العاشر - أ) حد الغياب المسموح بـ 4 أيام غياب خلال هذا الأسبوع.',
      messageEn: 'Student Yousef Al-Rashid (10-A) has reached 4 absences this week.',
      category: 'attendance',
      severity: 'critical',
      linkModule: 'attendance',
    },
    {
      titleAr: 'كتب مكتبية متأخرة الإرجاع',
      titleEn: 'Overdue Library Books',
      messageAr: 'يوجد كتابان متأخران عن موعد الإرجاع المحدد ويلزم إشعار المستعيرين.',
      messageEn: '2 borrowed library books are past their due date.',
      category: 'library',
      severity: 'warning',
      linkModule: 'library',
    },
    {
      titleAr: 'انخفاض مخزون كتاب الرياضيات المتقدمة',
      titleEn: 'Low Textbook Stock: Advanced Mathematics',
      messageAr: 'الكمية المتبقية (10 نسخ صالحة) أقل من الحد الأدنى المقرر (15 نسخة).',
      messageEn: 'Remaining usable stock (10 copies) is below the minimum threshold (15).',
      category: 'textbooks',
      severity: 'warning',
      linkModule: 'textbooks',
    },
    {
      titleAr: 'طلب إداري عاجل بانتظار المراجعة',
      titleEn: 'Urgent Administrative Request Pending Review',
      messageAr: 'الطلب رقم REQ-2026-0004 (طلب إجازة اضطرارية) بانتظار الاعتماد.',
      messageEn: 'Request REQ-2026-0004 is awaiting administrative approval.',
      category: 'requests',
      severity: 'info',
      linkModule: 'requests',
    },
    {
      titleAr: 'هدف استراتيجي متأخر عن الجدول',
      titleEn: 'Strategic Objective Delayed',
      messageAr: 'مبادرة تحقيق 450 عملية إعارة مكتبية مسجلة بحالة "متأخر" وتحتاج إجراءً تصحيحياً.',
      messageEn: 'Library engagement objective is currently marked Delayed.',
      category: 'strategic_plan',
      severity: 'warning',
      linkModule: 'strategic_plan',
    },
  ]);

  void users; // keep referenced for clean lint
}

export async function clearSchoolOperationalData() {
  await db.transaction(async (tx) => {
    await tx.delete(borrowingRecords);
    await tx.delete(bookCopies);
    await tx.delete(libraryMembers);
    await tx.delete(libraryBooks);
    await tx.delete(textbookDistributions);
    await tx.delete(textbooks);
    await tx.delete(requestHistory);
    await tx.delete(administrativeRequests);
    await tx.delete(strategicActivities);
    await tx.delete(strategicObjectives);
    await tx.delete(strategicGoals);
    await tx.delete(strategicPlans);
    await tx.delete(timetables);
    await tx.delete(attendanceAuditTrail);
    await tx.delete(attendanceRecords);
    await tx.delete(students);
    await tx.delete(classes);
    await tx.delete(staffMembers);
    await tx.delete(classrooms);
    await tx.delete(subjects);
    await tx.delete(grades);
    await tx.delete(academicYears);
    await tx.delete(notifications);
  });
}
