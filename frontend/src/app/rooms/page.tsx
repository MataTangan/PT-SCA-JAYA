"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import AccountDropdown from "@/components/ui/AccountDropdown";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  addDaysIso,
  diffNights,
  formatShortDate,
  getRoomTypeAvailability,
  listRoomTypes,
  todayIso,
  useHotelRefreshSignal,
  type RoomTypeAvailabilityItem,
  type RoomTypeItem,
} from "@/lib/hotelService";
import { canAccessPortal, useAuthSession } from "@/lib/rbac";

const GUEST_OPTIONS = [
  { value: "1", label: "1 Guest" },
  { value: "2", label: "2 Guests" },
  { value: "3", label: "3 Guests" },
  { value: "4", label: "4 Guests" },
];

const CAPACITY_FILTER_OPTIONS = [
  { value: "all", label: "Any Capacity" },
  { value: "2", label: "2+ Guests" },
  { value: "3", label: "3+ Guests" },
  { value: "4", label: "4+ Guests" },
];

const SORT_OPTIONS = [
  { value: "default", label: "Recommended" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

type RoomListingItem = RoomTypeItem & { availableRooms?: number };

function RoomSearchResults() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, hydrated } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();

  const checkInParam = searchParams.get("checkIn") || "";
  const checkOutParam = searchParams.get("checkOut") || "";
  const guestsParam = Number(searchParams.get("guests") || 1);

  const hasDateParams = Boolean(checkInParam || checkOutParam);
  const totalNights = diffNights(checkInParam, checkOutParam);
  const isValidSearch =
    /^\d{4}-\d{2}-\d{2}$/.test(checkInParam) &&
    /^\d{4}-\d{2}-\d{2}$/.test(checkOutParam) &&
    totalNights > 0 &&
    guestsParam >= 1 &&
    guestsParam <= 10;

  const [draftCheckIn, setDraftCheckIn] = useState(checkInParam);
  const [draftCheckOut, setDraftCheckOut] = useState(checkOutParam);
  const [draftGuests, setDraftGuests] = useState(
    String(Math.min(4, Math.max(1, Number.isFinite(guestsParam) ? guestsParam : 1))),
  );
  const [dateFormError, setDateFormError] = useState("");

  const [typeFilter, setTypeFilter] = useState("all");
  const [capacityFilter, setCapacityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("default");

  const [rooms, setRooms] = useState<RoomListingItem[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const todayStr = todayIso();
  const fetchKey = isValidSearch
    ? `avail:${checkInParam}:${checkOutParam}:${guestsParam}:${refreshSignal}`
    : `catalog:${refreshSignal}`;
  const loading = loadedKey !== fetchKey;

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        if (isValidSearch) {
          const result: RoomTypeAvailabilityItem[] = await getRoomTypeAvailability({
            checkInDate: checkInParam,
            checkOutDate: checkOutParam,
            guests: guestsParam,
          });
          if (!cancelled) {
            setRooms(result);
            setErrorMsg("");
          }
        } else {
          const catalog = await listRoomTypes(true);
          if (!cancelled) {
            setRooms(catalog);
            setErrorMsg("");
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load room types.");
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
  }, [checkInParam, checkOutParam, guestsParam, isValidSearch, fetchKey]);

  const roomTypeFilterOptions = useMemo(
    () => [
      { value: "all", label: "All Room Types" },
      ...rooms.map((rt) => ({ value: rt.code, label: rt.name })),
    ],
    [rooms],
  );

  const displayedRooms = useMemo(() => {
    const minCap = capacityFilter === "all" ? 0 : Number(capacityFilter);
    const filtered = rooms.filter((room) => {
      const matchesType = typeFilter === "all" || room.code === typeFilter;
      const matchesCapacity = room.capacity >= minCap;
      return matchesType && matchesCapacity;
    });

    if (sortBy === "price_asc") {
      return filtered.slice().sort((a, b) => a.ratePerNight - b.ratePerNight);
    }
    if (sortBy === "price_desc") {
      return filtered.slice().sort((a, b) => b.ratePerNight - a.ratePerNight);
    }
    return filtered;
  }, [rooms, typeFilter, capacityFilter, sortBy]);

  function handleSearchSubmit() {
    setDateFormError("");
    if (!draftCheckIn || !draftCheckOut) {
      setDateFormError("Please select both check-in and check-out dates.");
      return;
    }
    if (draftCheckOut <= draftCheckIn) {
      setDateFormError("Check-out date must be after check-in date.");
      return;
    }
    router.push(
      `/rooms?checkIn=${encodeURIComponent(draftCheckIn)}&checkOut=${encodeURIComponent(draftCheckOut)}&guests=${encodeURIComponent(draftGuests)}`,
    );
  }

  function handleClearSearch() {
    setDateFormError("");
    setDraftCheckIn("");
    setDraftCheckOut("");
    setDraftGuests("1");
    setTypeFilter("all");
    setCapacityFilter("all");
    setSortBy("default");
    router.push("/rooms");
  }

  const formatPrice = (price: number) => new Intl.NumberFormat("id-ID").format(price);
  const customerLoggedIn = hydrated && session && canAccessPortal(session.role, "guest");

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
      <section className="mx-auto max-w-[1200px] px-5 pb-6 pt-10 sm:px-6 sm:pb-7 sm:pt-12 md:px-12">
        <p className="mb-2 text-[10px] font-semibold tracking-[0.26em] text-[#785E33] sm:text-xs">
          SCA JAYA HOTEL
        </p>

        <h1 className="font-serif text-3xl font-semibold text-[#192B35] sm:text-4xl md:text-5xl">
          {isValidSearch ? (
            <>
              Find Your <span className="italic text-[#785E33]">Stay.</span>
            </>
          ) : (
            <>
              Rooms &amp; <span className="italic text-[#785E33]">Suites.</span>
            </>
          )}
        </h1>

        <p className="mt-3 text-xs leading-6 text-gray-700 sm:text-sm">
          {isValidSearch
            ? "Real-time room availability and rates matched to your stay dates."
            : "Explore our room collection and choose your stay dates to check live availability."}
        </p>
      </section>

      {/* INLINE AVAILABILITY SEARCH BAR */}
      <section className="mx-auto max-w-[1200px] px-5 sm:px-6 md:px-12">
        <div className="rounded-[18px] bg-[#192B35] p-5 text-white shadow-md sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.9fr_auto_auto] lg:items-end">
            <div className="min-w-0">
              <label
                htmlFor="rooms-check-in"
                className="mb-1.5 block text-[10px] font-medium tracking-[0.16em] text-[#E5CC9F]"
              >
                CHECK IN
              </label>
              <input
                id="rooms-check-in"
                type="date"
                min={todayStr}
                value={draftCheckIn}
                onChange={(e) => {
                  const next = e.target.value;
                  setDateFormError("");
                  setDraftCheckIn(next);
                  if (draftCheckOut && next >= draftCheckOut) {
                    setDraftCheckOut(addDaysIso(next, 1));
                  }
                }}
                className="h-11 w-full rounded-xl border border-white/20 bg-white/10 px-3 text-xs text-white outline-none focus:border-[#C6A46A] sm:text-sm [color-scheme:dark]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="rooms-check-out"
                className="mb-1.5 block text-[10px] font-medium tracking-[0.16em] text-[#E5CC9F]"
              >
                CHECK OUT
              </label>
              <input
                id="rooms-check-out"
                type="date"
                min={draftCheckIn ? addDaysIso(draftCheckIn, 1) : todayStr}
                value={draftCheckOut}
                onChange={(e) => {
                  setDateFormError("");
                  setDraftCheckOut(e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-white/20 bg-white/10 px-3 text-xs text-white outline-none focus:border-[#C6A46A] sm:text-sm [color-scheme:dark]"
              />
            </div>

            <div className="min-w-0">
              <p className="mb-1.5 text-[10px] font-medium tracking-[0.16em] text-[#E5CC9F]">
                GUESTS
              </p>
              <SelectDropdown
                value={draftGuests}
                onChange={setDraftGuests}
                options={GUEST_OPTIONS}
                ariaLabel="Number of guests"
                buttonClassName="bg-white border-[#E2D8C8] text-[#192B35]"
              />
            </div>

            <button
              type="button"
              onClick={handleSearchSubmit}
              className="min-h-[44px] rounded-xl bg-[#C6A46A] px-5 text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:bg-[#D5B77F]"
            >
              CHECK AVAILABILITY
            </button>

            {hasDateParams && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="min-h-[44px] rounded-xl border border-white/30 px-4 text-xs font-medium text-white transition hover:bg-white/10"
              >
                Clear
              </button>
            )}
          </div>

          {isValidSearch && (
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-xs text-white/85">
              <span>
                Stay:{" "}
                <strong className="text-[#E5CC9F]">
                  {formatShortDate(checkInParam)} → {formatShortDate(checkOutParam)}
                </strong>
              </span>
              <span>
                Duration:{" "}
                <strong className="text-[#E5CC9F]">
                  {totalNights} {totalNights === 1 ? "Night" : "Nights"}
                </strong>
              </span>
              <span>
                Guests:{" "}
                <strong className="text-[#E5CC9F]">
                  {guestsParam} {guestsParam === 1 ? "Guest" : "Guests"}
                </strong>
              </span>
            </div>
          )}

          {(dateFormError || (hasDateParams && !isValidSearch)) && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-[#E5CC9F]/40 bg-white/10 px-4 py-2.5 text-xs text-[#F4E7C9]"
            >
              {dateFormError ||
                "The stay dates in the URL were incomplete or invalid. Showing all active room types below — select valid dates above to check availability."}
            </p>
          )}
        </div>
      </section>

      {/* FILTER, SORT & ROOM RESULTS */}
      <section className="mx-auto max-w-[1200px] px-5 py-9 sm:px-6 sm:py-11 md:px-12">
        <div className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.22em] text-[#785E33]">
              ACCOMMODATION
            </p>
            <h2 className="mt-1.5 font-serif text-2xl font-semibold text-[#192B35] sm:text-3xl">
              {isValidSearch ? "Available Room Types" : "All Room Types"}
            </h2>
          </div>

          {/* FILTER & SORT CONTROLS */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:w-auto">
            <SelectDropdown
              value={typeFilter}
              onChange={setTypeFilter}
              options={roomTypeFilterOptions}
              ariaLabel="Filter by room type"
              className="sm:w-48"
            />
            <SelectDropdown
              value={capacityFilter}
              onChange={setCapacityFilter}
              options={CAPACITY_FILTER_OPTIONS}
              ariaLabel="Filter by guest capacity"
              className="sm:w-44"
            />
            <SelectDropdown
              value={sortBy}
              onChange={setSortBy}
              options={SORT_OPTIONS}
              ariaLabel="Sort rooms by rate"
              className="sm:w-48"
            />
          </div>
        </div>

        {loading ? (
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
        ) : displayedRooms.length === 0 ? (
          <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-6 text-center sm:p-10">
            <h3 className="font-serif text-xl font-semibold text-[#192B35] sm:text-2xl">
              No Suitable Room Types
            </h3>
            <p className="mt-3 text-xs leading-6 text-gray-700 sm:text-sm">
              No room type matches your current filter or guest capacity. Try clearing filters or
              searching with fewer guests per room.
            </p>
            <button
              type="button"
              onClick={handleClearSearch}
              className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#192B35] px-6 text-xs font-semibold tracking-[0.14em] text-[#E5CC9F] transition hover:bg-[#2a424f]"
            >
              RESET FILTERS
            </button>
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-7">
            {displayedRooms.map((room) => {
              const hasAvailability = typeof room.availableRooms === "number";
              const soldOut = hasAvailability && (room.availableRooms ?? 0) <= 0;

              const detailParams = new URLSearchParams();
              if (isValidSearch) {
                detailParams.set("checkIn", checkInParam);
                detailParams.set("checkOut", checkOutParam);
                detailParams.set("guests", String(guestsParam));
              }
              const detailQueryStr = detailParams.toString();
              const detailHref = detailQueryStr
                ? `/rooms/${encodeURIComponent(room.code)}?${detailQueryStr}`
                : `/rooms/${encodeURIComponent(room.code)}`;

              const bookingQuery = new URLSearchParams({
                roomTypeId: room.id,
                room: room.name,
                ...(isValidSearch
                  ? {
                      checkIn: checkInParam,
                      checkOut: checkOutParam,
                      guests: String(guestsParam),
                    }
                  : {
                      checkIn: todayStr,
                      checkOut: addDaysIso(todayStr, 2),
                      guests: "1",
                    }),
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
                    <Image
                      src={room.image}
                      alt={room.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 35vw"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex flex-col justify-between p-5 sm:p-6 md:p-8">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] font-semibold tracking-[0.18em] text-[#785E33]">
                          {room.tag}
                        </p>

                        {hasAvailability ? (
                          <span
                            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                              soldOut
                                ? "bg-[#F3DAD5] text-[#9F3D31]"
                                : "bg-[#E2E9E0] text-[#35553A]"
                            }`}
                          >
                            {soldOut
                              ? "Sold Out"
                              : `${room.availableRooms} ${room.availableRooms === 1 ? "Room" : "Rooms"} Available`}
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#F5EBD8] px-3 py-1 text-[11px] font-semibold text-[#785E33]">
                            Select Dates to Check Availability
                          </span>
                        )}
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
                        <span>
                          {room.bedType.toLowerCase().includes("bed")
                            ? room.bedType
                            : `${room.bedType} Bed`}
                        </span>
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

                    <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-[#E2D8C8] pt-5 sm:mt-8 lg:flex-row lg:items-end lg:gap-5 lg:pt-6">
                      <div className="w-full max-w-[360px] rounded-xl bg-[#192B35] px-5 py-4 text-white sm:px-6 sm:py-5">
                        <p className="text-[10px] font-medium tracking-[0.15em] text-[#E5CC9F]">
                          ROOM RATE
                        </p>

                        <p className="mt-2 font-serif text-xl font-semibold sm:text-2xl">
                          Rp {formatPrice(room.ratePerNight)}
                        </p>

                        <p className="mt-1 text-[11px] text-white/80">per room / night</p>

                        {isValidSearch && (
                          <div className="mt-3 border-t border-white/15 pt-3">
                            <p className="text-[10px] text-white/80">
                              ESTIMATED TOTAL · {totalNights}{" "}
                              {totalNights === 1 ? "NIGHT" : "NIGHTS"}
                            </p>
                            <p className="mt-1 text-base font-semibold text-[#E5CC9F] sm:text-lg">
                              Rp {formatPrice(room.ratePerNight * totalNights)}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-2.5 sm:flex-row lg:shrink-0">
                        <Link
                          href={detailHref}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#E2D8C8] bg-white px-5 py-3 text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:border-[#C6A46A] hover:bg-[#FAF7F1]"
                        >
                          VIEW DETAILS
                        </Link>

                        {soldOut ? (
                          <span className="inline-flex min-h-[48px] cursor-not-allowed items-center justify-center rounded-xl border border-[#E2D8C8] bg-[#EFEAE2] px-6 py-3 text-xs font-semibold tracking-[0.14em] text-gray-500">
                            UNAVAILABLE
                          </span>
                        ) : (
                          <Link
                            href={targetHref}
                            className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#C6A46A] px-6 py-3 text-xs font-semibold tracking-[0.14em] text-[#192B35] shadow-sm transition hover:bg-[#D5B77F]"
                          >
                            RESERVE NOW
                          </Link>
                        )}
                      </div>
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
