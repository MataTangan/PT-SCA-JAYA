"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

const rooms = [
  {
    number: "01",
    name: "Standard Room",
    description: "A refined space for a restful and comfortable stay.",
    price: "450.000",
    size: "24 m²",
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1000&q=90",
    tag: "ESSENTIAL COMFORT",
  },
  {
    number: "02",
    name: "Deluxe Room",
    description: "More room to unwind, with thoughtful details throughout.",
    price: "650.000",
    size: "32 m²",
    image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=1000&q=90",
    tag: "MOST LOVED",
  },
  {
    number: "03",
    name: "Suite Room",
    description: "An elevated retreat for an exceptional experience.",
    price: "950.000",
    size: "48 m²",
    image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1000&q=90",
    tag: "EXCLUSIVE STAY",
  },
];

const facilities = [
  {
    number: "01",
    name: "Restaurant",
    description: "Enjoy a delightful dining experience with a selection of food and beverages.",
    image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=900&q=85",
  },
  {
    number: "02",
    name: "Swimming Pool",
    description: "Unwind and refresh yourself in our relaxing swimming pool.",
    image: "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?w=900&q=85",
  },
  {
    number: "03",
    name: "Fitness Center",
    description: "Stay active and maintain your fitness during your stay.",
    image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=900&q=85",
  },
  {
    number: "04",
    name: "Meeting Room",
    description: "A comfortable and professional space for meetings and business activities.",
    image: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=900&q=85",
  },
];

export default function Home() {
  const router = useRouter();

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("1");
  const [dateError, setDateError] = useState("");

  const todayStr = new Date().toLocaleDateString("en-CA");

  return (
    <main className="w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      {/* NAVIGATION */}
      <header className="absolute left-0 top-0 z-30 w-full border-b border-white/15 bg-[#192B35]/80 shadow-sm backdrop-blur-md">
        <nav className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2.5 text-white sm:gap-3 sm:px-6 md:px-12 lg:px-16">
          <a href="#home" className="flex shrink-0 items-center gap-2.5">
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

          <div className="ml-auto mr-3 hidden items-center gap-9 text-[11px] font-medium tracking-[0.16em] text-white/90 md:flex">
            <a href="#home" className="transition hover:text-[#C6A46A]">
              HOME
            </a>
            <a href="#about" className="transition hover:text-[#C6A46A]">
              ABOUT
            </a>
            <a href="#rooms" className="transition hover:text-[#C6A46A]">
              ROOMS
            </a>
            <a href="#facilities" className="transition hover:text-[#C6A46A]">
              FACILITIES
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="whitespace-nowrap rounded-lg border border-white/45 px-3.5 py-2 text-[10px] font-medium tracking-[0.12em] text-white transition hover:border-[#C6A46A] hover:bg-[#C6A46A] hover:text-[#192B35] sm:px-5 sm:text-[11px]"
            >
              LOGIN
            </Link>

            <a
              href="#booking"
              className="whitespace-nowrap rounded-lg bg-[#C6A46A] px-3.5 py-2 text-[10px] font-semibold tracking-[0.1em] text-[#192B35] transition hover:bg-[#D5B77F] sm:px-5 sm:text-[11px]"
            >
              BOOK YOUR STAY
            </a>
          </div>
        </nav>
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
              <p className="text-[11px] font-medium tracking-[0.28em] text-[#C6A46A]">
                A PLACE TO BELONG
              </p>
            </div>

            <h1 className="font-serif text-[44px] font-light leading-[0.98] tracking-[-0.02em] sm:text-[54px] md:text-[72px] lg:text-[84px]">
              Stay in
              <br />
              <span className="italic text-[#E5CC9F]">Elegance.</span>
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-7 text-white/85">
              Discover a thoughtful balance of comfort, warmth, and refined hospitality. Your time
              away deserves something special.
            </p>

            <a
              href="#rooms"
              className="mt-6 inline-flex items-center gap-3 border-b border-[#C6A46A] pb-2 text-[11px] font-medium tracking-[0.18em] transition hover:gap-5"
            >
              DISCOVER THE EXPERIENCE
              <span className="text-base text-[#C6A46A]">→</span>
            </a>
          </div>

          <div className="hidden items-center gap-3 pb-2 lg:flex">
            <span className="h-px w-9 bg-white/50" />
            <p className="text-[10px] tracking-[0.24em] text-white/75">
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
            <p className="text-[10px] font-semibold tracking-[0.24em] text-[#9A7B48]">
              PLAN YOUR STAY
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#192B35]">
              Find Your Room
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-[#E2D8C8] bg-white px-3.5 py-3">
              <label
                htmlFor="home-check-in"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.16em] text-[#9A7B48]"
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
                className="w-full min-w-0 bg-transparent text-xs text-[#192B35] outline-none sm:text-sm"
              />
            </div>

            <div className="min-w-0 rounded-xl border border-[#E2D8C8] bg-white px-3.5 py-3">
              <label
                htmlFor="home-check-out"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.16em] text-[#9A7B48]"
              >
                CHECK OUT
              </label>
              <input
                id="home-check-out"
                type="date"
                min={checkIn || todayStr}
                value={checkOut}
                onChange={(e) => {
                  setDateError("");
                  setCheckOut(e.target.value);
                }}
                className="w-full min-w-0 bg-transparent text-xs text-[#192B35] outline-none sm:text-sm"
              />
            </div>

            <div className="col-span-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 py-3">
              <label
                htmlFor="home-guests"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.16em] text-[#9A7B48]"
              >
                GUESTS
              </label>
              <select
                id="home-guests"
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
                className="w-full bg-transparent text-xs text-[#192B35] outline-none sm:text-sm"
              >
                <option value="1">1 Guest</option>
                <option value="2">2 Guests</option>
                <option value="3">3 Guests</option>
                <option value="4">4 Guests</option>
              </select>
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
              className="col-span-full flex min-h-[48px] items-center justify-center gap-3 rounded-xl bg-[#192B35] px-5 text-xs font-semibold tracking-[0.16em] text-[#C6A46A] transition hover:bg-[#C6A46A] hover:text-[#192B35]"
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
          <img
            src="https://images.unsplash.com/photo-1564501049412-61c2a3083791?w=1100&q=90"
            alt="Elegant hotel interior"
            className="absolute left-0 top-0 h-[80%] w-[76%] rounded-[18px] object-cover shadow-sm"
          />

          <img
            src="https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800&q=85"
            alt="Hotel swimming pool"
            className="absolute bottom-0 right-0 h-[43%] w-[43%] rounded-[16px] border-[7px] border-[#F5F0E8] object-cover shadow-md sm:border-[8px] md:border-[10px]"
          />
        </div>

        <div className="max-w-xl">
          <div className="mb-4 flex items-center gap-4">
            <span className="h-px w-10 bg-[#C6A46A]" />
            <p className="text-[11px] font-medium tracking-[0.26em] text-[#9A7B48]">
              WELCOME TO SCA JAYA
            </p>
          </div>

          <h2 className="font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-[#192B35] sm:text-5xl">
            More than a stay.
            <br />
            <span className="italic text-[#9A7B48]">A feeling.</span>
          </h2>

          <p className="mt-5 text-sm leading-7 text-gray-600">
            At SCA JAYA, every detail is thoughtfully considered to make your stay feel effortless.
            From welcoming spaces to comfortable rooms, we create an atmosphere where you can pause,
            unwind, and feel at home.
          </p>

          <p className="mt-4 text-sm leading-7 text-gray-600">
            Whether you are travelling for business or leisure, discover a place that makes every
            moment worth remembering.
          </p>

          <a
            href="#facilities"
            className="mt-8 inline-flex items-center gap-4 border-b border-[#C6A46A] pb-2.5 text-[11px] font-semibold tracking-[0.18em] text-[#192B35] transition hover:gap-6"
          >
            EXPLORE OUR HOTEL
            <span className="text-base text-[#9A7B48]">→</span>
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
                <p className="text-[11px] font-medium tracking-[0.26em] text-[#9A7B48]">
                  YOUR PRIVATE RETREAT
                </p>
              </div>

              <h2 className="font-serif text-4xl font-semibold tracking-tight text-[#192B35] sm:text-5xl">
                Rooms & <span className="italic text-[#9A7B48]">Suites.</span>
              </h2>
            </div>

            <p className="max-w-sm text-xs leading-6 text-gray-600 sm:text-sm">
              Find your perfect space to rest and recharge. Each room is designed with comfort in
              mind.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {rooms.map((room) => (
              <article
                key={room.number}
                className="group min-w-0 overflow-hidden rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] shadow-sm"
              >
                <div className="relative overflow-hidden">
                  <img
                    src={room.image}
                    alt={room.name}
                    className="h-[230px] w-full object-cover transition duration-700 group-hover:scale-105 md:h-[260px]"
                  />

                  <span className="absolute left-4 top-4 rounded-lg bg-[#F5F0E8]/95 px-3 py-1.5 text-[9px] font-semibold tracking-[0.18em] text-[#192B35]">
                    {room.tag}
                  </span>

                  <span className="absolute bottom-4 right-4 font-serif text-3xl font-semibold text-white drop-shadow">
                    {room.number}
                  </span>
                </div>

                <div className="px-5 py-5 md:px-6 md:py-6">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold tracking-[0.18em] text-[#9A7B48]">
                      {room.size}
                    </p>

                    <span className="text-[10px] tracking-[0.14em] text-gray-400">SCA JAYA</span>
                  </div>

                  <h3 className="mt-2.5 font-serif text-2xl font-semibold text-[#192B35]">
                    {room.name}
                  </h3>

                  <p className="mt-2 min-h-[44px] text-xs leading-6 text-gray-600">
                    {room.description}
                  </p>

                  <div className="mt-5 flex items-end justify-between gap-2 border-t border-[#E2D8C8] pt-4">
                    <div className="min-w-0">
                      <p className="text-[9px] font-medium tracking-[0.16em] text-gray-500">
                        STARTING FROM
                      </p>

                      <p className="mt-1 text-sm font-semibold text-[#192B35]">
                        Rp {room.price}
                        <span className="ml-1 text-[11px] font-normal text-gray-500">/ night</span>
                      </p>
                    </div>

                    <a
                      href="#booking"
                      className="shrink-0 rounded-lg bg-[#192B35] px-3.5 py-2 text-[10px] font-semibold tracking-[0.14em] text-[#C6A46A] transition hover:bg-[#C6A46A] hover:text-[#192B35]"
                    >
                      BOOK NOW
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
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
                <p className="text-[11px] font-medium tracking-[0.26em] text-[#9A7B48]">
                  THE SCA JAYA EXPERIENCE
                </p>
              </div>

              <h2 className="font-serif text-4xl font-semibold tracking-tight text-[#192B35] sm:text-5xl">
                Thoughtful in <span className="italic text-[#9A7B48]">Every Way.</span>
              </h2>
            </div>

            <p className="max-w-sm text-xs leading-6 text-gray-600 sm:text-sm">
              Discover thoughtful facilities and services designed to make every moment of your stay
              comfortable.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {facilities.map((facility) => (
              <article key={facility.number} className="group min-w-0">
                <div className="overflow-hidden rounded-[16px] border border-[#E2D8C8]">
                  <img
                    src={facility.image}
                    alt={facility.name}
                    className="h-[190px] w-full object-cover transition duration-700 group-hover:scale-105 md:h-[210px]"
                  />
                </div>

                <div className="flex gap-4 border-b border-[#E2D8C8] py-5">
                  <span className="pt-1 text-xs font-semibold text-[#9A7B48]">
                    {facility.number}
                  </span>

                  <div className="min-w-0">
                    <h3 className="font-serif text-xl font-semibold text-[#192B35]">
                      {facility.name}
                    </h3>
                    <p className="mt-2 text-xs leading-6 text-gray-600">{facility.description}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-12 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] px-6 py-7">
            <p className="mb-6 text-center text-[10px] font-semibold tracking-[0.24em] text-[#9A7B48]">
              ADDITIONAL SERVICES
            </p>

            <div className="grid gap-7 text-center sm:grid-cols-2 md:grid-cols-3">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#192B35]">Parking Area</h3>
                <p className="mt-2 text-xs text-gray-600">Convenient parking for hotel guests.</p>
              </div>

              <div>
                <h3 className="font-serif text-lg font-semibold text-[#192B35]">Free Wi-Fi</h3>
                <p className="mt-2 text-xs text-gray-600">
                  Complimentary internet access throughout the hotel.
                </p>
              </div>

              <div className="sm:col-span-2 md:col-span-1">
                <h3 className="font-serif text-lg font-semibold text-[#192B35]">
                  24-Hour Front Desk
                </h3>
                <p className="mt-2 text-xs text-gray-600">
                  Assistance and reception services available around the clock.
                </p>
              </div>
            </div>
          </div>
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
          <p className="mb-4 text-[11px] font-medium tracking-[0.3em] text-[#C6A46A]">
            YOUR TIME, YOUR PLACE
          </p>
          <h2 className="font-serif text-4xl font-semibold leading-tight sm:text-5xl md:text-6xl">
            Let every stay
            <br />
            become a <span className="italic text-[#E5CC9F]">story.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-md text-xs leading-7 text-white/80 sm:text-sm">
            Make room for moments worth remembering. We look forward to welcoming you to SCA JAYA.
          </p>
          <a
            href="#booking"
            className="mt-7 inline-flex rounded-xl bg-[#C6A46A] px-8 py-4 text-xs font-semibold tracking-[0.18em] text-[#192B35] transition hover:bg-[#D5B77F]"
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
                <p className="text-[10px] tracking-[0.24em] text-[#C6A46A]">HOTEL & HOSPITALITY</p>
              </div>
            </div>
            <p className="mt-5 max-w-xs text-xs leading-7 text-white/70">
              A thoughtful destination for comfort, elegance, and meaningful moments.
            </p>
          </div>

          <div>
            <p className="mb-5 text-[10px] font-semibold tracking-[0.22em] text-[#C6A46A]">
              EXPLORE
            </p>
            <div className="flex flex-col gap-3.5 text-xs text-white/75">
              <a href="#home" className="hover:text-white">
                Home
              </a>
              <a href="#about" className="hover:text-white">
                About Us
              </a>
              <a href="#rooms" className="hover:text-white">
                Rooms & Suites
              </a>
              <a href="#facilities" className="hover:text-white">
                Facilities
              </a>
            </div>
          </div>

          <div>
            <p className="mb-5 text-[10px] font-semibold tracking-[0.22em] text-[#C6A46A]">
              GET IN TOUCH
            </p>
            <p className="text-xs leading-7 text-white/75">
              For reservations and enquiries,
              <br />
              please contact our hotel team.
            </p>
            <a
              href="#booking"
              className="mt-5 inline-block border-b border-[#C6A46A] pb-1.5 text-[10px] font-semibold tracking-[0.16em] text-[#C6A46A]"
            >
              MAKE A RESERVATION →
            </a>
          </div>
        </div>

        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-3 pt-7 text-[10px] tracking-[0.08em] text-white/50 md:flex-row">
          <p>© 2026 SCA JAYA Hotel. All rights reserved.</p>
          <p>COMFORT · ELEGANCE · HOSPITALITY</p>
        </div>
      </footer>
    </main>
  );
}
