import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './layouts/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IntroSequence, shouldPlayIntro } from './components/IntroSequence';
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

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/overview" replace />} />
      <Route path="/dashboard" element={<Navigate to="/overview" replace />} />
      <Route
        path="/overview"
        element={
          <AppShell>
            <OverviewPage />
          </AppShell>
        }
      />
      <Route
        path="/assessments/new"
        element={
          <AppShell>
            <NewAssessmentPage />
          </AppShell>
        }
      />
      <Route
        path="/analysis"
        element={
          <AppShell>
            <DamageAnalysisPage />
          </AppShell>
        }
      />
      <Route
        path="/analysis/:id"
        element={
          <AppShell>
            <DamageAnalysisPage />
          </AppShell>
        }
      />
      <Route
        path="/map"
        element={
          <AppShell>
            <InteractiveMapPage />
          </AppShell>
        }
      />
      <Route
        path="/priority-zones"
        element={
          <AppShell>
            <PriorityZonesPage />
          </AppShell>
        }
      />
      <Route
        path="/batches"
        element={
          <AppShell>
            <BatchProcessingPage />
          </AppShell>
        }
      />
      <Route
        path="/reports"
        element={
          <AppShell>
            <ReportsPage />
          </AppShell>
        }
      />
      <Route
        path="/model-performance"
        element={
          <AppShell>
            <ModelPerformancePage />
          </AppShell>
        }
      />
      <Route
        path="/methodology"
        element={
          <AppShell>
            <MethodologyPage />
          </AppShell>
        }
      />
      <Route
        path="/settings"
        element={
          <AppShell>
            <SettingsPage />
          </AppShell>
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
