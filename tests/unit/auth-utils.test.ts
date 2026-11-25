import { AuthSessionMissingError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import {
  canAccessPortal,
  getDefaultPortalPath,
  isAdminRole,
  isCustomerRole,
  isStaffRole,
  isSuperAdminRole,
  isValidRoleSlug,
} from "../../src/shared/constants/roles";
import {
  getOptionalUserId,
  requireAdmin,
  requireCurrentUserRole,
  requireRole,
  requireStaff,
  requireSuperAdmin,
  requireUserId,
} from "../../src/backend/shared/utils/auth";
import { AuthenticationError, AuthorizationError } from "../../src/backend/shared/errors";
import { createMockSupabase } from "../helpers/mock-supabase";

const userId = "11111111-1111-4111-8111-111111111101";

describe("auth utilities", () => {
  it("returns the authenticated user id", async () => {
    const mock = createMockSupabase({ auth: { user: { id: userId } } });

    await expect(requireUserId(mock.client)).resolves.toBe(userId);
    await expect(getOptionalUserId(mock.client)).resolves.toBe(userId);
  });

  it("treats a missing session as unauthenticated", async () => {
    const mock = createMockSupabase({ auth: { getUserError: new AuthSessionMissingError() } });

    await expect(requireUserId(mock.client)).rejects.toBeInstanceOf(AuthenticationError);
    await expect(getOptionalUserId(mock.client)).resolves.toBeNull();
  });

  it("enforces active profile role hierarchy guards", async () => {
    const userMock = createMockSupabase({
      auth: { user: { id: userId } },
      tables: { profiles: { data: { is_active: true, role: { slug: "user" } }, error: null } },
    });
    await expect(requireCurrentUserRole(userMock.client)).resolves.toEqual({
      userId,
      role: "user",
    });
    await expect(requireStaff(userMock.client)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(requireAdmin(userMock.client)).rejects.toBeInstanceOf(AuthorizationError);
    await expect(requireSuperAdmin(userMock.client)).rejects.toBeInstanceOf(AuthorizationError);

    const adminMock = createMockSupabase({
      auth: { user: { id: userId } },
      tables: { profiles: { data: { is_active: true, role: { slug: "admin" } }, error: null } },
    });
    await expect(requireStaff(adminMock.client)).resolves.toEqual({ userId, role: "admin" });
    await expect(requireAdmin(adminMock.client)).resolves.toEqual({ userId, role: "admin" });
    await expect(requireSuperAdmin(adminMock.client)).rejects.toBeInstanceOf(AuthorizationError);

    const superadminMock = createMockSupabase({
      auth: { user: { id: userId } },
      tables: {
        profiles: { data: { is_active: true, role: { slug: "superadmin" } }, error: null },
      },
    });
    await expect(requireSuperAdmin(superadminMock.client)).resolves.toEqual({
      userId,
      role: "superadmin",
    });
  });

  it("rejects deactivated profiles and invalid roles", async () => {
    const inactiveMock = createMockSupabase({
      auth: { user: { id: userId } },
      tables: {
        profiles: { data: { is_active: false, role: { slug: "admin" } }, error: null },
      },
    });
    await expect(requireRole(inactiveMock.client, ["admin"])).rejects.toBeInstanceOf(
      AuthorizationError,
    );

    const missingProfileMock = createMockSupabase({
      auth: { user: { id: userId } },
      tables: { profiles: { data: null, error: null } },
    });
    await expect(requireCurrentUserRole(missingProfileMock.client)).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });
});

describe("shared role helpers", () => {
  it("classifies customer, staff, admin, and superadmin roles accurately", () => {
    expect(isValidRoleSlug("user")).toBe(true);
    expect(isValidRoleSlug("superadmin")).toBe(true);
    expect(isValidRoleSlug("owner")).toBe(false);

    expect(isCustomerRole("user")).toBe(true);
    expect(isCustomerRole("guest")).toBe(true);
    expect(isCustomerRole("admin")).toBe(false);

    expect(isStaffRole("receptionist")).toBe(true);
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("superadmin")).toBe(true);
    expect(isStaffRole("housekeeping")).toBe(false);

    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("superadmin")).toBe(true);
    expect(isAdminRole("receptionist")).toBe(false);

    expect(isSuperAdminRole("superadmin")).toBe(true);
    expect(isSuperAdminRole("admin")).toBe(false);
  });

  it("resolves portal permissions and default portal paths", () => {
    expect(canAccessPortal("user", "guest")).toBe(true);
    expect(canAccessPortal("user", "admin")).toBe(false);
    expect(canAccessPortal("user", "receptionist")).toBe(false);
    expect(canAccessPortal("admin", "admin")).toBe(true);
    expect(canAccessPortal("admin", "receptionist")).toBe(true);
    expect(canAccessPortal("superadmin", "admin")).toBe(true);
    expect(canAccessPortal("superadmin", "guest")).toBe(true);

    expect(getDefaultPortalPath("user")).toBe("/dashboard/guest");
    expect(getDefaultPortalPath("guest")).toBe("/dashboard/guest");
    expect(getDefaultPortalPath("receptionist")).toBe("/dashboard/receptionist");
    expect(getDefaultPortalPath("housekeeping")).toBe("/dashboard/housekeeping");
    expect(getDefaultPortalPath("admin")).toBe("/dashboard/admin");
    expect(getDefaultPortalPath("superadmin")).toBe("/dashboard/admin");
    expect(getDefaultPortalPath(null)).toBe("/login");
  });
});
