import { Router } from 'express';
import { desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  academicYears,
  administrativeRequests,
  attendanceRecords,
  auditLogs,
  borrowingRecords,
  classes,
  classrooms,
  grades,
  libraryBooks,
  notifications,
  permissions,
  roles,
  staffMembers,
  strategicObjectives,
  strategicPlans,
  students,
  subjects,
  systemSettings,
  textbookDistributions,
  textbooks,
  timetables,
  users,
} from '../../db/schema.ts';
import {
  clearSchoolOperationalData,
  seedDemoSchoolData,
  seedRolesAndPermissions,
} from '../../db/seed.ts';
import {
  AuthRequest,
  loadRolePermissions,
  logAudit,
  requireAuth,
  requirePermission,
} from '../../middleware/auth.ts';

export const coreRouter = Router();

coreRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const allRoles = await db.select().from(roles);
    const years = await db.select().from(academicYears).orderBy(desc(academicYears.isCurrent));
    const settingsRows = await db.select().from(systemSettings);
    const settingsMap: Record<string, string> = {};
    for (const s of settingsRows) settingsMap[s.key] = s.value;

    res.json({
      user: req.dbUser,
      permissions: req.permissions,
      roles: allRoles,
      academicYears: years,
      settings: settingsMap,
    });
  } catch (error) {
    console.error('Error in /api/me:', error);
    res.status(500).json({ error: 'Failed to load user profile' });
  }
});

coreRouter.get('/dashboard', requireAuth, requirePermission('dashboard', 'canRead'), async (req: AuthRequest, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [
      allStudents,
      allStaff,
      allClasses,
      allAttendance,
      allRequests,
      allTextbooks,
      allDistributions,
      allBorrowings,
      allObjectives,
      recentNotifs,
      recentLogs,
      settingsRows,
    ] = await Promise.all([
      db.select().from(students),
      db.select().from(staffMembers),
      db.select().from(classes),
      db.select().from(attendanceRecords),
      db.select().from(administrativeRequests),
      db.select().from(textbooks),
      db.select().from(textbookDistributions),
      db.select().from(borrowingRecords),
      db.select().from(strategicObjectives),
      db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(8),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(10),
      db.select().from(systemSettings),
    ]);

    const enrolledStudents = allStudents.filter((s) => s.enrollmentStatus === 'enrolled');
    const teachersCount = allStaff.filter((s) => s.staffType === 'teacher' && s.employmentStatus === 'active').length;
    const adminStaffCount = allStaff.filter((s) => s.staffType === 'admin' && s.employmentStatus === 'active').length;

    const todayRecords = allAttendance.filter((a) => a.date === today);
    const latestDate =
      todayRecords.length > 0
        ? today
        : allAttendance.map((a) => a.date).sort().reverse()[0] || today;
    const latestAttendance = allAttendance.filter((a) => a.date === latestDate);

    const presentCount = latestAttendance.filter((a) => a.status === 'present').length;
    const absentCount = latestAttendance.filter((a) => a.status === 'absent').length;
    const lateCount = latestAttendance.filter((a) => a.status === 'late').length;
    const excusedCount = latestAttendance.filter((a) => a.status === 'excused').length;
    const totalAttended = latestAttendance.length;
    const todayAttendanceRate =
      totalAttended > 0
        ? Math.round(((presentCount + lateCount) / totalAttended) * 1000) / 10
        : 0;

    const pendingRequestsCount = allRequests.filter((r) =>
      ['submitted', 'under_review', 'in_progress'].includes(r.status)
    ).length;

    const booksDistributedCount = allTextbooks.reduce((acc, b) => acc + b.distributedQty, 0) || allDistributions.reduce((acc, d) => acc + d.quantity, 0);
    const currentlyBorrowedCount = allBorrowings.filter((b) => b.status === 'borrowed' || b.status === 'overdue').length;
    const overdueBooksCount = allBorrowings.filter(
      (b) => b.status === 'overdue' || (b.status === 'borrowed' && b.dueDate < today)
    ).length;

    const strategicCompletionPct =
      allObjectives.length > 0
        ? Math.round(
            (allObjectives.reduce((acc, o) => acc + o.progressPercent, 0) / allObjectives.length) * 10
          ) / 10
        : 0;

    // Attendance trend by date (last 7 distinct dates)
    const distinctDates = Array.from(new Set(allAttendance.map((a) => a.date))).sort().slice(-7);
    const attendanceTrend = distinctDates.map((dt) => {
      const dayRecs = allAttendance.filter((a) => a.date === dt);
      const p = dayRecs.filter((a) => a.status === 'present').length;
      const ab = dayRecs.filter((a) => a.status === 'absent').length;
      const lt = dayRecs.filter((a) => a.status === 'late').length;
      const ex = dayRecs.filter((a) => a.status === 'excused').length;
      const rate = dayRecs.length > 0 ? Math.round(((p + lt) / dayRecs.length) * 100) : 0;
      return { date: dt.slice(5), fullDate: dt, present: p, absent: ab, late: lt, excused: ex, rate };
    });

    // Monthly / status breakdown for absence chart
    const absenceBreakdown = [
      { status: 'absent', labelAr: 'غياب غير مبرر', labelEn: 'Absent', count: allAttendance.filter((a) => a.status === 'absent').length },
      { status: 'late', labelAr: 'تأخر', labelEn: 'Late', count: allAttendance.filter((a) => a.status === 'late').length },
      { status: 'excused', labelAr: 'غياب بعذر', labelEn: 'Excused', count: allAttendance.filter((a) => a.status === 'excused').length },
      { status: 'early_departure', labelAr: 'انصراف مبكر', labelEn: 'Early Departure', count: allAttendance.filter((a) => a.status === 'early_departure').length },
    ];

    // Request status chart
    const requestStatuses = ['submitted', 'under_review', 'approved', 'in_progress', 'completed', 'rejected'];
    const requestStatusChart = requestStatuses.map((st) => ({
      status: st,
      count: allRequests.filter((r) => r.status === st).length,
    }));

    // Library borrowing stats
    const libraryStats = [
      { status: 'borrowed', count: allBorrowings.filter((b) => b.status === 'borrowed').length },
      { status: 'overdue', count: overdueBooksCount },
      { status: 'returned', count: allBorrowings.filter((b) => b.status === 'returned').length },
    ];

    const settingsMap: Record<string, string> = {};
    for (const s of settingsRows) settingsMap[s.key] = s.value;
    let upcomingEvents: Array<{ id: string; date: string; titleAr: string; titleEn: string; type: string }> = [];
    try {
      if (settingsMap.academic_events) {
        upcomingEvents = JSON.parse(settingsMap.academic_events);
      }
    } catch {
      upcomingEvents = [];
    }

    res.json({
      kpis: {
        totalStudents: enrolledStudents.length,
        totalTeachers: teachersCount,
        totalAdminStaff: adminStaffCount,
        activeClasses: allClasses.length,
        attendanceDate: latestDate,
        todayAttendanceRate,
        absentStudents: absentCount,
        lateStudents: lateCount,
        excusedStudents: excusedCount,
        presentStudents: presentCount,
        pendingRequests: pendingRequestsCount,
        booksDistributed: booksDistributedCount,
        booksCurrentlyBorrowed: currentlyBorrowedCount,
        overdueLibraryBooks: overdueBooksCount,
        strategicPlanCompletion: strategicCompletionPct,
      },
      charts: {
        attendanceTrend,
        absenceBreakdown,
        requestStatusChart,
        libraryStats,
      },
      notifications: recentNotifs,
      recentActivities: recentLogs,
      upcomingEvents,
    });
  } catch (error) {
    console.error('Error in /api/dashboard:', error);
    res.status(500).json({ error: 'Failed to load dashboard statistics' });
  }
});

coreRouter.get('/search', requireAuth, async (req: AuthRequest, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q || q.length < 2) {
      return res.json({ students: [], staff: [], books: [], textbooks: [], requests: [], objectives: [] });
    }
    const pattern = `%${q}%`;

    const [foundStudents, foundStaff, foundBooks, foundTextbooks, foundRequests, foundObjectives] = await Promise.all([
      req.permissions?.students?.canRead
        ? db
            .select()
            .from(students)
            .where(or(ilike(students.fullNameAr, pattern), ilike(students.fullNameEn, pattern), ilike(students.studentCode, pattern)))
            .limit(5)
        : Promise.resolve([]),
      req.permissions?.staff?.canRead
        ? db
            .select()
            .from(staffMembers)
            .where(or(ilike(staffMembers.fullNameAr, pattern), ilike(staffMembers.fullNameEn, pattern), ilike(staffMembers.employeeCode, pattern)))
            .limit(5)
        : Promise.resolve([]),
      req.permissions?.library?.canRead
        ? db
            .select()
            .from(libraryBooks)
            .where(or(ilike(libraryBooks.titleAr, pattern), ilike(libraryBooks.titleEn, pattern), ilike(libraryBooks.author, pattern), ilike(libraryBooks.isbn, pattern)))
            .limit(5)
        : Promise.resolve([]),
      req.permissions?.textbooks?.canRead
        ? db
            .select()
            .from(textbooks)
            .where(or(ilike(textbooks.titleAr, pattern), ilike(textbooks.titleEn, pattern), ilike(textbooks.isbn, pattern)))
            .limit(5)
        : Promise.resolve([]),
      req.permissions?.requests?.canRead
        ? db
            .select()
            .from(administrativeRequests)
            .where(or(ilike(administrativeRequests.title, pattern), ilike(administrativeRequests.referenceNumber, pattern), ilike(administrativeRequests.requesterName, pattern)))
            .limit(5)
        : Promise.resolve([]),
      req.permissions?.strategic_plan?.canRead
        ? db
            .select()
            .from(strategicObjectives)
            .where(or(ilike(strategicObjectives.titleAr, pattern), ilike(strategicObjectives.titleEn, pattern)))
            .limit(5)
        : Promise.resolve([]),
    ]);

    res.json({
      students: foundStudents,
      staff: foundStaff,
      books: foundBooks,
      textbooks: foundTextbooks,
      requests: foundRequests,
      objectives: foundObjectives,
    });
  } catch (error) {
    console.error('Error in global search:', error);
    res.status(500).json({ error: 'Search failed' });
  }
});

// Notifications
coreRouter.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(50);
    res.json(list);
  } catch (error) {
    console.error('Error loading notifications:', error);
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

coreRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Error marking notification read:', error);
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

coreRouter.post('/notifications/read-all', requireAuth, async (_req: AuthRequest, res) => {
  try {
    await db.update(notifications).set({ isRead: true });
    res.json({ ok: true });
  } catch (error) {
    console.error('Error marking all notifications read:', error);
    res.status(500).json({ error: 'Failed to update notifications' });
  }
});

coreRouter.post('/notifications', requireAuth, requirePermission('settings', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const { titleAr, titleEn, messageAr, messageEn, category, severity, linkModule } = req.body;
    const [created] = await db
      .insert(notifications)
      .values({
        titleAr,
        titleEn: titleEn || titleAr,
        messageAr,
        messageEn: messageEn || messageAr,
        category: category || 'announcement',
        severity: severity || 'info',
        linkModule: linkModule || 'dashboard',
      })
      .returning();
    await logAudit(req.dbUser, 'CREATE_ANNOUNCEMENT', 'notifications', created.id, titleAr);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating announcement:', error);
    res.status(500).json({ error: 'Failed to create notification' });
  }
});

// Audit Logs
coreRouter.get('/audit-logs', requireAuth, requirePermission('settings', 'canRead'), async (_req, res) => {
  try {
    const logs = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100);
    res.json(logs);
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// System Settings
coreRouter.get('/settings', requireAuth, async (_req, res) => {
  try {
    const rows = await db.select().from(systemSettings);
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    res.json(map);
  } catch (error) {
    console.error('Error loading settings:', error);
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

coreRouter.put('/settings', requireAuth, requirePermission('settings', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const updates = req.body as Record<string, string>;
    for (const [key, value] of Object.entries(updates)) {
      await db
        .insert(systemSettings)
        .values({ key, value: String(value), updatedAt: new Date() })
        .onConflictDoUpdate({
          target: systemSettings.key,
          set: { value: String(value), updatedAt: new Date() },
        });
    }
    await logAudit(req.dbUser, 'UPDATE_SETTINGS', 'settings', 'system', Object.keys(updates).join(', '));
    res.json({ ok: true });
  } catch (error) {
    console.error('Error saving settings:', error);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

// Users, Roles & Permissions (RBAC Management)
coreRouter.get('/roles', requireAuth, requirePermission('users', 'canRead'), async (_req, res) => {
  try {
    const allRoles = await db.select().from(roles);
    const allPerms = await db.select().from(permissions);
    const enriched = allRoles.map((r) => ({
      ...r,
      permissions: allPerms.filter((p) => p.roleId === r.id),
    }));
    res.json(enriched);
  } catch (error) {
    console.error('Error fetching roles:', error);
    res.status(500).json({ error: 'Failed to load roles' });
  }
});

coreRouter.put('/roles/:roleId/permissions', requireAuth, requirePermission('users', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const roleId = Number(req.params.roleId);
    const { module, canCreate, canRead, canUpdate, canDelete, canApprove, canExport } = req.body;
    await db
      .insert(permissions)
      .values({
        roleId,
        module,
        canCreate: Boolean(canCreate),
        canRead: Boolean(canRead),
        canUpdate: Boolean(canUpdate),
        canDelete: Boolean(canDelete),
        canApprove: Boolean(canApprove),
        canExport: Boolean(canExport),
      })
      .onConflictDoUpdate({
        target: [permissions.roleId, permissions.module],
        set: {
          canCreate: Boolean(canCreate),
          canRead: Boolean(canRead),
          canUpdate: Boolean(canUpdate),
          canDelete: Boolean(canDelete),
          canApprove: Boolean(canApprove),
          canExport: Boolean(canExport),
        },
      });
    const updatedMatrix = await loadRolePermissions(roleId);
    await logAudit(req.dbUser, 'UPDATE_PERMISSION', 'users', roleId, `Updated ${module} permissions`);
    res.json({ ok: true, permissions: updatedMatrix });
  } catch (error) {
    console.error('Error updating permissions:', error);
    res.status(500).json({ error: 'Failed to update permissions' });
  }
});

coreRouter.get('/users', requireAuth, requirePermission('users', 'canRead'), async (_req, res) => {
  try {
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    const allRoles = await db.select().from(roles);
    const roleMap = new Map(allRoles.map((r) => [r.id, r]));
    res.json(
      allUsers.map((u) => ({
        ...u,
        role: roleMap.get(u.roleId) || null,
      }))
    );
  } catch (error) {
    console.error('Error loading users:', error);
    res.status(500).json({ error: 'Failed to load users' });
  }
});

coreRouter.patch('/users/:id', requireAuth, requirePermission('users', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { roleId, isActive, department, fullName } = req.body;
    const [updated] = await db
      .update(users)
      .set({
        ...(roleId !== undefined ? { roleId: Number(roleId) } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(department !== undefined ? { department: String(department) } : {}),
        ...(fullName !== undefined ? { fullName: String(fullName) } : {}),
      })
      .where(eq(users.id, id))
      .returning();
    await logAudit(req.dbUser, 'UPDATE_USER', 'users', id, `Updated user ${updated.email}`);
    res.json(updated);
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Data Backup, Demo Seed & Reset
coreRouter.post('/admin/seed-demo', requireAuth, requirePermission('settings', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    await seedRolesAndPermissions();
    await clearSchoolOperationalData();
    await seedDemoSchoolData();
    await logAudit(req.dbUser, 'SEED_DEMO_DATA', 'settings', 'system', 'Reset and seeded demo school data');
    res.json({ ok: true });
  } catch (error) {
    console.error('Error seeding demo data:', error);
    res.status(500).json({ error: 'Failed to seed demo data' });
  }
});

coreRouter.post('/admin/clear-demo', requireAuth, requirePermission('settings', 'canDelete'), async (req: AuthRequest, res) => {
  try {
    await clearSchoolOperationalData();
    const [ay] = await db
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
    await logAudit(req.dbUser, 'CLEAR_DEMO_DATA', 'settings', ay.id, 'Cleared demo operational data');
    res.json({ ok: true });
  } catch (error) {
    console.error('Error clearing demo data:', error);
    res.status(500).json({ error: 'Failed to clear demo data' });
  }
});

coreRouter.get('/admin/backup', requireAuth, requirePermission('settings', 'canExport'), async (req: AuthRequest, res) => {
  try {
    const [
      yearsData,
      gradesData,
      classesData,
      subjectsData,
      classroomsData,
      staffData,
      studentsData,
      attendanceData,
      timetableData,
      plansData,
      requestsData,
      textbooksData,
      booksData,
      settingsData,
    ] = await Promise.all([
      db.select().from(academicYears),
      db.select().from(grades),
      db.select().from(classes),
      db.select().from(subjects),
      db.select().from(classrooms),
      db.select().from(staffMembers),
      db.select().from(students),
      db.select().from(attendanceRecords),
      db.select().from(timetables),
      db.select().from(strategicPlans),
      db.select().from(administrativeRequests),
      db.select().from(textbooks),
      db.select().from(libraryBooks),
      db.select().from(systemSettings),
    ]);
    await logAudit(req.dbUser, 'EXPORT_BACKUP', 'settings', 'backup', 'Generated JSON system backup');
    res.json({
      exportedAt: new Date().toISOString(),
      version: '1.0',
      data: {
        academicYears: yearsData,
        grades: gradesData,
        classes: classesData,
        subjects: subjectsData,
        classrooms: classroomsData,
        staffMembers: staffData,
        students: studentsData,
        attendanceRecords: attendanceData,
        timetables: timetableData,
        strategicPlans: plansData,
        administrativeRequests: requestsData,
        textbooks: textbooksData,
        libraryBooks: booksData,
        systemSettings: settingsData,
      },
    });
  } catch (error) {
    console.error('Error creating backup:', error);
    res.status(500).json({ error: 'Failed to export backup' });
  }
});

void sql;
