import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { CustomerLayout } from './components/CustomerLayout';
import { OfflineBanner } from './components/OfflineBanner';
import { ProtectedRoute, SessionLoadingScreen } from './components/ProtectedRoute';
import { SiteOpenIntro } from './components/SiteOpenIntro';
import { ToastContainer } from './components/ToastContainer';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminTransactionsPage } from './pages/admin/AdminTransactionsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { CashInPage } from './pages/customer/CashInPage';
import { DashboardPage } from './pages/customer/DashboardPage';
import { SecurityPage } from './pages/customer/SecurityPage';
import { TransactionsPage } from './pages/customer/TransactionsPage';
import { TransferPage } from './pages/customer/TransferPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function RootRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <SessionLoadingScreen />;
  }

  if (user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  return <Navigate to="/login" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />

      {/* Customer portal routes */}
      <Route element={<ProtectedRoute allowedRole="CUSTOMER" />}>
        <Route element={<CustomerLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/cash-in" element={<CashInPage />} />
          <Route path="/transfer" element={<TransferPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/settings" element={<SecurityPage />} />
          <Route path="/security" element={<SecurityPage />} />
        </Route>
      </Route>

      {/* Admin portal routes */}
      <Route element={<ProtectedRoute allowedRole="ADMIN" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/transactions" element={<AdminTransactionsPage />} />
          <Route path="/admin/reports" element={<AdminReportsPage />} />
          <Route path="/admin/settings" element={<AdminSettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <SiteOpenIntro />
            <OfflineBanner />
            <AppRoutes />
            <ToastContainer />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
