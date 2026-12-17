import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/AuthGuards';
import { Shell } from './components/Layout';
import { LoginPage, RegisterPage } from './components/AuthPages';
import { ProfilePage } from './components/ProfilePage';
import { SettingsPage } from './components/SettingsPage';
import {
  DashboardPage,
  CareersPage,
  JobsPage,
  ResumePage,
  AssistantPage
} from './components/WorkspacePages';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/*"
          element={
            <Shell>
              <Routes>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/careers" element={<CareersPage />} />
                <Route path="/jobs" element={<JobsPage />} />
                <Route path="/resume" element={<ResumePage />} />
                <Route path="/assistant" element={<AssistantPage />} />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Shell>
          }
        />
      </Routes>
      </AuthProvider>
    </ThemeProvider>
  );
}
