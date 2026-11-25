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

function formatPrice(price: number) {
  return new Intl.NumberFormat("id-ID").format(price);
}

function PaymentContent() {
  const searchParams = useSearchParams();

  const room = searchParams.get("room") || "Deluxe Room";
  const checkIn = searchParams.get("checkIn") || "";
  const checkOut = searchParams.get("checkOut") || "";
  const guests = Number(searchParams.get("guests") || "1");
  const method = searchParams.get("method") || "transfer";

  const [proofFile, setProofFile] = useState<File | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  const price = roomPrices[room] || roomPrices["Deluxe Room"];

  const dateIn = checkIn ? new Date(`${checkIn}T00:00:00`) : null;
  const dateOut = checkOut ? new Date(`${checkOut}T00:00:00`) : null;

  const totalNights =
    dateIn && dateOut
      ? Math.max(0, Math.ceil((dateOut.getTime() - dateIn.getTime()) / (1000 * 60 * 60 * 24)))
      : 0;

  const totalPrice = price * totalNights;

  const formatDate = (date: string) => {
    if (!date) return "-";
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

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
              Payment
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-gray-500 sm:text-sm">
              Complete your payment details to proceed with your reservation.
            </p>
          </div>

          <div className="grid min-w-0 gap-5 sm:gap-7 lg:grid-cols-[1.4fr_0.8fr]">
            <section className="min-w-0 space-y-5 sm:space-y-6">
              {method === "transfer" ? (
                <>
                  {/* BANK TRANSFER */}
                  <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                    <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                      Bank Transfer
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-gray-500 sm:text-sm">
                      Please transfer the payment to the following account.
                    </p>

                    <div className="mt-5 rounded-xl border border-[#E2D8C8] bg-[#F5F0E8] p-4 sm:mt-6 sm:p-5">
                      <p className="text-[10px] font-semibold tracking-[0.15em] text-[#9A7B48]">
                        BANK ACCOUNT
                      </p>
                      <p className="mt-3 font-heading text-2xl font-semibold text-[#192B35]">BCA</p>
                      <p className="mt-2 break-words text-xs leading-relaxed text-[#192B35] sm:text-sm">
                        Account Number: <strong>Backend Pending</strong>
                      </p>
                      <p className="mt-1 break-words text-xs leading-relaxed text-[#192B35] sm:text-sm">
                        Account Name: <strong>SCA JAYA Hotel</strong>
                      </p>
                      <p className="mt-3 text-[11px] leading-relaxed text-gray-500 sm:text-xs">
                        Bank account details will be provided by the hotel.
                      </p>
                    </div>
                  </div>

                  {/* UPLOAD PAYMENT PROOF */}
                  <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                    <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                      Upload Payment Proof
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-gray-500 sm:text-sm">
                      Select your transfer receipt. Upload functionality will be connected to the
                      backend later.
                    </p>

                    <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#E2D8C8] bg-[#F5F0E8] px-3 py-7 text-center transition hover:border-[#C6A46A] sm:px-5 sm:py-9">
                      <span className="text-3xl text-[#9A7B48]">↑</span>
                      <span className="mt-3 text-xs font-semibold text-[#192B35] sm:text-sm">
                        Choose payment receipt
                      </span>
                      <span className="mt-1 text-[11px] text-gray-500 sm:text-xs">
                        PNG, JPG, or PDF
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,application/pdf"
                        className="hidden"
                        onChange={(event) => {
                          setProofFile(event.target.files?.[0] || null);
                          setStatusMessage("");
                        }}
                      />
                    </label>

                    {proofFile && (
                      <p className="mt-3 break-all text-xs leading-relaxed text-[#192B35] sm:text-sm">
                        Selected file: <strong>{proofFile.name}</strong>
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                  <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                    Pay at Hotel
                  </h2>
                  <p className="mt-3 text-xs leading-6 text-gray-500 sm:text-sm sm:leading-7">
                    You have selected Pay at Hotel. Please complete your payment directly at the
                    reception desk when you arrive.
                  </p>
                  <div className="mt-5 rounded-xl border border-[#E2D8C8] bg-[#F5F0E8] p-4 sm:p-5">
                    <p className="text-[10px] font-semibold tracking-[0.15em] text-[#9A7B48]">
                      PAYMENT REMINDER
                    </p>
                    <p className="mt-2 text-xs leading-6 text-[#192B35] sm:text-sm">
                      Your reservation will be subject to confirmation by the hotel staff.
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* PAYMENT SUMMARY */}
            <aside className="min-w-0">
              <div className="rounded-[18px] bg-[#192B35] p-5 text-white shadow-md sm:p-6">
                <p className="text-[10px] font-medium tracking-[0.2em] text-[#C6A46A]">
                  PAYMENT SUMMARY
                </p>
                <h2 className="mt-3 font-heading text-xl font-semibold sm:text-2xl">
                  Reservation Details
                </h2>

                <div className="mt-5 space-y-4 border-b border-white/15 pb-5 sm:mt-7">
                  <div>
                    <p className="text-[11px] text-white/65 sm:text-xs">Selected Room</p>
                    <p className="mt-1 break-words text-sm font-semibold">{room}</p>
                  </div>

                  <div className="flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-white/65">Check-in</span>
                    <span className="text-right">{formatDate(checkIn)}</span>
                  </div>

                  <div className="flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-white/65">Check-out</span>
                    <span className="text-right">{formatDate(checkOut)}</span>
                  </div>

                  <div className="flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-white/65">Guests</span>
                    <span>{guests}</span>
                  </div>

                  <div className="flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-white/65">Duration</span>
                    <span>{totalNights} nights</span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-white/65 sm:text-sm">Total Payment</span>
                  <span className="font-heading text-xl font-semibold text-[#C6A46A] sm:text-2xl">
                    Rp {formatPrice(totalPrice)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={method === "transfer" && !proofFile}
                  onClick={() =>
                    setStatusMessage(
                      method === "transfer"
                        ? "Payment proof staged locally. Submission will complete once connected to the backend."
                        : "Reservation confirmation staged locally. Backend sync pending.",
                    )
                  }
                  className="mt-6 w-full rounded-xl bg-[#C6A46A] px-4 py-3.5 text-center text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:bg-[#D5B77F] disabled:cursor-not-allowed disabled:opacity-40 sm:mt-8 sm:px-5 sm:py-4"
                >
                  {method === "transfer" ? "SUBMIT PAYMENT PROOF" : "CONFIRM RESERVATION"}
                </button>

                {statusMessage && (
                  <p
                    role="status"
                    className="mt-4 rounded-xl border border-[#C6A46A]/40 bg-white/10 p-3 text-center text-xs leading-5 text-white"
                  >
                    {statusMessage}
                  </p>
                )}

                <p className="mt-4 text-center text-[10px] leading-5 text-white/55">
                  Payment submission will be activated after backend integration.
                </p>
              </div>

              <Link
                href={`/dashboard/guest/booking?room=${encodeURIComponent(room)}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`}
                className="mt-4 block text-center text-xs leading-relaxed text-gray-500 transition hover:text-[#192B35] sm:mt-5"
              >
                ← Back to Booking Confirmation
              </Link>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#F5F0E8]" />}>
      <PaymentContent />
    </Suspense>
  );
}
