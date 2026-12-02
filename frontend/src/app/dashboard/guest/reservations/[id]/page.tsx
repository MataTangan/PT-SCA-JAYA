"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import GuestSidebar from "@/components/guest/Sidebar";
import GuestTopbar from "@/components/guest/Topbar";
import {
  cancelReservation,
  formatRupiah,
  formatServiceCategoryLabel,
  formatServicePricingUnit,
  formatShortDate,
  getReservationByIdOrCode,
  useHotelRefreshSignal,
  type ReservationItem,
} from "@/lib/hotelService";

export default function ReservationDetailPage() {
  const params = useParams();
  const reservationId = String(params.id || "");
  const refreshSignal = useHotelRefreshSignal();

  const [reservation, setReservation] = useState<ReservationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!reservationId) {
      return;
    }
    let cancelled = false;

    getReservationByIdOrCode(reservationId)
      .then((res) => {
        if (!cancelled) {
          setReservation(res);
          setErrorMsg("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load reservation.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reservationId, refreshSignal]);

  async function handleCancelReservation() {
    if (!reservation) return;
    setCancelling(true);
    setErrorMsg("");
    try {
      await cancelReservation(reservation.id, "Cancelled by guest via portal");
      const refreshed = await getReservationByIdOrCode(reservation.id);
      if (refreshed) {
        setReservation(refreshed);
      }
      setConfirmCancelOpen(false);
      setFeedbackMsg("Reservation has been cancelled.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to cancel reservation.");
    } finally {
      setCancelling(false);
    }
  }

  const canCancel =
    reservation && (reservation.status === "pending" || reservation.status === "confirmed");
  const canPay =
    reservation && reservation.status !== "cancelled" && reservation.payment?.status !== "paid";

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <GuestSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <GuestTopbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-5 px-4 pb-8 pt-4 sm:space-y-7 sm:px-6 md:px-8 md:pb-16 md:pt-6">
          {/* PAGE HEADER */}
          <div>
            <Link
              href="/dashboard/guest/reservations"
              className="inline-flex min-h-[44px] items-center text-xs font-semibold tracking-wide text-[#785E33] hover:text-[#192B35]"
            >
              ← BACK TO MY RESERVATIONS
            </Link>

            <div className="mt-2 sm:mt-3">
              <p className="text-[10px] font-semibold tracking-[0.2em] text-[#785E33]">
                RESERVATION DETAILS
              </p>
              <h1 className="mt-2 font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                Reservation Details
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
                Complete information about your room reservation.
              </p>
            </div>
          </div>

          {feedbackMsg && (
            <div
              role="status"
              className="rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-4 py-3 text-xs font-medium text-[#35553A]"
            >
              {feedbackMsg}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {Boolean(reservationId) && loading ? (
            <div className="h-64 animate-pulse rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA]" />
          ) : !reservation ? (
            <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-8 text-center">
              <h2 className="font-heading text-xl font-semibold text-[#192B35]">
                Reservation Not Found
              </h2>
              <p className="mt-2 text-xs text-gray-600 sm:text-sm">
                This reservation could not be loaded or belongs to another account.
              </p>
            </div>
          ) : (
            <>
              {/* RESERVATION STATUS */}
              <div className="flex min-w-0 flex-col items-start justify-between gap-3 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:p-5">
                <div className="min-w-0">
                  <p className="text-[10px] tracking-[0.15em] text-gray-500">RESERVATION CODE</p>
                  <p className="mt-1 break-all text-sm font-semibold text-[#192B35]">
                    {reservation.reservationCode}
                  </p>
                </div>

                <span className="w-fit shrink-0 rounded-full bg-[#FFF3D9] px-4 py-1.5 text-xs font-semibold capitalize text-[#785E33]">
                  {reservation.status.replace("_", " ")}
                </span>
              </div>

              {/* RESERVATION CONTENT */}
              <div className="grid min-w-0 gap-5 sm:gap-6 lg:grid-cols-[1.5fr_1fr]">
                {/* ROOM AND PAYMENT DETAILS */}
                <section className="min-w-0 space-y-5 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:space-y-6 sm:p-6">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                      ROOM INFORMATION
                    </p>
                    <h2 className="mt-2 font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                      {reservation.roomTypeName}
                    </h2>
                    <p className="mt-1 text-xs text-gray-600 sm:text-sm">
                      {reservation.roomCount} {reservation.roomCount === 1 ? "Room" : "Rooms"} ·{" "}
                      {reservation.allocatedRooms.length > 0
                        ? `Assigned Unit(s): ${reservation.allocatedRooms
                            .map((r) => `#${r.roomNumber} (Floor ${r.floor})`)
                            .join(", ")}`
                        : "Room unit will be assigned by Front Desk"}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-5 border-y border-[#E2D8C8] py-5 sm:gap-5 sm:py-6">
                    <div className="min-w-0">
                      <p className="text-[10px] tracking-wide text-gray-500">CHECK IN</p>
                      <p className="mt-1.5 break-words text-xs font-semibold leading-relaxed text-[#192B35] sm:mt-2 sm:text-sm">
                        {formatShortDate(reservation.checkInDate)}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="text-[10px] tracking-wide text-gray-500">CHECK OUT</p>
                      <p className="mt-1.5 break-words text-xs font-semibold leading-relaxed text-[#192B35] sm:mt-2 sm:text-sm">
                        {formatShortDate(reservation.checkOutDate)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] tracking-wide text-gray-500">DURATION</p>
                      <p className="mt-1.5 text-xs font-semibold text-[#192B35] sm:mt-2 sm:text-sm">
                        {reservation.nights} {reservation.nights === 1 ? "Night" : "Nights"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] tracking-wide text-gray-500">GUESTS</p>
                      <p className="mt-1.5 text-xs font-semibold text-[#192B35] sm:mt-2 sm:text-sm">
                        {reservation.adults} Adults
                        {reservation.children > 0 ? `, ${reservation.children} Children` : ""}
                      </p>
                    </div>
                  </div>

                  {reservation.specialRequests && (
                    <div className="border-b border-[#E2D8C8] pb-5">
                      <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                        SPECIAL REQUESTS
                      </p>
                      <p className="mt-2 text-xs leading-6 text-gray-700 sm:text-sm">
                        {reservation.specialRequests}
                      </p>
                    </div>
                  )}

                  {reservation.additionalServices.length > 0 && (
                    <div className="border-b border-[#E2D8C8] pb-5">
                      <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                        PAID ADDITIONAL SERVICES
                      </p>
                      <div className="mt-3 space-y-2.5">
                        {reservation.additionalServices.map((svc) => (
                          <div
                            key={svc.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2D8C8] bg-[#FAF7F1] px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#192B35]">
                                {svc.serviceName}
                              </span>
                              <span className="ml-2 rounded-full bg-[#EFE9DE] px-2 py-0.5 text-[10px] font-medium text-[#785E33]">
                                {formatServiceCategoryLabel(svc.serviceCategory)}
                              </span>
                              <p className="mt-0.5 text-[11px] text-gray-600">
                                {formatRupiah(svc.unitPrice)}{" "}
                                {formatServicePricingUnit(svc.pricingUnit)} × {svc.quantity}
                              </p>
                            </div>
                            <span className="font-semibold text-[#192B35]">
                              {formatRupiah(svc.subtotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PAYMENT INFORMATION */}
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                      PAYMENT INFORMATION
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="text-xs text-gray-600 sm:text-sm">Payment Method</span>
                      <span className="text-right text-xs font-medium capitalize text-[#192B35] sm:text-sm">
                        {reservation.payment?.method
                          ? reservation.payment.method.replace("_", " ")
                          : "Not selected yet"}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="text-xs text-gray-600 sm:text-sm">Payment Status</span>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                          reservation.payment?.status === "paid"
                            ? "bg-[#E2E9E0] text-[#35553A]"
                            : "bg-[#FCE9E7] text-[#9F3D31]"
                        }`}
                      >
                        {reservation.payment?.status ?? "unpaid"}
                      </span>
                    </div>

                    {reservation.payment?.notes && (
                      <p className="mt-3 rounded-lg bg-[#F7F3EC] px-3 py-2 text-xs text-gray-700">
                        Note: {reservation.payment.notes}
                      </p>
                    )}
                  </div>
                </section>

                {/* PRICE SUMMARY */}
                <section className="h-fit min-w-0 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                  <p className="text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                    PRICE SUMMARY
                  </p>

                  <div className="mt-5 flex justify-between gap-3 text-xs sm:mt-6 sm:text-sm">
                    <span className="text-gray-600">Room Rate / Night</span>
                    <span className="text-right font-medium text-[#192B35]">
                      {formatRupiah(reservation.ratePerNight)}
                    </span>
                  </div>

                  <div className="mt-4 flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-gray-600">Duration × Rooms</span>
                    <span className="font-medium text-[#192B35]">
                      {reservation.nights} {reservation.nights === 1 ? "Night" : "Nights"} ×{" "}
                      {reservation.roomCount}
                    </span>
                  </div>

                  <div className="mt-4 flex justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-gray-600">Room Subtotal</span>
                    <span className="font-medium text-[#192B35]">
                      {formatRupiah(
                        reservation.ratePerNight * reservation.nights * reservation.roomCount,
                      )}
                    </span>
                  </div>

                  {reservation.servicesTotal > 0 && (
                    <div className="mt-4 flex justify-between gap-3 text-xs sm:text-sm">
                      <span className="text-gray-600">Additional Services</span>
                      <span className="font-medium text-[#192B35]">
                        {formatRupiah(reservation.servicesTotal)}
                      </span>
                    </div>
                  )}

                  <div className="mt-5 border-t border-[#E2D8C8] pt-4 sm:mt-6 sm:pt-5">
                    <p className="text-[10px] tracking-[0.15em] text-gray-500">TOTAL PAYMENT</p>
                    <p className="mt-2 break-words font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                      {formatRupiah(reservation.totalAmount)}
                    </p>
                  </div>

                  {canPay && (
                    <Link
                      href={`/dashboard/guest/payment?reservationId=${encodeURIComponent(reservation.id)}`}
                      className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#C6A46A] px-3 py-3.5 text-center text-xs font-semibold tracking-[0.12em] text-[#192B35] transition hover:bg-[#D5B77F] sm:mt-6 sm:px-5"
                    >
                      CONTINUE PAYMENT
                    </Link>
                  )}

                  {canCancel && (
                    <div className="mt-3">
                      {!confirmCancelOpen ? (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelOpen(true)}
                          className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#E2B5AF] bg-[#FDF4F3] px-4 text-xs font-semibold text-[#9F3D31] transition hover:bg-[#F9E3E0]"
                        >
                          Cancel Reservation
                        </button>
                      ) : (
                        <div className="rounded-xl border border-[#E2B5AF] bg-[#FDF4F3] p-3 text-xs">
                          <p className="font-semibold text-[#9F3D31]">
                            Confirm cancelling {reservation.reservationCode}?
                          </p>
                          <div className="mt-2.5 flex gap-2">
                            <button
                              type="button"
                              disabled={cancelling}
                              onClick={handleCancelReservation}
                              className="min-h-[40px] flex-1 rounded-lg bg-[#9F3D31] px-3 font-semibold text-white"
                            >
                              {cancelling ? "Cancelling..." : "Yes, Cancel"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelOpen(false)}
                              className="min-h-[40px] flex-1 rounded-lg border border-[#E2D8C8] bg-white px-3 font-medium text-[#192B35]"
                            >
                              Keep Stay
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
