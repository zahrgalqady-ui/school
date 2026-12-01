import React, { useState } from 'react';
import { AppProvider, useApp } from './contexts/AppContext.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { Layout, ActivePage } from './components/Layout.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { AttendancePage } from './pages/AttendancePage.tsx';
import { TimetablePage } from './pages/TimetablePage.tsx';
import { StrategicPlanPage } from './pages/StrategicPlanPage.tsx';
import { RequestsPage } from './pages/RequestsPage.tsx';
import { TextbooksPage } from './pages/TextbooksPage.tsx';
import { LibraryPage } from './pages/LibraryPage.tsx';
import { PeoplePage } from './pages/PeoplePage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

function AppShell() {
  const { firebaseUser, dbUser, authLoading, t } = useApp();
  const [activePage, setActivePage] = useState<ActivePage>('dashboard');

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  if (!firebaseUser || !dbUser) {
    return <LoginScreen />;
  }

  return (
    <Layout activePage={activePage} onNavigate={setActivePage}>
      {activePage === 'dashboard' && <DashboardPage onNavigate={setActivePage} />}
      {activePage === 'attendance' && <AttendancePage />}
      {activePage === 'timetable' && <TimetablePage />}
      {activePage === 'strategic_plan' && <StrategicPlanPage />}
      {activePage === 'requests' && <RequestsPage />}
      {activePage === 'textbooks' && <TextbooksPage />}
      {activePage === 'library' && <LibraryPage />}
      {activePage === 'students' && <PeoplePage />}
      {activePage === 'reports' && <ReportsPage />}
      {activePage === 'settings' && <SettingsPage />}
    </Layout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
