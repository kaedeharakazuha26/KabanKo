import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { BaryaAvatar } from './BaryaMascot';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/api';

interface ProtectedRouteProps {
  allowedRole: UserRole;
  children?: ReactNode;
}

export function SessionLoadingScreen({ dark = false }: { dark?: boolean }) {
  return (
    <main
      className={`flex min-h-screen items-center justify-center px-6 text-ink ${
        dark ? 'bg-kabanko-admin-mesh' : 'bg-kabanko-mesh'
      }`}
    >
      <div className="card-soft-solid flex flex-col items-center gap-3 rounded-3xl px-8 py-6 text-center">
        <BaryaAvatar size="lg" ring={dark ? 'gold' : 'mint'} />
        <div className="inline-flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink-muted">Checking your session...</p>
        </div>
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
