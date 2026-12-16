import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { FullPageLoader } from '@/components/common';
import LoginPage from '@/pages/LoginPage';
import type { Role } from '@/types';

const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const EmployeesPage = lazy(() => import('@/pages/EmployeesPage'));
const EmployeeDetailPage = lazy(() => import('@/pages/EmployeeDetailPage'));
const AttendancePage = lazy(() => import('@/pages/AttendancePage'));
const LeavesPage = lazy(() => import('@/pages/LeavesPage'));
const PayrollPage = lazy(() => import('@/pages/PayrollPage'));
const PerformancePage = lazy(() => import('@/pages/PerformancePage'));
const RecruitmentPage = lazy(() => import('@/pages/RecruitmentPage'));
const ReportsPage = lazy(() => import('@/pages/ReportsPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

const STAFF: Role[] = ['Admin', 'HR'];

function PageFallback() {
  return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Guard roles={STAFF}><DashboardPage /></Guard>} />
          <Route path="employees" element={<Guard roles={STAFF}><EmployeesPage /></Guard>} />
          <Route path="employees/:id" element={<Guard roles={STAFF}><EmployeeDetailPage /></Guard>} />
          <Route path="attendance" element={<Guard roles={STAFF}><AttendancePage /></Guard>} />
          <Route path="leaves" element={<Guard><LeavesPage /></Guard>} />
          <Route path="payroll" element={<Guard><PayrollPage /></Guard>} />
          <Route path="performance" element={<Guard><PerformancePage /></Guard>} />
          <Route path="recruitment" element={<Guard roles={STAFF}><RecruitmentPage /></Guard>} />
          <Route path="reports" element={<Guard roles={STAFF}><ReportsPage /></Guard>} />
          <Route path="settings" element={<Guard><SettingsPage /></Guard>} />
          <Route path="dashboard" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Suspense fallback={<PageFallback />}><NotFoundPage /></Suspense>} />
        </Route>
      </Routes>
    </Suspense>
  );
}

function Guard({ children, roles }: { children: React.ReactNode; roles?: Role[] }) {
  return (
    <ProtectedRoute roles={roles}>
      <Suspense fallback={<PageFallback />}>{children}</Suspense>
    </ProtectedRoute>
  );
}
