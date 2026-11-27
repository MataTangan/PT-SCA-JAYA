"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import GuestSidebar from "@/components/guest/Sidebar";
import GuestTopbar from "@/components/guest/Topbar";
import Pagination from "@/components/ui/Pagination";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  formatRupiah,
  formatShortDate,
  listReservations,
  useHotelRefreshSignal,
  type ReservationItem,
} from "@/lib/hotelService";

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "checked_in", label: "Checked In" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

function statusBadgeStyle(status: ReservationItem["status"]) {
  switch (status) {
    case "confirmed":
      return "bg-[#E2E9E0] text-[#35553A]";
    case "checked_in":
      return "bg-[#DCE7F2] text-[#284E73]";
    case "completed":
      return "bg-[#EEEAE3] text-[#4C4943]";
    case "cancelled":
      return "bg-[#F3DAD5] text-[#9F3D31]";
    default:
      return "bg-[#F5EBD8] text-[#785E33]";
  }
}

export default function GuestReservations() {
  const refreshSignal = useHotelRefreshSignal();
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;

    listReservations({ onlyMine: true })
      .then((rows) => {
        if (!cancelled) {
          setReservations(rows);
          setErrorMsg("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load reservations.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const filteredReservations = useMemo(() => {
    if (statusFilter === "all") return reservations;
    return reservations.filter((item) => item.status === statusFilter);
  }, [reservations, statusFilter]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredReservations.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedReservations = filteredReservations.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const totalReservations = reservations.length;
  const waitingReservations = reservations.filter((item) => item.status === "pending").length;
  const completedReservations = reservations.filter((item) => item.status === "completed").length;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <GuestSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <GuestTopbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-6 px-4 pb-8 pt-4 sm:space-y-8 sm:px-6 md:space-y-7 md:px-8 md:pb-16 md:pt-6">
          {/* PAGE HEADER */}
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                My Reservations
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
                View and manage all your room bookings at SCA JAYA Hotel.
              </p>
            </div>

            <Link
              href="/dashboard/guest/booking"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#192B35] px-5 text-xs font-semibold tracking-wider text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35]"
            >
              + NEW BOOKING
            </Link>
          </section>

          {/* RESERVATION SUMMARY */}
          <section>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              {[
                { label: "Total Reservations", value: totalReservations, color: "#C6A46A" },
                { label: "Awaiting Confirmation", value: waitingReservations, color: "#A5B1A0" },
                { label: "Completed Stays", value: completedReservations, color: "#192B35" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="min-w-0 rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] px-4 py-4 md:rounded-[18px]"
                  style={{ borderTop: `5px solid ${item.color}` }}
                >
                  <p className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                    {loading ? "..." : item.value}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-gray-700 sm:mt-2 sm:text-sm">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* RESERVATION LIST */}
          <section>
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Reservation List
                </h2>
                <p className="mt-1 text-xs text-gray-600 sm:text-sm">
                  Your room booking history and live status.
                </p>
              </div>

              <div className="w-full sm:w-56">
                <SelectDropdown
                  value={statusFilter}
                  onChange={(val) => {
                    setStatusFilter(val);
                    setPage(1);
                  }}
                  options={STATUS_FILTER_OPTIONS}
                  ariaLabel="Filter reservations by status"
                />
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {loading ? (
              <div className="space-y-4">
                {[1, 2].map((s) => (
                  <div
                    key={s}
                    className="h-44 animate-pulse rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA]"
                  />
                ))}
              </div>
            ) : filteredReservations.length === 0 ? (
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] px-4 py-10 text-center sm:px-5 sm:py-12 md:rounded-[20px] md:py-16">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F0E8] text-2xl text-[#785E33] sm:h-16 sm:w-16">
                  <span aria-hidden="true">⌂</span>
                </div>

                <h3 className="mt-5 font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  No Reservations Found
                </h3>
                <p className="mx-auto mt-3 max-w-md text-xs leading-6 text-gray-600 sm:text-sm">
                  {statusFilter === "all"
                    ? "You have no room bookings yet. Book your first stay with us."
                    : "No reservations match the selected status filter."}
                </p>

                <Link
                  href="/dashboard/guest/booking"
                  className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-[#C6A46A] px-6 py-3.5 text-sm font-semibold text-[#192B35] shadow-sm transition hover:bg-[#D5B77F] sm:mt-7"
                >
                  Book a Room
                </Link>
              </div>
            ) : (
              <div className="space-y-4 sm:space-y-5">
                {paginatedReservations.map((reservation) => (
                  <article
                    key={reservation.id}
                    className="min-w-0 overflow-hidden rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] shadow-sm"
                  >
                    <div className="flex flex-col gap-3 border-b border-[#E2D8C8] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-5 md:px-7">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold tracking-[0.16em] text-[#785E33]">
                          RESERVATION CODE
                        </p>
                        <p className="mt-1 break-all text-sm font-semibold text-[#192B35]">
                          {reservation.reservationCode}
                        </p>
                      </div>

                      <span
                        className={`w-fit rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${statusBadgeStyle(
                          reservation.status,
                        )}`}
                      >
                        {reservation.status.replace("_", " ")}
                      </span>
                    </div>

                    <div className="grid min-w-0 gap-5 p-4 sm:gap-6 sm:p-5 md:grid-cols-[1.4fr_0.8fr] md:p-7">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                          ROOM TYPE
                        </p>
                        <h3 className="mt-2 font-heading text-2xl font-semibold text-[#192B35]">
                          {reservation.roomTypeName}
                        </h3>
                        {reservation.allocatedRooms.length > 0 && (
                          <p className="mt-1 text-xs font-semibold text-[#35553A]">
                            Room Assigned:{" "}
                            {reservation.allocatedRooms.map((r) => `#${r.roomNumber}`).join(", ")}
                          </p>
                        )}

                        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:mt-6 sm:gap-5">
                          <div className="min-w-0">
                            <p className="text-[10px] tracking-[0.14em] text-gray-500">CHECK IN</p>
                            <p className="mt-1.5 text-xs font-semibold text-[#192B35] sm:mt-2 sm:text-sm">
                              {formatShortDate(reservation.checkInDate)}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] tracking-[0.14em] text-gray-500">CHECK OUT</p>
                            <p className="mt-1.5 text-xs font-semibold text-[#192B35] sm:mt-2 sm:text-sm">
                              {formatShortDate(reservation.checkOutDate)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] tracking-[0.14em] text-gray-500">DURATION</p>
                            <p className="mt-1.5 text-xs font-semibold text-[#192B35] sm:mt-2 sm:text-sm">
                              {reservation.nights} {reservation.nights === 1 ? "Night" : "Nights"}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] tracking-[0.14em] text-gray-500">GUESTS</p>
                            <p className="mt-1.5 text-xs font-semibold text-[#192B35] sm:mt-2 sm:text-sm">
                              {reservation.adults + reservation.children} Guests
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex min-w-0 flex-col justify-between border-t border-[#E2D8C8] pt-4 sm:pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
                        <div>
                          <p className="text-[10px] tracking-[0.14em] text-gray-500">
                            TOTAL PAYMENT
                          </p>
                          <p className="mt-2 break-words font-heading text-2xl font-semibold text-[#192B35]">
                            {formatRupiah(reservation.totalAmount)}
                          </p>

                          <p className="mt-4 text-[10px] tracking-[0.14em] text-gray-500 sm:mt-5">
                            PAYMENT STATUS
                          </p>
                          <p
                            className={`mt-2 text-sm font-semibold capitalize ${
                              reservation.payment?.status === "paid"
                                ? "text-[#35553A]"
                                : "text-[#9F3D31]"
                            }`}
                          >
                            {reservation.payment?.status ?? "unpaid"}
                          </p>
                        </div>

                        <div className="mt-5 flex flex-col gap-2 sm:mt-6">
                          {reservation.status !== "cancelled" &&
                            reservation.payment?.status !== "paid" && (
                              <Link
                                href={`/dashboard/guest/payment?reservationId=${encodeURIComponent(
                                  reservation.id,
                                )}`}
                                className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#192B35] bg-[#192B35] px-5 py-2.5 text-xs font-semibold tracking-[0.12em] text-[#E5CC9F] transition hover:bg-[#2a424f]"
                              >
                                SUBMIT PAYMENT
                              </Link>
                            )}
                          <Link
                            href={`/dashboard/guest/reservations/${encodeURIComponent(reservation.id)}`}
                            className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#C6A46A] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-[#192B35] shadow-sm transition hover:bg-[#D5B77F]"
                          >
                            VIEW DETAILS
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}

                <Pagination
                  currentPage={safePage}
                  totalItems={filteredReservations.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  itemLabel="reservations"
                  className="pt-2"
                />
              </div>
            )}
          </section>

          {/* FOOTER */}
          <footer className="border-t border-[#E2D8C8] pt-5 text-center sm:pt-6">
            <p className="text-[10px] tracking-[0.18em] text-gray-500">
              © 2026 SCA JAYA HOTEL. ALL RIGHTS RESERVED.
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}
