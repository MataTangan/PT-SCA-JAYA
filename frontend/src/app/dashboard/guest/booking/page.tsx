"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import GuestSidebar from "@/components/guest/Sidebar";
import GuestTopbar from "@/components/guest/Topbar";

const roomPrices: Record<string, number> = {
  "Standard Room": 450000,
  "Deluxe Room": 650000,
  "Suite Room": 950000,
};

function BookingContent() {
  const searchParams = useSearchParams();

  const room = searchParams.get("room") || "Deluxe Room";
  const checkIn = searchParams.get("checkIn") || "";
  const checkOut = searchParams.get("checkOut") || "";
  const guests = Number(searchParams.get("guests") || 1);

  const [paymentMethod, setPaymentMethod] = useState("transfer");

  const startDate = new Date(`${checkIn}T00:00:00`);
  const endDate = new Date(`${checkOut}T00:00:00`);

  const totalNights =
    checkIn && checkOut
      ? Math.max(0, Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)))
      : 0;

  const price = roomPrices[room] || 0;
  const totalPrice = price * totalNights;

  const formatPrice = (value: number) => new Intl.NumberFormat("id-ID").format(value);

  const formatDate = (value: string) =>
    value
      ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "-";

  const nextUrl =
    `/dashboard/guest/payment?room=${encodeURIComponent(room)}` +
    `&checkIn=${checkIn}&checkOut=${checkOut}` +
    `&guests=${guests}&method=${paymentMethod}`;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <GuestSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <GuestTopbar />

        <div className="h-[60px] md:h-[50px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-6 px-4 pb-8 pt-4 sm:space-y-8 sm:px-6 md:space-y-7 md:px-8 md:pb-16 md:pt-6">
          {/* PAGE HEADER */}
          <div>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-[#9A7B48]">
              RESERVATION PROCESS
            </p>
            <h1 className="mt-2 font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
              Booking Confirmation
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-gray-500 sm:text-sm">
              Review your stay details and choose your payment method.
            </p>
          </div>

          <div className="grid min-w-0 gap-5 sm:gap-7 lg:grid-cols-[1.4fr_0.8fr]">
            {/* BOOKING DETAILS */}
            <section className="min-w-0 space-y-5 sm:space-y-6">
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Your Stay Details
                </h2>

                <div className="mt-5 border-b border-[#E2D8C8] pb-4 sm:mt-6 sm:pb-5">
                  <p className="text-[10px] font-semibold tracking-[0.15em] text-[#9A7B48]">
                    SELECTED ROOM
                  </p>
                  <p className="mt-2 font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                    {room}
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-6">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold tracking-[0.15em] text-[#9A7B48]">
                      CHECK IN
                    </p>
                    <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#192B35] sm:mt-2 sm:text-sm">
                      {formatDate(checkIn)}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold tracking-[0.15em] text-[#9A7B48]">
                      CHECK OUT
                    </p>
                    <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#192B35] sm:mt-2 sm:text-sm">
                      {formatDate(checkOut)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.15em] text-[#9A7B48]">
                      GUESTS
                    </p>
                    <p className="mt-1.5 text-xs font-semibold text-[#192B35] sm:mt-2 sm:text-sm">
                      {guests} {guests === 1 ? "Guest" : "Guests"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.15em] text-[#9A7B48]">
                      DURATION
                    </p>
                    <p className="mt-1.5 text-xs font-semibold text-[#192B35] sm:mt-2 sm:text-sm">
                      {totalNights} {totalNights === 1 ? "Night" : "Nights"}
                    </p>
                  </div>
                </div>
              </div>

              {/* PAYMENT METHOD */}
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Payment Method
                </h2>

                <div className="mt-5 space-y-3">
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E2D8C8] bg-white p-3.5 transition hover:border-[#C6A46A] sm:gap-4 sm:p-4">
                    <input
                      type="radio"
                      name="payment"
                      value="transfer"
                      checked={paymentMethod === "transfer"}
                      onChange={() => setPaymentMethod("transfer")}
                      className="mt-1 shrink-0 accent-[#192B35]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#192B35] sm:text-sm">
                        Bank Transfer
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-gray-500 sm:text-xs">
                        Pay through bank transfer and upload your payment receipt.
                      </p>
                    </div>
                  </label>

                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E2D8C8] bg-white p-3.5 transition hover:border-[#C6A46A] sm:gap-4 sm:p-4">
                    <input
                      type="radio"
                      name="payment"
                      value="hotel"
                      checked={paymentMethod === "hotel"}
                      onChange={() => setPaymentMethod("hotel")}
                      className="mt-1 shrink-0 accent-[#192B35]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#192B35] sm:text-sm">
                        Pay at Hotel
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-gray-500 sm:text-xs">
                        Complete your payment directly at the hotel.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            </section>

            {/* PRICE SUMMARY */}
            <aside className="min-w-0">
              <div className="rounded-[18px] bg-[#192B35] p-5 text-white shadow-md sm:p-6">
                <p className="text-[10px] font-medium tracking-[0.2em] text-[#C6A46A]">
                  PRICE SUMMARY
                </p>

                <h2 className="mt-3 font-heading text-xl font-semibold sm:text-2xl">
                  Reservation Summary
                </h2>

                <div className="mt-5 space-y-4 border-b border-white/15 pb-5 sm:mt-7">
                  <div className="flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-white/70">Room rate</span>
                    <span className="text-right font-medium">Rp {formatPrice(price)}</span>
                  </div>

                  <div className="flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-white/70">Duration</span>
                    <span className="font-medium">{totalNights} nights</span>
                  </div>

                  <div className="flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-white/70">Guests</span>
                    <span className="font-medium">{guests} guests</span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-white/70 sm:text-sm">Estimated Total</span>
                  <span className="font-heading text-xl font-semibold text-[#C6A46A] sm:text-2xl">
                    Rp {formatPrice(totalPrice)}
                  </span>
                </div>

                <Link
                  href={nextUrl}
                  className="mt-6 flex w-full items-center justify-center rounded-xl bg-[#C6A46A] px-4 py-3.5 text-center text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:bg-[#D5B77F] sm:mt-8 sm:px-5 sm:py-4"
                >
                  CONTINUE
                </Link>

                <p className="mt-4 text-center text-[10px] leading-5 text-white/55">
                  This is a temporary booking preview. Final reservation confirmation will be
                  processed after backend integration.
                </p>
              </div>

              <Link
                href="/dashboard/guest"
                className="mt-4 block text-center text-xs text-gray-500 transition hover:text-[#192B35] sm:mt-5"
              >
                ← Back to Dashboard
              </Link>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#F5F0E8]" />}>
      <BookingContent />
    </Suspense>
  );
}
