import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../shared/types/database.types";
import { uuidSchema } from "../../../shared/schemas/common";
import { requireUserId } from "../../shared/utils/auth";
import { parseInput } from "../../shared/validators";
import { createRolesRepository } from "./repository";

export function createRolesService(client: SupabaseClient<Database>) {
  const repository = createRolesRepository(client);

  return {
    async getRoles() {
      await requireUserId(client);
      return repository.list();
    },
    async getPermissions() {
      await requireUserId(client);
      return repository.listPermissions();
    },
    async getRolePermissions(roleId: string) {
      await requireUserId(client);
      return repository.getPermissionsForRole(parseInput(uuidSchema, roleId));
    },
  };
}

export type RolesService = ReturnType<typeof createRolesService>;
