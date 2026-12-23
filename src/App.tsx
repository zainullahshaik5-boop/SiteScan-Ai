import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './layouts/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IntroSequence, shouldPlayIntro } from './components/IntroSequence';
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
  const { isAuthenticated, authReady } = useAuth();
  const location = useLocation();
  if (!authReady) {
    return (
      <div className="surface-canvas flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#36D6F5]/30 border-t-[#36D6F5]" />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: `${location.pathname}${location.search}` }} replace />;
  }
  return <AppShell>{children}</AppShell>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<Navigate to="/overview" replace />} />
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
  const [showIntro, setShowIntro] = useState<boolean>(() => shouldPlayIntro());

  useEffect(() => {
    const onReplay = () => setShowIntro(true);
    window.addEventListener('sitescan:replay-intro', onReplay);
    return () => window.removeEventListener('sitescan:replay-intro', onReplay);
  }, []);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter>
                <AppRoutes />
                <AnimatePresence>
                  {showIntro && (
                    <IntroSequence key="sitescan-intro" onComplete={() => setShowIntro(false)} />
                  )}
                </AnimatePresence>
              </BrowserRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
