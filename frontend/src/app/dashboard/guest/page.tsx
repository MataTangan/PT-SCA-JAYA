"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import GuestSidebar from "@/components/guest/Sidebar";
import GuestTopbar from "@/components/guest/Topbar";
import {
  formatRupiah,
  formatShortDate,
  listReservations,
  useHotelRefreshSignal,
  type ReservationItem,
} from "@/lib/hotelService";
import { useAuthSession } from "@/lib/rbac";

export default function GuestDashboard() {
  const { session } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();

  const [reservations, setReservations] = useState<ReservationItem[]>([]);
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
          setErrorMsg(err instanceof Error ? err.message : "Unable to load your reservations.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const totalCount = reservations.length;
  const upcomingReservations = reservations.filter(
    (r) => r.status === "pending" || r.status === "confirmed" || r.status === "checked_in",
  );
  const completedCount = reservations.filter((r) => r.status === "completed").length;

  const summaryCards = [
    {
      label: "Total Reservations",
      value: String(totalCount),
      color: "#C6A46A",
      note: "All bookings under your account",
    },
    {
      label: "Upcoming & Active",
      value: String(upcomingReservations.length),
      color: "#A5B1A0",
      note: "Pending, confirmed, or checked in",
    },
    {
      label: "Completed Stays",
      value: String(completedCount),
      color: "#192B35",
      note: "Finished stays in your history",
    },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <GuestSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <GuestTopbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-6 px-4 pb-8 pt-4 sm:space-y-8 sm:px-6 md:space-y-7 md:px-8 md:pb-16 md:pt-6">
          {/* Welcome Banner */}
          <section className="relative overflow-hidden rounded-[22px] bg-[#192B35] px-5 py-8 text-white shadow-md sm:rounded-[28px] sm:px-10 sm:py-8">
            <div className="relative z-10 max-w-4xl">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#E5CC9F] sm:text-sm">
                SCA JAYA GUEST
              </p>

              <h1 className="mb-2 text-3xl font-bold leading-tight sm:text-4xl">
                Welcome Back{session?.name ? `, ${session.name}` : ""}!
              </h1>

              <p className="mb-6 max-w-3xl text-sm leading-relaxed text-white/85 sm:mb-8 md:text-base">
                Enjoy a comfortable stay and easily manage your reservations through the SCA JAYA
                dashboard.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/dashboard/guest/booking"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#C6A46A] px-5 py-3.5 text-center text-sm font-semibold text-[#192B35] transition hover:bg-[#d5b77f] sm:px-6 sm:py-4"
                >
                  Book a Room
                </Link>

                <Link
                  href="/dashboard/guest/reservations"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/30 px-5 py-3.5 text-center text-sm font-medium text-white transition hover:bg-white/10 sm:px-6 sm:py-4"
                >
                  View Reservations
                </Link>
              </div>
            </div>

            <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border border-[#C6A46A]/20" />
            <div className="pointer-events-none absolute -right-8 -top-16 h-64 w-64 rounded-full border border-[#C6A46A]/20" />
          </section>

          {/* Reservation Summary */}
          <section className="min-w-0">
            <div className="mb-4 sm:mb-5 md:mb-6">
              <h2 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                Reservation Summary
              </h2>

              <p className="mt-1 text-xs leading-relaxed text-gray-600 sm:text-[13px]">
                An overview of your hotel reservation activity.
              </p>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              {summaryCards.map((item) => (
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

                  <p className="mt-1 text-[11px] text-gray-500">{item.note}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Upcoming Reservations */}
          <section className="min-w-0">
            <div className="mb-4 flex items-end justify-between gap-2 sm:gap-3">
              <div className="min-w-0">
                <h2 className="font-heading text-lg font-semibold leading-tight text-[#192B35] sm:text-2xl">
                  Upcoming Reservations
                </h2>

                <p className="mt-1 text-xs leading-relaxed text-gray-600 sm:text-sm">
                  Details of your scheduled and active stays.
                </p>
              </div>

              <Link
                href="/dashboard/guest/reservations"
                className="inline-flex min-h-[44px] shrink-0 items-center text-xs font-semibold text-[#785E33] transition hover:underline"
              >
                View All →
              </Link>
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
              <div className="h-44 animate-pulse rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA]" />
            ) : upcomingReservations.length === 0 ? (
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] px-4 py-10 text-center sm:px-6 sm:py-12 md:rounded-[20px] md:py-16">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F0E8] text-2xl font-semibold text-[#785E33]">
                  S
                </div>

                <h3 className="mt-5 font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  No Upcoming Reservations
                </h3>

                <p className="mx-auto mt-3 max-w-sm text-xs leading-6 text-gray-600 sm:text-sm">
                  Your upcoming reservations will appear here once you have booked a room.
                </p>

                <Link
                  href="/dashboard/guest/booking"
                  className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-[#C6A46A] px-6 py-3.5 text-center text-sm font-semibold text-[#192B35] shadow-sm transition hover:bg-[#D5B77F] sm:mt-7 sm:py-4"
                >
                  Find a Room
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {upcomingReservations.slice(0, 4).map((res) => (
                  <article
                    key={res.id}
                    className="flex flex-col justify-between rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#785E33]">
                          {res.reservationCode}
                        </span>
                        <span className="rounded-full bg-[#F5EBD8] px-3 py-1 text-[11px] font-semibold capitalize text-[#785E33]">
                          {res.status.replace("_", " ")}
                        </span>
                      </div>

                      <h3 className="mt-2 font-heading text-xl font-semibold text-[#192B35]">
                        {res.roomTypeName}
                      </h3>

                      <p className="mt-1 text-xs text-gray-600">
                        {formatShortDate(res.checkInDate)} → {formatShortDate(res.checkOutDate)} (
                        {res.nights} {res.nights === 1 ? "Night" : "Nights"})
                      </p>

                      {res.allocatedRooms.length > 0 && (
                        <p className="mt-2 text-xs font-medium text-[#35553A]">
                          Assigned Room:{" "}
                          {res.allocatedRooms.map((r) => `#${r.roomNumber}`).join(", ")}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE8DC] pt-4">
                      <div>
                        <p className="text-sm font-semibold text-[#192B35]">
                          {formatRupiah(res.totalAmount)}
                        </p>
                        <p
                          className={`text-[11px] font-semibold ${
                            res.payment?.status === "paid" ? "text-[#35553A]" : "text-[#9F3D31]"
                          }`}
                        >
                          {res.payment?.status === "paid" ? "Paid" : "Unpaid"}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        {res.payment?.status !== "paid" && (
                          <Link
                            href={`/dashboard/guest/payment?reservationId=${encodeURIComponent(res.id)}`}
                            className="inline-flex min-h-[40px] items-center rounded-xl bg-[#C6A46A] px-3.5 text-xs font-semibold text-[#192B35] transition hover:bg-[#D5B77F]"
                          >
                            Pay
                          </Link>
                        )}
                        <Link
                          href={`/dashboard/guest/reservations/${encodeURIComponent(res.id)}`}
                          className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E2D8C8] px-3.5 text-xs font-semibold text-[#192B35] transition hover:bg-[#F5F0E8]"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Footer */}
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
