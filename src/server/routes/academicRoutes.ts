import { Router } from 'express';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  academicYears,
  attendanceAuditTrail,
  attendanceRecords,
  classes,
  classrooms,
  grades,
  notifications,
  staffMembers,
  students,
  subjects,
  systemSettings,
  timetables,
} from '../../db/schema.ts';
import { AuthRequest, logAudit, requireAuth, requirePermission } from '../../middleware/auth.ts';

export const academicRouter = Router();

// --- Academic Setup (Years, Grades, Classes, Subjects, Classrooms) ---
academicRouter.get('/academic/meta', requireAuth, async (_req, res) => {
  try {
    const [yearsList, gradesList, classesList, subjectsList, classroomsList] = await Promise.all([
      db.select().from(academicYears).orderBy(desc(academicYears.isCurrent)),
      db.select().from(grades).orderBy(grades.levelOrder),
      db.select().from(classes),
      db.select().from(subjects),
      db.select().from(classrooms),
    ]);
    res.json({
      academicYears: yearsList,
      grades: gradesList,
      classes: classesList,
      subjects: subjectsList,
      classrooms: classroomsList,
    });
  } catch (error) {
    console.error('Error fetching academic meta:', error);
    res.status(500).json({ error: 'Failed to load academic metadata' });
  }
});

academicRouter.post('/academic-years', requireAuth, requirePermission('settings', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { name, semester, startDate, endDate, workingDays, periodsPerDay, periodDurationMinutes, isCurrent } = req.body;
    const created = await db.transaction(async (tx) => {
      if (isCurrent) {
        await tx.update(academicYears).set({ isCurrent: false });
      }
      const [row] = await tx
        .insert(academicYears)
        .values({
          name,
          semester: semester || 'الفصل الدراسي الأول',
          startDate,
          endDate,
          workingDays: workingDays || ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
          periodsPerDay: Number(periodsPerDay) || 7,
          periodDurationMinutes: Number(periodDurationMinutes) || 45,
          isCurrent: Boolean(isCurrent),
        })
        .returning();
      return row;
    });
    await logAudit(req.dbUser, 'CREATE_ACADEMIC_YEAR', 'settings', created.id, created.name);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating academic year:', error);
    res.status(500).json({ error: 'Failed to create academic year' });
  }
});

academicRouter.patch('/academic-years/:id/set-current', requireAuth, requirePermission('settings', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const updated = await db.transaction(async (tx) => {
      await tx.update(academicYears).set({ isCurrent: false });
      const [row] = await tx.update(academicYears).set({ isCurrent: true }).where(eq(academicYears.id, id)).returning();
      return row;
    });
    await logAudit(req.dbUser, 'SET_CURRENT_YEAR', 'settings', id, updated.name);
    res.json(updated);
  } catch (error) {
    console.error('Error setting current academic year:', error);
    res.status(500).json({ error: 'Failed to update academic year' });
  }
});

academicRouter.post('/classes', requireAuth, requirePermission('students', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { academicYearId, gradeId, nameAr, nameEn, section, capacity, homeroomTeacherId } = req.body;
    const [created] = await db
      .insert(classes)
      .values({
        academicYearId: Number(academicYearId),
        gradeId: Number(gradeId),
        nameAr,
        nameEn: nameEn || nameAr,
        section,
        capacity: Number(capacity) || 30,
        homeroomTeacherId: homeroomTeacherId ? Number(homeroomTeacherId) : null,
      })
      .returning();
    await logAudit(req.dbUser, 'CREATE_CLASS', 'students', created.id, nameAr);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating class:', error);
    res.status(500).json({ error: 'Failed to create class' });
  }
});

academicRouter.post('/subjects', requireAuth, requirePermission('timetable', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { code, nameAr, nameEn, department, weeklyHours } = req.body;
    const [created] = await db
      .insert(subjects)
      .values({ code, nameAr, nameEn: nameEn || nameAr, department, weeklyHours: Number(weeklyHours) || 4 })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating subject:', error);
    res.status(500).json({ error: 'Failed to create subject' });
  }
});

academicRouter.post('/classrooms', requireAuth, requirePermission('timetable', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { code, nameAr, nameEn, building, capacity, roomType } = req.body;
    const [created] = await db
      .insert(classrooms)
      .values({
        code,
        nameAr,
        nameEn: nameEn || nameAr,
        building: building || 'المبنى الرئيسي',
        capacity: Number(capacity) || 30,
        roomType: roomType || 'classroom',
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating classroom:', error);
    res.status(500).json({ error: 'Failed to create classroom' });
  }
});

// --- Students CRUD & Import ---
academicRouter.get('/students', requireAuth, requirePermission('students', 'canRead'), async (req, res) => {
  try {
    const gradeId = req.query.gradeId ? Number(req.query.gradeId) : null;
    const classId = req.query.classId ? Number(req.query.classId) : null;
    const yearId = req.query.academicYearId ? Number(req.query.academicYearId) : null;

    const conditions = [];
    if (gradeId) conditions.push(eq(students.gradeId, gradeId));
    if (classId) conditions.push(eq(students.classId, classId));
    if (yearId) conditions.push(eq(students.academicYearId, yearId));

    const [rows, gradeRows, classRows] = await Promise.all([
      conditions.length > 0
        ? db.select().from(students).where(and(...conditions)).orderBy(desc(students.id))
        : db.select().from(students).orderBy(desc(students.id)),
      db.select().from(grades),
      db.select().from(classes),
    ]);

    const gMap = new Map(gradeRows.map((g) => [g.id, g]));
    const cMap = new Map(classRows.map((c) => [c.id, c]));

    res.json(
      rows.map((s) => ({
        ...s,
        grade: gMap.get(s.gradeId) || null,
        classRoom: cMap.get(s.classId) || null,
      }))
    );
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
});

academicRouter.post('/students', requireAuth, requirePermission('students', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const code = b.studentCode || `STU-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const [created] = await db
      .insert(students)
      .values({
        studentCode: code,
        fullNameAr: b.fullNameAr,
        fullNameEn: b.fullNameEn || b.fullNameAr,
        dateOfBirth: b.dateOfBirth || '2010-01-01',
        gender: b.gender || 'male',
        academicYearId: Number(b.academicYearId),
        gradeId: Number(b.gradeId),
        classId: Number(b.classId),
        parentName: b.parentName,
        parentRelation: b.parentRelation || 'ولي الأمر',
        parentPhone: b.parentPhone,
        parentEmail: b.parentEmail || '',
        enrollmentStatus: b.enrollmentStatus || 'enrolled',
        notes: b.notes || '',
      })
      .returning();
    await logAudit(req.dbUser, 'CREATE_STUDENT', 'students', created.id, created.fullNameAr);
    res.status(201).json(created);
  } catch (error: any) {
    console.error('Error creating student:', error);
    if (error?.code === '23505') {
      return res.status(409).json({ error: 'Student code already exists' });
    }
    res.status(500).json({ error: 'Failed to create student' });
  }
});

academicRouter.put('/students/:id', requireAuth, requirePermission('students', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [updated] = await db
      .update(students)
      .set({
        fullNameAr: b.fullNameAr,
        fullNameEn: b.fullNameEn,
        dateOfBirth: b.dateOfBirth,
        gender: b.gender,
        gradeId: Number(b.gradeId),
        classId: Number(b.classId),
        parentName: b.parentName,
        parentRelation: b.parentRelation,
        parentPhone: b.parentPhone,
        parentEmail: b.parentEmail,
        enrollmentStatus: b.enrollmentStatus,
        notes: b.notes,
      })
      .where(eq(students.id, id))
      .returning();
    await logAudit(req.dbUser, 'UPDATE_STUDENT', 'students', id, updated.fullNameAr);
    res.json(updated);
  } catch (error) {
    console.error('Error updating student:', error);
    res.status(500).json({ error: 'Failed to update student' });
  }
});

academicRouter.delete('/students/:id', requireAuth, requirePermission('students', 'canDelete'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [deleted] = await db.delete(students).where(eq(students.id, id)).returning();
    await logAudit(req.dbUser, 'DELETE_STUDENT', 'students', id, deleted?.fullNameAr || String(id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Error deleting student:', error);
    res.status(500).json({ error: 'Failed to delete student' });
  }
});

academicRouter.post('/students/import', requireAuth, requirePermission('students', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { rows, academicYearId, defaultGradeId, defaultClassId } = req.body as {
      rows: Array<Record<string, string>>;
      academicYearId: number;
      defaultGradeId: number;
      defaultClassId: number;
    };
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'No student rows provided' });
    }
    let insertedCount = 0;
    let skippedCount = 0;
    for (const r of rows) {
      const code = String(r.studentCode || `STU-${Date.now()}-${Math.floor(Math.random() * 1000)}`).trim();
      const nameAr = String(r.fullNameAr || r.name || '').trim();
      if (!nameAr) {
        skippedCount++;
        continue;
      }
      try {
        await db
          .insert(students)
          .values({
            studentCode: code,
            fullNameAr: nameAr,
            fullNameEn: String(r.fullNameEn || nameAr),
            dateOfBirth: String(r.dateOfBirth || '2010-01-01'),
            gender: String(r.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male',
            academicYearId: Number(academicYearId),
            gradeId: Number(r.gradeId || defaultGradeId),
            classId: Number(r.classId || defaultClassId),
            parentName: String(r.parentName || 'ولي الأمر'),
            parentPhone: String(r.parentPhone || '+966500000000'),
            parentEmail: String(r.parentEmail || ''),
            enrollmentStatus: 'enrolled',
          })
          .onConflictDoNothing();
        insertedCount++;
      } catch {
        skippedCount++;
      }
    }
    await logAudit(req.dbUser, 'IMPORT_STUDENTS', 'students', insertedCount, `Imported ${insertedCount} students`);
    res.json({ insertedCount, skippedCount });
  } catch (error) {
    console.error('Error importing students:', error);
    res.status(500).json({ error: 'Failed to import students' });
  }
});

// --- Staff & Teachers CRUD ---
academicRouter.get('/staff', requireAuth, requirePermission('staff', 'canRead'), async (_req, res) => {
  try {
    const rows = await db.select().from(staffMembers).orderBy(desc(staffMembers.id));
    res.json(rows);
  } catch (error) {
    console.error('Error loading staff:', error);
    res.status(500).json({ error: 'Failed to fetch staff records' });
  }
});

academicRouter.post('/staff', requireAuth, requirePermission('staff', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const code = b.employeeCode || `EMP-${Math.floor(1000 + Math.random() * 9000)}`;
    const [created] = await db
      .insert(staffMembers)
      .values({
        employeeCode: code,
        fullNameAr: b.fullNameAr,
        fullNameEn: b.fullNameEn || b.fullNameAr,
        staffType: b.staffType || 'teacher',
        jobTitleAr: b.jobTitleAr,
        jobTitleEn: b.jobTitleEn || b.jobTitleAr,
        department: b.department,
        subjectsTaught: Array.isArray(b.subjectsTaught) ? b.subjectsTaught : [],
        responsibilities: b.responsibilities || '',
        phone: b.phone || '',
        email: b.email || '',
        employmentStatus: b.employmentStatus || 'active',
      })
      .returning();
    await logAudit(req.dbUser, 'CREATE_STAFF', 'staff', created.id, created.fullNameAr);
    res.status(201).json(created);
  } catch (error: any) {
    console.error('Error creating staff member:', error);
    if (error?.code === '23505') return res.status(409).json({ error: 'Employee code already exists' });
    res.status(500).json({ error: 'Failed to create staff member' });
  }
});

academicRouter.put('/staff/:id', requireAuth, requirePermission('staff', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [updated] = await db
      .update(staffMembers)
      .set({
        fullNameAr: b.fullNameAr,
        fullNameEn: b.fullNameEn,
        staffType: b.staffType,
        jobTitleAr: b.jobTitleAr,
        jobTitleEn: b.jobTitleEn,
        department: b.department,
        subjectsTaught: Array.isArray(b.subjectsTaught) ? b.subjectsTaught : [],
        responsibilities: b.responsibilities,
        phone: b.phone,
        email: b.email,
        employmentStatus: b.employmentStatus,
      })
      .where(eq(staffMembers.id, id))
      .returning();
    await logAudit(req.dbUser, 'UPDATE_STAFF', 'staff', id, updated.fullNameAr);
    res.json(updated);
  } catch (error) {
    console.error('Error updating staff:', error);
    res.status(500).json({ error: 'Failed to update staff member' });
  }
});

academicRouter.delete('/staff/:id', requireAuth, requirePermission('staff', 'canDelete'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(staffMembers).where(eq(staffMembers.id, id));
    await logAudit(req.dbUser, 'DELETE_STAFF', 'staff', id, `Deleted staff #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error deleting staff:', error);
    res.status(500).json({ error: 'Failed to delete staff member' });
  }
});

// --- Attendance Management ---
academicRouter.get('/attendance', requireAuth, requirePermission('attendance', 'canRead'), async (req, res) => {
  try {
    const dateFrom = req.query.dateFrom ? String(req.query.dateFrom) : null;
    const dateTo = req.query.dateTo ? String(req.query.dateTo) : null;
    const exactDate = req.query.date ? String(req.query.date) : null;
    const classId = req.query.classId ? Number(req.query.classId) : null;
    const studentId = req.query.studentId ? Number(req.query.studentId) : null;
    const status = req.query.status ? String(req.query.status) : null;

    const conditions = [];
    if (exactDate) conditions.push(eq(attendanceRecords.date, exactDate));
    if (dateFrom) conditions.push(gte(attendanceRecords.date, dateFrom));
    if (dateTo) conditions.push(lte(attendanceRecords.date, dateTo));
    if (classId) conditions.push(eq(attendanceRecords.classId, classId));
    if (studentId) conditions.push(eq(attendanceRecords.studentId, studentId));
    if (status) conditions.push(eq(attendanceRecords.status, status));

    const [records, allStudents, allClasses, allAudits] = await Promise.all([
      conditions.length > 0
        ? db.select().from(attendanceRecords).where(and(...conditions)).orderBy(desc(attendanceRecords.date))
        : db.select().from(attendanceRecords).orderBy(desc(attendanceRecords.date)).limit(300),
      db.select().from(students),
      db.select().from(classes),
      db.select().from(attendanceAuditTrail).orderBy(desc(attendanceAuditTrail.changedAt)),
    ]);

    const sMap = new Map(allStudents.map((s) => [s.id, s]));
    const cMap = new Map(allClasses.map((c) => [c.id, c]));

    res.json(
      records.map((r) => ({
        ...r,
        student: sMap.get(r.studentId) || null,
        classRoom: cMap.get(r.classId) || null,
        auditTrail: allAudits.filter((a) => a.attendanceRecordId === r.id),
      }))
    );
  } catch (error) {
    console.error('Error loading attendance:', error);
    res.status(500).json({ error: 'Failed to load attendance records' });
  }
});

academicRouter.get('/attendance/analytics', requireAuth, requirePermission('attendance', 'canRead'), async (_req, res) => {
  try {
    const [allRecords, allStudents, allClasses, thresholdRow] = await Promise.all([
      db.select().from(attendanceRecords),
      db.select().from(students),
      db.select().from(classes),
      db.select().from(systemSettings).where(eq(systemSettings.key, 'absence_alert_threshold')),
    ]);

    const threshold = Number(thresholdRow[0]?.value || 3);
    const cMap = new Map(allClasses.map((c) => [c.id, c]));

    const studentStats = allStudents.map((stu) => {
      const recs = allRecords.filter((r) => r.studentId === stu.id);
      const total = recs.length;
      const present = recs.filter((r) => r.status === 'present').length;
      const absent = recs.filter((r) => r.status === 'absent').length;
      const late = recs.filter((r) => r.status === 'late').length;
      const excused = recs.filter((r) => r.status === 'excused').length;
      const early = recs.filter((r) => r.status === 'early_departure').length;
      const rate = total > 0 ? Math.round(((present + late) / total) * 1000) / 10 : 100;
      return {
        studentId: stu.id,
        studentCode: stu.studentCode,
        fullNameAr: stu.fullNameAr,
        fullNameEn: stu.fullNameEn,
        classId: stu.classId,
        classNameAr: cMap.get(stu.classId)?.nameAr || '',
        classNameEn: cMap.get(stu.classId)?.nameEn || '',
        totalDays: total,
        present,
        absent,
        late,
        excused,
        earlyDeparture: early,
        attendanceRate: rate,
        absenceRate: total > 0 ? Math.round((absent / total) * 1000) / 10 : 0,
        excessiveAlert: absent >= threshold,
      };
    });

    const alerts = studentStats.filter((s) => s.excessiveAlert);
    res.json({ threshold, studentStats, alerts });
  } catch (error) {
    console.error('Error computing attendance analytics:', error);
    res.status(500).json({ error: 'Failed to compute attendance analytics' });
  }
});

academicRouter.post('/attendance/bulk', requireAuth, requirePermission('attendance', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { date, classId, academicYearId, entries } = req.body as {
      date: string;
      classId: number;
      academicYearId: number;
      entries: Array<{ studentId: number; status: string; reason?: string; documentNote?: string }>;
    };

    if (!date || !classId || !Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: 'Date, classId, and entries are required' });
    }

    const thresholdRow = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'absence_alert_threshold'));
    const threshold = Number(thresholdRow[0]?.value || 3);

    const saved = await db.transaction(async (tx) => {
      const results = [];
      for (const entry of entries) {
        const existing = await tx
          .select()
          .from(attendanceRecords)
          .where(and(eq(attendanceRecords.studentId, entry.studentId), eq(attendanceRecords.date, date)));

        if (existing.length > 0) {
          const prev = existing[0];
          const [updated] = await tx
            .update(attendanceRecords)
            .set({
              status: entry.status,
              reason: entry.reason ?? prev.reason,
              documentNote: entry.documentNote ?? prev.documentNote,
              updatedById: req.dbUser?.id ?? null,
              updatedAt: new Date(),
            })
            .where(eq(attendanceRecords.id, prev.id))
            .returning();

          if (prev.status !== entry.status) {
            await tx.insert(attendanceAuditTrail).values({
              attendanceRecordId: prev.id,
              studentId: entry.studentId,
              previousStatus: prev.status,
              newStatus: entry.status,
              changeReason: entry.reason || 'تحديث عبر كشف التحضير الجماعي',
              changedById: req.dbUser?.id ?? null,
              changedByName: req.dbUser?.fullName || '',
            });
          }
          results.push(updated);
        } else {
          const [inserted] = await tx
            .insert(attendanceRecords)
            .values({
              studentId: entry.studentId,
              classId: Number(classId),
              academicYearId: Number(academicYearId),
              date,
              status: entry.status,
              reason: entry.reason || '',
              documentNote: entry.documentNote || '',
              recordedById: req.dbUser?.id ?? null,
            })
            .returning();
          results.push(inserted);
        }

        if (entry.status === 'absent') {
          const absCountRows = await tx
            .select()
            .from(attendanceRecords)
            .where(and(eq(attendanceRecords.studentId, entry.studentId), eq(attendanceRecords.status, 'absent')));
          if (absCountRows.length >= threshold) {
            const [stu] = await tx.select().from(students).where(eq(students.id, entry.studentId));
            if (stu) {
              await tx.insert(notifications).values({
                titleAr: `تنبيه تجاوز حد الغياب: ${stu.fullNameAr}`,
                titleEn: `Excessive Absence Alert: ${stu.fullNameEn}`,
                messageAr: `وصل غياب الطالب ${stu.fullNameAr} إلى ${absCountRows.length} أيام (الحد المقرر: ${threshold}).`,
                messageEn: `Student ${stu.fullNameEn} has reached ${absCountRows.length} absences (threshold: ${threshold}).`,
                category: 'attendance',
                severity: 'critical',
                linkModule: 'attendance',
              });
            }
          }
        }
      }
      return results;
    });

    await logAudit(req.dbUser, 'RECORD_BULK_ATTENDANCE', 'attendance', classId, `Recorded ${saved.length} entries for ${date}`);
    res.json({ count: saved.length, records: saved });
  } catch (error) {
    console.error('Error recording bulk attendance:', error);
    res.status(500).json({ error: 'Failed to save attendance records' });
  }
});

academicRouter.put('/attendance/:id', requireAuth, requirePermission('attendance', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { status, reason, documentNote, changeReason } = req.body;
    const updated = await db.transaction(async (tx) => {
      const [prev] = await tx.select().from(attendanceRecords).where(eq(attendanceRecords.id, id));
      if (!prev) return null;

      const [row] = await tx
        .update(attendanceRecords)
        .set({
          status,
          reason: reason ?? prev.reason,
          documentNote: documentNote ?? prev.documentNote,
          updatedById: req.dbUser?.id ?? null,
          updatedAt: new Date(),
        })
        .where(eq(attendanceRecords.id, id))
        .returning();

      await tx.insert(attendanceAuditTrail).values({
        attendanceRecordId: id,
        studentId: prev.studentId,
        previousStatus: prev.status,
        newStatus: status,
        changeReason: changeReason || reason || 'تعديل فردي للسجل',
        changedById: req.dbUser?.id ?? null,
        changedByName: req.dbUser?.fullName || '',
      });
      return row;
    });
    if (!updated) return res.status(404).json({ error: 'Attendance record not found' });
    await logAudit(req.dbUser, 'UPDATE_ATTENDANCE', 'attendance', id, `Changed to ${status}`);
    res.json(updated);
  } catch (error) {
    console.error('Error updating attendance record:', error);
    res.status(500).json({ error: 'Failed to update attendance record' });
  }
});

academicRouter.post('/attendance/import', requireAuth, requirePermission('attendance', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { rows, academicYearId } = req.body as {
      rows: Array<{ studentCode: string; date: string; status: string; reason?: string }>;
      academicYearId: number;
    };
    const allStudents = await db.select().from(students);
    const codeMap = new Map(allStudents.map((s) => [s.studentCode.trim(), s]));
    let imported = 0;
    let duplicates = 0;
    let notFound = 0;

    for (const r of rows || []) {
      const stu = codeMap.get(String(r.studentCode || '').trim());
      if (!stu) {
        notFound++;
        continue;
      }
      const dt = String(r.date || '').trim();
      const existing = await db
        .select()
        .from(attendanceRecords)
        .where(and(eq(attendanceRecords.studentId, stu.id), eq(attendanceRecords.date, dt)));
      if (existing.length > 0) {
        duplicates++;
        continue;
      }
      await db.insert(attendanceRecords).values({
        studentId: stu.id,
        classId: stu.classId,
        academicYearId: Number(academicYearId),
        date: dt,
        status: r.status || 'present',
        reason: r.reason || '',
        recordedById: req.dbUser?.id ?? null,
      });
      imported++;
    }
    await logAudit(req.dbUser, 'IMPORT_ATTENDANCE', 'attendance', imported, `Imported ${imported} records`);
    res.json({ imported, duplicates, notFound });
  } catch (error) {
    console.error('Error importing attendance:', error);
    res.status(500).json({ error: 'Failed to import attendance' });
  }
});

// --- Timetable & Curriculum Delivery ---
async function detectTimetableConflicts(params: {
  academicYearId: number;
  dayOfWeek: string;
  periodNumber: number;
  classId: number;
  teacherId: number;
  classroomId: number;
  excludeId?: number;
}) {
  const sameSlot = await db
    .select()
    .from(timetables)
    .where(
      and(
        eq(timetables.academicYearId, params.academicYearId),
        eq(timetables.dayOfWeek, params.dayOfWeek),
        eq(timetables.periodNumber, params.periodNumber)
      )
    );

  const conflicts: Array<{ type: 'teacher' | 'classroom' | 'class'; messageAr: string; messageEn: string }> = [];
  for (const slot of sameSlot) {
    if (params.excludeId && slot.id === params.excludeId) continue;
    if (slot.teacherId === params.teacherId) {
      conflicts.push({
        type: 'teacher',
        messageAr: 'تعارض: المعلم مسند لحصة أخرى في نفس اليوم والوقت',
        messageEn: 'Conflict: Teacher is already assigned to another class at this period',
      });
    }
    if (slot.classroomId === params.classroomId) {
      conflicts.push({
        type: 'classroom',
        messageAr: 'تعارض: القاعة الدراسية محجوزة لحصة أخرى في نفس الوقت',
        messageEn: 'Conflict: Classroom is already booked for another lesson at this period',
      });
    }
    if (slot.classId === params.classId) {
      conflicts.push({
        type: 'class',
        messageAr: 'تعارض: الفصل الدراسي لديه حصة أخرى مسجلة في نفس الوقت',
        messageEn: 'Conflict: Class already has a scheduled lesson at this period',
      });
    }
  }
  return conflicts;
}

academicRouter.get('/timetable', requireAuth, requirePermission('timetable', 'canRead'), async (req, res) => {
  try {
    const [slots, allClasses, allSubjects, allStaff, allRooms] = await Promise.all([
      db.select().from(timetables),
      db.select().from(classes),
      db.select().from(subjects),
      db.select().from(staffMembers),
      db.select().from(classrooms),
    ]);

    const cMap = new Map(allClasses.map((c) => [c.id, c]));
    const subMap = new Map(allSubjects.map((s) => [s.id, s]));
    const stMap = new Map(allStaff.map((t) => [t.id, t]));
    const rMap = new Map(allRooms.map((r) => [r.id, r]));

    const yearId = req.query.academicYearId ? Number(req.query.academicYearId) : null;
    const classId = req.query.classId ? Number(req.query.classId) : null;
    const teacherId = req.query.teacherId ? Number(req.query.teacherId) : null;

    const filtered = slots.filter((s) => {
      if (yearId && s.academicYearId !== yearId) return false;
      if (classId && s.classId !== classId) return false;
      if (teacherId && s.teacherId !== teacherId) return false;
      return true;
    });

    res.json(
      filtered.map((s) => ({
        ...s,
        classRoom: cMap.get(s.classId) || null,
        subject: subMap.get(s.subjectId) || null,
        teacher: stMap.get(s.teacherId) || null,
        substituteTeacher: s.substituteTeacherId ? stMap.get(s.substituteTeacherId) || null : null,
        classroom: rMap.get(s.classroomId) || null,
      }))
    );
  } catch (error) {
    console.error('Error loading timetable:', error);
    res.status(500).json({ error: 'Failed to load timetable' });
  }
});

academicRouter.post('/timetable', requireAuth, requirePermission('timetable', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const conflicts = await detectTimetableConflicts({
      academicYearId: Number(b.academicYearId),
      dayOfWeek: b.dayOfWeek,
      periodNumber: Number(b.periodNumber),
      classId: Number(b.classId),
      teacherId: Number(b.teacherId),
      classroomId: Number(b.classroomId),
    });

    if (conflicts.length > 0) {
      await db.insert(notifications).values({
        titleAr: 'تنبيه تعارض في الجدول المدرسي',
        titleEn: 'Timetable Conflict Detected',
        messageAr: conflicts.map((c) => c.messageAr).join(' | '),
        messageEn: conflicts.map((c) => c.messageEn).join(' | '),
        category: 'timetable',
        severity: 'warning',
        linkModule: 'timetable',
      });
      return res.status(409).json({ error: 'Scheduling conflict detected', conflicts });
    }

    const [created] = await db
      .insert(timetables)
      .values({
        academicYearId: Number(b.academicYearId),
        classId: Number(b.classId),
        subjectId: Number(b.subjectId),
        teacherId: Number(b.teacherId),
        classroomId: Number(b.classroomId),
        dayOfWeek: b.dayOfWeek,
        periodNumber: Number(b.periodNumber),
        status: b.status || 'scheduled',
        substituteTeacherId: b.substituteTeacherId ? Number(b.substituteTeacherId) : null,
        curriculumTopic: b.curriculumTopic || '',
        notes: b.notes || '',
      })
      .returning();

    await logAudit(req.dbUser, 'CREATE_TIMETABLE_SLOT', 'timetable', created.id, `${b.dayOfWeek} P${b.periodNumber}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating timetable slot:', error);
    res.status(500).json({ error: 'Failed to create timetable slot' });
  }
});

academicRouter.put('/timetable/:id', requireAuth, requirePermission('timetable', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(timetables).where(eq(timetables.id, id));
    if (!existing) return res.status(404).json({ error: 'Slot not found' });

    const b = req.body;
    const nextDay = b.dayOfWeek ?? existing.dayOfWeek;
    const nextPeriod = b.periodNumber !== undefined ? Number(b.periodNumber) : existing.periodNumber;
    const nextClass = b.classId !== undefined ? Number(b.classId) : existing.classId;
    const nextTeacher = b.teacherId !== undefined ? Number(b.teacherId) : existing.teacherId;
    const nextRoom = b.classroomId !== undefined ? Number(b.classroomId) : existing.classroomId;

    const conflicts = await detectTimetableConflicts({
      academicYearId: existing.academicYearId,
      dayOfWeek: nextDay,
      periodNumber: nextPeriod,
      classId: nextClass,
      teacherId: nextTeacher,
      classroomId: nextRoom,
      excludeId: id,
    });

    if (conflicts.length > 0) {
      return res.status(409).json({ error: 'Scheduling conflict detected', conflicts });
    }

    const [updated] = await db
      .update(timetables)
      .set({
        dayOfWeek: nextDay,
        periodNumber: nextPeriod,
        classId: nextClass,
        subjectId: b.subjectId !== undefined ? Number(b.subjectId) : existing.subjectId,
        teacherId: nextTeacher,
        classroomId: nextRoom,
        status: b.status ?? existing.status,
        substituteTeacherId:
          b.substituteTeacherId !== undefined
            ? b.substituteTeacherId
              ? Number(b.substituteTeacherId)
              : null
            : existing.substituteTeacherId,
        curriculumTopic: b.curriculumTopic ?? existing.curriculumTopic,
        notes: b.notes ?? existing.notes,
        updatedAt: new Date(),
      })
      .where(eq(timetables.id, id))
      .returning();

    await logAudit(req.dbUser, 'UPDATE_TIMETABLE_SLOT', 'timetable', id, `${nextDay} P${nextPeriod} (${updated.status})`);
    res.json(updated);
  } catch (error) {
    console.error('Error updating timetable slot:', error);
    res.status(500).json({ error: 'Failed to update timetable slot' });
  }
});

academicRouter.delete('/timetable/:id', requireAuth, requirePermission('timetable', 'canDelete'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(timetables).where(eq(timetables.id, id));
    await logAudit(req.dbUser, 'DELETE_TIMETABLE_SLOT', 'timetable', id, `Deleted slot #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error deleting timetable slot:', error);
    res.status(500).json({ error: 'Failed to delete timetable slot' });
  }
});
