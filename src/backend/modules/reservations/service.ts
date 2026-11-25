import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../shared/types/database.types";
import type { ReservationSummary, ReservationWithRelations } from "../../../shared/types/domain";
import type { Paginated } from "../../../shared/types/contracts";
import { isStaffRole } from "../../../shared/constants/roles";
import {
  cancelReservationSchema,
  confirmReservationSchema,
  createReservationSchema,
  listReservationsSchema,
  updateReservationSchema,
  type CancelReservationInput,
  type CreateReservationInput,
  type ListReservationsInput,
  type UpdateReservationInput,
} from "../../../shared/schemas";
import { uuidSchema } from "../../../shared/schemas/common";
import { AuthorizationError, mapSupabaseError, ValidationError } from "../../shared/errors";
import { requireCurrentUserRole, requireStaff, requireUserId } from "../../shared/utils/auth";
import { calculateNights } from "../../shared/utils/dates";
import { parseInput } from "../../shared/validators";
import { createReservationsRepository } from "./repository";

export function createReservationsService(client: SupabaseClient<Database>) {
  const repository = createReservationsRepository(client);

  return {
    /**
     * Create a reservation through the transactional database function.
     * The database is authoritative for rate, nights, total, and permissions.
     */
    async createReservation(input: CreateReservationInput): Promise<ReservationWithRelations> {
      const parsed = parseInput(createReservationSchema, input);
      try {
        calculateNights(parsed.checkInDate, parsed.checkOutDate);
      } catch (error) {
        throw new ValidationError(error instanceof Error ? error.message : "Invalid stay dates");
      }

      if (parsed.guestId) {
        const actor = await requireCurrentUserRole(client);
        if (parsed.guestId !== actor.userId && !isStaffRole(actor.role)) {
          throw new AuthorizationError("Only staff can create reservations for another user");
        }
      } else {
        await requireUserId(client);
      }

      try {
        const id = await repository.create({
          roomTypeId: parsed.roomTypeId,
          checkInDate: parsed.checkInDate,
          checkOutDate: parsed.checkOutDate,
          adults: parsed.adults,
          children: parsed.children,
          roomCount: parsed.roomCount,
          specialRequests: parsed.specialRequests ?? null,
          guestId: parsed.guestId ?? null,
        });
        return await repository.getById(id);
      } catch (error) {
        throw mapSupabaseError(error);
      }
    },

    async getReservationById(id: string): Promise<ReservationWithRelations> {
      const reservationId = parseInput(uuidSchema, id);
      await requireUserId(client);
      return repository.getById(reservationId);
    },

    async getReservations(
      input: ListReservationsInput = {},
    ): Promise<Paginated<ReservationSummary>> {
      const parsed = parseInput(listReservationsSchema, input);
      await requireUserId(client);
      return repository.list(parsed);
    },

    /** Update operational fields (staff/admin/superadmin). Identity and pricing are immutable. */
    async updateReservation(
      id: string,
      input: UpdateReservationInput,
    ): Promise<ReservationWithRelations> {
      const reservationId = parseInput(uuidSchema, id);
      const parsed = parseInput(updateReservationSchema, input);
      await requireStaff(client, "Staff privileges are required to update reservations");
      const patch: Database["public"]["Tables"]["reservations"]["Update"] = {};
      if (parsed.specialRequests !== undefined) patch.special_requests = parsed.specialRequests;
      if (parsed.adults !== undefined) patch.adults = parsed.adults;
      if (parsed.children !== undefined) patch.children = parsed.children;

      try {
        await repository.update(reservationId, patch);
      } catch (error) {
        throw mapSupabaseError(error);
      }
      return repository.getById(reservationId);
    },

    async confirmReservation(input: { reservationId: string }): Promise<ReservationWithRelations> {
      const parsed = parseInput(confirmReservationSchema, input);
      await requireStaff(client, "Staff privileges are required to confirm reservations");
      try {
        await repository.confirm(parsed.reservationId);
      } catch (error) {
        throw mapSupabaseError(error);
      }
      return repository.getById(parsed.reservationId);
    },

    async cancelReservation(input: CancelReservationInput): Promise<ReservationWithRelations> {
      const parsed = parseInput(cancelReservationSchema, input);
      await requireUserId(client);
      try {
        await repository.cancel(parsed.reservationId, parsed.reason);
      } catch (error) {
        throw mapSupabaseError(error);
      }
      return repository.getById(parsed.reservationId);
    },
  };
}

export type ReservationsService = ReturnType<typeof createReservationsService>;
