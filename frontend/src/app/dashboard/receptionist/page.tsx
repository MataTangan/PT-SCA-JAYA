"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Sidebar from "@/components/receptionist/Sidebar";
import Topbar from "@/components/receptionist/Topbar";
import {
  formatShortDate,
  listReservations,
  listRooms,
  todayIso,
  useHotelRefreshSignal,
  type ReservationItem,
  type RoomUnitItem,
} from "@/lib/hotelService";

export default function ReceptionistDashboard() {
  const refreshSignal = useHotelRefreshSignal();
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [rooms, setRooms] = useState<RoomUnitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([listReservations(), listRooms()])
      .then(([resList, roomList]) => {
        if (cancelled) return;
        setReservations(resList);
        setRooms(roomList);
        setErrorMsg("");
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Unable to load front-desk summary.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const today = todayIso();
  const totalReservations = reservations.filter((r) => r.status !== "cancelled").length;
  const todaysCheckIns = reservations.filter(
    (r) => (r.status === "confirmed" || r.status === "pending") && r.checkInDate === today,
  ).length;
  const currentlyStaying = reservations.filter((r) => r.status === "checked_in").length;
  const todaysCheckOuts = reservations.filter(
    (r) => r.status === "checked_in" && r.checkOutDate === today,
  ).length;

  const statistics = [
    {
      title: "Active Reservations",
      value: loading ? "..." : String(totalReservations),
      detail: "Non-cancelled bookings",
      accent: "border-t-[#C6A46A]",
    },
    {
      title: "Today's Arrivals",
      value: loading ? "..." : String(todaysCheckIns).padStart(2, "0"),
      detail: "Scheduled check-ins today",
      accent: "border-t-[#A5B1A0]",
    },
    {
      title: "Currently Staying",
      value: loading ? "..." : String(currentlyStaying).padStart(2, "0"),
      detail: "Active checked-in stays",
      accent: "border-t-[#192B35]",
    },
    {
      title: "Today's Departures",
      value: loading ? "..." : String(todaysCheckOuts).padStart(2, "0"),
      detail: "Scheduled check-outs today",
      accent: "border-t-[#C9897E]",
    },
  ];

  const activeRooms = rooms.filter((r) => r.isActive);
  const availableCount = activeRooms.filter(
    (r) => r.occupancyStatus === "available" && r.housekeepingStatus === "clean",
  ).length;
  const reservedCount = activeRooms.filter((r) => r.occupancyStatus === "reserved").length;
  const occupiedCount = activeRooms.filter((r) => r.occupancyStatus === "occupied").length;
  const dirtyCount = activeRooms.filter((r) => r.housekeepingStatus !== "clean").length;

  const roomStatuses = [
    {
      title: "Available & Clean",
      value: availableCount,
      description: "Ready for check-in",
      color: "bg-[#E2E9E0] text-[#35553A]",
      dot: "bg-[#49664E]",
      accent: "border-t-[#A5B1A0]",
    },
    {
      title: "Reserved Rooms",
      value: reservedCount,
      description: "Allocated to bookings",
      color: "bg-[#F4E7C9] text-[#785E33]",
      dot: "bg-[#C6A46A]",
      accent: "border-t-[#C6A46A]",
    },
    {
      title: "Occupied Rooms",
      value: occupiedCount,
      description: "Currently occupied",
      color: "bg-[#DCE7F2] text-[#284E73]",
      dot: "bg-[#192B35]",
      accent: "border-t-[#192B35]",
    },
    {
      title: "Needs Housekeeping",
      value: dirtyCount,
      description: "Dirty or cleaning",
      color: "bg-[#F3DAD5] text-[#9F3D31]",
      dot: "bg-[#C9897E]",
      accent: "border-t-[#C9897E]",
    },
  ];

  const recentReservations = reservations.slice(0, 6);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <Sidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <Topbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-7 px-4 pb-10 pt-5 sm:space-y-8 sm:px-6 md:px-8 md:pb-16 md:pt-6">
          {/* WELCOME SECTION */}
          <section className="relative overflow-hidden rounded-2xl bg-[#192B35] p-5 text-white shadow-sm sm:p-7 md:p-8">
            <div className="relative z-10">
              <p className="mb-2 text-[10px] font-medium tracking-[0.2em] text-[#E5CC9F] sm:text-xs">
                SCA JAYA MANAGEMENT
              </p>

              <h1 className="font-heading text-2xl font-semibold leading-tight sm:text-3xl md:text-4xl">
                Welcome, Receptionist!
              </h1>

              <p className="mt-3 max-w-xl text-xs leading-6 text-white/80 sm:text-sm">
                Manage reservations, room allocations, payment verification, and check-in /
                check-out workflows from the front desk.
              </p>

              <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:flex-wrap">
                <Link
                  href="/dashboard/receptionist/reservations"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#C6A46A] px-5 py-3 text-xs font-semibold text-[#192B35] transition hover:bg-[#d8b77e] sm:text-sm"
                >
                  Manage Reservations
                </Link>

                <Link
                  href="/dashboard/receptionist/check-in-out"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/30 px-5 py-3 text-xs text-white transition hover:bg-white/10 sm:text-sm"
                >
                  Check-in / Check-out
                </Link>
              </div>
            </div>

            <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border border-[#C6A46A]/20" />
            <div className="pointer-events-none absolute -right-4 -top-12 h-48 w-48 rounded-full border border-[#C6A46A]/30" />
          </section>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {/* STATISTICS */}
          <section>
            <div className="mb-4 sm:mb-5">
              <h2 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                Activity Overview
              </h2>
              <p className="mt-1 text-xs text-gray-600 sm:text-sm">
                Live front-desk operational counters.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
              {statistics.map((item) => (
                <div
                  key={item.title}
                  className={`min-w-0 rounded-xl border border-[#E5D9C7] border-t-[6px] bg-[#FFFEFC] p-4 shadow-sm transition hover:shadow-md sm:rounded-2xl sm:p-5 ${item.accent}`}
                >
                  <p className="text-xs font-bold text-gray-700 sm:text-sm">{item.title}</p>

                  <h3 className="mt-3 text-2xl font-bold text-[#192B35] sm:mt-4 sm:text-3xl">
                    {item.value}
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ROOM STATUS */}
          <section>
            <div className="mb-4 sm:mb-5">
              <h2 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                Room Status Overview
              </h2>
              <p className="mt-1 text-xs text-gray-600 sm:text-sm">
                Monitor live physical room availability and housekeeping readiness.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
              {roomStatuses.map((room) => (
                <div
                  key={room.title}
                  className={`rounded-xl border border-[#E5D9C7] border-t-[6px] bg-[#FFFEFC] p-4 shadow-sm transition hover:shadow-md sm:rounded-2xl sm:p-5 ${room.accent}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-gray-700">{room.title}</p>
                    <span className={`h-3 w-3 shrink-0 rounded-full ${room.dot}`} />
                  </div>

                  <h3 className="mt-3 text-3xl font-bold text-[#192B35] sm:mt-4">
                    {loading ? "..." : room.value}
                  </h3>

                  <span
                    className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-medium ${room.color}`}
                  >
                    {room.description}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* RECENT RESERVATIONS */}
          <section className="min-w-0">
            <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
              <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                Recent Reservations
              </h2>
              <Link
                href="/dashboard/receptionist/reservations"
                className="text-xs font-semibold text-[#785E33] hover:underline"
              >
                Open Reservations →
              </Link>
            </div>

            <div className="w-full overflow-hidden rounded-xl border border-[#E5D9C7] bg-white sm:rounded-2xl">
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left">
                  <thead className="bg-[#FAF8F4] text-gray-600">
                    <tr>
                      <th className="px-4 py-3.5 text-xs font-medium">Booking Code</th>
                      <th className="px-4 py-3.5 text-xs font-medium">Guest Name</th>
                      <th className="px-4 py-3.5 text-xs font-medium">Dates</th>
                      <th className="px-4 py-3.5 text-xs font-medium">Room Type</th>
                      <th className="px-4 py-3.5 text-xs font-medium">Status</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#EAE7E1]">
                    {loading && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[#6E655A]">
                          Loading recent reservations...
                        </td>
                      </tr>
                    )}
                    {!loading &&
                      recentReservations.map((reservation) => (
                        <tr key={reservation.id} className="transition hover:bg-[#FAF8F4]">
                          <td className="px-4 py-4 text-xs font-semibold text-[#192B35]">
                            {reservation.reservationCode}
                          </td>
                          <td className="px-4 py-4 text-xs text-[#343A3D]">
                            {reservation.guestName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 text-xs text-gray-600">
                            {formatShortDate(reservation.checkInDate)} →{" "}
                            {formatShortDate(reservation.checkOutDate)}
                          </td>
                          <td className="px-4 py-4 text-xs text-[#343A3D]">
                            {reservation.roomTypeName}
                            {reservation.allocatedRooms.length > 0 && (
                              <span className="ml-1.5 text-[11px] font-semibold text-[#785E33]">
                                (#{reservation.allocatedRooms.map((r) => r.roomNumber).join(", ")})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-xs font-semibold capitalize">
                            <span
                              className={
                                reservation.status === "confirmed"
                                  ? "text-[#35553A]"
                                  : reservation.status === "pending"
                                    ? "text-[#9A6E24]"
                                    : reservation.status === "checked_in"
                                      ? "text-[#284E73]"
                                      : reservation.status === "cancelled"
                                        ? "text-[#9F3D31]"
                                        : "text-gray-600"
                              }
                            >
                              {reservation.status.replace("_", " ")}
                            </span>
                          </td>
                        </tr>
                      ))}

                    {!loading && recentReservations.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-8 text-center text-xs text-gray-500">
                          No reservations found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
