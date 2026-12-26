import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./features/authentication/context/AuthContext.jsx";
import { AnalyticsProvider } from "./features/analytics/context/AnalyticsContext.jsx";
import { ToastProvider } from "./shared/context/ToastContext.jsx";
import useAuth from "./features/authentication/hooks/useAuth.js";
import LoginPage from "./features/authentication/ui/LoginPage.jsx";
import ResetPasswordPage from "./features/authentication/ui/ResetPasswordPage.jsx";
import AdminLayout from "./shared/layouts/AdminLayout.jsx";
import DashboardPage from "./features/dashboard/ui/DashboardPage.jsx";
import AnalyticsPage from "./features/analytics/ui/AnalyticsPage.jsx";
import PaymentsPage from "./features/payments/ui/PaymentsPage.jsx";
import DistributionsPage from "./features/distributions/ui/DistributionsPage.jsx";
import AdsManagementPage from "./features/adsManagement/ui/AdsManagementPage.jsx";
import LiveStreamsPage from "./features/liveStreams/ui/LiveStreamsPage.jsx";
import NotificationsPage from "./features/notifications/ui/NotificationsPage.jsx";
import ContentPage from "./features/content/ui/ContentPage.jsx";
import UsersPage from "./features/users/ui/UsersPage.jsx";
import FeedbackPage from "./features/feedback/ui/FeedbackPage.jsx";
import ReportsPage from "./features/reports/ui/ReportsPage.jsx";
import SettingsPage from "./features/settings/ui/SettingsPage.jsx";
import AccessControlPage from "./features/accessControl/ui/AccessControlPage.jsx";
import {
  getDefaultRouteForAdmin,
  hasModuleAccess,
} from "./shared/constants/modules.js";

function ModuleRoute({ moduleKey, children }) {
  const { admin } = useAuth();
  if (!hasModuleAccess(admin, moduleKey)) {
    return (
      <section className="card" style={{ maxWidth: 560, margin: "24px auto" }}>
        <h1 className="page-title" style={{ fontSize: 20 }}>
          Module Access Restricted
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, lineHeight: 1.55 }}>
          Your administrator account does not currently have permission to open
          this module. Contact a Super Admin if you need this module enabled in
          Access Control.
        </p>
      </section>
    );
  }
  return children;
}

function DefaultRedirectOrDashboard() {
  const { admin } = useAuth();
  if (hasModuleAccess(admin, "dashboard")) {
    return <DashboardPage />;
  }
  const fallbackRoute = getDefaultRouteForAdmin(admin);
  if (fallbackRoute !== "/") {
    return <Navigate to={fallbackRoute} replace />;
  }
  return (
    <ModuleRoute moduleKey="dashboard">
      <DashboardPage />
    </ModuleRoute>
  );
}

function PortalRoutes() {
  const { loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <main className="auth-screen">
        <div className="card" style={{ padding: "24px 32px" }}>
          Verifying administrator session...
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route path="/" element={<DefaultRedirectOrDashboard />} />
        <Route
          path="/analytics"
          element={
            <ModuleRoute moduleKey="analytics">
              <AnalyticsProvider>
                <AnalyticsPage />
              </AnalyticsProvider>
            </ModuleRoute>
          }
        />
          <Route
            path="/payments"
            element={
              <ModuleRoute moduleKey="payments">
                <PaymentsPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/distributions"
            element={
              <ModuleRoute moduleKey="distributions">
                <DistributionsPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/ads-management"
            element={
              <ModuleRoute moduleKey="ads_management">
                <AdsManagementPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/live-streams"
            element={
              <ModuleRoute moduleKey="live_streams">
                <LiveStreamsPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ModuleRoute moduleKey="notifications">
                <NotificationsPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/content"
            element={
              <ModuleRoute moduleKey="content">
                <ContentPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/users"
            element={
              <ModuleRoute moduleKey="users">
                <UsersPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/feedback"
            element={
              <ModuleRoute moduleKey="feedback">
                <FeedbackPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ModuleRoute moduleKey="reports">
                <ReportsPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ModuleRoute moduleKey="settings">
                <SettingsPage />
              </ModuleRoute>
            }
          />
          <Route
            path="/access-control"
            element={
              <ModuleRoute moduleKey="access_control">
                <AccessControlPage />
              </ModuleRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <PortalRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
