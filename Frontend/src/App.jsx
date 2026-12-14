import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/layout/ProtectedRoute';
import RoleGuard from './components/layout/RoleGuard';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PanelsPage from './pages/PanelsPage';
import PanelDetailPage from './pages/PanelDetailPage';
import SchedulesPage from './pages/SchedulesPage';
import TasksPage from './pages/TasksPage';
import MaintenanceLogPage from './pages/MaintenanceLogPage';
import RecordsPage from './pages/RecordsPage';
import SitesPage from './pages/SitesPage';
import TechniciansPage from './pages/TechniciansPage';
import AuditLogsPage from './pages/AuditLogsPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/panels" element={<PanelsPage />} />
                <Route path="/panels/:id" element={<PanelDetailPage />} />
                <Route path="/schedules" element={<SchedulesPage />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/tasks/:id/log" element={<MaintenanceLogPage />} />
                <Route path="/records" element={<RecordsPage />} />
                <Route path="/records/new" element={<MaintenanceLogPage />} />
                <Route
                  path="/sites"
                  element={
                    <RoleGuard allowedRoles={['admin']}>
                      <SitesPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/technicians"
                  element={
                    <RoleGuard allowedRoles={['admin']}>
                      <TechniciansPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/audit-logs"
                  element={
                    <RoleGuard allowedRoles={['admin']}>
                      <AuditLogsPage />
                    </RoleGuard>
                  }
                />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
    </ThemeProvider>
  );
}
