import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  real,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// 1. Roles & Permissions (RBAC)
export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  descriptionAr: text('description_ar').default(''),
  descriptionEn: text('description_en').default(''),
  isSystem: boolean('is_system').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const permissions = pgTable(
  'permissions',
  {
    id: serial('id').primaryKey(),
    roleId: integer('role_id')
      .references(() => roles.id, { onDelete: 'cascade' })
      .notNull(),
    module: text('module').notNull(),
    canCreate: boolean('can_create').default(false).notNull(),
    canRead: boolean('can_read').default(false).notNull(),
    canUpdate: boolean('can_update').default(false).notNull(),
    canDelete: boolean('can_delete').default(false).notNull(),
    canApprove: boolean('can_approve').default(false).notNull(),
    canExport: boolean('can_export').default(false).notNull(),
  },
  (table) => [
    uniqueIndex('permissions_role_module_idx').on(table.roleId, table.module),
  ]
);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  avatarUrl: text('avatar_url').default(''),
  roleId: integer('role_id')
    .references(() => roles.id)
    .notNull(),
  department: text('department').default('الإدارة العامة'),
  isActive: boolean('is_active').default(true).notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 2. Academic Structure
export const academicYears = pgTable('academic_years', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  semester: text('semester').notNull().default('الفصل الدراسي الأول'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  workingDays: jsonb('working_days').$type<string[]>().notNull(),
  periodsPerDay: integer('periods_per_day').default(7).notNull(),
  periodDurationMinutes: integer('period_duration_minutes').default(45).notNull(),
  isCurrent: boolean('is_current').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const grades = pgTable('grades', {
  id: serial('id').primaryKey(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  levelOrder: integer('level_order').notNull(),
  stage: text('stage').notNull().default('high'),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  department: text('department').notNull(),
  weeklyHours: integer('weekly_hours').default(4).notNull(),
});

export const classrooms = pgTable('classrooms', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  building: text('building').default('المبنى الرئيسي').notNull(),
  capacity: integer('capacity').default(30).notNull(),
  roomType: text('room_type').default('classroom').notNull(),
});

// 3. People: Staff, Teachers & Students
export const staffMembers = pgTable('staff_members', {
  id: serial('id').primaryKey(),
  employeeCode: text('employee_code').notNull().unique(),
  fullNameAr: text('full_name_ar').notNull(),
  fullNameEn: text('full_name_en').notNull(),
  staffType: text('staff_type').notNull().default('teacher'),
  jobTitleAr: text('job_title_ar').notNull(),
  jobTitleEn: text('job_title_en').notNull(),
  department: text('department').notNull(),
  subjectsTaught: jsonb('subjects_taught').$type<string[]>().default([]).notNull(),
  responsibilities: text('responsibilities').default(''),
  phone: text('phone').default(''),
  email: text('email').default(''),
  employmentStatus: text('employment_status').default('active').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const classes = pgTable('classes', {
  id: serial('id').primaryKey(),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id, { onDelete: 'cascade' })
    .notNull(),
  gradeId: integer('grade_id')
    .references(() => grades.id, { onDelete: 'cascade' })
    .notNull(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  section: text('section').notNull(),
  capacity: integer('capacity').default(30).notNull(),
  homeroomTeacherId: integer('homeroom_teacher_id').references(() => staffMembers.id, {
    onDelete: 'set null',
  }),
});

export const students = pgTable(
  'students',
  {
    id: serial('id').primaryKey(),
    studentCode: text('student_code').notNull().unique(),
    fullNameAr: text('full_name_ar').notNull(),
    fullNameEn: text('full_name_en').notNull(),
    dateOfBirth: text('date_of_birth').notNull(),
    gender: text('gender').notNull().default('male'),
    academicYearId: integer('academic_year_id')
      .references(() => academicYears.id)
      .notNull(),
    gradeId: integer('grade_id')
      .references(() => grades.id)
      .notNull(),
    classId: integer('class_id')
      .references(() => classes.id)
      .notNull(),
    parentName: text('parent_name').notNull(),
    parentRelation: text('parent_relation').default('الأب').notNull(),
    parentPhone: text('parent_phone').notNull(),
    parentEmail: text('parent_email').default(''),
    enrollmentStatus: text('enrollment_status').default('enrolled').notNull(),
    photoUrl: text('photo_url').default(''),
    notes: text('notes').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('students_class_idx').on(table.classId),
    index('students_grade_idx').on(table.gradeId),
  ]
);

// 4. Attendance & Audit Trail
export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    classId: integer('class_id')
      .references(() => classes.id, { onDelete: 'cascade' })
      .notNull(),
    academicYearId: integer('academic_year_id')
      .references(() => academicYears.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(),
    status: text('status').notNull(), // present, absent, late, excused, early_departure
    reason: text('reason').default(''),
    documentNote: text('document_note').default(''),
    recordedById: integer('recorded_by_id').references(() => users.id, { onDelete: 'set null' }),
    updatedById: integer('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_student_date_idx').on(table.studentId, table.date),
    index('attendance_date_idx').on(table.date),
    index('attendance_class_date_idx').on(table.classId, table.date),
  ]
);

export const attendanceAuditTrail = pgTable('attendance_audit_trail', {
  id: serial('id').primaryKey(),
  attendanceRecordId: integer('attendance_record_id')
    .references(() => attendanceRecords.id, { onDelete: 'cascade' })
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  previousStatus: text('previous_status').notNull(),
  newStatus: text('new_status').notNull(),
  changeReason: text('change_reason').default(''),
  changedById: integer('changed_by_id').references(() => users.id, { onDelete: 'set null' }),
  changedByName: text('changed_by_name').default(''),
  changedAt: timestamp('changed_at').defaultNow().notNull(),
});

// 5. Timetables & Curriculum Delivery
export const timetables = pgTable(
  'timetables',
  {
    id: serial('id').primaryKey(),
    academicYearId: integer('academic_year_id')
      .references(() => academicYears.id, { onDelete: 'cascade' })
      .notNull(),
    classId: integer('class_id')
      .references(() => classes.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    teacherId: integer('teacher_id')
      .references(() => staffMembers.id, { onDelete: 'cascade' })
      .notNull(),
    classroomId: integer('classroom_id')
      .references(() => classrooms.id, { onDelete: 'cascade' })
      .notNull(),
    dayOfWeek: text('day_of_week').notNull(), // Sun, Mon, Tue, Wed, Thu
    periodNumber: integer('period_number').notNull(),
    status: text('status').default('scheduled').notNull(), // scheduled, completed, postponed
    substituteTeacherId: integer('substitute_teacher_id').references(() => staffMembers.id, {
      onDelete: 'set null',
    }),
    curriculumTopic: text('curriculum_topic').default(''),
    notes: text('notes').default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('timetable_slot_idx').on(table.academicYearId, table.dayOfWeek, table.periodNumber),
  ]
);

// 6. Strategic Plan Management
export const strategicPlans = pgTable('strategic_plans', {
  id: serial('id').primaryKey(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  visionAr: text('vision_ar').notNull(),
  visionEn: text('vision_en').notNull(),
  missionAr: text('mission_ar').notNull(),
  missionEn: text('mission_en').notNull(),
  academicYearId: integer('academic_year_id')
    .references(() => academicYears.id)
    .notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const strategicGoals = pgTable('strategic_goals', {
  id: serial('id').primaryKey(),
  planId: integer('plan_id')
    .references(() => strategicPlans.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  descriptionAr: text('description_ar').default(''),
  descriptionEn: text('description_en').default(''),
  category: text('category').notNull(),
});

export const strategicObjectives = pgTable('strategic_objectives', {
  id: serial('id').primaryKey(),
  goalId: integer('goal_id')
    .references(() => strategicGoals.id, { onDelete: 'cascade' })
    .notNull(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  description: text('description').default(''),
  category: text('category').notNull(),
  responsiblePerson: text('responsible_person').notNull(),
  department: text('department').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  kpiName: text('kpi_name').notNull(),
  kpiUnit: text('kpi_unit').default('%').notNull(),
  targetValue: real('target_value').notNull(),
  actualValue: real('actual_value').default(0).notNull(),
  progressPercent: real('progress_percent').default(0).notNull(),
  status: text('status').default('not_started').notNull(), // not_started, in_progress, completed, delayed
  obstacles: text('obstacles').default(''),
  correctiveActions: text('corrective_actions').default(''),
  evidenceNote: text('evidence_note').default(''),
  notes: text('notes').default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const strategicActivities = pgTable('strategic_activities', {
  id: serial('id').primaryKey(),
  objectiveId: integer('objective_id')
    .references(() => strategicObjectives.id, { onDelete: 'cascade' })
    .notNull(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  responsiblePerson: text('responsible_person').notNull(),
  dueDate: text('due_date').notNull(),
  isCompleted: boolean('is_completed').default(false).notNull(),
  completedAt: timestamp('completed_at'),
});

// 7. Administrative Requests & Correspondence
export const administrativeRequests = pgTable('administrative_requests', {
  id: serial('id').primaryKey(),
  referenceNumber: text('reference_number').notNull().unique(),
  title: text('title').notNull(),
  requestType: text('request_type').notNull(),
  department: text('department').notNull(),
  priority: text('priority').default('medium').notNull(), // low, medium, high, urgent
  status: text('status').default('submitted').notNull(), // submitted, under_review, approved, rejected, in_progress, completed
  description: text('description').notNull(),
  attachmentName: text('attachment_name').default(''),
  requesterId: integer('requester_id').references(() => users.id, { onDelete: 'set null' }),
  requesterName: text('requester_name').notNull(),
  assignedTo: text('assigned_to').default('الشؤون الإدارية').notNull(),
  approvalLevel: integer('approval_level').default(1).notNull(),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const requestHistory = pgTable('request_history', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id')
    .references(() => administrativeRequests.id, { onDelete: 'cascade' })
    .notNull(),
  actionType: text('action_type').notNull(), // status_change, comment, approval, assignment
  fromStatus: text('from_status').default(''),
  toStatus: text('to_status').default(''),
  comment: text('comment').default(''),
  actorId: integer('actor_id').references(() => users.id, { onDelete: 'set null' }),
  actorName: text('actor_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 8. Textbook Inventory & Distribution
export const textbooks = pgTable('textbooks', {
  id: serial('id').primaryKey(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  isbn: text('isbn').notNull(),
  subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
  subjectName: text('subject_name').notNull(),
  gradeId: integer('grade_id').references(() => grades.id, { onDelete: 'set null' }),
  gradeName: text('grade_name').notNull(),
  edition: text('edition').default('2025-2026').notNull(),
  publisher: text('publisher').notNull(),
  totalStock: integer('total_stock').default(0).notNull(),
  distributedQty: integer('distributed_qty').default(0).notNull(),
  damagedQty: integer('damaged_qty').default(0).notNull(),
  missingQty: integer('missing_qty').default(0).notNull(),
  minThreshold: integer('min_threshold').default(15).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const textbookDistributions = pgTable(
  'textbook_distributions',
  {
    id: serial('id').primaryKey(),
    receiptNumber: text('receipt_number').notNull().unique(),
    textbookId: integer('textbook_id')
      .references(() => textbooks.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    academicYearId: integer('academic_year_id')
      .references(() => academicYears.id, { onDelete: 'cascade' })
      .notNull(),
    quantity: integer('quantity').default(1).notNull(),
    conditionStatus: text('condition_status').default('issued').notNull(), // issued, returned, damaged, missing, replaced
    distributedById: integer('distributed_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    distributedByName: text('distributed_by_name').notNull(),
    notes: text('notes').default(''),
    distributedAt: timestamp('distributed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('textbook_student_year_unique_idx').on(
      table.textbookId,
      table.studentId,
      table.academicYearId
    ),
  ]
);

// 9. School Library Management
export const libraryBooks = pgTable('library_books', {
  id: serial('id').primaryKey(),
  bookCode: text('book_code').notNull().unique(),
  isbn: text('isbn').notNull(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  author: text('author').notNull(),
  publisher: text('publisher').notNull(),
  publicationYear: integer('publication_year').notNull(),
  edition: text('edition').default('الأولى').notNull(),
  language: text('language').default('العربية').notNull(),
  category: text('category').notNull(),
  subject: text('subject').notNull(),
  keywords: text('keywords').default(''),
  shelfLocation: text('shelf_location').notNull(),
  totalCopies: integer('total_copies').default(1).notNull(),
  availableCopies: integer('available_copies').default(1).notNull(),
  coverUrl: text('cover_url').default(''),
  description: text('description').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookCopies = pgTable('book_copies', {
  id: serial('id').primaryKey(),
  bookId: integer('book_id')
    .references(() => libraryBooks.id, { onDelete: 'cascade' })
    .notNull(),
  barcode: text('barcode').notNull().unique(),
  qrCodeData: text('qr_code_data').notNull().unique(),
  status: text('status').default('available').notNull(), // available, borrowed, damaged, lost
  conditionNote: text('condition_note').default(''),
});

export const libraryMembers = pgTable('library_members', {
  id: serial('id').primaryKey(),
  memberCode: text('member_code').notNull().unique(),
  memberType: text('member_type').notNull(), // student, staff
  studentId: integer('student_id').references(() => students.id, { onDelete: 'set null' }),
  staffId: integer('staff_id').references(() => staffMembers.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  departmentOrGrade: text('department_or_grade').notNull(),
  phone: text('phone').default(''),
  maxBorrowLimit: integer('max_borrow_limit').default(3).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const borrowingRecords = pgTable('borrowing_records', {
  id: serial('id').primaryKey(),
  borrowCode: text('borrow_code').notNull().unique(),
  copyId: integer('copy_id')
    .references(() => bookCopies.id, { onDelete: 'cascade' })
    .notNull(),
  bookId: integer('book_id')
    .references(() => libraryBooks.id, { onDelete: 'cascade' })
    .notNull(),
  memberId: integer('member_id')
    .references(() => libraryMembers.id, { onDelete: 'cascade' })
    .notNull(),
  borrowDate: text('borrow_date').notNull(),
  dueDate: text('due_date').notNull(),
  returnDate: text('return_date'),
  renewCount: integer('renew_count').default(0).notNull(),
  status: text('status').default('borrowed').notNull(), // borrowed, returned, overdue, lost, damaged
  overdueFee: real('overdue_fee').default(0).notNull(),
  issuedByName: text('issued_by_name').notNull(),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Notifications, Audit Logs & System Settings
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  messageAr: text('message_ar').notNull(),
  messageEn: text('message_en').notNull(),
  category: text('category').notNull(), // attendance, library, textbooks, requests, strategic_plan, timetable, announcement
  severity: text('severity').default('info').notNull(), // info, warning, critical
  targetRole: text('target_role'),
  targetUserId: integer('target_user_id'),
  isRead: boolean('is_read').default(false).notNull(),
  linkModule: text('link_module').default('dashboard'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id'),
  userEmail: text('user_email').default(''),
  userName: text('user_name').default(''),
  action: text('action').notNull(),
  module: text('module').notNull(),
  entityId: text('entity_id').default(''),
  details: text('details').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const rolesRelations = relations(roles, ({ many }) => ({
  permissions: many(permissions),
  users: many(users),
}));

export const permissionsRelations = relations(permissions, ({ one }) => ({
  role: one(roles, {
    fields: [permissions.roleId],
    references: [roles.id],
  }),
}));

export const usersRelations = relations(users, ({ one }) => ({
  role: one(roles, {
    fields: [users.roleId],
    references: [roles.id],
  }),
}));

export const classesRelations = relations(classes, ({ one, many }) => ({
  academicYear: one(academicYears, {
    fields: [classes.academicYearId],
    references: [academicYears.id],
  }),
  grade: one(grades, {
    fields: [classes.gradeId],
    references: [grades.id],
  }),
  students: many(students),
}));

export const studentsRelations = relations(students, ({ one }) => ({
  academicYear: one(academicYears, {
    fields: [students.academicYearId],
    references: [academicYears.id],
  }),
  grade: one(grades, {
    fields: [students.gradeId],
    references: [grades.id],
  }),
  classRoom: one(classes, {
    fields: [students.classId],
    references: [classes.id],
  }),
}));

export const strategicPlansRelations = relations(strategicPlans, ({ many }) => ({
  goals: many(strategicGoals),
}));

export const strategicGoalsRelations = relations(strategicGoals, ({ one, many }) => ({
  plan: one(strategicPlans, {
    fields: [strategicGoals.planId],
    references: [strategicPlans.id],
  }),
  objectives: many(strategicObjectives),
}));

export const strategicObjectivesRelations = relations(strategicObjectives, ({ one, many }) => ({
  goal: one(strategicGoals, {
    fields: [strategicObjectives.goalId],
    references: [strategicGoals.id],
  }),
  activities: many(strategicActivities),
}));

export const strategicActivitiesRelations = relations(strategicActivities, ({ one }) => ({
  objective: one(strategicObjectives, {
    fields: [strategicActivities.objectiveId],
    references: [strategicObjectives.id],
  }),
}));

export const libraryBooksRelations = relations(libraryBooks, ({ many }) => ({
  copies: many(bookCopies),
}));

export const bookCopiesRelations = relations(bookCopies, ({ one }) => ({
  book: one(libraryBooks, {
    fields: [bookCopies.bookId],
    references: [libraryBooks.id],
  }),
}));
