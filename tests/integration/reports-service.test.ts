import { describe, expect, it } from "vitest";
import { createReportsService } from "../../src/backend/modules/reports/service";
import { AuthorizationError } from "../../src/backend/shared/errors";
import { createMockSupabase } from "../helpers/mock-supabase";

const rooms = [
  { occupancy_status: "available", housekeeping_status: "clean" },
  { occupancy_status: "occupied", housekeeping_status: "dirty" },
  { occupancy_status: "reserved", housekeeping_status: "clean" },
];

describe("reports service", () => {
  it("rejects guests from reading dashboard counters", async () => {
    const mock = createMockSupabase({
      tables: {
        profiles: { data: { role: { slug: "guest" } }, error: null },
      },
    });
    const service = createReportsService(mock.client);

    await expect(service.getTodaySummary()).rejects.toBeInstanceOf(AuthorizationError);
    expect(mock.tableCalls("rooms")).toHaveLength(0);
  });

  it("returns dashboard counters for a receptionist", async () => {
    const mock = createMockSupabase({
      tables: {
        profiles: { data: { role: { slug: "receptionist" } }, error: null },
        rooms: { data: rooms, error: null },
        reservations: [
          { data: null, error: null, count: 2 },
          { data: null, error: null, count: 1 },
          { data: null, error: null, count: 1 },
          { data: null, error: null, count: 4 },
        ],
        payments: { data: null, error: null, count: 3 },
      },
    });
    const service = createReportsService(mock.client);

    const summary = await service.getTodaySummary();

    expect(summary.rooms).toEqual({
      total: 3,
      available: 1,
      reserved: 1,
      occupied: 1,
      clean: 2,
      dirty: 1,
      cleaning: 0,
    });
    expect(summary.arrivalsToday).toBe(2);
    expect(summary.inHouse).toBe(1);
    expect(summary.departuresToday).toBe(1);
    expect(summary.pendingReservations).toBe(4);
    expect(summary.unpaidPayments).toBe(3);
  });

  it("allows admin and superadmin to read occupancy and revenue reports while rejecting receptionist and guest", async () => {
    const adminMock = createMockSupabase({
      tables: {
        profiles: [
          { data: { is_active: true, role: { slug: "admin" } }, error: null },
          { data: { is_active: true, role: { slug: "admin" } }, error: null },
        ],
      },
      rpc: {
        report_occupancy: { data: { total_rooms: 12, occupied_room_nights: 10 }, error: null },
        report_revenue: { data: { gross_reservation_value: 2500000 }, error: null },
      },
    });
    const adminService = createReportsService(adminMock.client);

    await expect(
      adminService.getOccupancyReport({ from: "2026-11-01", to: "2026-11-30" }),
    ).resolves.toMatchObject({ total_rooms: 12 });
    await expect(
      adminService.getRevenueReport({ from: "2026-11-01", to: "2026-11-30" }),
    ).resolves.toMatchObject({ gross_reservation_value: 2500000 });

    const receptionistMock = createMockSupabase({
      tables: {
        profiles: [
          { data: { is_active: true, role: { slug: "receptionist" } }, error: null },
          { data: { is_active: true, role: { slug: "receptionist" } }, error: null },
        ],
      },
    });
    const receptionistService = createReportsService(receptionistMock.client);
    await expect(
      receptionistService.getOccupancyReport({ from: "2026-11-01", to: "2026-11-30" }),
    ).rejects.toBeInstanceOf(AuthorizationError);
    await expect(
      receptionistService.getRevenueReport({ from: "2026-11-01", to: "2026-11-30" }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    const guestMock = createMockSupabase({
      tables: {
        profiles: { data: { is_active: true, role: { slug: "guest" } }, error: null },
      },
    });
    await expect(
      createReportsService(guestMock.client).getRevenueReport({
        from: "2026-11-01",
        to: "2026-11-30",
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    const superMock = createMockSupabase({
      tables: {
        profiles: { data: { is_active: true, role: { slug: "superadmin" } }, error: null },
      },
      rpc: {
        report_revenue: { data: { gross_reservation_value: 2500000 }, error: null },
      },
    });
    const superService = createReportsService(superMock.client);

    await expect(
      superService.getRevenueReport({ from: "2026-11-01", to: "2026-11-30" }),
    ).resolves.toMatchObject({ gross_reservation_value: 2500000 });
  });

  it("surfaces dashboard query failures", async () => {
    const mock = createMockSupabase({
      tables: {
        profiles: { data: { role: { slug: "admin" } }, error: null },
        rooms: { data: null, error: { code: "42501", message: "permission denied" } },
      },
    });
    const service = createReportsService(mock.client);

    await expect(service.getTodaySummary()).rejects.toMatchObject({
      code: "AUTHORIZATION_ERROR",
    });
  });
});
