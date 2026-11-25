"use client";

import { useSyncExternalStore } from "react";

export const ROLE_SLUGS = [
  "user",
  "guest",
  "receptionist",
  "housekeeping",
  "admin",
  "superadmin",
] as const;

export type RoleSlug = (typeof ROLE_SLUGS)[number];

export type DashboardPortal = "guest" | "receptionist" | "housekeeping" | "admin";

export const PORTAL_ALLOWED_ROLES: Record<DashboardPortal, readonly RoleSlug[]> = {
  guest: ["user", "guest", "superadmin"],
  receptionist: ["receptionist", "admin", "superadmin"],
  housekeeping: ["housekeeping", "admin", "superadmin"],
  admin: ["admin", "superadmin"],
};

export interface AuthSession {
  email: string;
  name: string;
  role: RoleSlug;
}

export interface SeededRoleAccount {
  role: RoleSlug;
  label: string;
  portalPath: string;
  email: string;
  accountName: string;
  accessNote: string;
}

export const SEEDED_PASSWORD = "Demo1234!";

export const SEEDED_ROLE_ACCOUNTS: readonly SeededRoleAccount[] = [
  {
    role: "superadmin",
    label: "Super Admin",
    portalPath: "/dashboard/admin",
    email: "superadmin@hotel-sca.test",
    accountName: "Hendra Wijaya",
    accessNote:
      "Full system owner access: staff/admin role management, financial reports, pricing overrides, and delete actions.",
  },
  {
    role: "admin",
    label: "Admin (Operations)",
    portalPath: "/dashboard/admin",
    email: "admin@hotel-sca.test",
    accountName: "Dewi Anggraini",
    accessNote:
      "Daily hotel operations, rooms, rates, operational occupancy reports, and customer accounts.",
  },
  {
    role: "receptionist",
    label: "Receptionist",
    portalPath: "/dashboard/receptionist",
    email: "receptionist@hotel-sca.test",
    accountName: "Raka Saputra",
    accessNote: "Front desk reservations, room allocation, check-in/out, and payment verification.",
  },
  {
    role: "housekeeping",
    label: "Housekeeping",
    portalPath: "/dashboard/housekeeping",
    email: "housekeeping@hotel-sca.test",
    accountName: "Sari Wulandari",
    accessNote: "Room cleanliness status and housekeeping task updates.",
  },
  {
    role: "user",
    label: "User (Customer)",
    portalPath: "/dashboard/guest",
    email: "user@hotel-sca.test",
    accountName: "Nadia Kusuma",
    accessNote:
      "Standard customer account: search rooms, book/cancel own reservations, and submit own payment.",
  },
  {
    role: "guest",
    label: "Guest (Legacy)",
    portalPath: "/dashboard/guest",
    email: "guest1@hotel-sca.test",
    accountName: "Ayu Lestari",
    accessNote:
      "Also seeded: guest2@hotel-sca.test, guest3@hotel-sca.test. New signups default to the user role.",
  },
];

const EXTRA_SEEDED_EMAILS: Record<string, { name: string; role: RoleSlug }> = {
  "guest2@hotel-sca.test": { name: "Budi Santoso", role: "guest" },
  "guest3@hotel-sca.test": { name: "Citra Maharani", role: "guest" },
};

const STORAGE_KEY = "sca_jaya_auth_session";
const AUTH_EVENT = "sca-auth-session-change";

let cachedRaw: string | null | undefined;
let cachedParsed: AuthSession | null = null;

export function isValidRoleSlug(value: string | null | undefined): value is RoleSlug {
  return typeof value === "string" && (ROLE_SLUGS as readonly string[]).includes(value);
}

export function isSuperAdminRole(role: RoleSlug | string | null | undefined): boolean {
  return role === "superadmin";
}

export function isAdminRole(role: RoleSlug | string | null | undefined): boolean {
  return role === "admin" || role === "superadmin";
}

export function isStaffRole(role: RoleSlug | string | null | undefined): boolean {
  return role === "receptionist" || role === "admin" || role === "superadmin";
}

export function isCustomerRole(role: RoleSlug | string | null | undefined): boolean {
  return role === "user" || role === "guest";
}

export function canAccessPortal(
  role: RoleSlug | string | null | undefined,
  portal: DashboardPortal,
): boolean {
  return isValidRoleSlug(role) && PORTAL_ALLOWED_ROLES[portal].includes(role);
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

export function getRoleDisplayLabel(role: RoleSlug | string | null | undefined): string {
  switch (role) {
    case "superadmin":
      return "Super Admin";
    case "admin":
      return "Admin";
    case "receptionist":
      return "Receptionist";
    case "housekeeping":
      return "Housekeeping";
    case "user":
      return "User";
    case "guest":
      return "Guest";
    default:
      return "Guest";
  }
}

export function canManageStaffUsers(role: RoleSlug | string | null | undefined): boolean {
  return isSuperAdminRole(role);
}

export function canManageRolesAndPermissions(role: RoleSlug | string | null | undefined): boolean {
  return isSuperAdminRole(role);
}

export function canViewFinancialReports(role: RoleSlug | string | null | undefined): boolean {
  return isSuperAdminRole(role);
}

export function canOverrideSystemPricing(role: RoleSlug | string | null | undefined): boolean {
  return isSuperAdminRole(role);
}

export function canDeleteResources(role: RoleSlug | string | null | undefined): boolean {
  return isSuperAdminRole(role);
}

export function findSeededAccountByEmail(
  email: string,
): { email: string; name: string; role: RoleSlug } | null {
  const normalized = email.trim().toLowerCase();
  const direct = SEEDED_ROLE_ACCOUNTS.find((account) => account.email === normalized);
  if (direct) {
    return { email: direct.email, name: direct.accountName, role: direct.role };
  }
  const extra = EXTRA_SEEDED_EMAILS[normalized];
  if (extra) {
    return { email: normalized, name: extra.name, role: extra.role };
  }
  return null;
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedParsed;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed?.email === "string" &&
      typeof parsed?.name === "string" &&
      isValidRoleSlug(parsed?.role)
    ) {
      cachedParsed = { email: parsed.email, name: parsed.name, role: parsed.role };
      return cachedParsed;
    }
    cachedParsed = null;
    return null;
  } catch {
    cachedRaw = null;
    cachedParsed = null;
    return null;
  }
}

export function setAuthSession(session: AuthSession): void {
  if (typeof window === "undefined") {
    return;
  }
  const serialized = JSON.stringify(session);
  cachedRaw = serialized;
  cachedParsed = session;
  window.localStorage.setItem(STORAGE_KEY, serialized);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") {
    return;
  }
  cachedRaw = null;
  cachedParsed = null;
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

function subscribeAuthSession(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(AUTH_EVENT, callback);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(AUTH_EVENT, callback);
  };
}

function getServerSnapshot(): AuthSession | null {
  return null;
}

export function useAuthSession(): {
  session: AuthSession | null;
  hydrated: boolean;
} {
  const session = useSyncExternalStore(
    subscribeAuthSession,
    getAuthSession,
    getServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    subscribeAuthSession,
    () => true,
    () => false,
  );
  return { session, hydrated };
}
