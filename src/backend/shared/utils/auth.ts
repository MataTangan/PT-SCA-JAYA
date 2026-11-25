import type { SupabaseClient } from "@supabase/supabase-js";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import type { Database } from "../../../shared/types/database.types";
import {
  ADMIN_ROLE_SLUGS,
  SUPERADMIN_ROLE_SLUGS,
  STAFF_ROLE_SLUGS,
  isValidRoleSlug,
  type RoleSlug,
} from "../../../shared/constants/roles";
import { AuthenticationError, AuthorizationError, mapSupabaseError } from "../errors";

interface ProfileRoleJoin {
  is_active?: boolean;
  role: { slug: string } | Array<{ slug: string }> | null;
}

export interface AuthenticatedRoleContext {
  userId: string;
  role: RoleSlug;
}

/** Return the authenticated user id or throw a 401 error. */
export async function requireUserId(client: SupabaseClient<Database>): Promise<string> {
  const { data, error } = await client.auth.getUser();
  if (error) {
    if (isAuthSessionMissingError(error)) {
      throw new AuthenticationError();
    }
    throw mapSupabaseError(error);
  }
  if (!data.user) {
    throw new AuthenticationError();
  }
  return data.user.id;
}

/** Return the authenticated user id, or null when there is no session. */
export async function getOptionalUserId(client: SupabaseClient<Database>): Promise<string | null> {
  const { data, error } = await client.auth.getUser();
  if (error) {
    if (isAuthSessionMissingError(error)) {
      return null;
    }
    throw mapSupabaseError(error);
  }
  return data.user?.id ?? null;
}

/** Return the authenticated user's active role slug or throw 401/403. */
export async function requireCurrentUserRole(
  client: SupabaseClient<Database>,
): Promise<AuthenticatedRoleContext> {
  const userId = await requireUserId(client);
  const result = await client
    .from("profiles")
    .select("is_active,role:roles!profiles_role_id_fkey(slug)")
    .eq("id", userId)
    .maybeSingle();

  if (result.error) {
    throw mapSupabaseError(result.error);
  }

  const row = result.data as unknown as ProfileRoleJoin | null;
  if (!row) {
    throw new AuthorizationError("No user profile is available for authorization");
  }
  if (row.is_active === false) {
    throw new AuthorizationError("Your account has been deactivated");
  }

  const role = Array.isArray(row.role) ? row.role[0] : row.role;
  if (!isValidRoleSlug(role?.slug)) {
    throw new AuthorizationError("Your account does not have a valid role assigned");
  }

  return { userId, role: role.slug };
}

/** Require that the current user holds one of the allowed roles. */
export async function requireRole(
  client: SupabaseClient<Database>,
  allowedRoles: readonly RoleSlug[],
  message = "You are not allowed to perform this action",
): Promise<AuthenticatedRoleContext> {
  const current = await requireCurrentUserRole(client);
  if (!allowedRoles.includes(current.role)) {
    throw new AuthorizationError(message);
  }
  return current;
}

export async function requireStaff(
  client: SupabaseClient<Database>,
  message = "Staff privileges are required to perform this action",
): Promise<AuthenticatedRoleContext> {
  return requireRole(client, STAFF_ROLE_SLUGS, message);
}

export async function requireAdmin(
  client: SupabaseClient<Database>,
  message = "Administrator privileges are required to perform this action",
): Promise<AuthenticatedRoleContext> {
  return requireRole(client, ADMIN_ROLE_SLUGS, message);
}

export async function requireSuperAdmin(
  client: SupabaseClient<Database>,
  message = "Super administrator privileges are required to perform this action",
): Promise<AuthenticatedRoleContext> {
  return requireRole(client, SUPERADMIN_ROLE_SLUGS, message);
}
