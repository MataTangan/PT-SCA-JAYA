import type { ReactNode } from "react";
import RoleGuard from "@/components/auth/RoleGuard";

export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
  return <RoleGuard portal="admin">{children}</RoleGuard>;
}
