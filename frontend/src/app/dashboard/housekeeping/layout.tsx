import type { ReactNode } from "react";
import RoleGuard from "@/components/auth/RoleGuard";

export default function HousekeepingDashboardLayout({ children }: { children: ReactNode }) {
  return <RoleGuard portal="housekeeping">{children}</RoleGuard>;
}
