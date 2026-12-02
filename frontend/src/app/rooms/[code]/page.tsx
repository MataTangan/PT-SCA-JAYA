"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import AccountDropdown from "@/components/ui/AccountDropdown";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  addDaysIso,
  diffNights,
  formatRupiah,
  getRoomTypeAvailability,
  listRoomTypes,
  todayIso,
  useHotelRefreshSignal,
  type RoomTypeItem,
} from "@/lib/hotelService";
import { canAccessPortal, useAuthSession } from "@/lib/rbac";

const GUEST_OPTIONS = [
  { value: "1", label: "1 Guest" },
  { value: "2", label: "2 Guests" },
  { value: "3", label: "3 Guests" },
  { value: "4", label: "4 Guests" },
];

function RoomDetailContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const { session, hydrated } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();

  const rawCode = decodeURIComponent(String(params.code || ""));
  const todayStr = todayIso();

  const initialCheckIn = searchParams.get("checkIn") || todayStr;
  const initialCheckOut = searchParams.get("checkOut") || addDaysIso(todayStr, 2);
  const initialGuests = searchParams.get("guests") || "1";

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(initialGuests);

  const [room, setRoom] = useState<RoomTypeItem | null>(null);
  const [availableCount, setAvailableCount] = useState<number | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const nights = diffNights(checkIn, checkOut);
  const guestNum = Math.max(1, Number(guests) || 1);
  const fetchKey = `${rawCode}:${checkIn}:${checkOut}:${guestNum}:${refreshSignal}`;
  const loading = loadedKey !== fetchKey;

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const types = await listRoomTypes(true);
        const found =
          types.find((t) => t.code.toLowerCase() === rawCode.toLowerCase()) ??
          types.find((t) => t.id === rawCode) ??
          null;

        if (!cancelled) {
          setRoom(found);
          setErrorMsg("");
        }

        if (found && nights > 0) {
          const avail = await getRoomTypeAvailability({
            checkInDate: checkIn,
            checkOutDate: checkOut,
            guests: 1,
          });
          const match = avail.find((a) => a.id === found.id);
          if (!cancelled) {
            setAvailableCount(match?.availableRooms ?? 0);
          }
        } else if (!cancelled) {
          setAvailableCount(null);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load room details.");
        }
      } finally {
        if (!cancelled) {
          setLoadedKey(fetchKey);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [rawCode, checkIn, checkOut, nights, fetchKey]);

  const customerLoggedIn = hydrated && session && canAccessPortal(session.role, "guest");
  const soldOut = availableCount !== null && availableCount <= 0;
  const exceedsCapacity = room ? guestNum > room.capacity : false;
  const totalAmount = room && nights > 0 ? room.ratePerNight * nights : 0;

  const bookingQuery = room
    ? new URLSearchParams({
        roomTypeId: room.id,
        room: room.name,
        checkIn,
        checkOut,
        guests: String(guestNum),
      }).toString()
    : "";

  const reserveHref = customerLoggedIn
    ? `/dashboard/guest/booking?${bookingQuery}`
    : `/login?${bookingQuery}`;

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
              href="/rooms"
              className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:text-[#785E33]"
            >
              ← ALL ROOMS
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

      <div className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:py-12 md:px-12">
        {loading && !room ? (
          <div className="space-y-6">
            <div className="h-[360px] animate-pulse rounded-[20px] border border-[#E2D8C8] bg-[#FFFDFA]" />
          </div>
        ) : errorMsg ? (
          <div
            role="alert"
            className="rounded-[18px] border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
          >
            {errorMsg}
          </div>
        ) : !room ? (
          <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-8 text-center sm:p-12">
            <h1 className="font-serif text-2xl font-semibold text-[#192B35] sm:text-3xl">
              Room Type Not Found
            </h1>
            <p className="mt-3 text-xs leading-6 text-gray-600 sm:text-sm">
              The requested room category could not be found or is currently inactive.
            </p>
            <Link
              href="/rooms"
              className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-[#192B35] px-6 text-xs font-semibold tracking-[0.14em] text-[#E5CC9F] transition hover:bg-[#2a424f]"
            >
              BROWSE ALL ROOMS
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.45fr_0.85fr]">
            {/* LEFT: PHOTO & SPECIFICATIONS */}
            <div className="min-w-0 space-y-6">
              <div className="overflow-hidden rounded-[22px] border border-[#E2D8C8] bg-[#FFFDFA] shadow-sm">
                <div className="relative h-[260px] w-full sm:h-[380px] md:h-[420px]">
                  <Image
                    src={room.image}
                    alt={room.name}
                    fill
                    sizes="(max-width: 1024px) 100vw, 65vw"
                    className="object-cover"
                  />
                  <span className="absolute left-5 top-5 rounded-lg bg-[#F5F0E8]/95 px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.18em] text-[#192B35]">
                    {room.tag}
                  </span>
                </div>

                <div className="p-5 sm:p-8">
                  <p className="text-[10px] font-semibold tracking-[0.24em] text-[#785E33]">
                    ACCOMMODATION OVERVIEW
                  </p>
                  <h1 className="mt-2 font-serif text-3xl font-semibold text-[#192B35] sm:text-4xl">
                    {room.name}
                  </h1>
                  <p className="mt-4 text-sm leading-7 text-gray-700">{room.description}</p>

                  {/* KEY SPECS */}
                  <div className="mt-6 grid grid-cols-3 gap-3 border-y border-[#E2D8C8] py-5">
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.14em] text-[#785E33]">
                        ROOM SIZE
                      </p>
                      <p className="mt-1.5 text-sm font-semibold text-[#192B35]">
                        {room.sizeSqm} m²
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.14em] text-[#785E33]">
                        MAX CAPACITY
                      </p>
                      <p className="mt-1.5 text-sm font-semibold text-[#192B35]">
                        {room.capacity} Guests
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.14em] text-[#785E33]">
                        BEDDING
                      </p>
                      <p className="mt-1.5 text-sm font-semibold text-[#192B35]">
                        {room.bedType.toLowerCase().includes("bed")
                          ? room.bedType
                          : `${room.bedType} Bed`}
                      </p>
                    </div>
                  </div>

                  {/* FACILITIES */}
                  <div className="mt-6">
                    <h2 className="font-serif text-xl font-semibold text-[#192B35]">
                      Room Facilities &amp; Amenities
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {room.facilities.map((facility) => (
                        <span
                          key={facility}
                          className="rounded-full border border-[#E2D8C8] bg-[#F7F3EC] px-3.5 py-1.5 text-xs font-medium text-[#192B35]"
                        >
                          {facility}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: AVAILABILITY & BOOKING CARD */}
            <aside className="min-w-0">
              <div className="sticky top-6 rounded-[22px] bg-[#192B35] p-6 text-white shadow-md sm:p-7">
                <p className="text-[10px] font-medium tracking-[0.22em] text-[#E5CC9F]">
                  NIGHTLY RATE
                </p>
                <p className="mt-2 font-serif text-3xl font-semibold">
                  {formatRupiah(room.ratePerNight)}
                </p>
                <p className="mt-1 text-xs text-white/75">per room / night · taxes included</p>

                <div className="mt-6 space-y-4 border-t border-white/15 pt-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="detail-checkin"
                        className="mb-1.5 block text-[10px] font-medium tracking-[0.16em] text-[#E5CC9F]"
                      >
                        CHECK IN
                      </label>
                      <input
                        id="detail-checkin"
                        type="date"
                        min={todayStr}
                        value={checkIn}
                        onChange={(e) => {
                          const next = e.target.value;
                          setCheckIn(next);
                          if (checkOut && next >= checkOut) {
                            setCheckOut(addDaysIso(next, 1));
                          }
                        }}
                        className="h-11 w-full rounded-xl border border-white/20 bg-white/10 px-3 text-xs text-white outline-none focus:border-[#C6A46A] sm:text-sm [color-scheme:dark]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="detail-checkout"
                        className="mb-1.5 block text-[10px] font-medium tracking-[0.16em] text-[#E5CC9F]"
                      >
                        CHECK OUT
                      </label>
                      <input
                        id="detail-checkout"
                        type="date"
                        min={checkIn ? addDaysIso(checkIn, 1) : todayStr}
                        value={checkOut}
                        onChange={(e) => setCheckOut(e.target.value)}
                        className="h-11 w-full rounded-xl border border-white/20 bg-white/10 px-3 text-xs text-white outline-none focus:border-[#C6A46A] sm:text-sm [color-scheme:dark]"
                      />
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[10px] font-medium tracking-[0.16em] text-[#E5CC9F]">
                      GUESTS
                    </p>
                    <SelectDropdown
                      value={guests}
                      onChange={setGuests}
                      options={GUEST_OPTIONS}
                      ariaLabel="Select number of guests"
                      buttonClassName="bg-white border-[#E2D8C8] text-[#192B35]"
                    />
                  </div>
                </div>

                {/* AVAILABILITY & TOTAL */}
                <div className="mt-5 space-y-2.5 rounded-xl border border-white/15 bg-white/5 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-white/75">Availability</span>
                    {loading ? (
                      <span className="text-white/70">Checking...</span>
                    ) : nights <= 0 ? (
                      <span className="text-[#F3DAD5]">Select valid dates</span>
                    ) : soldOut ? (
                      <span className="font-semibold text-[#F3DAD5]">Sold Out</span>
                    ) : (
                      <span className="font-semibold text-[#C8E0C2]">
                        {availableCount} {availableCount === 1 ? "Room" : "Rooms"} Available
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-white/75">Duration</span>
                    <span className="font-medium">
                      {nights > 0 ? `${nights} ${nights === 1 ? "Night" : "Nights"}` : "-"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/15 pt-2.5 text-sm">
                    <span className="text-white/85">Estimated Total</span>
                    <span className="font-serif text-lg font-semibold text-[#E5CC9F]">
                      {nights > 0 ? formatRupiah(totalAmount) : "-"}
                    </span>
                  </div>
                </div>

                {exceedsCapacity && (
                  <p className="mt-4 rounded-xl border border-[#E5CC9F]/40 bg-white/10 px-3.5 py-2.5 text-xs text-[#F4E7C9]">
                    This room accommodates up to {room.capacity} guests per unit. You can book
                    multiple rooms on the next step or choose a larger suite.
                  </p>
                )}

                {nights <= 0 || soldOut ? (
                  <span className="mt-6 flex min-h-[48px] w-full cursor-not-allowed items-center justify-center rounded-xl border border-white/20 bg-white/10 px-5 text-xs font-semibold tracking-[0.14em] text-white/50">
                    {soldOut ? "SOLD OUT FOR SELECTED DATES" : "SELECT VALID STAY DATES"}
                  </span>
                ) : (
                  <Link
                    href={reserveHref}
                    className="mt-6 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#C6A46A] px-5 text-xs font-semibold tracking-[0.16em] text-[#192B35] transition hover:bg-[#D5B77F]"
                  >
                    RESERVE NOW →
                  </Link>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

export default function RoomDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F5F0E8] px-5 text-sm text-gray-700">
          Loading room details...
        </main>
      }
    >
      <RoomDetailContent />
    </Suspense>
  );
}
