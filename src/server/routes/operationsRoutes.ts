import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  administrativeRequests,
  bookCopies,
  borrowingRecords,
  libraryBooks,
  libraryMembers,
  notifications,
  requestHistory,
  strategicActivities,
  strategicGoals,
  strategicObjectives,
  strategicPlans,
  students,
  systemSettings,
  textbookDistributions,
  textbooks,
} from '../../db/schema.ts';
import { AuthRequest, logAudit, requireAuth, requirePermission } from '../../middleware/auth.ts';

export const operationsRouter = Router();

// --- MODULE D: Strategic Plan Management ---
async function recalculateObjectiveProgress(objectiveId: number) {
  const [obj] = await db.select().from(strategicObjectives).where(eq(strategicObjectives.id, objectiveId));
  if (!obj) return null;
  const acts = await db.select().from(strategicActivities).where(eq(strategicActivities.objectiveId, objectiveId));

  const kpiRatio = obj.targetValue > 0 ? Math.min(100, Math.round((obj.actualValue / obj.targetValue) * 1000) / 10) : 0;
  let finalProgress = kpiRatio;
  if (acts.length > 0) {
    const completedCount = acts.filter((a) => a.isCompleted).length;
    const actRatio = Math.round((completedCount / acts.length) * 1000) / 10;
    finalProgress = Math.round(((kpiRatio * 0.6 + actRatio * 0.4)) * 10) / 10;
  }

  let nextStatus = obj.status;
  if (finalProgress >= 100) nextStatus = 'completed';
  else if (finalProgress > 0 && obj.status === 'not_started') nextStatus = 'in_progress';

  const [updated] = await db
    .update(strategicObjectives)
    .set({ progressPercent: finalProgress, status: nextStatus, updatedAt: new Date() })
    .where(eq(strategicObjectives.id, objectiveId))
    .returning();
  return updated;
}

operationsRouter.get('/strategic-plans', requireAuth, requirePermission('strategic_plan', 'canRead'), async (_req, res) => {
  try {
    const [plans, goals, objectives, activities] = await Promise.all([
      db.select().from(strategicPlans).orderBy(desc(strategicPlans.id)),
      db.select().from(strategicGoals),
      db.select().from(strategicObjectives),
      db.select().from(strategicActivities),
    ]);

    const enriched = plans.map((plan) => {
      const planGoals = goals
        .filter((g) => g.planId === plan.id)
        .map((g) => {
          const goalObjs = objectives
            .filter((o) => o.goalId === g.id)
            .map((o) => ({
              ...o,
              activities: activities.filter((a) => a.objectiveId === o.id),
            }));
          return { ...g, objectives: goalObjs };
        });

      const allPlanObjs = planGoals.flatMap((g) => g.objectives);
      const overallProgress =
        allPlanObjs.length > 0
          ? Math.round((allPlanObjs.reduce((acc, o) => acc + o.progressPercent, 0) / allPlanObjs.length) * 10) / 10
          : 0;

      return { ...plan, overallProgress, goals: planGoals };
    });

    res.json(enriched);
  } catch (error) {
    console.error('Error loading strategic plans:', error);
    res.status(500).json({ error: 'Failed to load strategic plans' });
  }
});

operationsRouter.post('/strategic-plans', requireAuth, requirePermission('strategic_plan', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(strategicPlans)
      .values({
        titleAr: b.titleAr,
        titleEn: b.titleEn || b.titleAr,
        visionAr: b.visionAr,
        visionEn: b.visionEn || b.visionAr,
        missionAr: b.missionAr,
        missionEn: b.missionEn || b.missionAr,
        academicYearId: Number(b.academicYearId),
        startDate: b.startDate,
        endDate: b.endDate,
        isActive: b.isActive ?? true,
      })
      .returning();
    await logAudit(req.dbUser, 'CREATE_STRATEGIC_PLAN', 'strategic_plan', created.id, created.titleAr);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating strategic plan:', error);
    res.status(500).json({ error: 'Failed to create strategic plan' });
  }
});

operationsRouter.put('/strategic-plans/:id', requireAuth, requirePermission('strategic_plan', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [updated] = await db
      .update(strategicPlans)
      .set({
        titleAr: b.titleAr,
        titleEn: b.titleEn,
        visionAr: b.visionAr,
        visionEn: b.visionEn,
        missionAr: b.missionAr,
        missionEn: b.missionEn,
      })
      .where(eq(strategicPlans.id, id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Error updating strategic plan:', error);
    res.status(500).json({ error: 'Failed to update strategic plan' });
  }
});

operationsRouter.post('/strategic-goals', requireAuth, requirePermission('strategic_plan', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(strategicGoals)
      .values({
        planId: Number(b.planId),
        code: b.code || `SG-${Math.floor(10 + Math.random() * 90)}`,
        titleAr: b.titleAr,
        titleEn: b.titleEn || b.titleAr,
        descriptionAr: b.descriptionAr || '',
        descriptionEn: b.descriptionEn || '',
        category: b.category || 'التحصيل الأكاديمي',
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating goal:', error);
    res.status(500).json({ error: 'Failed to create goal' });
  }
});

operationsRouter.post('/strategic-objectives', requireAuth, requirePermission('strategic_plan', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const targetVal = Number(b.targetValue) || 100;
    const actualVal = Number(b.actualValue) || 0;
    const progress = targetVal > 0 ? Math.min(100, Math.round((actualVal / targetVal) * 1000) / 10) : 0;

    const [created] = await db
      .insert(strategicObjectives)
      .values({
        goalId: Number(b.goalId),
        titleAr: b.titleAr,
        titleEn: b.titleEn || b.titleAr,
        description: b.description || '',
        category: b.category || 'الأداء المؤسسي',
        responsiblePerson: b.responsiblePerson,
        department: b.department,
        startDate: b.startDate,
        endDate: b.endDate,
        kpiName: b.kpiName,
        kpiUnit: b.kpiUnit || '%',
        targetValue: targetVal,
        actualValue: actualVal,
        progressPercent: progress,
        status: b.status || (progress >= 100 ? 'completed' : progress > 0 ? 'in_progress' : 'not_started'),
        obstacles: b.obstacles || '',
        correctiveActions: b.correctiveActions || '',
        evidenceNote: b.evidenceNote || '',
        notes: b.notes || '',
      })
      .returning();

    await logAudit(req.dbUser, 'CREATE_OBJECTIVE', 'strategic_plan', created.id, created.titleAr);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating objective:', error);
    res.status(500).json({ error: 'Failed to create objective' });
  }
});

operationsRouter.put('/strategic-objectives/:id', requireAuth, requirePermission('strategic_plan', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    await db
      .update(strategicObjectives)
      .set({
        titleAr: b.titleAr,
        titleEn: b.titleEn,
        description: b.description,
        category: b.category,
        responsiblePerson: b.responsiblePerson,
        department: b.department,
        startDate: b.startDate,
        endDate: b.endDate,
        kpiName: b.kpiName,
        kpiUnit: b.kpiUnit,
        targetValue: Number(b.targetValue),
        actualValue: Number(b.actualValue),
        status: b.status,
        obstacles: b.obstacles,
        correctiveActions: b.correctiveActions,
        evidenceNote: b.evidenceNote,
        notes: b.notes,
        updatedAt: new Date(),
      })
      .where(eq(strategicObjectives.id, id));

    const finalObj = await recalculateObjectiveProgress(id);
    await logAudit(req.dbUser, 'UPDATE_OBJECTIVE', 'strategic_plan', id, `${b.titleAr} (${finalObj?.progressPercent}%)`);
    res.json(finalObj);
  } catch (error) {
    console.error('Error updating objective:', error);
    res.status(500).json({ error: 'Failed to update objective' });
  }
});

operationsRouter.delete('/strategic-objectives/:id', requireAuth, requirePermission('strategic_plan', 'canDelete'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(strategicObjectives).where(eq(strategicObjectives.id, id));
    await logAudit(req.dbUser, 'DELETE_OBJECTIVE', 'strategic_plan', id, `Deleted objective #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error deleting objective:', error);
    res.status(500).json({ error: 'Failed to delete objective' });
  }
});

operationsRouter.post('/strategic-activities', requireAuth, requirePermission('strategic_plan', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(strategicActivities)
      .values({
        objectiveId: Number(b.objectiveId),
        titleAr: b.titleAr,
        titleEn: b.titleEn || b.titleAr,
        responsiblePerson: b.responsiblePerson,
        dueDate: b.dueDate,
        isCompleted: false,
      })
      .returning();
    await recalculateObjectiveProgress(created.objectiveId);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating activity:', error);
    res.status(500).json({ error: 'Failed to create activity' });
  }
});

operationsRouter.patch('/strategic-activities/:id/toggle', requireAuth, requirePermission('strategic_plan', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(strategicActivities).where(eq(strategicActivities.id, id));
    if (!existing) return res.status(404).json({ error: 'Activity not found' });

    const nextDone = !existing.isCompleted;
    const [updated] = await db
      .update(strategicActivities)
      .set({ isCompleted: nextDone, completedAt: nextDone ? new Date() : null })
      .where(eq(strategicActivities.id, id))
      .returning();
    const updatedObjective = await recalculateObjectiveProgress(existing.objectiveId);
    res.json({ activity: updated, objective: updatedObjective });
  } catch (error) {
    console.error('Error toggling activity:', error);
    res.status(500).json({ error: 'Failed to toggle activity' });
  }
});

// --- MODULE E: Administrative Requests & Correspondence ---
operationsRouter.get('/requests', requireAuth, requirePermission('requests', 'canRead'), async (_req, res) => {
  try {
    const [reqs, hist] = await Promise.all([
      db.select().from(administrativeRequests).orderBy(desc(administrativeRequests.submittedAt)),
      db.select().from(requestHistory).orderBy(desc(requestHistory.createdAt)),
    ]);
    res.json(
      reqs.map((r) => ({
        ...r,
        history: hist.filter((h) => h.requestId === r.id),
      }))
    );
  } catch (error) {
    console.error('Error loading requests:', error);
    res.status(500).json({ error: 'Failed to load administrative requests' });
  }
});

operationsRouter.post('/requests', requireAuth, requirePermission('requests', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const ref = `REQ-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(administrativeRequests)
        .values({
          referenceNumber: ref,
          title: b.title,
          requestType: b.requestType || 'general',
          department: b.department || 'الشؤون الإدارية',
          priority: b.priority || 'medium',
          status: 'submitted',
          description: b.description,
          attachmentName: b.attachmentName || '',
          requesterId: req.dbUser?.id ?? null,
          requesterName: b.requesterName || req.dbUser?.fullName || 'مستخدم النظام',
          assignedTo: b.assignedTo || b.department || 'الشؤون الإدارية',
          approvalLevel: 1,
        })
        .returning();

      await tx.insert(requestHistory).values({
        requestId: row.id,
        actionType: 'status_change',
        fromStatus: '',
        toStatus: 'submitted',
        comment: 'تم إنشاء وتقديم الطلب إلكترونياً',
        actorId: req.dbUser?.id ?? null,
        actorName: req.dbUser?.fullName || row.requesterName,
      });

      await tx.insert(notifications).values({
        titleAr: `طلب إداري جديد: ${ref}`,
        titleEn: `New Administrative Request: ${ref}`,
        messageAr: `${row.title} — مقدم من ${row.requesterName}`,
        messageEn: `${row.title} — Submitted by ${row.requesterName}`,
        category: 'requests',
        severity: row.priority === 'urgent' ? 'critical' : 'info',
        linkModule: 'requests',
      });

      return row;
    });
    await logAudit(req.dbUser, 'CREATE_REQUEST', 'requests', created.id, created.referenceNumber);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating request:', error);
    res.status(500).json({ error: 'Failed to submit request' });
  }
});

operationsRouter.patch('/requests/:id/status', requireAuth, requirePermission('requests', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { status, comment, assignedTo, approvalLevel } = req.body;
    if (['approved', 'rejected'].includes(status) && !req.permissions?.requests?.canApprove) {
      return res.status(403).json({ error: 'Forbidden: Approval permission required' });
    }

    const updated = await db.transaction(async (tx) => {
      const [prev] = await tx.select().from(administrativeRequests).where(eq(administrativeRequests.id, id));
      if (!prev) return null;

      const isFinal = ['completed', 'rejected'].includes(status);
      const [row] = await tx
        .update(administrativeRequests)
        .set({
          status,
          assignedTo: assignedTo ?? prev.assignedTo,
          approvalLevel: approvalLevel !== undefined ? Number(approvalLevel) : status === 'approved' ? prev.approvalLevel + 1 : prev.approvalLevel,
          resolvedAt: isFinal ? new Date() : prev.resolvedAt,
          updatedAt: new Date(),
        })
        .where(eq(administrativeRequests.id, id))
        .returning();

      await tx.insert(requestHistory).values({
        requestId: id,
        actionType: ['approved', 'rejected'].includes(status) ? 'approval' : 'status_change',
        fromStatus: prev.status,
        toStatus: status,
        comment: comment || `تحديث حالة الطلب إلى ${status}`,
        actorId: req.dbUser?.id ?? null,
        actorName: req.dbUser?.fullName || 'مسؤول النظام',
      });

      await tx.insert(notifications).values({
        titleAr: `تحديث حالة الطلب ${prev.referenceNumber}`,
        titleEn: `Request ${prev.referenceNumber} Updated`,
        messageAr: `تم تغيير حالة الطلب "${prev.title}" إلى: ${status}`,
        messageEn: `Request "${prev.title}" status changed to: ${status}`,
        category: 'requests',
        severity: status === 'rejected' ? 'warning' : 'info',
        linkModule: 'requests',
      });

      return row;
    });

    if (!updated) return res.status(404).json({ error: 'Request not found' });
    await logAudit(req.dbUser, 'UPDATE_REQUEST_STATUS', 'requests', id, `${updated.referenceNumber} -> ${status}`);
    res.json(updated);
  } catch (error) {
    console.error('Error updating request status:', error);
    res.status(500).json({ error: 'Failed to update request status' });
  }
});

operationsRouter.post('/requests/:id/comments', requireAuth, requirePermission('requests', 'canRead'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { comment } = req.body;
    if (!comment || !String(comment).trim()) {
      return res.status(400).json({ error: 'Comment text is required' });
    }
    const [created] = await db
      .insert(requestHistory)
      .values({
        requestId: id,
        actionType: 'comment',
        comment: String(comment).trim(),
        actorId: req.dbUser?.id ?? null,
        actorName: req.dbUser?.fullName || 'مستخدم',
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Error adding request comment:', error);
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

// --- MODULE F: Textbook Inventory & Distribution ---
operationsRouter.get('/textbooks', requireAuth, requirePermission('textbooks', 'canRead'), async (_req, res) => {
  try {
    const rows = await db.select().from(textbooks).orderBy(desc(textbooks.id));
    res.json(
      rows.map((b) => {
        const remaining = Math.max(0, b.totalStock - b.distributedQty - b.damagedQty - b.missingQty);
        return {
          ...b,
          remainingQty: remaining,
          isLowStock: remaining <= b.minThreshold,
        };
      })
    );
  } catch (error) {
    console.error('Error fetching textbooks:', error);
    res.status(500).json({ error: 'Failed to load textbooks' });
  }
});

operationsRouter.post('/textbooks', requireAuth, requirePermission('textbooks', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(textbooks)
      .values({
        titleAr: b.titleAr,
        titleEn: b.titleEn || b.titleAr,
        isbn: b.isbn,
        subjectId: b.subjectId ? Number(b.subjectId) : null,
        subjectName: b.subjectName,
        gradeId: b.gradeId ? Number(b.gradeId) : null,
        gradeName: b.gradeName,
        edition: b.edition || '2025-2026',
        publisher: b.publisher,
        totalStock: Number(b.totalStock) || 0,
        minThreshold: Number(b.minThreshold) || 15,
      })
      .returning();
    await logAudit(req.dbUser, 'CREATE_TEXTBOOK', 'textbooks', created.id, created.titleAr);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating textbook:', error);
    res.status(500).json({ error: 'Failed to create textbook' });
  }
});

operationsRouter.post('/textbooks/:id/restock', requireAuth, requirePermission('textbooks', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const addedQty = Number(req.body.quantity);
    if (!addedQty || addedQty <= 0) return res.status(400).json({ error: 'Positive quantity required' });

    const [existing] = await db.select().from(textbooks).where(eq(textbooks.id, id));
    if (!existing) return res.status(404).json({ error: 'Textbook not found' });

    const [updated] = await db
      .update(textbooks)
      .set({ totalStock: existing.totalStock + addedQty })
      .where(eq(textbooks.id, id))
      .returning();
    await logAudit(req.dbUser, 'RESTOCK_TEXTBOOK', 'textbooks', id, `+${addedQty} copies`);
    res.json(updated);
  } catch (error) {
    console.error('Error restocking textbook:', error);
    res.status(500).json({ error: 'Failed to restock textbook' });
  }
});

operationsRouter.get('/textbooks/distributions', requireAuth, requirePermission('textbooks', 'canRead'), async (_req, res) => {
  try {
    const [dists, allBooks, allStudents] = await Promise.all([
      db.select().from(textbookDistributions).orderBy(desc(textbookDistributions.distributedAt)),
      db.select().from(textbooks),
      db.select().from(students),
    ]);
    const bMap = new Map(allBooks.map((b) => [b.id, b]));
    const sMap = new Map(allStudents.map((s) => [s.id, s]));
    res.json(
      dists.map((d) => ({
        ...d,
        textbook: bMap.get(d.textbookId) || null,
        student: sMap.get(d.studentId) || null,
      }))
    );
  } catch (error) {
    console.error('Error fetching distributions:', error);
    res.status(500).json({ error: 'Failed to load textbook distributions' });
  }
});

operationsRouter.post('/textbooks/distribute', requireAuth, requirePermission('textbooks', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { textbookId, studentIds, academicYearId, quantity, notes } = req.body as {
      textbookId: number;
      studentIds: number[];
      academicYearId: number;
      quantity?: number;
      notes?: string;
    };
    const qtyPerStudent = Number(quantity) || 1;
    if (!textbookId || !Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({ error: 'Textbook and student(s) are required' });
    }

    const result = await db.transaction(async (tx) => {
      const [book] = await tx.select().from(textbooks).where(eq(textbooks.id, Number(textbookId)));
      if (!book) throw new Error('NOT_FOUND');

      const remaining = book.totalStock - book.distributedQty - book.damagedQty - book.missingQty;
      const createdReceipts = [];
      let skippedDuplicates = 0;

      for (const stuId of studentIds) {
        const dup = await tx
          .select()
          .from(textbookDistributions)
          .where(
            and(
              eq(textbookDistributions.textbookId, book.id),
              eq(textbookDistributions.studentId, Number(stuId)),
              eq(textbookDistributions.academicYearId, Number(academicYearId))
            )
          );
        if (dup.length > 0) {
          skippedDuplicates++;
          continue;
        }
        if (remaining - createdReceipts.length * qtyPerStudent < qtyPerStudent) {
          throw new Error('INSUFFICIENT_STOCK');
        }
        const receiptNumber = `TBX-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
        const [rec] = await tx
          .insert(textbookDistributions)
          .values({
            receiptNumber,
            textbookId: book.id,
            studentId: Number(stuId),
            academicYearId: Number(academicYearId),
            quantity: qtyPerStudent,
            conditionStatus: 'issued',
            distributedById: req.dbUser?.id ?? null,
            distributedByName: req.dbUser?.fullName || 'مسؤول الكتب',
            notes: notes || '',
          })
          .returning();
        createdReceipts.push(rec);
      }

      const addedDist = createdReceipts.length * qtyPerStudent;
      if (addedDist > 0) {
        await tx
          .update(textbooks)
          .set({ distributedQty: book.distributedQty + addedDist })
          .where(eq(textbooks.id, book.id));

        const nextRemaining = remaining - addedDist;
        if (nextRemaining <= book.minThreshold) {
          await tx.insert(notifications).values({
            titleAr: `نقص مخزون الكتب: ${book.titleAr}`,
            titleEn: `Low Textbook Stock: ${book.titleEn}`,
            messageAr: `الكمية المتبقية من كتاب "${book.titleAr}" أصبحت ${nextRemaining} نسخة فقط.`,
            messageEn: `Remaining stock for "${book.titleEn}" is down to ${nextRemaining} copies.`,
            category: 'textbooks',
            severity: 'warning',
            linkModule: 'textbooks',
          });
        }
      }

      return { createdReceipts, skippedDuplicates };
    });

    await logAudit(req.dbUser, 'DISTRIBUTE_TEXTBOOK', 'textbooks', textbookId, `Issued ${result.createdReceipts.length} receipts`);
    res.status(201).json(result);
  } catch (error: any) {
    if (error?.message === 'INSUFFICIENT_STOCK') {
      return res.status(400).json({ error: 'Insufficient textbook inventory available' });
    }
    if (error?.message === 'NOT_FOUND') {
      return res.status(404).json({ error: 'Textbook not found' });
    }
    console.error('Error distributing textbooks:', error);
    res.status(500).json({ error: 'Failed to distribute textbook' });
  }
});

operationsRouter.patch('/textbooks/distributions/:id/status', requireAuth, requirePermission('textbooks', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { conditionStatus, notes } = req.body as { conditionStatus: string; notes?: string };
    const updated = await db.transaction(async (tx) => {
      const [dist] = await tx.select().from(textbookDistributions).where(eq(textbookDistributions.id, id));
      if (!dist) return null;
      const [book] = await tx.select().from(textbooks).where(eq(textbooks.id, dist.textbookId));
      if (!book) return null;

      let nextDist = book.distributedQty;
      let nextDmg = book.damagedQty;
      let nextMiss = book.missingQty;

      if (dist.conditionStatus === 'issued') {
        if (conditionStatus === 'returned') nextDist = Math.max(0, nextDist - dist.quantity);
        if (conditionStatus === 'damaged') {
          nextDist = Math.max(0, nextDist - dist.quantity);
          nextDmg += dist.quantity;
        }
        if (conditionStatus === 'missing') {
          nextDist = Math.max(0, nextDist - dist.quantity);
          nextMiss += dist.quantity;
        }
      }

      await tx
        .update(textbooks)
        .set({ distributedQty: nextDist, damagedQty: nextDmg, missingQty: nextMiss })
        .where(eq(textbooks.id, book.id));

      const [row] = await tx
        .update(textbookDistributions)
        .set({ conditionStatus, notes: notes ?? dist.notes })
        .where(eq(textbookDistributions.id, id))
        .returning();
      return row;
    });
    if (!updated) return res.status(404).json({ error: 'Distribution record not found' });
    await logAudit(req.dbUser, 'UPDATE_TEXTBOOK_CONDITION', 'textbooks', id, conditionStatus);
    res.json(updated);
  } catch (error) {
    console.error('Error updating distribution status:', error);
    res.status(500).json({ error: 'Failed to update textbook distribution status' });
  }
});

// --- MODULE G: School Library Management ---
operationsRouter.get('/library/books', requireAuth, requirePermission('library', 'canRead'), async (_req, res) => {
  try {
    const [books, copies] = await Promise.all([
      db.select().from(libraryBooks).orderBy(desc(libraryBooks.id)),
      db.select().from(bookCopies),
    ]);
    res.json(
      books.map((b) => ({
        ...b,
        copies: copies.filter((c) => c.bookId === b.id),
      }))
    );
  } catch (error) {
    console.error('Error fetching library books:', error);
    res.status(500).json({ error: 'Failed to fetch library catalog' });
  }
});

operationsRouter.post('/library/books', requireAuth, requirePermission('library', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const copiesCount = Math.max(1, Number(b.totalCopies) || 1);
    const bookCode = b.bookCode || `LIB-${Math.floor(1000 + Math.random() * 9000)}`;

    const created = await db.transaction(async (tx) => {
      const [book] = await tx
        .insert(libraryBooks)
        .values({
          bookCode,
          isbn: b.isbn,
          titleAr: b.titleAr,
          titleEn: b.titleEn || b.titleAr,
          author: b.author,
          publisher: b.publisher,
          publicationYear: Number(b.publicationYear) || new Date().getFullYear(),
          edition: b.edition || 'الأولى',
          language: b.language || 'العربية',
          category: b.category,
          subject: b.subject,
          keywords: b.keywords || '',
          shelfLocation: b.shelfLocation,
          totalCopies: copiesCount,
          availableCopies: copiesCount,
          coverUrl: b.coverUrl || '/src/assets/images/book_cover_science_1796155235497.jpg',
          description: b.description || '',
        })
        .returning();

      const copyInserts = [];
      for (let i = 1; i <= copiesCount; i++) {
        const barcode = `${bookCode}-C0${i}`;
        copyInserts.push({
          bookId: book.id,
          barcode,
          qrCodeData: `EDUMANAGE:BOOK:${barcode}`,
          status: 'available',
          conditionNote: 'نسخة جديدة',
        });
      }
      const insertedCopies = await tx.insert(bookCopies).values(copyInserts).returning();
      return { ...book, copies: insertedCopies };
    });

    await logAudit(req.dbUser, 'CREATE_LIBRARY_BOOK', 'library', created.id, created.titleAr);
    res.status(201).json(created);
  } catch (error: any) {
    console.error('Error cataloging book:', error);
    if (error?.code === '23505') return res.status(409).json({ error: 'Book code already exists' });
    res.status(500).json({ error: 'Failed to catalog library book' });
  }
});

operationsRouter.delete('/library/books/:id', requireAuth, requirePermission('library', 'canDelete'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(libraryBooks).where(eq(libraryBooks.id, id));
    await logAudit(req.dbUser, 'DELETE_LIBRARY_BOOK', 'library', id, `Deleted book #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error deleting library book:', error);
    res.status(500).json({ error: 'Failed to delete book' });
  }
});

operationsRouter.get('/library/members', requireAuth, requirePermission('library', 'canRead'), async (_req, res) => {
  try {
    const rows = await db.select().from(libraryMembers).orderBy(desc(libraryMembers.id));
    res.json(rows);
  } catch (error) {
    console.error('Error fetching library members:', error);
    res.status(500).json({ error: 'Failed to fetch library members' });
  }
});

operationsRouter.post('/library/members', requireAuth, requirePermission('library', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const code = b.memberCode || `MEM-${Math.floor(1000 + Math.random() * 9000)}`;
    const [created] = await db
      .insert(libraryMembers)
      .values({
        memberCode: code,
        memberType: b.memberType || 'student',
        studentId: b.studentId ? Number(b.studentId) : null,
        staffId: b.staffId ? Number(b.staffId) : null,
        fullName: b.fullName,
        departmentOrGrade: b.departmentOrGrade,
        phone: b.phone || '',
        maxBorrowLimit: Number(b.maxBorrowLimit) || 3,
      })
      .returning();
    await logAudit(req.dbUser, 'CREATE_LIBRARY_MEMBER', 'library', created.id, created.fullName);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error registering library member:', error);
    res.status(500).json({ error: 'Failed to register library member' });
  }
});

operationsRouter.get('/library/borrowings', requireAuth, requirePermission('library', 'canRead'), async (_req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [records, books, copies, members, settingsRows] = await Promise.all([
      db.select().from(borrowingRecords).orderBy(desc(borrowingRecords.createdAt)),
      db.select().from(libraryBooks),
      db.select().from(bookCopies),
      db.select().from(libraryMembers),
      db.select().from(systemSettings),
    ]);

    const feePerDay = Number(settingsRows.find((s) => s.key === 'library_overdue_fee_per_day')?.value || 2);
    const feeEnabled = settingsRows.find((s) => s.key === 'library_fee_enabled')?.value !== 'false';
    const bMap = new Map(books.map((b) => [b.id, b]));
    const cMap = new Map(copies.map((c) => [c.id, c]));
    const mMap = new Map(members.map((m) => [m.id, m]));

    res.json(
      records.map((r) => {
        const isLate = (r.status === 'borrowed' || r.status === 'overdue') && r.dueDate < today;
        const daysLate = isLate
          ? Math.max(0, Math.floor((Date.parse(today) - Date.parse(r.dueDate)) / 86400000))
          : 0;
        const computedFee = r.status === 'returned' ? r.overdueFee : feeEnabled ? daysLate * feePerDay : 0;
        return {
          ...r,
          effectiveStatus: isLate ? 'overdue' : r.status,
          daysLate,
          computedFee,
          book: bMap.get(r.bookId) || null,
          copy: cMap.get(r.copyId) || null,
          member: mMap.get(r.memberId) || null,
        };
      })
    );
  } catch (error) {
    console.error('Error fetching borrowing records:', error);
    res.status(500).json({ error: 'Failed to fetch borrowing records' });
  }
});

operationsRouter.post('/library/borrow', requireAuth, requirePermission('library', 'canCreate'), async (req: AuthRequest, res) => {
  try {
    const { copyId, qrOrBarcode, memberId, dueDate, notes } = req.body;
    const today = new Date().toISOString().slice(0, 10);

    const created = await db.transaction(async (tx) => {
      let copyRow;
      if (copyId) {
        [copyRow] = await tx.select().from(bookCopies).where(eq(bookCopies.id, Number(copyId)));
      } else if (qrOrBarcode) {
        const clean = String(qrOrBarcode).replace('EDUMANAGE:BOOK:', '').trim();
        const found = await tx.select().from(bookCopies).where(eq(bookCopies.barcode, clean));
        copyRow = found[0];
      }
      if (!copyRow) throw new Error('COPY_NOT_FOUND');
      if (copyRow.status !== 'available') throw new Error('COPY_UNAVAILABLE');

      const [member] = await tx.select().from(libraryMembers).where(eq(libraryMembers.id, Number(memberId)));
      if (!member || !member.isActive) throw new Error('MEMBER_INVALID');

      const activeLoans = await tx
        .select()
        .from(borrowingRecords)
        .where(and(eq(borrowingRecords.memberId, member.id), eq(borrowingRecords.status, 'borrowed')));
      const overdueLoans = await tx
        .select()
        .from(borrowingRecords)
        .where(and(eq(borrowingRecords.memberId, member.id), eq(borrowingRecords.status, 'overdue')));

      if (activeLoans.length + overdueLoans.length >= member.maxBorrowLimit) {
        throw new Error('LIMIT_REACHED');
      }

      const [book] = await tx.select().from(libraryBooks).where(eq(libraryBooks.id, copyRow.bookId));
      if (!book || book.availableCopies <= 0) throw new Error('BOOK_UNAVAILABLE');

      await tx.update(bookCopies).set({ status: 'borrowed' }).where(eq(bookCopies.id, copyRow.id));
      await tx
        .update(libraryBooks)
        .set({ availableCopies: Math.max(0, book.availableCopies - 1) })
        .where(eq(libraryBooks.id, book.id));

      const defaultDue = dueDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
      const borrowCode = `BRW-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
      const [rec] = await tx
        .insert(borrowingRecords)
        .values({
          borrowCode,
          copyId: copyRow.id,
          bookId: book.id,
          memberId: member.id,
          borrowDate: today,
          dueDate: defaultDue,
          status: 'borrowed',
          issuedByName: req.dbUser?.fullName || 'أمين المكتبة',
          notes: notes || '',
        })
        .returning();

      return rec;
    });

    await logAudit(req.dbUser, 'BORROW_BOOK', 'library', created.id, created.borrowCode);
    res.status(201).json(created);
  } catch (error: any) {
    const codeMap: Record<string, { status: number; msg: string }> = {
      COPY_NOT_FOUND: { status: 404, msg: 'Book copy / barcode not found' },
      COPY_UNAVAILABLE: { status: 409, msg: 'This book copy is currently not available' },
      MEMBER_INVALID: { status: 404, msg: 'Active library member not found' },
      LIMIT_REACHED: { status: 400, msg: 'Member has reached maximum borrowing limit' },
      BOOK_UNAVAILABLE: { status: 409, msg: 'No available copies remaining' },
    };
    const mapped = codeMap[error?.message];
    if (mapped) return res.status(mapped.status).json({ error: mapped.msg });
    console.error('Error borrowing book:', error);
    res.status(500).json({ error: 'Failed to process book borrowing' });
  }
});

operationsRouter.post('/library/return/:borrowingId', requireAuth, requirePermission('library', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const borrowingId = Number(req.params.borrowingId);
    const { outcome, notes } = req.body as { outcome?: 'returned' | 'damaged' | 'lost'; notes?: string };
    const finalStatus = outcome || 'returned';
    const today = new Date().toISOString().slice(0, 10);

    const updated = await db.transaction(async (tx) => {
      const [rec] = await tx.select().from(borrowingRecords).where(eq(borrowingRecords.id, borrowingId));
      if (!rec) throw new Error('NOT_FOUND');
      if (rec.status === 'returned') throw new Error('ALREADY_RETURNED');

      const settingsRows = await tx.select().from(systemSettings);
      const feePerDay = Number(settingsRows.find((s) => s.key === 'library_overdue_fee_per_day')?.value || 2);
      const feeEnabled = settingsRows.find((s) => s.key === 'library_fee_enabled')?.value !== 'false';

      const daysLate =
        rec.dueDate < today ? Math.max(0, Math.floor((Date.parse(today) - Date.parse(rec.dueDate)) / 86400000)) : 0;
      const overdueFee = feeEnabled ? daysLate * feePerDay : 0;

      const copyNextStatus = finalStatus === 'returned' ? 'available' : finalStatus;
      await tx.update(bookCopies).set({ status: copyNextStatus }).where(eq(bookCopies.id, rec.copyId));

      if (finalStatus === 'returned') {
        const [book] = await tx.select().from(libraryBooks).where(eq(libraryBooks.id, rec.bookId));
        if (book) {
          await tx
            .update(libraryBooks)
            .set({ availableCopies: Math.min(book.totalCopies, book.availableCopies + 1) })
            .where(eq(libraryBooks.id, book.id));
        }
      }

      const [nextRec] = await tx
        .update(borrowingRecords)
        .set({
          status: finalStatus,
          returnDate: today,
          overdueFee,
          notes: notes ?? rec.notes,
        })
        .where(eq(borrowingRecords.id, borrowingId))
        .returning();
      return nextRec;
    });

    await logAudit(req.dbUser, 'RETURN_BOOK', 'library', borrowingId, `Status: ${finalStatus}`);
    res.json(updated);
  } catch (error: any) {
    if (error?.message === 'NOT_FOUND') return res.status(404).json({ error: 'Borrowing record not found' });
    if (error?.message === 'ALREADY_RETURNED') return res.status(409).json({ error: 'Book copy already returned' });
    console.error('Error returning book:', error);
    res.status(500).json({ error: 'Failed to return book' });
  }
});

operationsRouter.post('/library/renew/:borrowingId', requireAuth, requirePermission('library', 'canUpdate'), async (req: AuthRequest, res) => {
  try {
    const borrowingId = Number(req.params.borrowingId);
    const extraDays = Number(req.body.extraDays) || 7;
    const [rec] = await db.select().from(borrowingRecords).where(eq(borrowingRecords.id, borrowingId));
    if (!rec) return res.status(404).json({ error: 'Borrowing record not found' });

    const baseTime = Math.max(Date.now(), Date.parse(rec.dueDate));
    const nextDue = new Date(baseTime + extraDays * 86400000).toISOString().slice(0, 10);
    const [updated] = await db
      .update(borrowingRecords)
      .set({ dueDate: nextDue, renewCount: rec.renewCount + 1, status: 'borrowed' })
      .where(eq(borrowingRecords.id, borrowingId))
      .returning();

    await logAudit(req.dbUser, 'RENEW_BORROWING', 'library', borrowingId, `New due date ${nextDue}`);
    res.json(updated);
  } catch (error) {
    console.error('Error renewing borrowing:', error);
    res.status(500).json({ error: 'Failed to renew borrowing' });
  }
});

operationsRouter.get('/library/reports', requireAuth, requirePermission('library', 'canRead'), async (_req, res) => {
  try {
    const [books, copies, members, borrowings] = await Promise.all([
      db.select().from(libraryBooks),
      db.select().from(bookCopies),
      db.select().from(libraryMembers),
      db.select().from(borrowingRecords),
    ]);

    const borrowCountsByBook = new Map<number, number>();
    const borrowCountsByMember = new Map<number, number>();
    for (const br of borrowings) {
      borrowCountsByBook.set(br.bookId, (borrowCountsByBook.get(br.bookId) || 0) + 1);
      borrowCountsByMember.set(br.memberId, (borrowCountsByMember.get(br.memberId) || 0) + 1);
    }

    const mostBorrowedBooks = books
      .map((b) => ({ ...b, borrowCount: borrowCountsByBook.get(b.id) || 0 }))
      .sort((a, b) => b.borrowCount - a.borrowCount)
      .slice(0, 6);

    const mostActiveMembers = members
      .map((m) => ({ ...m, borrowCount: borrowCountsByMember.get(m.id) || 0 }))
      .sort((a, b) => b.borrowCount - a.borrowCount)
      .slice(0, 6);

    res.json({
      totals: {
        titles: books.length,
        totalCopies: copies.length,
        availableCopies: copies.filter((c) => c.status === 'available').length,
        borrowedCopies: copies.filter((c) => c.status === 'borrowed').length,
        damagedOrLostCopies: copies.filter((c) => c.status === 'damaged' || c.status === 'lost').length,
        activeMembers: members.filter((m) => m.isActive).length,
      },
      mostBorrowedBooks,
      mostActiveMembers,
    });
  } catch (error) {
    console.error('Error generating library reports:', error);
    res.status(500).json({ error: 'Failed to generate library reports' });
  }
});

void students;
