import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './layouts/AppShell';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { NewAssessmentPage } from './pages/NewAssessmentPage';
import { DamageAnalysisPage } from './pages/DamageAnalysisPage';
import { InteractiveMapPage } from './pages/InteractiveMapPage';
import { PriorityZonesPage } from './pages/PriorityZonesPage';
import { BatchProcessingPage } from './pages/BatchProcessingPage';
import { ReportsPage } from './pages/ReportsPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { MethodologyPage } from './pages/MethodologyPage';
import { SettingsPage } from './pages/SettingsPage';

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/overview"
        element={
          <ProtectedShell>
            <OverviewPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/assessments/new"
        element={
          <ProtectedShell>
            <NewAssessmentPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/analysis"
        element={
          <ProtectedShell>
            <DamageAnalysisPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/analysis/:id"
        element={
          <ProtectedShell>
            <DamageAnalysisPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/map"
        element={
          <ProtectedShell>
            <InteractiveMapPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/priority-zones"
        element={
          <ProtectedShell>
            <PriorityZonesPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/batches"
        element={
          <ProtectedShell>
            <BatchProcessingPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedShell>
            <ReportsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/model-performance"
        element={
          <ProtectedShell>
            <ModelPerformancePage />
          </ProtectedShell>
        }
      />
      <Route
        path="/methodology"
        element={
          <ProtectedShell>
            <MethodologyPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedShell>
            <SettingsPage />
          </ProtectedShell>
        }
      />
      <Route path="/" element={<Navigate to="/overview" replace />} />
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
