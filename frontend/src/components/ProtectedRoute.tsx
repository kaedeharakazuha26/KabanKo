import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/api';

interface ProtectedRouteProps {
  allowedRole: UserRole;
  children?: ReactNode;
}

export function SessionLoadingScreen({ dark = false }: { dark?: boolean }) {
  return (
    <main
      data-surface={dark ? 'dark' : undefined}
      className={`flex min-h-screen items-center justify-center px-6 ${
        dark ? 'bg-surface-dark text-white' : 'bg-surface text-ink'
      }`}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2
          className={`h-7 w-7 animate-spin ${dark ? 'text-accent-bright' : 'text-brand'}`}
          aria-hidden="true"
        />
        <p className={`text-sm font-medium ${dark ? 'text-slate-300' : 'text-ink-muted'}`}>
          Checking your session...
        </p>
      </div>
    </main>
  );
}

export function ProtectedRoute({ allowedRole, children }: ProtectedRouteProps) {
  const { user, token, loading } = useAuth();

  if (loading) {
    return <SessionLoadingScreen dark={allowedRole === 'ADMIN'} />;
  }

  if (!user || !token) {
    const loginPath = allowedRole === 'ADMIN' ? '/admin/login' : '/login';
    return <Navigate to={loginPath} replace />;
  }

  if (user.role !== allowedRole) {
    const homePath = user.role === 'ADMIN' ? '/admin' : '/dashboard';
    return <Navigate to={homePath} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
