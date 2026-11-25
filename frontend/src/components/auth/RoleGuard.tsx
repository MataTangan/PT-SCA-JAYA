"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import {
  canAccessPortal,
  getDefaultPortalPath,
  getRoleDisplayLabel,
  useAuthSession,
  type DashboardPortal,
} from "@/lib/rbac";

interface RoleGuardProps {
  portal: DashboardPortal;
  children: ReactNode;
}

export default function RoleGuard({ portal, children }: RoleGuardProps) {
  const router = useRouter();
  const { session, hydrated } = useAuthSession();

  const isAuthenticated = Boolean(session);
  const isAuthorized = session ? canAccessPortal(session.role, portal) : false;
  const fallbackPath = session ? getDefaultPortalPath(session.role) : "/login";

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }
    if (!isAuthorized) {
      router.replace(fallbackPath);
    }
  }, [hydrated, isAuthenticated, isAuthorized, fallbackPath, router]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F0E8] px-4 text-[#192B35]">
        <div className="rounded-2xl border border-[#E2D8C8] bg-[#FFFDFA] px-6 py-5 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#785E33]">
            SCA JAYA HOTEL
          </p>
          <p className="mt-2 text-sm text-gray-600">Verifying portal access...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F0E8] px-4 text-[#192B35]">
        <div className="max-w-md rounded-2xl border border-[#E2D8C8] bg-[#FFFDFA] p-6 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#785E33]">
            Authentication Required
          </p>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-[#192B35]">
            Please Sign In
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Redirecting you to the login page to access your assigned portal.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#192B35] px-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#C6A46A] transition hover:bg-[#304650]"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F0E8] px-4 text-[#192B35]">
        <div className="max-w-md rounded-2xl border border-[#E2D8C8] bg-[#FFFDFA] p-6 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A15F55]">
            Access Restricted
          </p>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-[#192B35]">
            Portal Not Permitted
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Your active role ({getRoleDisplayLabel(session.role)}) does not have access to this
            area. Redirecting to your portal.
          </p>
          <Link
            href={fallbackPath}
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#192B35] px-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#C6A46A] transition hover:bg-[#304650]"
          >
            Return to My Portal
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
