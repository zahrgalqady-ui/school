import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { Lang, translations } from '../i18n/translations.ts';

export interface RoleSummary {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
}

export interface AcademicYear {
  id: number;
  name: string;
  semester: string;
  startDate: string;
  endDate: string;
  workingDays: string[];
  periodsPerDay: number;
  periodDurationMinutes: number;
  isCurrent: boolean;
}

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roleId: number;
  roleCode: string;
  roleNameAr: string;
  roleNameEn: string;
  effectiveRoleCode: string;
  department: string | null;
  isActive: boolean;
}

export type PermissionAction =
  | 'canCreate'
  | 'canRead'
  | 'canUpdate'
  | 'canDelete'
  | 'canApprove'
  | 'canExport';

export interface PermissionMatrix {
  [module: string]: Record<PermissionAction, boolean>;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextType {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (typeof translations)['ar'] | (typeof translations)['en'];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  firebaseUser: FirebaseUser | null;
  dbUser: DbUser | null;
  permissions: PermissionMatrix;
  roles: RoleSummary[];
  academicYears: AcademicYear[];
  selectedYearId: number | null;
  setSelectedYearId: (id: number | null) => void;
  settings: Record<string, string>;
  previewRole: string;
  setPreviewRole: (roleCode: string) => void;
  authLoading: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  apiFetch: <T = any>(path: string, options?: RequestInit) => Promise<T>;
  hasPermission: (module: string, action: PermissionAction) => boolean;
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>('ar');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [permissions, setPermissions] = useState<PermissionMatrix>({});
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [previewRole, setPreviewRole] = useState<string>('');
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (next === 'dark') document.documentElement.classList.add('dark');
      else document.documentElement.classList.remove('dark');
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const apiFetch = useCallback(
    async <T = any>(path: string, options: RequestInit = {}): Promise<T> => {
      let token = idToken;
      if (auth.currentUser) {
        token = await auth.currentUser.getIdToken();
      }
      const headers = new Headers(options.headers || {});
      if (token) headers.set('Authorization', `Bearer ${token}`);
      if (previewRole) headers.set('X-Preview-Role', previewRole);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(path, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [idToken, previewRole]
  );

  const loadProfile = useCallback(
    async (user: FirebaseUser | null, overridePreview?: string) => {
      if (!user) {
        setDbUser(null);
        setPermissions({});
        setAuthLoading(false);
        return;
      }
      try {
        const token = await user.getIdToken();
        setIdToken(token);
        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
        };
        const effPreview = overridePreview !== undefined ? overridePreview : previewRole;
        if (effPreview) headers['X-Preview-Role'] = effPreview;

        const res = await fetch('/api/me', { headers });
        if (!res.ok) throw new Error('Profile fetch failed');
        const data = await res.json();
        setDbUser(data.user);
        setPermissions(data.permissions || {});
        setRoles(data.roles || []);
        setAcademicYears(data.academicYears || []);
        setSettings(data.settings || {});
        if (!selectedYearId && Array.isArray(data.academicYears) && data.academicYears.length > 0) {
          const cur = data.academicYears.find((y: AcademicYear) => y.isCurrent) || data.academicYears[0];
          setSelectedYearId(cur.id);
        }
      } catch (err) {
        console.error('Failed to sync profile:', err);
        notify('تعذر تحميل بيانات الجلسة / Failed to load profile', 'error');
      } finally {
        setAuthLoading(false);
      }
    },
    [previewRole, selectedYearId, notify]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      loadProfile(user);
    });
    return () => unsub();
  }, [loadProfile]);

  const handleSetPreviewRole = useCallback(
    (code: string) => {
      setPreviewRole(code);
      if (firebaseUser) {
        loadProfile(firebaseUser, code);
      }
    },
    [firebaseUser, loadProfile]
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      console.error('Login error:', err);
      notify(err?.message || 'Sign-in cancelled or failed', 'error');
    }
  }, [notify]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setIdToken(null);
    setDbUser(null);
    setPermissions({});
    setPreviewRole('');
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadProfile(auth.currentUser);
  }, [loadProfile]);

  const hasPermission = useCallback(
    (module: string, action: PermissionAction) => {
      return Boolean(permissions?.[module]?.[action]);
    },
    [permissions]
  );

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t: translations[lang] as any,
        theme,
        toggleTheme,
        firebaseUser,
        dbUser,
        permissions,
        roles,
        academicYears,
        selectedYearId,
        setSelectedYearId,
        settings,
        previewRole,
        setPreviewRole: handleSetPreviewRole,
        authLoading,
        loginWithGoogle,
        logout,
        refreshProfile,
        apiFetch,
        hasPermission,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
