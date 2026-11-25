import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../shared/types/database.types";
import type { Facility } from "../../../shared/types/domain";
import {
  createFacilitySchema,
  updateFacilitySchema,
  type CreateFacilityInput,
  type UpdateFacilityInput,
} from "../../../shared/schemas";
import { uuidSchema } from "../../../shared/schemas/common";
import { requireAdmin } from "../../shared/utils/auth";
import { parseInput } from "../../shared/validators";
import { createFacilitiesRepository } from "./repository";

export function createFacilitiesService(client: SupabaseClient<Database>) {
  const repository = createFacilitiesRepository(client);

  return {
    getFacilities(activeOnly = false): Promise<Facility[]> {
      return repository.list(activeOnly);
    },

    getFacilityById(id: string): Promise<Facility> {
      return repository.getById(parseInput(uuidSchema, id));
    },

    async createFacility(input: CreateFacilityInput): Promise<Facility> {
      const parsed = parseInput(createFacilitySchema, input);
      await requireAdmin(client, "Administrator privileges are required to create facilities");
      return repository.create(parsed);
    },

    async updateFacility(id: string, input: UpdateFacilityInput): Promise<Facility> {
      const facilityId = parseInput(uuidSchema, id);
      const parsed = parseInput(updateFacilitySchema, input);
      await requireAdmin(client, "Administrator privileges are required to update facilities");
      return repository.update(facilityId, parsed);
    },
  };
}

export type FacilitiesService = ReturnType<typeof createFacilitiesService>;
