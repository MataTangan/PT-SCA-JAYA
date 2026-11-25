import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../shared/types/database.types";
import type { HousekeepingTask, HousekeepingTaskWithRoom } from "../../../shared/types/domain";
import type { Paginated } from "../../../shared/types/contracts";
import { HOUSEKEEPING_ROLE_SLUGS } from "../../../shared/constants/roles";
import {
  createHousekeepingTaskSchema,
  listHousekeepingTasksSchema,
  updateHousekeepingTaskSchema,
  type CreateHousekeepingTaskInput,
  type ListHousekeepingTasksInput,
  type UpdateHousekeepingTaskInput,
} from "../../../shared/schemas";
import { uuidSchema } from "../../../shared/schemas/common";
import { mapSupabaseError } from "../../shared/errors";
import { requireRole, requireStaff } from "../../shared/utils/auth";
import { parseInput } from "../../shared/validators";
import { createHousekeepingRepository } from "./repository";

export function createHousekeepingService(client: SupabaseClient<Database>) {
  const repository = createHousekeepingRepository(client);

  return {
    async getHousekeepingTasks(
      input: ListHousekeepingTasksInput = {},
    ): Promise<Paginated<HousekeepingTaskWithRoom>> {
      const parsed = parseInput(listHousekeepingTasksSchema, input);
      await requireRole(
        client,
        HOUSEKEEPING_ROLE_SLUGS,
        "Operational staff privileges are required to view housekeeping tasks",
      );
      return repository.list(parsed);
    },

    async getHousekeepingTask(id: string): Promise<HousekeepingTaskWithRoom> {
      const taskId = parseInput(uuidSchema, id);
      await requireRole(
        client,
        HOUSEKEEPING_ROLE_SLUGS,
        "Operational staff privileges are required to view housekeeping tasks",
      );
      return repository.getById(taskId);
    },

    async createHousekeepingTask(input: CreateHousekeepingTaskInput): Promise<HousekeepingTask> {
      const parsed = parseInput(createHousekeepingTaskSchema, input);
      const { userId: createdBy } = await requireStaff(
        client,
        "Staff privileges are required to create housekeeping tasks",
      );
      try {
        return await repository.create({ ...parsed, createdBy });
      } catch (error) {
        throw mapSupabaseError(error);
      }
    },

    async updateHousekeepingTask(
      id: string,
      input: UpdateHousekeepingTaskInput,
    ): Promise<HousekeepingTaskWithRoom> {
      const taskId = parseInput(uuidSchema, id);
      const parsed = parseInput(updateHousekeepingTaskSchema, input);
      await requireRole(
        client,
        HOUSEKEEPING_ROLE_SLUGS,
        "Operational staff privileges are required to update housekeeping tasks",
      );
      const patch: Database["public"]["Tables"]["housekeeping_tasks"]["Update"] = {};
      if (parsed.status !== undefined) patch.status = parsed.status;
      if (parsed.assignedTo !== undefined) patch.assigned_to = parsed.assignedTo;
      if (parsed.notes !== undefined) patch.notes = parsed.notes;

      try {
        return await repository.update(taskId, patch);
      } catch (error) {
        throw mapSupabaseError(error);
      }
    },
  };
}

export type HousekeepingService = ReturnType<typeof createHousekeepingService>;
