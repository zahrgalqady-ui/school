import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Plus, CheckCircle2, Circle, Edit3, Printer, X, AlertTriangle } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { triggerPrint } from '../utils/exportUtils.ts';

export const StrategicPlanPage: React.FC = () => {
  const { lang, t, apiFetch, selectedYearId, hasPermission, notify } = useApp();
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [objModal, setObjModal] = useState(false);
  const [editingObj, setEditingObj] = useState<any | null>(null);
  const [objForm, setObjForm] = useState({
    goalId: '',
    titleAr: '',
    titleEn: '',
    description: '',
    category: 'التحصيل الأكاديمي',
    responsiblePerson: '',
    department: '',
    startDate: '2025-09-01',
    endDate: '2026-06-01',
    kpiName: '',
    kpiUnit: '%',
    targetValue: 100,
    actualValue: 0,
    status: 'in_progress',
    obstacles: '',
    correctiveActions: '',
    evidenceNote: '',
  });

  const [goalModal, setGoalModal] = useState(false);
  const [goalForm, setGoalForm] = useState({ planId: '', code: '', titleAr: '', titleEn: '', category: 'التحصيل الأكاديمي' });

  const [actModalObjId, setActModalObjId] = useState<number | null>(null);
  const [actForm, setActForm] = useState({ titleAr: '', titleEn: '', responsiblePerson: '', dueDate: '2026-03-01' });

  const [visionModal, setVisionModal] = useState(false);
  const [visionForm, setVisionForm] = useState({ id: 0, titleAr: '', titleEn: '', visionAr: '', visionEn: '', missionAr: '', missionEn: '' });

  const loadPlans = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<any[]>('/api/strategic-plans');
      setPlans(data);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const activePlan = plans[0] || null;
  const allObjectives = activePlan ? activePlan.goals.flatMap((g: any) => g.objectives) : [];

  const handleToggleActivity = async (actId: number) => {
    if (!hasPermission('strategic_plan', 'canUpdate')) return;
    try {
      await apiFetch(`/api/strategic-activities/${actId}/toggle`, { method: 'PATCH' });
      await loadPlans();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleSaveObjective = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingObj) {
        await apiFetch(`/api/strategic-objectives/${editingObj.id}`, {
          method: 'PUT',
          body: JSON.stringify(objForm),
        });
      } else {
        await apiFetch('/api/strategic-objectives', {
          method: 'POST',
          body: JSON.stringify(objForm),
        });
      }
      notify(lang === 'ar' ? 'تم حفظ الهدف الاستراتيجي' : 'Objective saved', 'success');
      setObjModal(false);
      await loadPlans();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/strategic-goals', { method: 'POST', body: JSON.stringify(goalForm) });
      setGoalModal(false);
      await loadPlans();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actModalObjId) return;
    try {
      await apiFetch('/api/strategic-activities', {
        method: 'POST',
        body: JSON.stringify({ ...actForm, objectiveId: actModalObjId }),
      });
      setActModalObjId(null);
      setActForm({ titleAr: '', titleEn: '', responsiblePerson: '', dueDate: '2026-03-01' });
      await loadPlans();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleSaveVision = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/api/strategic-plans/${visionForm.id}`, {
        method: 'PUT',
        body: JSON.stringify(visionForm),
      });
      setVisionModal(false);
      await loadPlans();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">{t.common.loading}</div>;
  }

  return (
    <div className="space-y-6 print-container">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.strategic_plan}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'إدارة الرؤية والرسالة والأهداف والمبادرات ومؤشرات الأداء القابلة للقياس'
              : 'School vision, mission, strategic goals, measurable KPIs, and corrective actions'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activePlan && hasPermission('strategic_plan', 'canCreate') && (
            <>
              <button
                type="button"
                onClick={() => {
                  setGoalForm({ planId: String(activePlan.id), code: `SG-0${activePlan.goals.length + 1}`, titleAr: '', titleEn: '', category: 'التحصيل الأكاديمي' });
                  setGoalModal(true);
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'هدف رئيسي' : 'Add Goal'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingObj(null);
                  setObjForm({
                    goalId: String(activePlan.goals[0]?.id || ''),
                    titleAr: '',
                    titleEn: '',
                    description: '',
                    category: 'الأداء المؤسسي',
                    responsiblePerson: '',
                    department: '',
                    startDate: '2025-09-01',
                    endDate: '2026-06-01',
                    kpiName: '',
                    kpiUnit: '%',
                    targetValue: 100,
                    actualValue: 0,
                    status: 'in_progress',
                    obstacles: '',
                    correctiveActions: '',
                    evidenceNote: '',
                  });
                  setObjModal(true);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إضافة هدف تشغيلي' : 'Add Objective'}</span>
              </button>
            </>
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

      {!activePlan ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <div className="text-sm font-semibold">{t.common.emptyTitle}</div>
          {hasPermission('strategic_plan', 'canCreate') && (
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/api/strategic-plans', {
                  method: 'POST',
                  body: JSON.stringify({
                    titleAr: 'الخطة الاستراتيجية للمدرسة',
                    titleEn: 'School Strategic Plan',
                    visionAr: 'تعليم متميز لبناء جيل مبدع.',
                    visionEn: 'Excellence in education for a creative generation.',
                    missionAr: 'تقديم خدمات تعليمية مبتكرة.',
                    missionEn: 'Providing innovative educational services.',
                    academicYearId: selectedYearId,
                    startDate: '2025-09-01',
                    endDate: '2028-06-30',
                  }),
                });
                await loadPlans();
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white"
            >
              {lang === 'ar' ? 'إنشاء الخطة الاستراتيجية' : 'Initialize Strategic Plan'}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Vision, Mission & Overall Progress */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                  {lang === 'ar' ? activePlan.titleAr : activePlan.titleEn}
                </h2>
                <div className="text-xs text-slate-500 font-mono-num mt-1">
                  {activePlan.startDate} → {activePlan.endDate}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-end">
                  <div className="text-[11px] text-slate-500">{lang === 'ar' ? 'نسبة الإنجاز الكلية' : 'Overall Progress'}</div>
                  <div className="text-2xl font-bold font-mono-num text-teal-700 dark:text-teal-400">
                    {activePlan.overallProgress}%
                  </div>
                </div>
                {hasPermission('strategic_plan', 'canUpdate') && (
                  <button
                    type="button"
                    onClick={() => {
                      setVisionForm({
                        id: activePlan.id,
                        titleAr: activePlan.titleAr,
                        titleEn: activePlan.titleEn,
                        visionAr: activePlan.visionAr,
                        visionEn: activePlan.visionEn,
                        missionAr: activePlan.missionAr,
                        missionEn: activePlan.missionEn,
                      });
                      setVisionModal(true);
                    }}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 no-print"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-700 dark:bg-teal-500 transition-all"
                style={{ width: `${Math.min(100, activePlan.overallProgress)}%` }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs font-bold text-teal-700 dark:text-teal-400 mb-1">
                  {lang === 'ar' ? 'الرؤية' : 'Vision'}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {lang === 'ar' ? activePlan.visionAr : activePlan.visionEn}
                </p>
              </div>
              <div>
                <div className="text-xs font-bold text-teal-700 dark:text-teal-400 mb-1">
                  {lang === 'ar' ? 'الرسالة' : 'Mission'}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {lang === 'ar' ? activePlan.missionAr : activePlan.missionEn}
                </p>
              </div>
            </div>
          </div>

          {/* KPI Performance Chart */}
          {allObjectives.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-bold mb-4">
                {lang === 'ar' ? 'مؤشرات الأداء ونسب تحقق الأهداف' : 'Objectives KPI Progress (%)'}
              </h3>
              <div className="h-56" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={allObjectives.map((o: any) => ({
                      name: (lang === 'ar' ? o.titleAr : o.titleEn).slice(0, 26),
                      progress: o.progressPercent,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="progress" name="%" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Goals & Measurable Objectives */}
          <div className="space-y-6">
            {activePlan.goals.map((goal: any) => (
              <div key={goal.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-4 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num text-xs font-bold text-teal-700 dark:text-teal-400 me-2">
                      {goal.code}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {lang === 'ar' ? goal.titleAr : goal.titleEn}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">{goal.category}</span>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {goal.objectives.length === 0 ? (
                    <div className="p-6 text-xs text-slate-500">{t.common.emptyTitle}</div>
                  ) : (
                    goal.objectives.map((obj: any) => (
                      <div key={obj.id} className="p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-1 max-w-2xl">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {lang === 'ar' ? obj.titleAr : obj.titleEn}
                              </h4>
                              <span
                                className={`text-xs font-semibold ${
                                  obj.status === 'completed'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : obj.status === 'delayed'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                · {(t.statuses as any)[obj.status] || obj.status}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {obj.responsiblePerson} · {obj.department} ·{' '}
                              <span className="font-mono-num">
                                {obj.startDate} → {obj.endDate}
                              </span>
                            </div>
                            {obj.description && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{obj.description}</p>}
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="text-end">
                              <div className="text-[11px] text-slate-500">{obj.kpiName}</div>
                              <div className="text-sm font-bold font-mono-num">
                                {obj.actualValue} / {obj.targetValue} {obj.kpiUnit} ({obj.progressPercent}%)
                              </div>
                            </div>
                            {hasPermission('strategic_plan', 'canUpdate') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingObj(obj);
                                  setObjForm({
                                    goalId: String(obj.goalId),
                                    titleAr: obj.titleAr,
                                    titleEn: obj.titleEn,
                                    description: obj.description || '',
                                    category: obj.category,
                                    responsiblePerson: obj.responsiblePerson,
                                    department: obj.department,
                                    startDate: obj.startDate,
                                    endDate: obj.endDate,
                                    kpiName: obj.kpiName,
                                    kpiUnit: obj.kpiUnit,
                                    targetValue: obj.targetValue,
                                    actualValue: obj.actualValue,
                                    status: obj.status,
                                    obstacles: obj.obstacles || '',
                                    correctiveActions: obj.correctiveActions || '',
                                    evidenceNote: obj.evidenceNote || '',
                                  });
                                  setObjModal(true);
                                }}
                                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 no-print"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              obj.status === 'delayed' ? 'bg-rose-600' : obj.status === 'completed' ? 'bg-emerald-600' : 'bg-teal-700'
                            }`}
                            style={{ width: `${Math.min(100, obj.progressPercent)}%` }}
                          />
                        </div>

                        {/* Activities Checklist */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              {lang === 'ar' ? 'المبادرات والأنشطة التنفيذية' : 'Initiatives & Activities'}
                            </span>
                            {hasPermission('strategic_plan', 'canCreate') && (
                              <button
                                type="button"
                                onClick={() => setActModalObjId(obj.id)}
                                className="text-xs text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1 no-print"
                              >
                                <Plus className="w-3 h-3" />
                                <span>{lang === 'ar' ? 'إضافة نشاط' : 'Add Activity'}</span>
                              </button>
                            )}
                          </div>
                          {obj.activities.map((act: any) => (
                            <button
                              key={act.id}
                              type="button"
                              onClick={() => handleToggleActivity(act.id)}
                              className="w-full text-start flex items-center justify-between gap-3 py-1.5 px-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 text-xs cursor-pointer"
                            >
                              <span className="flex items-center gap-2">
                                {act.isCompleted ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                ) : (
                                  <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                                )}
                                <span className={act.isCompleted ? 'line-through text-slate-400' : ''}>
                                  {lang === 'ar' ? act.titleAr : act.titleEn}
                                </span>
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono-num shrink-0">
                                {act.responsiblePerson} · {act.dueDate}
                              </span>
                            </button>
                          ))}
                        </div>

                        {/* Obstacles & Evidence */}
                        {(obj.obstacles || obj.correctiveActions || obj.evidenceNote) && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-[11px] text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                            <div>
                              <span className="font-semibold flex items-center gap-1 text-slate-800 dark:text-slate-200">
                                {obj.status === 'delayed' && <AlertTriangle className="w-3 h-3 text-rose-500" />}
                                {lang === 'ar' ? 'العوائق:' : 'Obstacles:'}
                              </span>
                              {obj.obstacles || '—'}
                            </div>
                            <div>
                              <span className="font-semibold block text-slate-800 dark:text-slate-200">
                                {lang === 'ar' ? 'الإجراءات التصحيحية:' : 'Corrective Actions:'}
                              </span>
                              {obj.correctiveActions || '—'}
                            </div>
                            <div>
                              <span className="font-semibold block text-slate-800 dark:text-slate-200">
                                {lang === 'ar' ? 'الشواهد والأدلة:' : 'Evidence:'}
                              </span>
                              {obj.evidenceNote || '—'}
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Objective Modal */}
      {objModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveObjective}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingObj ? t.common.edit : lang === 'ar' ? 'إضافة هدف تشغيلي' : 'Add Strategic Objective'}</h3>
              <button type="button" onClick={() => setObjModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {!editingObj && activePlan && (
                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">{lang === 'ar' ? 'الهدف الاستراتيجي' : 'Strategic Goal'}</label>
                  <select
                    value={objForm.goalId}
                    onChange={(e) => setObjForm({ ...objForm, goalId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {activePlan.goals.map((g: any) => (
                      <option key={g.id} value={g.id}>
                        {g.code} - {lang === 'ar' ? g.titleAr : g.titleEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'عنوان الهدف (عربي)' : 'Objective Title (AR)'}</label>
                <input
                  required
                  value={objForm.titleAr}
                  onChange={(e) => setObjForm({ ...objForm, titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'عنوان الهدف (إنجليزي)' : 'Objective Title (EN)'}</label>
                <input
                  value={objForm.titleEn}
                  onChange={(e) => setObjForm({ ...objForm, titleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'المسؤول' : 'Responsible Person'}</label>
                <input
                  required
                  value={objForm.responsiblePerson}
                  onChange={(e) => setObjForm({ ...objForm, responsiblePerson: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'القسم' : 'Department'}</label>
                <input
                  required
                  value={objForm.department}
                  onChange={(e) => setObjForm({ ...objForm, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'مؤشر القياس (KPI)' : 'KPI Name'}</label>
                <input
                  required
                  value={objForm.kpiName}
                  onChange={(e) => setObjForm({ ...objForm, kpiName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-medium mb-1">{lang === 'ar' ? 'المستهدف' : 'Target'}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={objForm.targetValue}
                    onChange={(e) => setObjForm({ ...objForm, targetValue: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">{lang === 'ar' ? 'الفعلي' : 'Actual'}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={objForm.actualValue}
                    onChange={(e) => setObjForm({ ...objForm, actualValue: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">{lang === 'ar' ? 'الوحدة' : 'Unit'}</label>
                  <input
                    value={objForm.kpiUnit}
                    onChange={(e) => setObjForm({ ...objForm, kpiUnit: e.target.value })}
                    className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">{t.common.status}</label>
                <select
                  value={objForm.status}
                  onChange={(e) => setObjForm({ ...objForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="not_started">{t.statuses.not_started}</option>
                  <option value="in_progress">{t.statuses.in_progress}</option>
                  <option value="completed">{t.statuses.completed}</option>
                  <option value="delayed">{t.statuses.delayed}</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'مرجع الشاهد / الدليل' : 'Evidence Reference'}</label>
                <input
                  value={objForm.evidenceNote}
                  onChange={(e) => setObjForm({ ...objForm, evidenceNote: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'العوائق' : 'Obstacles'}</label>
                <input
                  value={objForm.obstacles}
                  onChange={(e) => setObjForm({ ...objForm, obstacles: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الإجراءات التصحيحية' : 'Corrective Actions'}</label>
                <input
                  value={objForm.correctiveActions}
                  onChange={(e) => setObjForm({ ...objForm, correctiveActions: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setObjModal(false)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                {t.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white">
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Goal Modal */}
      {goalModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveGoal} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-sm font-bold">{lang === 'ar' ? 'إضافة هدف استراتيجي رئيسي' : 'Add Strategic Goal'}</h3>
            <input required placeholder={lang === 'ar' ? 'الرمز (SG-04)' : 'Code'} value={goalForm.code} onChange={(e) => setGoalForm({ ...goalForm, code: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input required placeholder={lang === 'ar' ? 'العنوان بالعربية' : 'Arabic Title'} value={goalForm.titleAr} onChange={(e) => setGoalForm({ ...goalForm, titleAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input placeholder={lang === 'ar' ? 'العنوان بالإنجليزية' : 'English Title'} value={goalForm.titleEn} onChange={(e) => setGoalForm({ ...goalForm, titleEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setGoalModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}

      {/* Activity Modal */}
      {actModalObjId && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveActivity} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-sm font-bold">{lang === 'ar' ? 'إضافة نشاط تنفيذي' : 'Add Strategic Activity'}</h3>
            <input required placeholder={lang === 'ar' ? 'وصف النشاط بالعربية' : 'Activity Title (AR)'} value={actForm.titleAr} onChange={(e) => setActForm({ ...actForm, titleAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input placeholder={lang === 'ar' ? 'وصف النشاط بالإنجليزية' : 'Activity Title (EN)'} value={actForm.titleEn} onChange={(e) => setActForm({ ...actForm, titleEn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input required placeholder={lang === 'ar' ? 'المسؤول' : 'Responsible Person'} value={actForm.responsiblePerson} onChange={(e) => setActForm({ ...actForm, responsiblePerson: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <input type="date" value={actForm.dueDate} onChange={(e) => setActForm({ ...actForm, dueDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActModalObjId(null)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}

      {/* Vision Modal */}
      {visionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveVision} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-3 text-xs">
            <h3 className="text-sm font-bold">{lang === 'ar' ? 'تحديث الرؤية والرسالة' : 'Edit Vision & Mission'}</h3>
            <input required value={visionForm.titleAr} onChange={(e) => setVisionForm({ ...visionForm, titleAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <textarea rows={2} value={visionForm.visionAr} onChange={(e) => setVisionForm({ ...visionForm, visionAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <textarea rows={2} value={visionForm.missionAr} onChange={(e) => setVisionForm({ ...visionForm, missionAr: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setVisionModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
