import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Calendar, ArrowUpRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { ActivePage } from '../components/Layout.tsx';

interface DashboardData {
  kpis: {
    totalStudents: number;
    totalTeachers: number;
    totalAdminStaff: number;
    activeClasses: number;
    attendanceDate: string;
    todayAttendanceRate: number;
    absentStudents: number;
    lateStudents: number;
    excusedStudents: number;
    presentStudents: number;
    pendingRequests: number;
    booksDistributed: number;
    booksCurrentlyBorrowed: number;
    overdueLibraryBooks: number;
    strategicPlanCompletion: number;
  };
  charts: {
    attendanceTrend: Array<{ date: string; present: number; absent: number; late: number; rate: number }>;
    absenceBreakdown: Array<{ status: string; labelAr: string; labelEn: string; count: number }>;
    requestStatusChart: Array<{ status: string; count: number }>;
    libraryStats: Array<{ status: string; count: number }>;
  };
  notifications: Array<{
    id: number;
    titleAr: string;
    titleEn: string;
    messageAr: string;
    messageEn: string;
    severity: string;
    linkModule: string;
    createdAt: string;
  }>;
  recentActivities: Array<{
    id: number;
    userName: string;
    action: string;
    module: string;
    details: string;
    createdAt: string;
  }>;
  upcomingEvents: Array<{
    id: string;
    date: string;
    titleAr: string;
    titleEn: string;
    type: string;
  }>;
}

const CHART_COLORS = ['#0f766e', '#d97706', '#2563eb', '#dc2626', '#64748b'];

export const DashboardPage: React.FC<{ onNavigate: (p: ActivePage) => void }> = ({ onNavigate }) => {
  const { lang, t, apiFetch } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch<DashboardData>('/api/dashboard');
        if (active) setData(res);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const { kpis, charts, notifications, recentActivities, upcomingEvents } = data;

  const kpiCards: Array<{
    label: string;
    value: string | number;
    sub: string;
    target: ActivePage;
    tone?: 'default' | 'good' | 'warn' | 'alert';
  }> = [
    {
      label: t.dashboard.totalStudents,
      value: kpis.totalStudents,
      sub: `${kpis.activeClasses} ${t.dashboard.activeClasses}`,
      target: 'students',
    },
    {
      label: t.dashboard.teachersAndStaff,
      value: kpis.totalTeachers + kpis.totalAdminStaff,
      sub: lang === 'ar' ? `${kpis.totalTeachers} معلم · ${kpis.totalAdminStaff} إداري` : `${kpis.totalTeachers} Teachers · ${kpis.totalAdminStaff} Admin`,
      target: 'students',
    },
    {
      label: t.dashboard.todayAttendance,
      value: `${kpis.todayAttendanceRate}%`,
      sub: `${kpis.attendanceDate} · ${kpis.presentStudents} ${t.statuses.present}`,
      target: 'attendance',
      tone: kpis.todayAttendanceRate >= 90 ? 'good' : 'warn',
    },
    {
      label: t.dashboard.absentStudents,
      value: kpis.absentStudents,
      sub: `${kpis.lateStudents} ${t.dashboard.lateStudents}`,
      target: 'attendance',
      tone: kpis.absentStudents > 2 ? 'alert' : 'default',
    },
    {
      label: t.dashboard.pendingRequests,
      value: kpis.pendingRequests,
      sub: lang === 'ar' ? 'معاملات تحتاج مراجعة' : 'Awaiting action',
      target: 'requests',
      tone: kpis.pendingRequests > 0 ? 'warn' : 'good',
    },
    {
      label: t.dashboard.booksDistributed,
      value: kpis.booksDistributed,
      sub: lang === 'ar' ? 'نسخ مسلمة للطلبة' : 'Copies issued',
      target: 'textbooks',
    },
    {
      label: t.dashboard.booksBorrowed,
      value: kpis.booksCurrentlyBorrowed,
      sub: `${kpis.overdueLibraryBooks} ${t.dashboard.overdueBooks}`,
      target: 'library',
      tone: kpis.overdueLibraryBooks > 0 ? 'alert' : 'default',
    },
    {
      label: t.dashboard.strategicCompletion,
      value: `${kpis.strategicPlanCompletion}%`,
      sub: lang === 'ar' ? 'متوسط إنجاز الأهداف' : 'Objectives average',
      target: 'strategic_plan',
      tone: kpis.strategicPlanCompletion >= 75 ? 'good' : 'warn',
    },
  ];

  const translatedRequests = charts.requestStatusChart.map((r) => ({
    name: (t.statuses as any)[r.status] || r.status,
    count: r.count,
  }));

  const translatedLibrary = charts.libraryStats.map((l) => ({
    name: (t.statuses as any)[l.status] || l.status,
    value: l.count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">
            {t.nav.dashboard}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? 'ملخص تنفيذي مباشر للمؤشرات الأكاديمية والإدارية والمكتبية'
              : 'Live operational overview across academic, administrative, strategic, and library records'}
          </p>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigate(card.target)}
            className="text-start bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-teal-600/50 transition-colors group cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</span>
              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors" />
            </div>
            <div
              className={`mt-2 text-2xl sm:text-3xl font-bold font-mono-num ${
                card.tone === 'good'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : card.tone === 'warn'
                  ? 'text-amber-600 dark:text-amber-400'
                  : card.tone === 'alert'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              {card.value}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono-num">{card.sub}</div>
          </button>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Trend */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.attendanceTrend}
          </h2>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.attendanceTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="rate"
                  name={lang === 'ar' ? 'نسبة الحضور %' : 'Attendance %'}
                  stroke="#0f766e"
                  fill="#0f766e"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Absence & Late Breakdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.absenceStats}
          </h2>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.absenceBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey={lang === 'ar' ? 'labelAr' : 'labelEn'} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name={lang === 'ar' ? 'العدد' : 'Count'} fill="#d97706" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.requestStatusChart}
          </h2>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={translatedRequests}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name={lang === 'ar' ? 'الطلبات' : 'Requests'} fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.libraryChart}
          </h2>
          <div className="h-64 flex items-center" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={translatedLibrary} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  {translatedLibrary.map((_, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 pe-4 shrink-0 text-xs">
              {translatedLibrary.map((entry, idx) => (
                <div key={entry.name} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                    <span>{entry.name}</span>
                  </span>
                  <span className="font-mono-num font-bold">{entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Feed: Alerts, Activities & Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Notifications */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.recentAlerts}
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.slice(0, 5).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onNavigate((n.linkModule || 'dashboard') as ActivePage)}
                className="w-full text-start py-3 first:pt-0 last:pb-0 hover:opacity-80 cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ar' ? n.titleAr : n.titleEn}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {lang === 'ar' ? n.messageAr : n.messageEn}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.recentActivities}
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentActivities.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">{t.common.emptyTitle}</div>
            ) : (
              recentActivities.slice(0, 5).map((act) => (
                <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{act.userName || 'System'}</span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {new Date(act.createdAt).toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-US')}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {act.action} · {act.details}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            {t.dashboard.upcomingEvents}
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingEvents.map((ev) => (
              <div key={ev.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'ar' ? ev.titleAr : ev.titleEn}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                    {ev.date}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
