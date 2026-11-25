import type { ReactNode } from "react";
import RoleGuard from "@/components/auth/RoleGuard";

export default function GuestDashboardLayout({ children }: { children: ReactNode }) {
  return <RoleGuard portal="guest">{children}</RoleGuard>;
}
