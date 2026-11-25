"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

const rooms = [
  {
    number: "01",
    name: "Standard Room",
    description: "A refined space for a restful and comfortable stay.",
    price: 450000,
    size: "24 m²",
    capacity: 2,
    image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=1000&q=90",
    tag: "ESSENTIAL COMFORT",
  },
  {
    number: "02",
    name: "Deluxe Room",
    description: "More room to unwind, with thoughtful details throughout.",
    price: 650000,
    size: "32 m²",
    capacity: 2,
    image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=1000&q=90",
    tag: "MOST LOVED",
  },
  {
    number: "03",
    name: "Suite Room",
    description: "An elevated retreat for an exceptional experience.",
    price: 950000,
    size: "48 m²",
    capacity: 4,
    image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1000&q=90",
    tag: "EXCLUSIVE STAY",
  },
];

function RoomSearchResults() {
  const searchParams = useSearchParams();

  const checkIn = searchParams.get("checkIn") || "";
  const checkOut = searchParams.get("checkOut") || "";
  const guests = Number(searchParams.get("guests") || 1);

  const startDate = new Date(`${checkIn}T00:00:00`);
  const endDate = new Date(`${checkOut}T00:00:00`);

  const totalNights = Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

  const isValidSearch =
    /^\d{4}-\d{2}-\d{2}$/.test(checkIn) &&
    /^\d{4}-\d{2}-\d{2}$/.test(checkOut) &&
    !isNaN(startDate.getTime()) &&
    !isNaN(endDate.getTime()) &&
    totalNights > 0 &&
    guests >= 1 &&
    guests <= 4;

  const availableRooms = isValidSearch ? rooms.filter((room) => room.capacity >= guests) : [];

  const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const formatPrice = (price: number) => new Intl.NumberFormat("id-ID").format(price);

  return (
    <main className="min-h-screen bg-[#F5F0E8] text-[#343A3D]">
      {/* NAVIGATION */}
      <header className="border-b border-[#E2D8C8] bg-white shadow-sm">
        <nav className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 sm:py-4 md:px-12">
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

          <Link
            href="/"
            className="shrink-0 text-[10px] font-semibold tracking-[0.14em] text-[#192B35] transition hover:text-[#9A7B48] sm:text-xs"
          >
            BACK TO HOME
          </Link>
        </nav>
      </header>

      {/* PAGE INTRO */}
      <section className="mx-auto max-w-[1200px] px-5 pb-7 pt-10 sm:px-6 sm:pb-8 sm:pt-14 md:px-12">
        <p className="mb-2 text-[10px] font-semibold tracking-[0.26em] text-[#9A7B48] sm:text-xs">
          SCA JAYA HOTEL
        </p>

        <h1 className="font-serif text-3xl font-semibold text-[#192B35] sm:text-4xl md:text-5xl">
          Find Your <span className="italic text-[#9A7B48]">Stay.</span>
        </h1>

        <p className="mt-3 text-xs leading-6 text-gray-600 sm:text-sm">
          Discover the perfect room for your stay with us.
        </p>
      </section>

      {/* SEARCH SUMMARY */}
      <section className="mx-auto max-w-[1200px] px-5 sm:px-6 md:px-12">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 rounded-[18px] bg-[#192B35] p-5 text-center text-white shadow-md sm:gap-4 sm:p-6 md:grid-cols-4">
          <div className="min-w-0">
            <p className="text-[9px] font-medium tracking-[0.16em] text-[#C6A46A]">CHECK IN</p>
            <p className="mt-2 text-xs font-medium sm:text-sm">
              {isValidSearch ? formatDate(checkIn) : "Invalid date"}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[9px] font-medium tracking-[0.16em] text-[#C6A46A]">CHECK OUT</p>
            <p className="mt-2 text-xs font-medium sm:text-sm">
              {isValidSearch ? formatDate(checkOut) : "Invalid date"}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[9px] font-medium tracking-[0.16em] text-[#C6A46A]">GUESTS</p>
            <p className="mt-2 text-xs font-medium sm:text-sm">
              {guests} {guests === 1 ? "Guest" : "Guests"}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[9px] font-medium tracking-[0.16em] text-[#C6A46A]">DURATION</p>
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
            <p className="text-[10px] font-semibold tracking-[0.22em] text-[#9A7B48]">
              ACCOMMODATION
            </p>
            <h2 className="mt-1.5 font-serif text-2xl font-semibold text-[#192B35] sm:text-3xl">
              Available Room Types
            </h2>
          </div>

          <Link
            href="/#booking"
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#192B35] px-5 py-3 text-xs font-semibold tracking-[0.12em] text-white shadow-sm transition hover:bg-[#C6A46A] hover:text-[#192B35] sm:w-auto"
          >
            Modify Search
          </Link>
        </div>

        {!isValidSearch ? (
          <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-6 text-center sm:p-10">
            <h3 className="font-serif text-xl font-semibold text-[#192B35] sm:text-2xl">
              Invalid Search
            </h3>
            <p className="mt-3 text-xs leading-6 text-gray-600 sm:text-sm">
              Please return to the booking panel and select valid dates and guests.
            </p>
            <Link
              href="/#booking"
              className="mt-6 inline-block rounded-xl bg-[#192B35] px-7 py-3 text-xs font-semibold tracking-widest text-[#C6A46A] transition hover:bg-[#C6A46A] hover:text-[#192B35]"
            >
              SEARCH AGAIN
            </Link>
          </div>
        ) : availableRooms.length === 0 ? (
          <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-6 text-center sm:p-10">
            <h3 className="font-serif text-xl font-semibold text-[#192B35] sm:text-2xl">
              No Suitable Room Types
            </h3>
            <p className="mt-3 text-xs leading-6 text-gray-600 sm:text-sm">
              No room type matches the number of guests selected.
            </p>
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-7">
            {availableRooms.map((room) => (
              <article
                key={room.number}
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
                    <p className="text-[10px] font-semibold tracking-[0.18em] text-[#9A7B48]">
                      {room.tag}
                    </p>

                    <h3 className="mt-2 font-serif text-2xl font-semibold text-[#192B35] sm:text-3xl">
                      {room.name}
                    </h3>

                    <p className="mt-3 text-xs leading-6 text-gray-600 sm:text-sm sm:leading-7">
                      {room.description}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500 sm:mt-6 sm:gap-x-7">
                      <span>{room.size}</span>
                      <span>Up to {room.capacity} Guests</span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-[#E2D8C8] pt-5 sm:mt-8 sm:flex-row sm:items-end sm:gap-5 sm:pt-6">
                    <div className="w-full max-w-[360px] rounded-xl bg-[#192B35] px-5 py-4 text-white sm:px-6 sm:py-5">
                      <p className="text-[10px] font-medium tracking-[0.15em] text-[#C6A46A]">
                        ROOM RATE
                      </p>

                      <p className="mt-2 font-serif text-xl font-semibold sm:text-2xl">
                        Rp {formatPrice(room.price)}
                      </p>

                      <p className="mt-1 text-[11px] text-white/70">per room / night</p>

                      <div className="mt-3 border-t border-white/15 pt-3">
                        <p className="text-[10px] text-white/70">
                          ESTIMATED TOTAL · {totalNights} {totalNights === 1 ? "NIGHT" : "NIGHTS"}
                        </p>
                        <p className="mt-1 text-base font-semibold text-[#C6A46A] sm:text-lg">
                          Rp {formatPrice(room.price * totalNights)}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/login?room=${encodeURIComponent(room.name)}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`}
                      className="inline-flex w-full items-center justify-center rounded-xl bg-[#C6A46A] px-6 py-4 text-xs font-semibold tracking-[0.14em] text-[#192B35] shadow-sm transition hover:bg-[#D5B77F] sm:w-auto sm:px-8"
                    >
                      RESERVE NOW
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className="mt-7 text-center text-[11px] leading-5 text-gray-500 sm:mt-8">
          Room rates and availability shown are temporary demonstration data and will be connected
          to the hotel database.
        </p>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#E2D8C8] bg-[#FFFDFA] px-5 py-7 text-center sm:px-6 sm:py-8">
        <p className="text-[10px] tracking-[0.2em] text-gray-500">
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
        <main className="flex min-h-screen items-center justify-center bg-[#F5F0E8] px-5 text-center text-sm text-gray-600">
          Loading available rooms...
        </main>
      }
    >
      <RoomSearchResults />
    </Suspense>
  );
}
