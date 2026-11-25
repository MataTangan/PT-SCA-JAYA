import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../shared/types/database.types";
import type { ProfileWithRole } from "../../../shared/types/domain";
import type { Paginated } from "../../../shared/types/contracts";
import { isCustomerRole } from "../../../shared/constants/roles";
import {
  assignRoleSchema,
  listProfilesSchema,
  setProfileActiveSchema,
  updateProfileSchema,
  type AssignRoleInput,
  type ListProfilesInput,
  type SetProfileActiveInput,
  type UpdateProfileInput,
} from "../../../shared/schemas";
import { uuidSchema } from "../../../shared/schemas/common";
import { AuthorizationError, NotFoundError } from "../../shared/errors";
import { requireAdmin, requireStaff, requireUserId } from "../../shared/utils/auth";
import { unwrap } from "../../shared/utils/supabase";
import { parseInput } from "../../shared/validators";
import { createUsersRepository } from "./repository";

export function createUsersService(client: SupabaseClient<Database>) {
  const repository = createUsersRepository(client);

  return {
    async getProfile(profileId: string): Promise<ProfileWithRole> {
      const id = parseInput(uuidSchema, profileId);
      await requireUserId(client);
      return repository.getById(id);
    },

    /** Update the authenticated user's own profile. Role is never client-editable. */
    async updateProfile(input: UpdateProfileInput): Promise<ProfileWithRole> {
      const parsed = parseInput(updateProfileSchema, input);
      const userId = await requireUserId(client);
      const patch: { full_name?: string; phone?: string | null } = {};
      if (parsed.fullName !== undefined) {
        patch.full_name = parsed.fullName;
      }
      if (parsed.phone !== undefined) {
        patch.phone = parsed.phone;
      }
      return repository.update(userId, patch);
    },

    /** Staff-only listing; RLS returns only what the caller may see. */
    async listProfiles(input: ListProfilesInput = {}): Promise<Paginated<ProfileWithRole>> {
      const parsed = parseInput(listProfilesSchema, input);
      await requireStaff(client, "Staff privileges are required to list user profiles");
      return repository.list(parsed);
    },

    /**
     * Assign a role to a profile.
     * - `superadmin` can assign any role on any account.
     * - `admin` can only assign customer roles (`user`/`guest`) to customer accounts, never self.
     */
    async assignRole(input: AssignRoleInput): Promise<ProfileWithRole> {
      const parsed = parseInput(assignRoleSchema, input);
      const actor = await requireAdmin(
        client,
        "Administrator privileges are required to assign roles",
      );

      if (actor.role !== "superadmin") {
        if (parsed.profileId === actor.userId) {
          throw new AuthorizationError("Administrators cannot modify their own role");
        }
        if (!isCustomerRole(parsed.role)) {
          throw new AuthorizationError("Only super administrators can assign staff or admin roles");
        }
        const target = await repository.getById(parsed.profileId);
        if (!isCustomerRole(target.role.slug)) {
          throw new AuthorizationError(
            "Only super administrators can modify staff or admin accounts",
          );
        }
      }

      const roleResult = await client
        .from("roles")
        .select("id")
        .eq("slug", parsed.role)
        .maybeSingle();
      const role = unwrap(roleResult);
      if (!role) {
        throw new NotFoundError(`Role ${parsed.role} does not exist`);
      }
      return repository.setRole(parsed.profileId, role.id);
    },

    /**
     * Activate or deactivate a user profile.
     * - `superadmin` can manage any account (except self-lockout is prevented on admin).
     * - `admin` can only manage customer (`user`/`guest`) accounts.
     */
    async setProfileActive(input: SetProfileActiveInput): Promise<ProfileWithRole> {
      const parsed = parseInput(setProfileActiveSchema, input);
      const actor = await requireAdmin(
        client,
        "Administrator privileges are required to update user account status",
      );

      if (actor.role !== "superadmin") {
        if (parsed.profileId === actor.userId) {
          throw new AuthorizationError("Administrators cannot modify their own account status");
        }
        const target = await repository.getById(parsed.profileId);
        if (!isCustomerRole(target.role.slug)) {
          throw new AuthorizationError(
            "Only super administrators can modify staff or admin accounts",
          );
        }
      }

      return repository.setActive(parsed.profileId, parsed.isActive);
    },
  };
}

export type UsersService = ReturnType<typeof createUsersService>;
