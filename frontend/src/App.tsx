import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { Logo } from './components/Logo';
import { ProtectedRoute, SessionLoadingScreen } from './components/ProtectedRoute';
import { ToastContainer } from './components/ToastContainer';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { formatPhp } from './lib/format';
import { AdminLoginPage } from './pages/AdminLoginPage';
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

interface PlaceholderPageProps {
  title: string;
  description: string;
  isAdmin?: boolean;
}

function PortalPlaceholderPage({ title, description, isAdmin = false }: PlaceholderPageProps) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    const res = await logout();
    showToast(res.message, res.wittyMessage, 'info');
    navigate(isAdmin ? '/admin/login' : '/login', { replace: true });
  };

  return (
    <div
      data-surface={isAdmin ? 'dark' : undefined}
      className={`min-h-screen ${isAdmin ? 'bg-surface-dark text-white' : 'bg-surface text-ink'}`}
    >
      <header
        className={`border-b ${
          isAdmin ? 'border-slate-700 bg-surface-dark-card' : 'border-border bg-surface-card'
        }`}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Logo inverted={isAdmin} size="sm" />
          <button
            type="button"
            onClick={handleLogout}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-colors ${
              isAdmin
                ? 'border-slate-500 text-slate-100 hover:bg-slate-800'
                : 'border-border-control text-ink hover:bg-slate-100'
            }`}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10">
        <div
          className={`rounded-2xl border p-6 sm:p-8 ${
            isAdmin ? 'border-slate-700 bg-surface-dark-card' : 'border-border bg-surface-card'
          }`}
        >
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          <p className={`mt-2 text-sm ${isAdmin ? 'text-slate-300' : 'text-ink-muted'}`}>
            {description}
          </p>

          {user ? (
            <dl
              className={`mt-6 grid grid-cols-1 gap-4 border-t pt-5 sm:grid-cols-3 ${
                isAdmin ? 'border-slate-700' : 'border-border'
              }`}
            >
              <div>
                <dt className={`text-xs font-medium ${isAdmin ? 'text-slate-300' : 'text-ink-muted'}`}>
                  Signed in as
                </dt>
                <dd className="mt-1 text-sm font-semibold">{user.fullName}</dd>
              </div>
              {user.accountNumber ? (
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Account number</dt>
                  <dd className="mt-1 font-mono text-sm font-semibold tabular-nums">
                    {user.accountNumber}
                  </dd>
                </div>
              ) : (
                <div>
                  <dt className={`text-xs font-medium ${isAdmin ? 'text-slate-300' : 'text-ink-muted'}`}>
                    Role
                  </dt>
                  <dd className="mt-1 text-sm font-semibold">{user.role}</dd>
                </div>
              )}
              {user.balance !== null && user.balance !== undefined ? (
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Available balance</dt>
                  <dd className="mt-1 text-sm font-bold text-brand tabular-nums">
                    {formatPhp(user.balance)}
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />

      {/* Customer portal routes (replaced by Task 6) */}
      <Route element={<ProtectedRoute allowedRole="CUSTOMER" />}>
        <Route
          path="/dashboard"
          element={
            <PortalPlaceholderPage
              title="Dashboard"
              description="Customer dashboard overview is coming next."
            />
          }
        />
        <Route
          path="/cash-in"
          element={
            <PortalPlaceholderPage
              title="Cash In"
              description="Instant simulated cash-in is coming next."
            />
          }
        />
        <Route
          path="/transfer"
          element={
            <PortalPlaceholderPage
              title="Transfer"
              description="Two-step fund transfer is coming next."
            />
          }
        />
        <Route
          path="/transactions"
          element={
            <PortalPlaceholderPage
              title="Transactions"
              description="Full transaction ledger is coming next."
            />
          }
        />
        <Route
          path="/security"
          element={
            <PortalPlaceholderPage
              title="Security"
              description="Password change and security activity logs are coming next."
            />
          }
        />
      </Route>

      {/* Admin portal routes (replaced by Task 7) */}
      <Route element={<ProtectedRoute allowedRole="ADMIN" />}>
        <Route
          path="/admin"
          element={
            <PortalPlaceholderPage
              title="Admin Dashboard"
              description="System KPIs and transaction reports are coming next."
              isAdmin
            />
          }
        />
        <Route
          path="/admin/users"
          element={
            <PortalPlaceholderPage
              title="Admin Users"
              description="Customer search, inspection, and account controls are coming next."
              isAdmin
            />
          }
        />
        <Route
          path="/admin/transactions"
          element={
            <PortalPlaceholderPage
              title="Admin Transactions"
              description="Platform-wide transaction monitor is coming next."
              isAdmin
            />
          }
        />
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
          <ToastContainer />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
