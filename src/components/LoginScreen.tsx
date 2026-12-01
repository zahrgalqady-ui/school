import React, { useState } from 'react';
import { Globe, Moon, Sun, ShieldCheck, GraduationCap } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';

export const LoginScreen: React.FC = () => {
  const { lang, setLang, t, theme, toggleTheme, loginWithGoogle } = useApp();
  const [signingIn, setSigningIn] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await loginWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Form / Sign-In Column */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight whitespace-nowrap">{t.appName}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.appSubtitle}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Globe className="w-4 h-4 text-slate-500" />
              <span>{t.common.switchLang}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? t.common.darkMode : t.common.lightMode}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="my-auto py-12 max-w-md w-full mx-auto">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
            {t.signInTitle}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            {t.signInSubtitle}
          </p>

          <div className="mt-8 space-y-4">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleLogin}
              className="w-full py-3 px-5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-3 cursor-pointer"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{signingIn ? t.signingIn : t.signInGoogle}</span>
            </button>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>
                {lang === 'ar'
                  ? 'حماية وصول مبنية على الأدوار (RBAC) — يحصل أول حساب يسجل الدخول على صلاحيات مدير النظام العام، ويمكن إدارة كافة الأدوار من الإعدادات.'
                  : 'Role-Based Access Control (RBAC) — The first authenticated account receives Super Administrator privileges with full role management.'}
              </span>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-500 flex items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-4">
          <span>{lang === 'ar' ? 'مدرسة المستقبل النموذجية' : 'Al-Mustaqbal Model Academy'}</span>
          <span className="font-mono-num">2025 – 2026</span>
        </div>
      </div>

      {/* Campus Hero Image Column */}
      <div className="hidden lg:block lg:w-1/2 relative overflow-hidden bg-slate-900">
        {!imgFailed ? (
          <img
            src="/src/assets/images/school_campus_hero_1796155235469.jpg"
            alt={lang === 'ar' ? 'الحرم المدرسي الحديث' : 'Modern School Campus'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-teal-900 via-slate-900 to-slate-950 flex items-center justify-center">
            <GraduationCap className="w-24 h-24 text-teal-500/30" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
        <div className="absolute bottom-10 inset-x-10 text-white">
          <div className="text-xs text-teal-300 font-medium mb-2">
            {lang === 'ar' ? 'الحضور · الجداول · الخطة الاستراتيجية · الطلبات · المكتبة' : 'Attendance · Timetables · Strategy · Requests · Library'}
          </div>
          <h2 className="text-2xl font-bold leading-snug">
            {lang === 'ar'
              ? 'إدارة مدرسية رقمية موحدة من التحضير اليومي حتى التخطيط الاستراتيجي'
              : 'Unified school governance from daily roll-call to institutional strategy'}
          </h2>
        </div>
      </div>
    </div>
  );
};
