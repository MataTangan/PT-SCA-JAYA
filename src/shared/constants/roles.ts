export const ROLE_SLUGS = [
  "user",
  "guest",
  "receptionist",
  "housekeeping",
  "admin",
  "superadmin",
] as const;
export type RoleSlug = (typeof ROLE_SLUGS)[number];

export const CUSTOMER_ROLE_SLUGS = ["user", "guest"] as const satisfies readonly RoleSlug[];
export const STAFF_ROLE_SLUGS = [
  "receptionist",
  "admin",
  "superadmin",
] as const satisfies readonly RoleSlug[];
export const ADMIN_ROLE_SLUGS = ["admin", "superadmin"] as const satisfies readonly RoleSlug[];
export const SUPERADMIN_ROLE_SLUGS = ["superadmin"] as const satisfies readonly RoleSlug[];
export const HOUSEKEEPING_ROLE_SLUGS = [
  "receptionist",
  "housekeeping",
  "admin",
  "superadmin",
] as const satisfies readonly RoleSlug[];

export type DashboardPortal = "guest" | "receptionist" | "housekeeping" | "admin";

export const PORTAL_ALLOWED_ROLES: Record<DashboardPortal, readonly RoleSlug[]> = {
  guest: ["user", "guest", "superadmin"],
  receptionist: ["receptionist", "admin", "superadmin"],
  housekeeping: ["housekeeping", "admin", "superadmin"],
  admin: ["admin", "superadmin"],
};

export const PERMISSION_CODES = {
  profileRead: "profile.read",
  profileUpdate: "profile.update",
  userManage: "user.manage",
  userManageStaff: "user.manage_staff",
  roleRead: "role.read",
  roleManage: "role.manage",
  roomRead: "room.read",
  roomManage: "room.manage",
  facilityManage: "facility.manage",
  rateRead: "rate.read",
  rateManage: "rate.manage",
  systemOverride: "system.override",
  reservationRead: "reservation.read",
  reservationCreate: "reservation.create",
  reservationManage: "reservation.manage",
  reservationCancel: "reservation.cancel",
  availabilityRead: "availability.read",
  allocationManage: "allocation.manage",
  checkInManage: "checkin.manage",
  checkOutManage: "checkout.manage",
  paymentRead: "payment.read",
  paymentSubmit: "payment.submit",
  paymentManage: "payment.manage",
  housekeepingRead: "housekeeping.read",
  housekeepingUpdate: "housekeeping.update",
  reportRead: "report.read",
  reportFinancial: "report.financial",
} as const;

export type PermissionCode = (typeof PERMISSION_CODES)[keyof typeof PERMISSION_CODES];

export function isValidRoleSlug(value: string | null | undefined): value is RoleSlug {
  return typeof value === "string" && (ROLE_SLUGS as readonly string[]).includes(value);
}

export function isRoleIn(
  role: RoleSlug | string | null | undefined,
  allowed: readonly RoleSlug[],
): boolean {
  return isValidRoleSlug(role) && allowed.includes(role);
}

export function isCustomerRole(role: RoleSlug | string | null | undefined): boolean {
  return isRoleIn(role, CUSTOMER_ROLE_SLUGS);
}

export function isStaffRole(role: RoleSlug | string | null | undefined): boolean {
  return isRoleIn(role, STAFF_ROLE_SLUGS);
}

export function isAdminRole(role: RoleSlug | string | null | undefined): boolean {
  return isRoleIn(role, ADMIN_ROLE_SLUGS);
}

export function isSuperAdminRole(role: RoleSlug | string | null | undefined): boolean {
  return isRoleIn(role, SUPERADMIN_ROLE_SLUGS);
}

export function canAccessPortal(
  role: RoleSlug | string | null | undefined,
  portal: DashboardPortal,
): boolean {
  return isRoleIn(role, PORTAL_ALLOWED_ROLES[portal]);
}

export function getDefaultPortalPath(role: RoleSlug | string | null | undefined): string {
  switch (role) {
    case "superadmin":
    case "admin":
      return "/dashboard/admin";
    case "receptionist":
      return "/dashboard/receptionist";
    case "housekeeping":
      return "/dashboard/housekeeping";
    case "user":
    case "guest":
      return "/dashboard/guest";
    default:
      return "/login";
  }
}
