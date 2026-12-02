"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AccountDropdown from "@/components/ui/AccountDropdown";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  addDaysIso,
  formatRupiah,
  formatServiceCategoryLabel,
  formatServicePricingUnit,
  listAdditionalServices,
  listFacilities,
  listRoomTypes,
  todayIso,
  useHotelRefreshSignal,
  type AdditionalServiceItem,
  type FacilityItem,
  type RoomTypeItem,
} from "@/lib/hotelService";
import { useAuthSession } from "@/lib/rbac";

const GUEST_OPTIONS = [
  { value: "1", label: "1 Guest" },
  { value: "2", label: "2 Guests" },
  { value: "3", label: "3 Guests" },
  { value: "4", label: "4 Guests" },
];

export default function Home() {
  const router = useRouter();
  const { session, hydrated } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("1");
  const [dateError, setDateError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rooms, setRooms] = useState<RoomTypeItem[]>([]);
  const [facilities, setFacilities] = useState<FacilityItem[]>([]);
  const [additionalServices, setAdditionalServices] = useState<AdditionalServiceItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const todayStr = todayIso();

  useEffect(() => {
    let cancelled = false;
    Promise.all([listRoomTypes(true), listFacilities(true), listAdditionalServices(true)])
      .then(([roomList, facilityList, serviceList]) => {
        if (cancelled) return;
        setRooms(roomList);
        setFacilities(facilityList.filter((f) => f.category === "hotel" && Boolean(f.image)));
        setAdditionalServices(serviceList);
      })
      .catch(() => {
        // Keep empty fallback notice if network fails
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const formatPriceNumber = (value: number) => new Intl.NumberFormat("id-ID").format(value);

  return (
    <main className="w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      {/* NAVIGATION */}
      <header className="absolute left-0 top-0 z-30 w-full border-b border-white/15 bg-[#192B35]/85 shadow-sm backdrop-blur-md">
        <nav
          aria-label="Primary"
          className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2.5 text-white sm:gap-3 sm:px-6 md:px-12 lg:px-16"
        >
          <a
            href="#home"
            className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A]"
          >
            <Image
              src="/logo.png"
              alt="Logo SCA JAYA"
              width={48}
              height={48}
              priority
              className="h-10 w-10 object-contain brightness-0 invert sm:h-11 sm:w-11"
            />
            <span className="hidden text-sm font-semibold tracking-[0.14em] text-white sm:inline">
              SCA JAYA
            </span>
          </a>

          <div className="ml-auto mr-4 hidden items-center gap-8 text-[11px] font-medium tracking-[0.16em] text-white/90 md:flex">
            <a
              href="#home"
              className="rounded px-1 py-2 transition hover:text-[#E5CC9F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A]"
            >
              HOME
            </a>
            <a
              href="#about"
              className="rounded px-1 py-2 transition hover:text-[#E5CC9F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A]"
            >
              ABOUT
            </a>
            <a
              href="#rooms"
              className="rounded px-1 py-2 transition hover:text-[#E5CC9F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A]"
            >
              ROOMS
            </a>
            <a
              href="#facilities"
              className="rounded px-1 py-2 transition hover:text-[#E5CC9F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A]"
            >
              FACILITIES
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {hydrated && session ? (
              <AccountDropdown session={session} variant="landing" />
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg border border-white/45 px-3.5 py-2 text-[11px] font-medium tracking-[0.12em] text-white transition hover:border-[#C6A46A] hover:bg-[#C6A46A] hover:text-[#192B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] sm:px-5"
              >
                LOGIN
              </Link>
            )}

            <a
              href="#booking"
              className="hidden min-h-[44px] items-center whitespace-nowrap rounded-lg bg-[#C6A46A] px-4 py-2 text-[11px] font-semibold tracking-[0.1em] text-[#192B35] transition hover:bg-[#D5B77F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:inline-flex sm:px-5"
            >
              BOOK YOUR STAY
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="landing-mobile-menu"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-xl text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] md:hidden"
            >
              {mobileMenuOpen ? "×" : "☰"}
            </button>
          </div>
        </nav>

        {/* MOBILE NAV DRAWER */}
        {mobileMenuOpen && (
          <div
            id="landing-mobile-menu"
            className="border-t border-white/15 bg-[#192B35] px-4 pb-5 pt-3 text-white shadow-xl md:hidden"
          >
            <div className="flex flex-col space-y-1">
              {[
                { label: "HOME", href: "#home" },
                { label: "ABOUT", href: "#about" },
                { label: "ROOMS", href: "#rooms" },
                { label: "FACILITIES", href: "#facilities" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl px-3 text-xs font-medium tracking-[0.16em] text-white/90 transition hover:bg-white/10 hover:text-[#E5CC9F]"
                >
                  {item.label}
                </a>
              ))}

              <a
                href="#booking"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 flex min-h-[44px] items-center justify-center rounded-xl bg-[#C6A46A] px-4 text-xs font-semibold tracking-[0.14em] text-[#192B35]"
              >
                BOOK YOUR STAY
              </a>
            </div>
          </div>
        )}
      </header>

      {/* HERO */}
      <section
        id="home"
        className="relative flex h-[540px] items-end bg-cover bg-center sm:h-[560px] md:h-[600px] lg:h-[640px]"
        style={{ backgroundImage: "url('/hero-hotel.png')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-[#192B35]/85 via-[#192B35]/45 to-[#192B35]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#192B35]/70 via-transparent to-[#192B35]/25" />

        <div className="relative z-10 mx-auto flex w-full max-w-[1440px] items-end justify-between px-5 pb-36 pt-32 text-white sm:px-6 sm:pb-40 md:px-12 md:pb-44 lg:px-16">
          <div className="max-w-3xl">
            <div className="mb-5 flex items-center gap-3">
              <span className="h-px w-10 bg-[#C6A46A]" />
              <p className="text-[11px] font-medium tracking-[0.28em] text-[#E5CC9F]">
                A PLACE TO BELONG
              </p>
            </div>

            <h1 className="font-serif text-[44px] font-light leading-[0.98] tracking-[-0.02em] sm:text-[54px] md:text-[72px] lg:text-[84px]">
              Stay in
              <br />
              <span className="italic text-[#E5CC9F]">Elegance.</span>
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-7 text-white/90">
              Discover a thoughtful balance of comfort, warmth, and refined hospitality. Your time
              away deserves something special.
            </p>

            <a
              href="#rooms"
              className="mt-6 inline-flex min-h-[44px] items-center gap-3 border-b border-[#C6A46A] pb-2 text-[11px] font-medium tracking-[0.18em] transition hover:gap-5"
            >
              DISCOVER THE EXPERIENCE
              <span className="text-base text-[#E5CC9F]">→</span>
            </a>
          </div>

          <div className="hidden items-center gap-3 pb-2 lg:flex">
            <span className="h-px w-9 bg-white/50" />
            <p className="text-[10px] tracking-[0.24em] text-white/80">
              COMFORT · ELEGANCE · HOSPITALITY
            </p>
          </div>
        </div>
      </section>

      {/* BOOKING PANEL */}
      <section
        id="booking"
        style={{ scrollMarginTop: "32px" }}
        className="relative z-20 mx-auto -mt-24 w-full max-w-[660px] px-4 sm:px-5 md:-mt-28"
      >
        <div className="rounded-[20px] border border-[#E2D8C8] bg-[#FFFDFA] p-5 shadow-[0_15px_50px_rgba(25,43,53,0.16)] sm:p-6 md:p-7">
          <div className="mb-5 text-center">
            <p className="text-[10px] font-semibold tracking-[0.24em] text-[#785E33]">
              PLAN YOUR STAY
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#192B35]">
              Find Your Room
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-[#E2D8C8] bg-white px-3.5 py-2.5">
              <label
                htmlFor="home-check-in"
                className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#785E33]"
              >
                CHECK IN
              </label>
              <input
                id="home-check-in"
                type="date"
                min={todayStr}
                value={checkIn}
                onChange={(e) => {
                  setDateError("");
                  setCheckIn(e.target.value);
                  if (checkOut && e.target.value >= checkOut) {
                    setCheckOut("");
                  }
                }}
                className="min-h-[36px] w-full min-w-0 bg-transparent text-xs text-[#192B35] outline-none sm:text-sm"
              />
            </div>

            <div className="min-w-0 rounded-xl border border-[#E2D8C8] bg-white px-3.5 py-2.5">
              <label
                htmlFor="home-check-out"
                className="mb-1 block text-[10px] font-semibold tracking-[0.16em] text-[#785E33]"
              >
                CHECK OUT
              </label>
              <input
                id="home-check-out"
                type="date"
                min={checkIn ? addDaysIso(checkIn, 1) : addDaysIso(todayStr, 1)}
                value={checkOut}
                onChange={(e) => {
                  setDateError("");
                  setCheckOut(e.target.value);
                }}
                className="min-h-[36px] w-full min-w-0 bg-transparent text-xs text-[#192B35] outline-none sm:text-sm"
              />
            </div>

            <div className="col-span-full">
              <p className="mb-1.5 text-[10px] font-semibold tracking-[0.16em] text-[#785E33]">
                GUESTS
              </p>
              <SelectDropdown
                value={guests}
                onChange={setGuests}
                options={GUEST_OPTIONS}
                ariaLabel="Number of guests"
                buttonClassName="bg-white border-[#E2D8C8]"
              />
            </div>

            {dateError && (
              <p
                role="alert"
                className="col-span-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {dateError}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                if (!checkIn || !checkOut) {
                  setDateError("Please select your check-in and check-out dates.");
                  return;
                }

                if (checkOut <= checkIn) {
                  setDateError("Check-out date must be after check-in date.");
                  return;
                }

                router.push(`/rooms?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`);
              }}
              className="col-span-full flex min-h-[48px] items-center justify-center gap-3 rounded-xl bg-[#192B35] px-5 text-xs font-semibold tracking-[0.16em] text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#192B35]"
            >
              <span>FIND A ROOM</span>
              <span className="text-base">→</span>
            </button>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section
        id="about"
        style={{ scrollMarginTop: "32px" }}
        className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 pb-20 pt-16 sm:px-6 md:grid-cols-2 md:gap-16 md:px-12 md:pb-24 md:pt-20"
      >
        <div className="relative min-h-[320px] w-full sm:min-h-[380px] md:min-h-[460px]">
          <div className="absolute left-0 top-0 h-[80%] w-[76%] overflow-hidden rounded-[18px] shadow-sm">
            <Image
              src="https://images.unsplash.com/photo-1564501049412-61c2a3083791?w=1100&q=90"
              alt="Elegant hotel interior"
              fill
              sizes="(max-width: 768px) 76vw, 460px"
              className="object-cover"
            />
          </div>

          <div className="absolute bottom-0 right-0 h-[43%] w-[43%] overflow-hidden rounded-[16px] border-[7px] border-[#F5F0E8] shadow-md sm:border-[8px] md:border-[10px]">
            <Image
              src="https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800&q=85"
              alt="Hotel swimming pool"
              fill
              sizes="(max-width: 768px) 43vw, 260px"
              className="object-cover"
            />
          </div>
        </div>

        <div className="max-w-xl">
          <div className="mb-4 flex items-center gap-4">
            <span className="h-px w-10 bg-[#C6A46A]" />
            <p className="text-[11px] font-medium tracking-[0.26em] text-[#785E33]">
              WELCOME TO SCA JAYA
            </p>
          </div>

          <h2 className="font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-[#192B35] sm:text-5xl">
            More than a stay.
            <br />
            <span className="italic text-[#785E33]">A feeling.</span>
          </h2>

          <p className="mt-5 text-sm leading-7 text-gray-700">
            At SCA JAYA, every detail is thoughtfully considered to make your stay feel effortless.
            From welcoming spaces to comfortable rooms, we create an atmosphere where you can pause,
            unwind, and feel at home.
          </p>

          <p className="mt-4 text-sm leading-7 text-gray-700">
            Whether you are travelling for business or leisure, discover a place that makes every
            moment worth remembering.
          </p>

          <a
            href="#facilities"
            className="mt-8 inline-flex min-h-[44px] items-center gap-4 border-b border-[#C6A46A] pb-2.5 text-[11px] font-semibold tracking-[0.18em] text-[#192B35] transition hover:gap-6"
          >
            EXPLORE OUR HOTEL
            <span className="text-base text-[#785E33]">→</span>
          </a>
        </div>
      </section>

      {/* ROOMS */}
      <section
        id="rooms"
        style={{ scrollMarginTop: "32px" }}
        className="bg-[#EFE9DE] pb-16 pt-16 md:pb-24 md:pt-24"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 md:px-12">
          <div className="mb-10 flex flex-col justify-between gap-5 md:mb-12 md:flex-row md:items-end">
            <div>
              <div className="mb-4 flex items-center gap-4">
                <span className="h-px w-10 bg-[#C6A46A]" />
                <p className="text-[11px] font-medium tracking-[0.26em] text-[#785E33]">
                  YOUR PRIVATE RETREAT
                </p>
              </div>

              <h2 className="font-serif text-4xl font-semibold tracking-tight text-[#192B35] sm:text-5xl">
                Rooms &amp; <span className="italic text-[#785E33]">Suites.</span>
              </h2>
            </div>

            <p className="max-w-sm text-xs leading-6 text-gray-700 sm:text-sm">
              Find your perfect space to rest and recharge. Each room is designed with comfort in
              mind.
            </p>
          </div>

          {catalogLoading ? (
            <div className="grid gap-6 md:grid-cols-3">
              {[1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="h-[440px] animate-pulse rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA]"
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {rooms.map((room, idx) => (
                <article
                  key={room.id}
                  className="group min-w-0 overflow-hidden rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] shadow-sm"
                >
                  <div className="relative h-[230px] overflow-hidden md:h-[260px]">
                    <Image
                      src={room.image}
                      alt={room.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition duration-700 group-hover:scale-105"
                    />

                    <span className="absolute left-4 top-4 rounded-lg bg-[#F5F0E8]/95 px-3 py-1.5 text-[9px] font-semibold tracking-[0.18em] text-[#192B35]">
                      {room.tag}
                    </span>

                    <span className="absolute bottom-4 right-4 font-serif text-3xl font-semibold text-white drop-shadow">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="px-5 py-5 md:px-6 md:py-6">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-semibold tracking-[0.18em] text-[#785E33]">
                        {room.sizeSqm} m² · {room.capacity} Guests
                      </p>

                      <span className="text-[10px] tracking-[0.14em] text-gray-500">SCA JAYA</span>
                    </div>

                    <h3 className="mt-2.5 font-serif text-2xl font-semibold text-[#192B35]">
                      {room.name}
                    </h3>

                    <p className="mt-2 min-h-[44px] text-xs leading-6 text-gray-700">
                      {room.description}
                    </p>

                    <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-[#E2D8C8] pt-4">
                      <div className="min-w-0">
                        <p className="text-[9px] font-medium tracking-[0.16em] text-gray-600">
                          STARTING FROM
                        </p>

                        <p className="mt-1 text-sm font-semibold text-[#192B35]">
                          Rp {formatPriceNumber(room.ratePerNight)}
                          <span className="ml-1 text-[11px] font-normal text-gray-600">
                            / night
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/rooms/${encodeURIComponent(room.code)}`}
                          className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E2D8C8] bg-[#FAF7F1] px-3.5 py-2 text-[10px] font-semibold tracking-[0.12em] text-[#192B35] transition hover:border-[#C6A46A] hover:bg-[#EFE9DE]"
                        >
                          VIEW DETAIL
                        </Link>
                        <a
                          href="#booking"
                          className="inline-flex min-h-[44px] items-center rounded-lg bg-[#192B35] px-4 py-2 text-[10px] font-semibold tracking-[0.14em] text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35]"
                        >
                          BOOK NOW
                        </a>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* EXPERIENCE / FACILITIES */}
      <section
        id="facilities"
        style={{ scrollMarginTop: "32px" }}
        className="bg-[#F5F0E8] pb-16 pt-16 md:pb-24 md:pt-20"
      >
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 md:px-12">
          <div className="mb-10 flex flex-col justify-between gap-4 md:mb-12 md:flex-row md:items-end">
            <div>
              <div className="mb-4 flex items-center gap-4">
                <span className="h-px w-10 bg-[#C6A46A]" />
                <p className="text-[11px] font-medium tracking-[0.26em] text-[#785E33]">
                  THE SCA JAYA EXPERIENCE
                </p>
              </div>

              <h2 className="font-serif text-4xl font-semibold tracking-tight text-[#192B35] sm:text-5xl">
                Thoughtful in <span className="italic text-[#785E33]">Every Way.</span>
              </h2>
            </div>

            <p className="max-w-sm text-xs leading-6 text-gray-700 sm:text-sm">
              Discover thoughtful facilities and services designed to make every moment of your stay
              comfortable.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {facilities.map((facility, idx) => (
              <article key={facility.id} className="group min-w-0">
                <div className="relative h-[190px] overflow-hidden rounded-[16px] border border-[#E2D8C8] md:h-[210px]">
                  <Image
                    src={
                      facility.image ||
                      "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=900&q=85"
                    }
                    alt={facility.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition duration-700 group-hover:scale-105"
                  />
                </div>

                <div className="flex gap-4 border-b border-[#E2D8C8] py-5">
                  <span className="pt-1 text-xs font-semibold text-[#785E33]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>

                  <div className="min-w-0">
                    <h3 className="font-serif text-xl font-semibold text-[#192B35]">
                      {facility.name}
                    </h3>
                    <p className="mt-2 text-xs leading-6 text-gray-700">{facility.description}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-12 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] px-6 py-7">
            <p className="mb-6 text-center text-[10px] font-semibold tracking-[0.24em] text-[#785E33]">
              ADDITIONAL SERVICES
            </p>

            <div className="grid gap-7 text-center sm:grid-cols-2 md:grid-cols-3">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#192B35]">Parking Area</h3>
                <p className="mt-2 text-xs text-gray-700">Convenient parking for hotel guests.</p>
              </div>

              <div>
                <h3 className="font-serif text-lg font-semibold text-[#192B35]">Free Wi-Fi</h3>
                <p className="mt-2 text-xs text-gray-700">
                  Complimentary internet access throughout the hotel.
                </p>
              </div>

              <div className="sm:col-span-2 md:col-span-1">
                <h3 className="font-serif text-lg font-semibold text-[#192B35]">
                  24-Hour Front Desk
                </h3>
                <p className="mt-2 text-xs text-gray-700">
                  Assistance and reception services available around the clock.
                </p>
              </div>
            </div>
          </div>

          {/* PAID ADD-ON SERVICES (SEPARATED FROM ROOM CATEGORIES) */}
          {additionalServices.length > 0 && (
            <div className="mt-12 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] px-6 py-8">
              <div className="mb-7 flex flex-col justify-between gap-3 md:flex-row md:items-end">
                <div>
                  <p className="text-[10px] font-semibold tracking-[0.24em] text-[#785E33]">
                    PAID ADD-ON SERVICES
                  </p>
                  <h3 className="mt-2 font-serif text-2xl font-semibold text-[#192B35] sm:text-3xl">
                    Curated Dining, Spa &amp; <span className="italic text-[#785E33]">Hall Rentals</span>
                  </h3>
                </div>
                <p className="max-w-md text-xs leading-6 text-gray-600">
                  Separate from room categories — customize your reservation with optional paid
                  services during booking.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {additionalServices.map((svc) => (
                  <article
                    key={svc.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2D8C8] bg-[#FAF7F1] p-5"
                  >
                    <div>
                      <span className="inline-block rounded-full bg-[#EFE9DE] px-3 py-1 text-[10px] font-semibold tracking-[0.12em] text-[#785E33]">
                        {formatServiceCategoryLabel(svc.category).toUpperCase()}
                      </span>
                      <h4 className="mt-3 font-serif text-xl font-semibold text-[#192B35]">
                        {svc.name}
                      </h4>
                      <p className="mt-2 text-xs leading-6 text-gray-700">{svc.description}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#E2D8C8] pt-3.5">
                      <p className="text-sm font-semibold text-[#192B35]">
                        {formatRupiah(svc.price)}{" "}
                        <span className="text-[11px] font-normal text-gray-600">
                          {formatServicePricingUnit(svc.pricingUnit)}
                        </span>
                      </p>
                      <a
                        href="#booking"
                        className="text-[11px] font-semibold tracking-[0.12em] text-[#785E33] hover:text-[#192B35]"
                      >
                        ADD TO STAY →
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CLOSING BANNER */}
      <section
        className="relative flex min-h-[440px] items-center justify-center bg-cover bg-center px-5 py-20 text-center text-white sm:min-h-[480px] sm:px-6 sm:py-24"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1800&q=90')",
        }}
      >
        <div className="absolute inset-0 bg-[#192B35]/80" />
        <div className="relative z-10 max-w-2xl">
          <p className="mb-4 text-[11px] font-medium tracking-[0.3em] text-[#E5CC9F]">
            YOUR TIME, YOUR PLACE
          </p>
          <h2 className="font-serif text-4xl font-semibold leading-tight sm:text-5xl md:text-6xl">
            Let every stay
            <br />
            become a <span className="italic text-[#E5CC9F]">story.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-md text-xs leading-7 text-white/85 sm:text-sm">
            Make room for moments worth remembering. We look forward to welcoming you to SCA JAYA.
          </p>
          <a
            href="#booking"
            className="mt-7 inline-flex min-h-[48px] items-center rounded-xl bg-[#C6A46A] px-8 py-4 text-xs font-semibold tracking-[0.18em] text-[#192B35] transition hover:bg-[#D5B77F]"
          >
            RESERVE YOUR STAY
          </a>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#192B35] px-5 pb-8 pt-14 text-white sm:px-6 md:px-12 md:pt-16">
        <div className="mx-auto grid max-w-[1280px] gap-10 border-b border-white/15 pb-12 sm:gap-12 md:grid-cols-[1.5fr_1fr_1fr] md:pb-14">
          <div>
            <div className="flex items-center gap-3">
              <Image
                src="/logo.png"
                alt="Logo SCA JAYA"
                width={44}
                height={44}
                className="h-11 w-11 object-contain brightness-0 invert"
              />
              <div>
                <p className="font-serif text-2xl font-semibold tracking-[0.08em]">SCA JAYA</p>
                <p className="text-[10px] tracking-[0.24em] text-[#E5CC9F]">
                  HOTEL &amp; HOSPITALITY
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-xs text-xs leading-7 text-white/80">
              A thoughtful destination for comfort, elegance, and meaningful moments.
            </p>
          </div>

          <div>
            <p className="mb-5 text-[10px] font-semibold tracking-[0.22em] text-[#E5CC9F]">
              EXPLORE
            </p>
            <div className="flex flex-col gap-3.5 text-xs text-white/85">
              <a href="#home" className="hover:text-white">
                Home
              </a>
              <a href="#about" className="hover:text-white">
                About Us
              </a>
              <a href="#rooms" className="hover:text-white">
                Rooms &amp; Suites
              </a>
              <a href="#facilities" className="hover:text-white">
                Facilities
              </a>
            </div>
          </div>

          <div>
            <p className="mb-5 text-[10px] font-semibold tracking-[0.22em] text-[#E5CC9F]">
              GET IN TOUCH
            </p>
            <div className="space-y-2 text-xs leading-6 text-white/85">
              <p>Jl. Merdeka Raya No. 88, Bandung 40111</p>
              <p>Phone: +62 22 4208 8800</p>
              <p>Email: reservations@scajayahotel.id</p>
              <p className="text-white/70">24-Hour Front Desk &amp; Concierge</p>
            </div>
            <a
              href="#booking"
              className="mt-5 inline-flex min-h-[44px] items-center border-b border-[#C6A46A] pb-1.5 text-[10px] font-semibold tracking-[0.16em] text-[#E5CC9F]"
            >
              MAKE A RESERVATION →
            </a>
          </div>
        </div>

        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-3 pt-7 text-[10px] tracking-[0.08em] text-white/70 md:flex-row">
          <p>© 2026 SCA JAYA Hotel. All rights reserved.</p>
          <p>COMFORT · ELEGANCE · HOSPITALITY</p>
        </div>
      </footer>
    </main>
  );
}
