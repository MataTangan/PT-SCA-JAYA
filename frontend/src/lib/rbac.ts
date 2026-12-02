"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "./supabaseClient";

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
  id?: string;
  email: string;
  name: string;
  phone?: string | null;
  role: RoleSlug;
  mode?: "supabase" | "demo";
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
      "Daily hotel operations, rooms, rates, operational occupancy & transaction reports, and customer accounts.",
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

const SEEDED_USER_IDS: Record<string, string> = {
  "guest1@hotel-sca.test": "11111111-1111-4111-8111-111111111101",
  "guest2@hotel-sca.test": "11111111-1111-4111-8111-111111111102",
  "guest3@hotel-sca.test": "11111111-1111-4111-8111-111111111103",
  "user@hotel-sca.test": "11111111-1111-4111-8111-111111111104",
  "receptionist@hotel-sca.test": "22222222-2222-4222-8222-222222222201",
  "housekeeping@hotel-sca.test": "22222222-2222-4222-8222-222222222202",
  "admin@hotel-sca.test": "22222222-2222-4222-8222-222222222203",
  "superadmin@hotel-sca.test": "22222222-2222-4222-8222-222222222204",
};

const EXTRA_SEEDED_EMAILS: Record<string, { name: string; role: RoleSlug; phone: string }> = {
  "guest2@hotel-sca.test": { name: "Bima Pratama", role: "guest", phone: "081200000002" },
  "guest3@hotel-sca.test": { name: "Citra Maharani", role: "guest", phone: "081200000003" },
};

const SEEDED_PHONES: Record<string, string> = {
  "guest1@hotel-sca.test": "081200000001",
  "guest2@hotel-sca.test": "081200000002",
  "guest3@hotel-sca.test": "081200000003",
  "user@hotel-sca.test": "081200000004",
  "receptionist@hotel-sca.test": "081200000010",
  "housekeeping@hotel-sca.test": "081200000011",
  "admin@hotel-sca.test": "081200000012",
  "superadmin@hotel-sca.test": "081200000013",
};

const STORAGE_KEY = "sca_jaya_auth_session";
const AUTH_EVENT = "sca-auth-session-change";

let cachedRaw: string | null | undefined;
let cachedParsed: AuthSession | null = null;
let supabaseListenerBound = false;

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
  return isAdminRole(role);
}

export function canOverrideSystemPricing(role: RoleSlug | string | null | undefined): boolean {
  return isSuperAdminRole(role);
}

export function canDeleteResources(role: RoleSlug | string | null | undefined): boolean {
  return isSuperAdminRole(role);
}

export function findSeededAccountByEmail(
  email: string,
): { id: string; email: string; name: string; phone: string; role: RoleSlug } | null {
  const normalized = email.trim().toLowerCase();
  const direct = SEEDED_ROLE_ACCOUNTS.find((account) => account.email === normalized);
  if (direct) {
    return {
      id: SEEDED_USER_IDS[direct.email] ?? direct.email,
      email: direct.email,
      name: direct.accountName,
      phone: SEEDED_PHONES[direct.email] ?? "",
      role: direct.role,
    };
  }
  const extra = EXTRA_SEEDED_EMAILS[normalized];
  if (extra) {
    return {
      id: SEEDED_USER_IDS[normalized] ?? normalized,
      email: normalized,
      name: extra.name,
      phone: extra.phone,
      role: extra.role,
    };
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
      cachedParsed = {
        id: typeof parsed.id === "string" ? parsed.id : undefined,
        email: parsed.email,
        name: parsed.name,
        phone: typeof parsed.phone === "string" || parsed.phone === null ? parsed.phone : undefined,
        role: parsed.role,
        mode: parsed.mode === "supabase" || parsed.mode === "demo" ? parsed.mode : undefined,
      };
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

export async function fetchSupabaseProfileSession(userId: string): Promise<AuthSession | null> {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }

  const { data: profile, error } = await client
    .from("profiles")
    .select("id, email, full_name, phone, is_active, role:roles(slug)")
    .eq("id", userId)
    .maybeSingle();

  if (error || !profile) {
    return null;
  }

  const rawRole = Array.isArray(profile.role) ? profile.role[0] : profile.role;
  const slug =
    rawRole && typeof rawRole === "object" && "slug" in rawRole ? String(rawRole.slug) : "user";
  const role: RoleSlug = isValidRoleSlug(slug) ? slug : "user";

  if (profile.is_active === false) {
    return null;
  }

  const session: AuthSession = {
    id: String(profile.id),
    email: String(profile.email),
    name: String(profile.full_name || "Customer"),
    phone: typeof profile.phone === "string" ? profile.phone : null,
    role,
    mode: "supabase",
  };
  setAuthSession(session);
  return session;
}

export async function signOutEverywhere(): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    try {
      await client.auth.signOut();
    } catch {
      // Clear local session regardless of network failure
    }
  }
  clearAuthSession();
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
  const session = useSyncExternalStore(subscribeAuthSession, getAuthSession, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribeAuthSession,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!isSupabaseConfigured() || supabaseListenerBound) {
      return;
    }
    const client = getSupabaseClient();
    if (!client) {
      return;
    }
    supabaseListenerBound = true;

    void client.auth.getUser().then(({ data }) => {
      if (data.user) {
        void fetchSupabaseProfileSession(data.user.id);
      } else {
        const current = getAuthSession();
        if (current?.mode === "supabase") {
          clearAuthSession();
        }
      }
    });

    client.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession?.user) {
        void fetchSupabaseProfileSession(nextSession.user.id);
      } else {
        const current = getAuthSession();
        if (current?.mode === "supabase") {
          clearAuthSession();
        }
      }
    });
  }, []);

  return { session, hydrated };
}
