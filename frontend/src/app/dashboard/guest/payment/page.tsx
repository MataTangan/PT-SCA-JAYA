"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import GuestSidebar from "@/components/guest/Sidebar";
import GuestTopbar from "@/components/guest/Topbar";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  formatRupiah,
  formatShortDate,
  getReservationByIdOrCode,
  listReservations,
  submitOwnPayment,
  useHotelRefreshSignal,
  validatePaymentProofFile,
  type PaymentMethod,
  type ReservationItem,
} from "@/lib/hotelService";

const PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: "bank_transfer", label: "Bank Transfer (BCA 8820-1190-24 · PT SCA JAYA Hotel)" },
  { value: "ewallet", label: "E-Wallet / QRIS" },
  { value: "credit_card", label: "Credit Card" },
  { value: "cash", label: "Pay at Hotel (Cash)" },
];

function PaymentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const refreshSignal = useHotelRefreshSignal();

  const reservationIdParam = searchParams.get("reservationId") || "";
  const methodParam = searchParams.get("method") as PaymentMethod | null;

  const [unpaidList, setUnpaidList] = useState<ReservationItem[]>([]);
  const [selectedReservationId, setSelectedReservationId] = useState(reservationIdParam);
  const [reservation, setReservation] = useState<ReservationItem | null>(null);
  const [method, setMethod] = useState<PaymentMethod>(methodParam ?? "bank_transfer");
  const [referenceNotes, setReferenceNotes] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        await Promise.resolve();
        if (cancelled) return;
        setErrorMsg("");
        if (selectedReservationId) {
          const found = await getReservationByIdOrCode(selectedReservationId);
          if (!cancelled) {
            setReservation(found);
            if (found?.payment?.method) {
              setMethod(found.payment.method);
            }
          }
          return;
        }

        const mine = await listReservations({ onlyMine: true });
        if (cancelled) return;
        const unpaid = mine.filter((r) => r.status !== "cancelled" && r.payment?.status !== "paid");
        setUnpaidList(unpaid);
        if (unpaid.length > 0) {
          setSelectedReservationId(unpaid[0].id);
          setReservation(unpaid[0]);
          if (unpaid[0].payment?.method) {
            setMethod(unpaid[0].payment.method);
          }
        } else {
          setReservation(null);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load reservation payment.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedReservationId, refreshSignal]);

  useEffect(() => {
    if (!proofPreviewUrl) return;
    return () => {
      URL.revokeObjectURL(proofPreviewUrl);
    };
  }, [proofPreviewUrl]);

  const existingProofPath = reservation?.payment?.proofPath ?? null;
  const hasRequiredProof = Boolean(proofFile || existingProofPath);

  async function handleSubmitPayment() {
    if (!reservation) return;
    setErrorMsg("");
    setStatusMessage("");

    if (!proofFile && !existingProofPath) {
      setErrorMsg("Payment proof upload (PNG, JPG, or PDF) is required before submitting.");
      return;
    }

    setSubmitting(true);

    try {
      if (proofFile) {
        validatePaymentProofFile(proofFile);
      }

      const combinedNotes = [proofFile ? `Receipt: ${proofFile.name}` : "", referenceNotes.trim()]
        .filter(Boolean)
        .join(" | ");

      await submitOwnPayment({
        reservationId: reservation.id,
        method,
        notes: combinedNotes || `Submitted via ${method.replace("_", " ")}`,
        proofFile,
      });

      setStatusMessage(
        "Payment details and proof submitted. Our front desk team will verify and confirm your reservation shortly.",
      );
      window.setTimeout(() => {
        router.push(`/dashboard/guest/reservations/${encodeURIComponent(reservation.id)}`);
      }, 900);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to submit payment details.");
    } finally {
      setSubmitting(false);
    }
  }

  const roomSubtotal = reservation
    ? reservation.ratePerNight * reservation.nights * reservation.roomCount
    : 0;
  const servicesSubtotal = reservation?.servicesTotal ?? 0;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <GuestSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <GuestTopbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-6 px-4 pb-8 pt-4 sm:space-y-8 sm:px-6 md:space-y-7 md:px-8 md:pb-16 md:pt-6">
          {/* PAGE HEADER */}
          <div>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-[#785E33]">
              RESERVATION PROCESS
            </p>
            <h1 className="mt-2 font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
              Payment Submission
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
              Select your payment method and upload your required payment proof so front desk staff
              can verify your stay.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 sm:text-sm"
            >
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="h-64 animate-pulse rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA]" />
          ) : !reservation ? (
            <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-8 text-center">
              <h2 className="font-heading text-xl font-semibold text-[#192B35]">
                No Pending Payments Found
              </h2>
              <p className="mt-2 text-xs text-gray-600 sm:text-sm">
                Create a reservation first or check your existing bookings.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link
                  href="/dashboard/guest/booking"
                  className="inline-flex min-h-[44px] items-center rounded-xl bg-[#C6A46A] px-5 text-xs font-semibold text-[#192B35]"
                >
                  Book a Room
                </Link>
                <Link
                  href="/dashboard/guest/reservations"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E2D8C8] px-5 text-xs font-semibold text-[#192B35]"
                >
                  My Reservations
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid min-w-0 gap-5 sm:gap-7 lg:grid-cols-[1.4fr_0.8fr]">
              <section className="min-w-0 space-y-5 sm:space-y-6">
                {!reservationIdParam && unpaidList.length > 1 && (
                  <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-5">
                    <p className="mb-2 text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                      SELECT RESERVATION
                    </p>
                    <SelectDropdown
                      value={selectedReservationId}
                      onChange={(nextId) => {
                        setSelectedReservationId(nextId);
                        setProofFile(null);
                        setProofPreviewUrl(null);
                        setErrorMsg("");
                        setStatusMessage("");
                      }}
                      options={unpaidList.map((item) => ({
                        value: item.id,
                        label: `${item.reservationCode} - ${item.roomTypeName} (${formatRupiah(item.totalAmount)})`,
                      }))}
                      ariaLabel="Select unpaid reservation"
                    />
                  </div>
                )}

                <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                  <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                    Payment Method &amp; Proof
                  </h2>

                  <div className="mt-4">
                    <SelectDropdown
                      value={method}
                      onChange={(val) => setMethod(val as PaymentMethod)}
                      options={PAYMENT_METHOD_OPTIONS}
                      ariaLabel="Select payment method"
                    />
                  </div>

                  {method === "bank_transfer" ? (
                    <div className="mt-5 rounded-xl border border-[#E2D8C8] bg-[#F5F0E8] p-4 sm:p-5">
                      <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                        HOTEL BANK ACCOUNT
                      </p>
                      <p className="mt-2 font-heading text-xl font-semibold text-[#192B35]">
                        BCA · 8820-1190-24
                      </p>
                      <p className="mt-1 text-xs text-[#192B35] sm:text-sm">
                        Account Name: <strong>PT SCA JAYA Hotel</strong>
                      </p>
                    </div>
                  ) : method === "ewallet" ? (
                    <div className="mt-5 rounded-xl border border-[#E2D8C8] bg-[#F5F0E8] p-4 sm:p-5">
                      <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                        E-WALLET / QRIS MERCHANT
                      </p>
                      <p className="mt-2 text-xs leading-6 text-[#192B35] sm:text-sm">
                        Merchant: <strong>SCA JAYA HOTEL (QRIS ID 936008820119024)</strong>. Upload
                        your e-wallet confirmation screenshot below.
                      </p>
                    </div>
                  ) : method === "cash" ? (
                    <div className="mt-5 rounded-xl border border-[#E2D8C8] bg-[#F5F0E8] p-4 sm:p-5">
                      <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                        PAY AT HOTEL
                      </p>
                      <p className="mt-2 text-xs leading-6 text-[#192B35] sm:text-sm">
                        Settle the full balance at our 24-hour front desk upon arrival. Please upload
                        your booking deposit slip or valid ID proof below.
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="payment-notes"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.15em] text-[#785E33]"
                      >
                        TRANSFER REFERENCE / NOTES
                      </label>
                      <input
                        id="payment-notes"
                        type="text"
                        value={referenceNotes}
                        onChange={(e) => setReferenceNotes(e.target.value)}
                        placeholder="e.g. BCA Transfer Ref #94821 or arrival time note"
                        className="h-11 w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                      />
                    </div>

                    <div>
                      <p className="mb-1.5 text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                        PAYMENT PROOF UPLOAD <span className="text-[#9F3D31]">* (REQUIRED)</span>
                      </p>
                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#E2D8C8] bg-[#F5F0E8] px-4 py-6 text-center transition hover:border-[#C6A46A]">
                        <span className="text-2xl text-[#785E33]">↑</span>
                        <span className="mt-2 text-xs font-semibold text-[#192B35]">
                          {proofFile
                            ? proofFile.name
                            : existingProofPath
                              ? "Upload a new receipt file to replace current proof (optional)"
                              : "Choose required receipt file (PNG, JPG, PDF · max 2 MB)"}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,application/pdf"
                          required={!existingProofPath}
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0] || null;
                            setStatusMessage("");
                            setErrorMsg("");
                            if (!file) {
                              setProofFile(null);
                              setProofPreviewUrl(null);
                              return;
                            }
                            try {
                              validatePaymentProofFile(file);
                              setProofFile(file);
                              if (file.type === "image/png" || file.type === "image/jpeg") {
                                setProofPreviewUrl(URL.createObjectURL(file));
                              } else {
                                setProofPreviewUrl(null);
                              }
                            } catch (err) {
                              setProofFile(null);
                              setProofPreviewUrl(null);
                              event.target.value = "";
                              setErrorMsg(
                                err instanceof Error
                                  ? err.message
                                  : "Invalid receipt file selected.",
                              );
                            }
                          }}
                        />
                      </label>

                      {!proofFile && existingProofPath && (
                        <div className="mt-3 rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-3.5 py-2.5 text-xs text-[#35553A]">
                          Existing proof on file:{" "}
                          <strong className="break-all">
                            {existingProofPath.split("/").pop()}
                          </strong>
                        </div>
                      )}

                      {proofFile && !proofPreviewUrl && (
                        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#E2D8C8] bg-[#FAF7F1] p-3 text-xs">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#192B35]">{proofFile.name}</p>
                            <p className="text-[#35553A]">
                              PDF receipt ready to upload ({Math.ceil(proofFile.size / 1024)} KB)
                            </p>
                          </div>
                        </div>
                      )}

                      {proofPreviewUrl && (
                        <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#E2D8C8] bg-[#FAF7F1] p-3">
                          <Image
                            src={proofPreviewUrl}
                            alt="Uploaded receipt preview"
                            width={56}
                            height={56}
                            unoptimized
                            className="h-14 w-14 rounded-lg border border-[#E2D8C8] object-cover"
                          />
                          <div className="min-w-0 text-xs">
                            <p className="truncate font-semibold text-[#192B35]">
                              {proofFile?.name}
                            </p>
                            <p className="text-[#35553A]">Receipt preview ready for front desk</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* PAYMENT SUMMARY */}
              <aside className="min-w-0">
                <div className="rounded-[18px] bg-[#192B35] p-5 text-white shadow-md sm:p-6">
                  <p className="text-[10px] font-medium tracking-[0.2em] text-[#E5CC9F]">
                    PAYMENT SUMMARY
                  </p>
                  <h2 className="mt-3 font-heading text-xl font-semibold sm:text-2xl">
                    {reservation.reservationCode}
                  </h2>

                  <div className="mt-5 space-y-3 border-b border-white/15 pb-5 text-xs sm:text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-white/75">Room Category</span>
                      <span className="font-medium">{reservation.roomTypeName}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-white/75">Check-in</span>
                      <span>{formatShortDate(reservation.checkInDate)}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-white/75">Check-out</span>
                      <span>{formatShortDate(reservation.checkOutDate)}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-white/75">Duration × Rooms</span>
                      <span>
                        {reservation.nights} {reservation.nights === 1 ? "night" : "nights"} ×{" "}
                        {reservation.roomCount}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-white/10 pt-3">
                      <span className="text-white/80">Room Subtotal</span>
                      <span className="font-medium">{formatRupiah(roomSubtotal)}</span>
                    </div>

                    {reservation.additionalServices.length > 0 && (
                      <div className="space-y-1.5 border-t border-white/10 pt-3">
                        <p className="text-[10px] font-medium tracking-[0.14em] text-[#E5CC9F]">
                          ADDITIONAL SERVICES
                        </p>
                        {reservation.additionalServices.map((svc) => (
                          <div key={svc.id} className="flex justify-between gap-3 text-xs">
                            <span className="text-white/75">
                              {svc.serviceName} (×{svc.quantity})
                            </span>
                            <span className="shrink-0">{formatRupiah(svc.subtotal)}</span>
                          </div>
                        ))}
                        <div className="flex justify-between gap-3 pt-1">
                          <span className="text-white/80">Services Subtotal</span>
                          <span className="font-medium">{formatRupiah(servicesSubtotal)}</span>
                        </div>
                      </div>
                    )}

                    <div className="flex justify-between gap-3 border-t border-white/10 pt-3">
                      <span className="text-white/75">Current Payment Status</span>
                      <span className="font-semibold capitalize text-[#E5CC9F]">
                        {reservation.payment?.status ?? "unpaid"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-white/75 sm:text-sm">Total Payment</span>
                    <span className="font-heading text-xl font-semibold text-[#E5CC9F] sm:text-2xl">
                      {formatRupiah(reservation.totalAmount)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={
                      submitting ||
                      reservation.payment?.status === "paid" ||
                      !hasRequiredProof
                    }
                    onClick={handleSubmitPayment}
                    className="mt-6 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#C6A46A] px-4 py-3.5 text-center text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:bg-[#D5B77F] disabled:cursor-not-allowed disabled:opacity-50 sm:mt-8"
                  >
                    {reservation.payment?.status === "paid"
                      ? "ALREADY VERIFIED AS PAID"
                      : submitting
                        ? "SUBMITTING..."
                        : !hasRequiredProof
                          ? "UPLOAD RECEIPT TO SUBMIT"
                          : "SUBMIT PAYMENT & PROOF"}
                  </button>

                  {statusMessage && (
                    <p
                      role="status"
                      className="mt-4 rounded-xl border border-[#C6A46A]/40 bg-white/10 p-3 text-center text-xs leading-5 text-white"
                    >
                      {statusMessage}
                    </p>
                  )}
                </div>

                <Link
                  href={`/dashboard/guest/reservations/${encodeURIComponent(reservation.id)}`}
                  className="mt-4 block text-center text-xs text-gray-600 transition hover:text-[#192B35] sm:mt-5"
                >
                  ← Back to Reservation Details
                </Link>
              </aside>
            </div>
          )}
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
