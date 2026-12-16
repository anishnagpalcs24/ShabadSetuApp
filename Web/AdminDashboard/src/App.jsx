import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./features/authentication/context/AuthContext.jsx";
import { AnalyticsProvider } from "./features/analytics/context/AnalyticsContext.jsx";
import useAuth from "./features/authentication/hooks/useAuth.js";
import LoginPage from "./features/authentication/ui/LoginPage.jsx";
import AdminLayout from "./shared/layouts/AdminLayout.jsx";
import DashboardPage from "./features/dashboard/ui/DashboardPage.jsx";
import AnalyticsPage from "./features/analytics/ui/AnalyticsPage.jsx";
import PaymentsPage from "./features/payments/ui/PaymentsPage.jsx";
import DistributionsPage from "./features/distributions/ui/DistributionsPage.jsx";
import NotificationsPage from "./features/notifications/ui/NotificationsPage.jsx";
import ContentPage from "./features/content/ui/ContentPage.jsx";
import UsersPage from "./features/users/ui/UsersPage.jsx";
import FeedbackPage from "./features/feedback/ui/FeedbackPage.jsx";
import ReportsPage from "./features/reports/ui/ReportsPage.jsx";
import SettingsPage from "./features/settings/ui/SettingsPage.jsx";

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
    return <LoginPage />;
  }

  return (
    <AnalyticsProvider>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/distributions" element={<DistributionsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/content" element={<ContentPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AnalyticsProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PortalRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
