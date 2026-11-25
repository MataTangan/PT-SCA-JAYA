"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import AccountDropdown from "@/components/ui/AccountDropdown";
import {
  diffNights,
  formatShortDate,
  getRoomTypeAvailability,
  useHotelRefreshSignal,
  type RoomTypeAvailabilityItem,
} from "@/lib/hotelService";
import { isCustomerRole, useAuthSession } from "@/lib/rbac";

function RoomSearchResults() {
  const searchParams = useSearchParams();
  const { session, hydrated } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();

  const checkIn = searchParams.get("checkIn") || "";
  const checkOut = searchParams.get("checkOut") || "";
  const guests = Number(searchParams.get("guests") || 1);

  const totalNights = diffNights(checkIn, checkOut);
  const isValidSearch =
    /^\d{4}-\d{2}-\d{2}$/.test(checkIn) &&
    /^\d{4}-\d{2}-\d{2}$/.test(checkOut) &&
    totalNights > 0 &&
    guests >= 1 &&
    guests <= 10;

  const [rooms, setRooms] = useState<RoomTypeAvailabilityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isValidSearch) {
      return;
    }

    let cancelled = false;

    getRoomTypeAvailability({
      checkInDate: checkIn,
      checkOutDate: checkOut,
      guests,
    })
      .then((result) => {
        if (!cancelled) {
          setRooms(result);
          setErrorMsg("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to check availability.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [checkIn, checkOut, guests, isValidSearch, refreshSignal]);

  const formatPrice = (price: number) => new Intl.NumberFormat("id-ID").format(price);
  const customerLoggedIn = hydrated && session && isCustomerRole(session.role);

  return (
    <main className="min-h-screen bg-[#F5F0E8] text-[#343A3D]">
      {/* NAVIGATION */}
      <header className="border-b border-[#E2D8C8] bg-white shadow-sm">
        <nav className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 md:px-12">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <Image
              src="/logo.png"
              alt="Logo SCA JAYA"
              width={44}
              height={44}
              className="h-9 w-9 object-contain sm:h-11 sm:w-11"
            />
            <span className="text-sm font-semibold tracking-[0.14em] text-[#192B35]">SCA JAYA</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:text-[#785E33]"
            >
              BACK TO HOME
            </Link>

            {hydrated && session ? (
              <AccountDropdown session={session} variant="topbar" />
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E2D8C8] px-4 text-xs font-semibold tracking-[0.12em] text-[#192B35] transition hover:border-[#C6A46A] hover:bg-[#FAF7F1]"
              >
                SIGN IN
              </Link>
            )}
          </div>
        </nav>
      </header>

      {/* PAGE INTRO */}
      <section className="mx-auto max-w-[1200px] px-5 pb-7 pt-10 sm:px-6 sm:pb-8 sm:pt-14 md:px-12">
        <p className="mb-2 text-[10px] font-semibold tracking-[0.26em] text-[#785E33] sm:text-xs">
          SCA JAYA HOTEL
        </p>

        <h1 className="font-serif text-3xl font-semibold text-[#192B35] sm:text-4xl md:text-5xl">
          Find Your <span className="italic text-[#785E33]">Stay.</span>
        </h1>

        <p className="mt-3 text-xs leading-6 text-gray-700 sm:text-sm">
          Real-time room availability and rates matched to your stay dates.
        </p>
      </section>

      {/* SEARCH SUMMARY */}
      <section className="mx-auto max-w-[1200px] px-5 sm:px-6 md:px-12">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 rounded-[18px] bg-[#192B35] p-5 text-center text-white shadow-md sm:gap-4 sm:p-6 md:grid-cols-4">
          <div className="min-w-0">
            <p className="text-[9px] font-medium tracking-[0.16em] text-[#E5CC9F]">CHECK IN</p>
            <p className="mt-2 text-xs font-medium sm:text-sm">
              {isValidSearch ? formatShortDate(checkIn) : "Invalid date"}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[9px] font-medium tracking-[0.16em] text-[#E5CC9F]">CHECK OUT</p>
            <p className="mt-2 text-xs font-medium sm:text-sm">
              {isValidSearch ? formatShortDate(checkOut) : "Invalid date"}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[9px] font-medium tracking-[0.16em] text-[#E5CC9F]">GUESTS</p>
            <p className="mt-2 text-xs font-medium sm:text-sm">
              {guests} {guests === 1 ? "Guest" : "Guests"}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[9px] font-medium tracking-[0.16em] text-[#E5CC9F]">DURATION</p>
            <p className="mt-2 text-xs font-medium sm:text-sm">
              {isValidSearch ? `${totalNights} ${totalNights === 1 ? "Night" : "Nights"}` : "-"}
            </p>
          </div>
        </div>
      </section>

      {/* ROOM RESULTS */}
      <section className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:py-12 md:px-12">
        <div className="mb-7 flex flex-col items-start justify-between gap-5 sm:mb-8 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.22em] text-[#785E33]">
              ACCOMMODATION
            </p>
            <h2 className="mt-1.5 font-serif text-2xl font-semibold text-[#192B35] sm:text-3xl">
              Available Room Types
            </h2>
          </div>

          <Link
            href="/#booking"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#192B35] px-5 py-3 text-xs font-semibold tracking-[0.12em] text-white shadow-sm transition hover:bg-[#C6A46A] hover:text-[#192B35] sm:w-auto"
          >
            Modify Search
          </Link>
        </div>

        {!isValidSearch ? (
          <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-6 text-center sm:p-10">
            <h3 className="font-serif text-xl font-semibold text-[#192B35] sm:text-2xl">
              Invalid Search
            </h3>
            <p className="mt-3 text-xs leading-6 text-gray-700 sm:text-sm">
              Please return to the booking panel and select valid dates and guests.
            </p>
            <Link
              href="/#booking"
              className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-[#192B35] px-7 py-3 text-xs font-semibold tracking-widest text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35]"
            >
              SEARCH AGAIN
            </Link>
          </div>
        ) : loading ? (
          <div className="space-y-6">
            {[1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-64 animate-pulse rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA]"
              />
            ))}
          </div>
        ) : errorMsg ? (
          <div
            role="alert"
            className="rounded-[18px] border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
          >
            {errorMsg}
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-6 text-center sm:p-10">
            <h3 className="font-serif text-xl font-semibold text-[#192B35] sm:text-2xl">
              No Suitable Room Types
            </h3>
            <p className="mt-3 text-xs leading-6 text-gray-700 sm:text-sm">
              No room type matches the number of guests selected. Try searching with fewer guests
              per room.
            </p>
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-7">
            {rooms.map((room) => {
              const soldOut = room.availableRooms <= 0;
              const bookingQuery = new URLSearchParams({
                roomTypeId: room.id,
                room: room.name,
                checkIn,
                checkOut,
                guests: String(guests),
              }).toString();

              const targetHref = customerLoggedIn
                ? `/dashboard/guest/booking?${bookingQuery}`
                : `/login?${bookingQuery}`;

              return (
                <article
                  key={room.id}
                  className="grid overflow-hidden rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] shadow-sm md:grid-cols-[35%_65%]"
                >
                  <div className="relative min-h-[210px] sm:min-h-[250px]">
                    <img
                      src={room.image}
                      alt={room.name}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </div>

                  <div className="flex flex-col justify-between p-5 sm:p-6 md:p-8">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] font-semibold tracking-[0.18em] text-[#785E33]">
                          {room.tag}
                        </p>

                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                            soldOut ? "bg-[#F3DAD5] text-[#9F3D31]" : "bg-[#E2E9E0] text-[#35553A]"
                          }`}
                        >
                          {soldOut
                            ? "Sold Out"
                            : `${room.availableRooms} ${room.availableRooms === 1 ? "Room" : "Rooms"} Available`}
                        </span>
                      </div>

                      <h3 className="mt-2 font-serif text-2xl font-semibold text-[#192B35] sm:text-3xl">
                        {room.name}
                      </h3>

                      <p className="mt-3 text-xs leading-6 text-gray-700 sm:text-sm sm:leading-7">
                        {room.description}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-600 sm:gap-x-7">
                        <span>{room.sizeSqm} m²</span>
                        <span>Up to {room.capacity} Guests</span>
                        <span>{room.bedType} Bed</span>
                      </div>

                      {room.facilities.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {room.facilities.map((facility) => (
                            <span
                              key={facility}
                              className="rounded-full border border-[#E2D8C8] bg-[#F7F3EC] px-2.5 py-0.5 text-[11px] text-[#192B35]"
                            >
                              {facility}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-[#E2D8C8] pt-5 sm:mt-8 sm:flex-row sm:items-end sm:gap-5 sm:pt-6">
                      <div className="w-full max-w-[360px] rounded-xl bg-[#192B35] px-5 py-4 text-white sm:px-6 sm:py-5">
                        <p className="text-[10px] font-medium tracking-[0.15em] text-[#E5CC9F]">
                          ROOM RATE
                        </p>

                        <p className="mt-2 font-serif text-xl font-semibold sm:text-2xl">
                          Rp {formatPrice(room.ratePerNight)}
                        </p>

                        <p className="mt-1 text-[11px] text-white/80">per room / night</p>

                        <div className="mt-3 border-t border-white/15 pt-3">
                          <p className="text-[10px] text-white/80">
                            ESTIMATED TOTAL · {totalNights} {totalNights === 1 ? "NIGHT" : "NIGHTS"}
                          </p>
                          <p className="mt-1 text-base font-semibold text-[#E5CC9F] sm:text-lg">
                            Rp {formatPrice(room.ratePerNight * totalNights)}
                          </p>
                        </div>
                      </div>

                      {soldOut ? (
                        <span className="inline-flex min-h-[48px] w-full cursor-not-allowed items-center justify-center rounded-xl border border-[#E2D8C8] bg-[#EFEAE2] px-6 py-4 text-xs font-semibold tracking-[0.14em] text-gray-500 sm:w-auto sm:px-8">
                          UNAVAILABLE
                        </span>
                      ) : (
                        <Link
                          href={targetHref}
                          className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#C6A46A] px-6 py-4 text-xs font-semibold tracking-[0.14em] text-[#192B35] shadow-sm transition hover:bg-[#D5B77F] sm:w-auto sm:px-8"
                        >
                          RESERVE NOW
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#E2D8C8] bg-[#FFFDFA] px-5 py-7 text-center sm:px-6 sm:py-8">
        <p className="text-[10px] tracking-[0.2em] text-gray-600">
          © 2026 SCA JAYA HOTEL · HOSPITALITY
        </p>
      </footer>
    </main>
  );
}

export default function RoomsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F5F0E8] px-5 text-center text-sm text-gray-700">
          Loading available rooms...
        </main>
      }
    >
      <RoomSearchResults />
    </Suspense>
  );
}
