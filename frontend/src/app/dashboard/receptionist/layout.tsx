import type { ReactNode } from "react";
import RoleGuard from "@/components/auth/RoleGuard";

export default function ReceptionistDashboardLayout({ children }: { children: ReactNode }) {
  return <RoleGuard portal="receptionist">{children}</RoleGuard>;
}
