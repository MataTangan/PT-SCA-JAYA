"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminSidebar from "@/components/admin/Sidebar";
import AdminTopbar from "@/components/admin/Topbar";
import {
  formatRupiah,
  formatShortDate,
  listReservations,
  listRooms,
  useHotelRefreshSignal,
  type ReservationItem,
  type RoomUnitItem,
} from "@/lib/hotelService";
import { canViewFinancialReports, isSuperAdminRole, useAuthSession } from "@/lib/rbac";

export default function AdminDashboard() {
  const { session } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();
  const isSuperAdmin = isSuperAdminRole(session?.role);
  const canViewFinancials = canViewFinancialReports(session?.role);
  const displayName = session?.name ?? (isSuperAdmin ? "Super Admin" : "Administrator");

  const [rooms, setRooms] = useState<RoomUnitItem[]>([]);
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([listRooms(), listReservations()])
      .then(([roomRows, reservationRows]) => {
        if (cancelled) return;
        setRooms(roomRows);
        setReservations(reservationRows);
        setErrorMsg("");
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Unable to load admin summary.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const activeRooms = rooms.filter((r) => r.isActive);
  const availableCount = activeRooms.filter((r) => r.occupancyStatus === "available").length;
  const occupiedCount = activeRooms.filter((r) => r.occupancyStatus === "occupied").length;
  const occupancy =
    activeRooms.length > 0 ? Math.round((occupiedCount / activeRooms.length) * 100) : 0;

  const nonCancelledReservations = reservations.filter((r) => r.status !== "cancelled");
  const paidReservations = nonCancelledReservations.filter((r) => r.payment?.status === "paid");
  const unpaidReservations = nonCancelledReservations.filter((r) => r.payment?.status !== "paid");
  const totalPaidAmount = paidReservations.reduce((sum, item) => sum + item.totalAmount, 0);

  const recentTransactions = nonCancelledReservations.slice(0, 8);

  const summaryCards = [
    {
      label: "Active Rooms",
      value: loading ? "..." : String(activeRooms.length),
      color: "#C6A46A",
    },
    {
      label: "Total Reservations",
      value: loading ? "..." : String(nonCancelledReservations.length),
      color: "#A5B1A0",
    },
    {
      label: "Available Rooms",
      value: loading ? "..." : String(availableCount),
      color: "#192B35",
    },
    {
      label: "Occupied Rooms",
      value: loading ? "..." : String(occupiedCount),
      color: "#A5B1A0",
    },
    {
      label: "Today's Occupancy",
      value: loading ? "..." : `${occupancy}%`,
      color: "#C6A46A",
    },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <AdminSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <AdminTopbar />

        <div className="h-[60px] md:h-[50px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-7 px-4 pb-10 pt-5 sm:space-y-8 sm:px-6 md:px-8 md:pb-16 md:pt-6">
          {/* Welcome Banner */}
          <section className="relative overflow-hidden rounded-[28px] bg-[#192B35] px-6 py-10 text-white shadow-md sm:px-10 sm:py-8">
            <div className="relative z-10 max-w-4xl">
              <p className="mb-2 text-sm font-medium uppercase tracking-[0.2em] text-[#E5CC9F]">
                {isSuperAdmin ? "SCA JAYA · SUPER ADMIN" : "SCA JAYA MANAGEMENT"}
              </p>

              <h1 className="mb-2 text-3xl font-bold leading-tight sm:text-4xl md:text-4xl">
                Welcome, {displayName}!
              </h1>

              <p className="mb-8 max-w-3xl text-base leading-relaxed text-white/85 sm:text-sm">
                {isSuperAdmin
                  ? "Full system control over hotel operations, staff/admin roles, financial revenue reports, and pricing overrides."
                  : "Manage daily hotel operations, room inventory, guest accounts, and operational occupancy reports."}
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/dashboard/admin/rooms"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#C6A46A] px-6 py-3 text-center font-semibold text-[#192B35] transition hover:bg-[#d5b77f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Room Management
                </Link>

                <Link
                  href="/dashboard/admin/reports"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/30 px-6 py-3 text-center font-medium text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A]"
                >
                  {canViewFinancials ? "View Reports & Revenue" : "View Occupancy Reports"}
                </Link>
              </div>
            </div>

            <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border border-[#C6A46A]/20" />
            <div className="pointer-events-none absolute -right-8 -top-16 h-64 w-64 rounded-full border border-[#C6A46A]/20" />
          </section>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#DFB9B3] bg-[#FBEDED] px-4 py-3 text-sm text-[#8F4339]"
            >
              {errorMsg}
            </div>
          )}

          {/* Operational Summary */}
          <section className="min-w-0">
            <div className="mb-5 md:mb-6">
              <h2 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                Operational Summary
              </h2>

              <p className="mt-1 text-xs text-[#615A50] sm:text-[13px]">
                Live overview of hotel room inventory and reservation activity.
              </p>
            </div>

            <div className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
              {summaryCards.map((card) => (
                <div
                  key={card.label}
                  className="min-w-0 rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] px-3 py-3 sm:px-4 sm:py-4 md:rounded-[18px]"
                  style={{ borderTop: `5px solid ${card.color}` }}
                >
                  <p className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                    {card.value}
                  </p>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#575148] sm:mt-2 sm:text-sm">
                    {card.label}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Occupancy and Transaction / Payment Summary */}
          <section className="grid min-w-0 grid-cols-1 gap-4 pb-6 lg:grid-cols-2 lg:gap-6">
            {/* Occupancy Rate */}
            <div className="min-w-0 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:p-6 md:rounded-[20px] md:p-7">
              <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                Occupancy Rate
              </h2>

              <p className="mt-1 text-xs text-[#615A50] sm:text-sm">
                Percentage of active rooms currently occupied.
              </p>

              <div className="mt-6 flex flex-wrap items-end gap-2 sm:mt-8 sm:gap-3">
                <span className="font-heading text-4xl text-[#192B35] sm:text-5xl">
                  {loading ? "..." : `${occupancy}%`}
                </span>

                <span className="mb-1 text-xs text-[#615A50] sm:mb-2 sm:text-sm">
                  {occupiedCount} out of {activeRooms.length} active rooms
                </span>
              </div>

              <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-[#E3DED5] sm:mt-6">
                <div
                  className="h-3 rounded-full bg-[#C6A46A] transition-all duration-300"
                  style={{ width: `${occupancy}%` }}
                />
              </div>

              <div className="mt-3 flex justify-between gap-2 text-[11px] text-[#615A50] sm:text-xs">
                <span>Occupied Rooms ({occupiedCount})</span>
                <span>
                  Unoccupied Active Rooms ({Math.max(0, activeRooms.length - occupiedCount)})
                </span>
              </div>
            </div>

            {/* Transaction Summary (Financial revenue restricted to Super Admin) */}
            {canViewFinancials ? (
              <div className="min-w-0 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:p-6 md:rounded-[20px] md:p-7">
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Transaction Summary
                </h2>

                <p className="mt-1 text-xs text-[#615A50] sm:text-sm">
                  Total recorded paid revenue across active reservations.
                </p>

                <p className="mt-6 break-words text-2xl font-semibold text-[#192B35] sm:text-3xl">
                  {loading ? "..." : formatRupiah(totalPaidAmount)}
                </p>

                <p className="mt-1 text-xs text-[#6E655A]">Confirmed Paid Revenue (Super Admin)</p>

                <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#E2D8C8] pt-4 sm:mt-7 sm:gap-4 sm:pt-5">
                  <div>
                    <p className="text-xs text-[#615A50] sm:text-sm">Paid Reservations</p>
                    <p className="mt-1 text-xl font-semibold text-[#35553A]">
                      {loading ? "..." : paidReservations.length}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#615A50] sm:text-sm">Unpaid / Pending</p>
                    <p className="mt-1 text-xl font-semibold text-[#785E33]">
                      {loading ? "..." : unpaidReservations.length}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="min-w-0 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:p-6 md:rounded-[20px] md:p-7">
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Operational Payment Queue
                </h2>

                <p className="mt-1 text-xs text-[#615A50] sm:text-sm">
                  Daily verification counters. Financial revenue totals require Super Admin.
                </p>

                <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#E2D8C8] pt-5 sm:gap-4">
                  <div>
                    <p className="text-xs text-[#615A50] sm:text-sm">Verified Paid</p>
                    <p className="mt-1 text-2xl font-semibold text-[#35553A]">
                      {loading ? "..." : paidReservations.length}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#615A50] sm:text-sm">Awaiting Verification</p>
                    <p className="mt-1 text-2xl font-semibold text-[#785E33]">
                      {loading ? "..." : unpaidReservations.length}
                    </p>
                  </div>
                </div>

                <div className="mt-6">
                  <Link
                    href="/dashboard/receptionist/reservations"
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E2D8C8] bg-[#F5F0E8] px-4 py-2 text-xs font-semibold text-[#192B35] transition hover:border-[#C6A46A]"
                  >
                    Open Reservation &amp; Payment Verification
                  </Link>
                </div>
              </div>
            )}
          </section>

          {/* Recent Financial Transactions (Super Admin only) */}
          {canViewFinancials && (
            <section className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#192B35]">Recent Transactions</h2>
                <span className="rounded-full bg-[#F4EBD9] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#785E33]">
                  Super Admin Financial View
                </span>
              </div>

              <div className="w-full overflow-x-auto rounded-xl border border-[#E2DDD4] bg-white">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-[#F9F7F2] text-xs text-[#575148]">
                    <tr>
                      <th className="px-5 py-4 font-medium">Reservation Code</th>
                      <th className="px-5 py-4 font-medium">Guest Name</th>
                      <th className="px-5 py-4 font-medium">Check-in</th>
                      <th className="px-5 py-4 font-medium">Amount</th>
                      <th className="px-5 py-4 font-medium">Payment Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-sm text-[#6E655A]">
                          Loading recent transactions...
                        </td>
                      </tr>
                    ) : recentTransactions.length > 0 ? (
                      recentTransactions.map((item) => {
                        const isPaid = item.payment?.status === "paid";
                        return (
                          <tr
                            key={item.id}
                            className="border-t border-[#EEEAE3] hover:bg-[#FAF9F6]"
                          >
                            <td className="px-5 py-4 font-medium text-[#192B35]">
                              {item.reservationCode}
                            </td>
                            <td className="px-5 py-4">{item.guestName}</td>
                            <td className="px-5 py-4 text-[#615A50]">
                              {formatShortDate(item.checkInDate)}
                            </td>
                            <td className="px-5 py-4 font-medium text-[#192B35]">
                              {formatRupiah(item.totalAmount)}
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                                  isPaid
                                    ? "bg-[#E2E9E0] text-[#35553A]"
                                    : "bg-[#F4EBD9] text-[#785E33]"
                                }`}
                              >
                                {isPaid ? "Paid" : "Unpaid"}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-sm text-[#6E655A]">
                          No transactions recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
