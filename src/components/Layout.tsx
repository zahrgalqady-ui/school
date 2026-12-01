import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  UserCheck,
  CalendarDays,
  Target,
  FileText,
  BookOpen,
  Library,
  Users,
  BarChart3,
  Settings,
  Bell,
  Search,
  Moon,
  Sun,
  Globe,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  CheckCheck,
  Shield,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';

export type ActivePage =
  | 'dashboard'
  | 'attendance'
  | 'timetable'
  | 'strategic_plan'
  | 'requests'
  | 'textbooks'
  | 'library'
  | 'students'
  | 'reports'
  | 'settings';

interface NotificationItem {
  id: number;
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  category: string;
  severity: string;
  isRead: boolean;
  linkModule: string;
  createdAt: string;
}

interface LayoutProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activePage, onNavigate, children }) => {
  const {
    lang,
    setLang,
    t,
    theme,
    toggleTheme,
    dbUser,
    roles,
    academicYears,
    selectedYearId,
    setSelectedYearId,
    settings,
    previewRole,
    setPreviewRole,
    logout,
    apiFetch,
    hasPermission,
    toasts,
    dismissToast,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    try {
      const data = await apiFetch<NotificationItem[]>('/api/notifications');
      setNotifications(data);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [activePage]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults(null);
        return;
      }
      try {
        const res = await apiFetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res);
        setSearchOpen(true);
      } catch {
        setSearchResults(null);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markRead = async (id: number) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navGroups: Array<{
    title: string;
    items: Array<{ id: ActivePage; label: string; icon: React.ComponentType<any>; permModule: string }>;
  }> = [
    {
      title: t.groups.overview,
      items: [{ id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard, permModule: 'dashboard' }],
    },
    {
      title: t.groups.academic,
      items: [
        { id: 'attendance', label: t.nav.attendance, icon: UserCheck, permModule: 'attendance' },
        { id: 'timetable', label: t.nav.timetable, icon: CalendarDays, permModule: 'timetable' },
        { id: 'students', label: t.nav.students, icon: Users, permModule: 'students' },
      ],
    },
    {
      title: t.groups.governance,
      items: [
        { id: 'strategic_plan', label: t.nav.strategic_plan, icon: Target, permModule: 'strategic_plan' },
        { id: 'requests', label: t.nav.requests, icon: FileText, permModule: 'requests' },
        { id: 'textbooks', label: t.nav.textbooks, icon: BookOpen, permModule: 'textbooks' },
        { id: 'library', label: t.nav.library, icon: Library, permModule: 'library' },
      ],
    },
    {
      title: t.groups.admin,
      items: [
        { id: 'reports', label: t.nav.reports, icon: BarChart3, permModule: 'reports' },
        { id: 'settings', label: t.nav.settings, icon: Settings, permModule: 'settings' },
      ],
    },
  ];

  const schoolName =
    lang === 'ar'
      ? settings.school_name_ar || 'مدرسة المستقبل النموذجية'
      : settings.school_name_en || 'Al-Mustaqbal Model Academy';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{t.appName}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{schoolName}</div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Toggle sidebar"
        >
          {lang === 'ar' ? (
            collapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />
          ) : collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {navGroups.map((grp) => {
          const visibleItems = grp.items.filter(
            (item) => hasPermission(item.permModule, 'canRead') || (item.id === 'settings' && hasPermission('users', 'canRead'))
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={grp.title}>
              {!collapsed && (
                <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {grp.title}
                </div>
              )}
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        setMobileOpen(false);
                      }}
                      title={collapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom User Summary */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        {!collapsed && dbUser && (
          <div className="mb-2 px-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{dbUser.fullName}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {lang === 'ar' ? dbUser.roleNameAr : dbUser.roleNameEn}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="whitespace-nowrap">{t.signOut}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 no-print ${collapsed ? 'w-[72px]' : 'w-[264px]'}`}>
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search */}
            <div ref={searchRef} className="relative flex-1 max-w-md hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => searchResults && setSearchOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.common.searchPlaceholder}
                className="w-full ps-9 pe-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
              {searchOpen && searchResults && (
                <div className="absolute top-full mt-2 inset-x-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-3 z-50 max-h-96 overflow-y-auto space-y-3 text-xs">
                  {['students', 'staff', 'books', 'textbooks', 'requests', 'objectives'].every(
                    (k) => !searchResults[k]?.length
                  ) ? (
                    <div className="py-4 text-center text-slate-500">{t.common.noResults}</div>
                  ) : (
                    <>
                      {searchResults.students?.length > 0 && (
                        <div>
                          <div className="font-semibold text-slate-400 mb-1">{t.nav.students}</div>
                          {searchResults.students.map((s: any) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                onNavigate('students');
                                setSearchOpen(false);
                              }}
                              className="w-full text-start px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-between"
                            >
                              <span>{lang === 'ar' ? s.fullNameAr : s.fullNameEn}</span>
                              <span className="font-mono-num text-slate-400">{s.studentCode}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.staff?.length > 0 && (
                        <div>
                          <div className="font-semibold text-slate-400 mb-1">{lang === 'ar' ? 'الكادر التعليمي والإداري' : 'Staff'}</div>
                          {searchResults.staff.map((st: any) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => {
                                onNavigate('students');
                                setSearchOpen(false);
                              }}
                              className="w-full text-start px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-between"
                            >
                              <span>{lang === 'ar' ? st.fullNameAr : st.fullNameEn}</span>
                              <span className="text-slate-400">{st.department}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.books?.length > 0 && (
                        <div>
                          <div className="font-semibold text-slate-400 mb-1">{t.nav.library}</div>
                          {searchResults.books.map((b: any) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                onNavigate('library');
                                setSearchOpen(false);
                              }}
                              className="w-full text-start px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-between"
                            >
                              <span>{lang === 'ar' ? b.titleAr : b.titleEn}</span>
                              <span className="font-mono-num text-slate-400">{b.bookCode}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.requests?.length > 0 && (
                        <div>
                          <div className="font-semibold text-slate-400 mb-1">{t.nav.requests}</div>
                          {searchResults.requests.map((r: any) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                onNavigate('requests');
                                setSearchOpen(false);
                              }}
                              className="w-full text-start px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 flex justify-between"
                            >
                              <span className="truncate">{r.title}</span>
                              <span className="font-mono-num text-slate-400 ms-2">{r.referenceNumber}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Academic Year Selector */}
            {academicYears.length > 0 && (
              <select
                value={selectedYearId ?? ''}
                onChange={(e) => setSelectedYearId(Number(e.target.value))}
                aria-label={t.common.academicYear}
                className="hidden md:block text-xs font-medium px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-num"
              >
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
            )}

            {/* Super Admin Role Preview Switcher */}
            {dbUser?.roleCode === 'super_admin' && roles.length > 0 && (
              <div className="hidden xl:flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 bg-slate-50 dark:bg-slate-950">
                <Shield className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <select
                  value={previewRole || 'super_admin'}
                  onChange={(e) => setPreviewRole(e.target.value === 'super_admin' ? '' : e.target.value)}
                  aria-label={t.common.previewRole}
                  className="text-xs bg-transparent focus:outline-none"
                >
                  {roles.map((r) => (
                    <option key={r.code} value={r.code} className="dark:bg-slate-900">
                      {lang === 'ar' ? r.nameAr : r.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  loadNotifications();
                }}
                aria-label={t.common.notifications}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 top-full mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold">{t.common.notifications}</span>
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[11px] text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{t.common.markAllRead}</span>
                    </button>
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">{t.common.noResults}</div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            markRead(n.id);
                            if (n.linkModule) onNavigate(n.linkModule as ActivePage);
                            setNotifOpen(false);
                          }}
                          className={`p-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                            !n.isRead ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {lang === 'ar' ? n.titleAr : n.titleEn}
                            </span>
                            {!n.isRead && (
                              <span className="text-[10px] font-semibold text-teal-700 dark:text-teal-400 shrink-0">
                                {t.common.unread}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                            {lang === 'ar' ? n.messageAr : n.messageEn}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t.common.switchLang}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? t.common.darkMode : t.common.lightMode}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Main Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>

      {/* Toast Stack */}
      <div className="fixed bottom-4 end-4 z-50 space-y-2 max-w-sm w-full px-4 pointer-events-none no-print">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto p-3.5 rounded-xl border shadow-lg flex items-center justify-between gap-3 text-xs font-medium ${
              toast.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                : toast.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
            }`}
          >
            <span>{toast.message}</span>
            <button type="button" onClick={() => dismissToast(toast.id)} className="opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
