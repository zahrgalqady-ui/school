import React, { useEffect, useState } from 'react';
import { Plus, MessageSquare, CheckCircle2, XCircle, Eye, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { DataTable, ColumnDef } from '../components/DataTable.tsx';

const REQUEST_TYPES = [
  { key: 'student', ar: 'طلب طلابي', en: 'Student Request' },
  { key: 'teacher', ar: 'طلب معلم', en: 'Teacher Request' },
  { key: 'staff', ar: 'طلب موظف', en: 'Staff Request' },
  { key: 'maintenance', ar: 'طلب صيانة', en: 'Maintenance' },
  { key: 'equipment', ar: 'طلب تجهيزات', en: 'Equipment' },
  { key: 'leave', ar: 'طلب إجازة', en: 'Leave Request' },
  { key: 'official_letter', ar: 'خطاب رسمي', en: 'Official Letter' },
  { key: 'approval', ar: 'اعتماد إداري', en: 'Admin Approval' },
  { key: 'general', ar: 'خدمات مدرسية عامة', en: 'General Service' },
];

export const RequestsPage: React.FC = () => {
  const { lang, t, apiFetch, hasPermission, notify } = useApp();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterType, setFilterType] = useState('');

  const [newModal, setNewModal] = useState(false);
  const [form, setForm] = useState({
    title: '',
    requestType: 'general',
    department: 'الشؤون الإدارية',
    priority: 'medium',
    description: '',
    attachmentName: '',
  });

  const [detailReq, setDetailReq] = useState<any | null>(null);
  const [commentText, setCommentText] = useState('');
  const [statusComment, setStatusComment] = useState('');

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<any[]>('/api/requests');
      setRequests(data);
      if (detailReq) {
        const refreshed = data.find((r) => r.id === detailReq.id);
        if (refreshed) setDetailReq(refreshed);
      }
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const filtered = requests.filter((r) => {
    if (filterStatus && r.status !== filterStatus) return false;
    if (filterType && r.requestType !== filterType) return false;
    return true;
  });

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/requests', { method: 'POST', body: JSON.stringify(form) });
      notify(lang === 'ar' ? 'تم تقديم الطلب بنجاح' : 'Request submitted', 'success');
      setNewModal(false);
      setForm({ title: '', requestType: 'general', department: 'الشؤون الإدارية', priority: 'medium', description: '', attachmentName: '' });
      await loadRequests();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleStatusChange = async (id: number, nextStatus: string) => {
    try {
      await apiFetch(`/api/requests/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, comment: statusComment }),
      });
      setStatusComment('');
      notify(lang === 'ar' ? 'تم تحديث حالة الطلب' : 'Request status updated', 'success');
      await loadRequests();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailReq || !commentText.trim()) return;
    try {
      await apiFetch(`/api/requests/${detailReq.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ comment: commentText }),
      });
      setCommentText('');
      await loadRequests();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const columns: ColumnDef<any>[] = [
    {
      key: 'referenceNumber',
      header: lang === 'ar' ? 'الرقم المرجعي' : 'Reference #',
      sortable: true,
      sortValue: (r) => r.referenceNumber,
      exportValue: (r) => r.referenceNumber,
      render: (r) => <span className="font-mono-num text-xs font-bold">{r.referenceNumber}</span>,
    },
    {
      key: 'title',
      header: lang === 'ar' ? 'عنوان الطلب' : 'Title',
      sortable: true,
      sortValue: (r) => r.title,
      exportValue: (r) => r.title,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{r.title}</div>
          <div className="text-[11px] text-slate-500">
            {r.requesterName} · {r.department}
          </div>
        </div>
      ),
    },
    {
      key: 'requestType',
      header: lang === 'ar' ? 'النوع' : 'Type',
      exportValue: (r) => r.requestType,
      render: (r) => {
        const tp = REQUEST_TYPES.find((x) => x.key === r.requestType);
        return <span className="text-xs">{lang === 'ar' ? tp?.ar : tp?.en}</span>;
      },
    },
    {
      key: 'priority',
      header: lang === 'ar' ? 'الأولوية' : 'Priority',
      exportValue: (r) => r.priority,
      render: (r) => (
        <span
          className={`text-xs font-semibold ${
            r.priority === 'urgent'
              ? 'text-rose-600'
              : r.priority === 'high'
              ? 'text-amber-600'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {r.priority}
        </span>
      ),
    },
    {
      key: 'status',
      header: t.common.status,
      sortable: true,
      sortValue: (r) => r.status,
      exportValue: (r) => (t.statuses as any)[r.status],
      render: (r) => (
        <span
          className={`text-xs font-semibold ${
            r.status === 'approved' || r.status === 'completed'
              ? 'text-emerald-700 dark:text-emerald-400'
              : r.status === 'rejected'
              ? 'text-rose-600'
              : 'text-amber-600 dark:text-amber-400'
          }`}
        >
          {(t.statuses as any)[r.status] || r.status}
        </span>
      ),
    },
    {
      key: 'submittedAt',
      header: t.common.date,
      sortable: true,
      sortValue: (r) => r.submittedAt,
      exportValue: (r) => r.submittedAt.slice(0, 10),
      render: (r) => <span className="font-mono-num text-xs text-slate-500">{r.submittedAt.slice(0, 10)}</span>,
    },
    {
      key: 'actions',
      header: t.common.actions,
      align: 'end',
      render: (r) => (
        <button
          type="button"
          onClick={() => setDetailReq(r)}
          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'تفاصيل وإجراء' : 'Details'}</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">{t.nav.requests}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'إدارة الطلبات الإدارية وسير الاعتمادات والمراسلات مع سجل تاريخي كامل'
              : 'Digital request submission, multi-level approval workflows, and complete audit history'}
          </p>
        </div>

        {hasPermission('requests', 'canCreate') && (
          <button
            type="button"
            onClick={() => setNewModal(true)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تقديم طلب جديد' : 'Submit Request'}</span>
          </button>
        )}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        loading={loading}
        canExport={hasPermission('requests', 'canExport')}
        exportFileName="administrative-requests"
        searchKeys={(r) => `${r.referenceNumber} ${r.title} ${r.requesterName} ${r.department}`}
        extraControls={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">{lang === 'ar' ? 'كل الأنواع' : 'All Types'}</option>
              {REQUEST_TYPES.map((tp) => (
                <option key={tp.key} value={tp.key}>
                  {lang === 'ar' ? tp.ar : tp.en}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
              {['submitted', 'under_review', 'approved', 'in_progress', 'completed', 'rejected'].map((st) => (
                <option key={st} value={st}>
                  {(t.statuses as any)[st]}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* New Request Modal */}
      {newModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRequest}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{lang === 'ar' ? 'تقديم طلب إداري جديد' : 'Submit Administrative Request'}</h3>
              <button type="button" onClick={() => setNewModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'عنوان الطلب' : 'Request Title'}</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'التصنيف' : 'Type'}</label>
                <select
                  value={form.requestType}
                  onChange={(e) => setForm({ ...form, requestType: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {REQUEST_TYPES.map((tp) => (
                    <option key={tp.key} value={tp.key}>
                      {lang === 'ar' ? tp.ar : tp.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'القسم المختص' : 'Department'}</label>
                <input
                  required
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">{lang === 'ar' ? 'الأولوية' : 'Priority'}</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="low">{lang === 'ar' ? 'منخفضة' : 'Low'}</option>
                  <option value="medium">{lang === 'ar' ? 'متوسطة' : 'Medium'}</option>
                  <option value="high">{lang === 'ar' ? 'عالية' : 'High'}</option>
                  <option value="urgent">{lang === 'ar' ? 'عاجلة' : 'Urgent'}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'التفاصيل والمبررات' : 'Description'}</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'اسم الملف المرفق (اختياري)' : 'Supporting Attachment Name'}</label>
              <input
                value={form.attachmentName}
                onChange={(e) => setForm({ ...form, attachmentName: e.target.value })}
                placeholder="document.pdf"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                {t.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-teal-700 text-white font-semibold">
                {t.common.submit}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Request Workflow Detail Modal */}
      {detailReq && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-mono-num text-teal-700 dark:text-teal-400 font-bold">
                  {detailReq.referenceNumber} · {lang === 'ar' ? `المستوى ${detailReq.approvalLevel}` : `Level ${detailReq.approvalLevel}`}
                </div>
                <h3 className="text-base font-bold mt-1">{detailReq.title}</h3>
                <div className="text-slate-500 mt-0.5">
                  {detailReq.requesterName} · {detailReq.department} · {(t.statuses as any)[detailReq.status]}
                </div>
              </div>
              <button type="button" onClick={() => setDetailReq(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 leading-relaxed">
              {detailReq.description}
              {detailReq.attachmentName && (
                <div className="mt-2 font-mono-num text-[11px] text-teal-700 dark:text-teal-400">
                  {lang === 'ar' ? 'المرفق:' : 'Attachment:'} {detailReq.attachmentName}
                </div>
              )}
            </div>

            {/* Workflow Actions */}
            {(hasPermission('requests', 'canUpdate') || hasPermission('requests', 'canApprove')) && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <input
                  type="text"
                  value={statusComment}
                  onChange={(e) => setStatusComment(e.target.value)}
                  placeholder={lang === 'ar' ? 'ملاحظة قرار الاعتماد / التوجيه...' : 'Decision or routing note...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <div className="flex flex-wrap gap-2">
                  {hasPermission('requests', 'canUpdate') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(detailReq.id, 'under_review')}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {t.statuses.under_review}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(detailReq.id, 'in_progress')}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {t.statuses.in_progress}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(detailReq.id, 'completed')}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-white"
                      >
                        {t.statuses.completed}
                      </button>
                    </>
                  )}
                  {hasPermission('requests', 'canApprove') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(detailReq.id, 'approved')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t.statuses.approved}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(detailReq.id, 'rejected')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t.statuses.rejected}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* History & Internal Comments */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="font-bold">{lang === 'ar' ? 'سجل الحركات والملاحظات' : 'Request History & Comments'}</div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {detailReq.history?.map((h: any) => (
                  <div key={h.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <div className="flex justify-between">
                      <span className="font-semibold">{h.actorName}</span>
                      <span className="font-mono-num text-slate-400">{new Date(h.createdAt).toLocaleString()}</span>
                    </div>
                    {h.toStatus && (
                      <div className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                        {h.fromStatus ? `${(t.statuses as any)[h.fromStatus] || h.fromStatus} → ` : ''}
                        {(t.statuses as any)[h.toStatus] || h.toStatus}
                      </div>
                    )}
                    {h.comment && <div className="mt-1 text-slate-600 dark:text-slate-300">{h.comment}</div>}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={lang === 'ar' ? 'أضف تعليقاً داخلياً...' : 'Add internal comment...'}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button type="submit" className="px-3 py-2 rounded-lg bg-teal-700 text-white flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{t.common.add}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
