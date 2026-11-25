import { describe, expect, it } from "vitest";
import { createUsersService } from "../../src/backend/modules/users/service";
import { AuthorizationError } from "../../src/backend/shared/errors";
import { createMockSupabase } from "../helpers/mock-supabase";

const USER_ID = "11111111-1111-4111-8111-111111111104";
const GUEST_ID = "11111111-1111-4111-8111-111111111101";
const ADMIN_ID = "22222222-2222-4222-8222-222222222203";
const SUPERADMIN_ID = "22222222-2222-4222-8222-222222222204";
const RECEPTIONIST_ID = "22222222-2222-4222-8222-222222222201";

function profileFixture(id: string, slug: "user" | "guest" | "receptionist" | "admin" | "superadmin") {
  return {
    id,
    email: `${slug}@hotel-sca.test`,
    full_name: `Sample ${slug}`,
    phone: null,
    role_id: "00000000-0000-4000-8000-000000000005",
    is_active: true,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    role: {
      id: "00000000-0000-4000-8000-000000000005",
      slug,
      name: slug,
      description: null,
      is_system: true,
    },
  };
}

describe("users service RBAC hierarchy", () => {
  it("blocks customers from listing profiles while allowing staff", async () => {
    const userMock = createMockSupabase({
      auth: { user: { id: USER_ID } },
      tables: {
        profiles: { data: { is_active: true, role: { slug: "user" } }, error: null },
      },
    });
    const userService = createUsersService(userMock.client);

    await expect(userService.listProfiles()).rejects.toBeInstanceOf(AuthorizationError);

    const adminMock = createMockSupabase({
      auth: { user: { id: ADMIN_ID } },
      tables: {
        profiles: [
          { data: { is_active: true, role: { slug: "admin" } }, error: null },
          { data: [profileFixture(USER_ID, "user")], error: null, count: 1 },
        ],
      },
    });
    const adminService = createUsersService(adminMock.client);

    const result = await adminService.listProfiles();
    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(1);
  });

  it("allows admins to manage customer roles/status but blocks self-escalation and staff/superadmin edits", async () => {
    // Admin updating a customer (`user` -> `guest`) succeeds
    const okMock = createMockSupabase({
      auth: { user: { id: ADMIN_ID } },
      tables: {
        profiles: [
          { data: { is_active: true, role: { slug: "admin" } }, error: null },
          { data: profileFixture(USER_ID, "user"), error: null },
          { data: profileFixture(USER_ID, "guest"), error: null },
        ],
        roles: { data: { id: "00000000-0000-4000-8000-000000000001" }, error: null },
      },
    });
    const okService = createUsersService(okMock.client);
    const updatedCustomer = await okService.assignRole({ profileId: USER_ID, role: "guest" });
    expect(updatedCustomer.role.slug).toBe("guest");

    // Admin cannot modify own role
    const selfMock = createMockSupabase({
      auth: { user: { id: ADMIN_ID } },
      tables: {
        profiles: { data: { is_active: true, role: { slug: "admin" } }, error: null },
      },
    });
    await expect(
      createUsersService(selfMock.client).assignRole({ profileId: ADMIN_ID, role: "superadmin" }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    // Admin cannot assign staff/admin/superadmin role to a customer
    const escalateMock = createMockSupabase({
      auth: { user: { id: ADMIN_ID } },
      tables: {
        profiles: { data: { is_active: true, role: { slug: "admin" } }, error: null },
      },
    });
    await expect(
      createUsersService(escalateMock.client).assignRole({
        profileId: GUEST_ID,
        role: "receptionist",
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    // Admin cannot edit a superadmin or staff account's role or active status
    const targetStaffMock = createMockSupabase({
      auth: { user: { id: ADMIN_ID } },
      tables: {
        profiles: [
          { data: { is_active: true, role: { slug: "admin" } }, error: null },
          { data: profileFixture(SUPERADMIN_ID, "superadmin"), error: null },
        ],
      },
    });
    await expect(
      createUsersService(targetStaffMock.client).assignRole({
        profileId: SUPERADMIN_ID,
        role: "user",
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    const deactivateStaffMock = createMockSupabase({
      auth: { user: { id: ADMIN_ID } },
      tables: {
        profiles: [
          { data: { is_active: true, role: { slug: "admin" } }, error: null },
          { data: profileFixture(RECEPTIONIST_ID, "receptionist"), error: null },
        ],
      },
    });
    await expect(
      createUsersService(deactivateStaffMock.client).setProfileActive({
        profileId: RECEPTIONIST_ID,
        isActive: false,
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("allows superadmin to assign staff/admin roles and toggle staff account status", async () => {
    const roleMock = createMockSupabase({
      auth: { user: { id: SUPERADMIN_ID } },
      tables: {
        profiles: [
          { data: { is_active: true, role: { slug: "superadmin" } }, error: null },
          { data: profileFixture(RECEPTIONIST_ID, "admin"), error: null },
        ],
        roles: { data: { id: "00000000-0000-4000-8000-000000000004" }, error: null },
      },
    });
    const updated = await createUsersService(roleMock.client).assignRole({
      profileId: RECEPTIONIST_ID,
      role: "admin",
    });
    expect(updated.role.slug).toBe("admin");

    const statusMock = createMockSupabase({
      auth: { user: { id: SUPERADMIN_ID } },
      tables: {
        profiles: [
          { data: { is_active: true, role: { slug: "superadmin" } }, error: null },
          { data: { ...profileFixture(ADMIN_ID, "admin"), is_active: false }, error: null },
        ],
      },
    });
    const deactivated = await createUsersService(statusMock.client).setProfileActive({
      profileId: ADMIN_ID,
      isActive: false,
    });
    expect(deactivated.is_active).toBe(false);
  });
});
