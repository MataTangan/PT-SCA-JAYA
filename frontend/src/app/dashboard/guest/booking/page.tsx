"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import GuestSidebar from "@/components/guest/Sidebar";
import GuestTopbar from "@/components/guest/Topbar";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  addDaysIso,
  createReservation,
  diffNights,
  formatRupiah,
  formatShortDate,
  getRoomTypeAvailability,
  listRoomTypes,
  todayIso,
  useHotelRefreshSignal,
  type RoomTypeAvailabilityItem,
  type RoomTypeItem,
} from "@/lib/hotelService";

function BookingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialRoomTypeId = searchParams.get("roomTypeId") || "";
  const initialRoomName = searchParams.get("room") || "";
  const initialCheckIn = searchParams.get("checkIn") || todayIso();
  const initialCheckOut = searchParams.get("checkOut") || addDaysIso(todayIso(), 2);
  const initialGuests = Number(searchParams.get("guests") || 1);

  const [roomTypes, setRoomTypes] = useState<RoomTypeItem[]>([]);
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState(initialRoomTypeId);
  const [checkInDate, setCheckInDate] = useState(initialCheckIn);
  const [checkOutDate, setCheckOutDate] = useState(initialCheckOut);
  const [adults, setAdults] = useState(Math.max(1, initialGuests));
  const [children, setChildren] = useState(0);
  const [roomCount, setRoomCount] = useState(1);
  const [specialRequests, setSpecialRequests] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"bank_transfer" | "cash">("bank_transfer");

  const refreshSignal = useHotelRefreshSignal();
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, number> | null>(null);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    listRoomTypes(true)
      .then((types) => {
        if (cancelled) return;
        setRoomTypes(types);
        if (types.length > 0) {
          const byId = initialRoomTypeId
            ? types.find((t) => t.id === initialRoomTypeId)
            : undefined;
          const byName = initialRoomName
            ? types.find((t) => t.name.toLowerCase() === initialRoomName.toLowerCase())
            : undefined;
          setSelectedRoomTypeId(byId?.id ?? byName?.id ?? types[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load room types.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRooms(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialRoomName, initialRoomTypeId]);

  const selectedRoomType = useMemo(
    () => roomTypes.find((rt) => rt.id === selectedRoomTypeId) ?? roomTypes[0] ?? null,
    [roomTypes, selectedRoomTypeId],
  );

  const nights = diffNights(checkInDate, checkOutDate);
  const ratePerNight = selectedRoomType?.ratePerNight ?? 0;
  const totalAmount = ratePerNight * nights * roomCount;
  const availableRoomsCount =
    selectedRoomType && availabilityMap ? (availabilityMap[selectedRoomType.id] ?? 0) : null;
  const insufficientRooms =
    availableRoomsCount !== null && availableRoomsCount < roomCount;

  useEffect(() => {
    if (nights <= 0) {
      return;
    }

    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setCheckingAvail(true);
        return getRoomTypeAvailability({
          checkInDate,
          checkOutDate,
          guests: 1,
        });
      })
      .then((list: RoomTypeAvailabilityItem[]) => {
        if (cancelled) return;
        const map: Record<string, number> = {};
        for (const item of list) {
          map[item.id] = item.availableRooms;
        }
        setAvailabilityMap(map);
      })
      .catch(() => {
        if (!cancelled) setAvailabilityMap(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingAvail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [checkInDate, checkOutDate, nights, refreshSignal]);

  const roomTypeOptions = useMemo(
    () =>
      roomTypes.map((rt) => ({
        value: rt.id,
        label: `${rt.name} (${formatRupiah(rt.ratePerNight)}/night)`,
        hint:
          availabilityMap && typeof availabilityMap[rt.id] === "number"
            ? `${availabilityMap[rt.id]} avail · Max ${rt.capacity}`
            : `Max ${rt.capacity} guests`,
      })),
    [roomTypes, availabilityMap],
  );

  async function handleConfirmBooking() {
    setErrorMsg("");
    if (!selectedRoomType) {
      setErrorMsg("Please choose a room type.");
      return;
    }
    if (nights <= 0) {
      setErrorMsg("Check-out date must be after check-in date.");
      return;
    }
    if (availableRoomsCount !== null && availableRoomsCount < roomCount) {
      setErrorMsg(
        availableRoomsCount === 0
          ? `${selectedRoomType.name} is sold out for ${formatShortDate(checkInDate)} → ${formatShortDate(checkOutDate)}.`
          : `Only ${availableRoomsCount} ${selectedRoomType.name} unit(s) available for the selected dates.`,
      );
      return;
    }
    if (adults + children > selectedRoomType.capacity * roomCount) {
      setErrorMsg(
        `Total guests (${adults + children}) exceeds max capacity (${selectedRoomType.capacity * roomCount}). Increase room count or choose a larger suite.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createReservation({
        roomTypeId: selectedRoomType.id,
        checkInDate,
        checkOutDate,
        adults,
        children,
        roomCount,
        specialRequests,
      });

      router.push(
        `/dashboard/guest/payment?reservationId=${encodeURIComponent(created.id)}&method=${paymentMethod}`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not create reservation.");
    } finally {
      setSubmitting(false);
    }
  }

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
              Book Your Stay
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
              Select your room type, stay dates, and preferred payment method.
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

          <div className="grid min-w-0 gap-5 sm:gap-7 lg:grid-cols-[1.4fr_0.8fr]">
            {/* BOOKING DETAILS */}
            <section className="min-w-0 space-y-5 sm:space-y-6">
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Your Stay Details
                </h2>

                <div className="mt-5 space-y-4">
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                      ROOM TYPE
                    </p>
                    <SelectDropdown
                      value={selectedRoomTypeId}
                      onChange={setSelectedRoomTypeId}
                      options={roomTypeOptions}
                      disabled={loadingRooms || roomTypes.length === 0}
                      placeholder={loadingRooms ? "Loading room types..." : "Choose a room type"}
                      ariaLabel="Select room type"
                    />
                    {selectedRoomType && nights > 0 && (
                      <p
                        className={`mt-2 text-xs font-medium ${
                          checkingAvail
                            ? "text-gray-500"
                            : insufficientRooms
                              ? "text-[#9F3D31]"
                              : "text-[#35553A]"
                        }`}
                      >
                        {checkingAvail
                          ? "Checking live room availability..."
                          : availableRoomsCount === null
                            ? ""
                            : availableRoomsCount === 0
                              ? "Sold out for selected dates. Choose different dates or another room type."
                              : insufficientRooms
                                ? `Only ${availableRoomsCount} room(s) available for these dates (you requested ${roomCount}).`
                                : `${availableRoomsCount} room(s) available for your selected dates.`}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="booking-checkin"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.15em] text-[#785E33]"
                      >
                        CHECK IN
                      </label>
                      <input
                        id="booking-checkin"
                        type="date"
                        min={todayIso()}
                        value={checkInDate}
                        onChange={(e) => {
                          setCheckInDate(e.target.value);
                          if (e.target.value >= checkOutDate) {
                            setCheckOutDate(addDaysIso(e.target.value, 1));
                          }
                        }}
                        className="h-11 w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="booking-checkout"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.15em] text-[#785E33]"
                      >
                        CHECK OUT
                      </label>
                      <input
                        id="booking-checkout"
                        type="date"
                        min={addDaysIso(checkInDate, 1)}
                        value={checkOutDate}
                        onChange={(e) => setCheckOutDate(e.target.value)}
                        className="h-11 w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="booking-adults"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.15em] text-[#785E33]"
                      >
                        ADULTS
                      </label>
                      <input
                        id="booking-adults"
                        type="number"
                        min={1}
                        max={10}
                        value={adults}
                        onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))}
                        className="h-11 w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="booking-children"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.15em] text-[#785E33]"
                      >
                        CHILDREN
                      </label>
                      <input
                        id="booking-children"
                        type="number"
                        min={0}
                        max={10}
                        value={children}
                        onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))}
                        className="h-11 w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="booking-rooms"
                        className="mb-1.5 block text-[10px] font-semibold tracking-[0.15em] text-[#785E33]"
                      >
                        ROOMS
                      </label>
                      <input
                        id="booking-rooms"
                        type="number"
                        min={1}
                        max={5}
                        value={roomCount}
                        onChange={(e) => setRoomCount(Math.max(1, Number(e.target.value) || 1))}
                        className="h-11 w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="booking-requests"
                      className="mb-1.5 block text-[10px] font-semibold tracking-[0.15em] text-[#785E33]"
                    >
                      SPECIAL REQUESTS (OPTIONAL)
                    </label>
                    <textarea
                      id="booking-requests"
                      rows={3}
                      value={specialRequests}
                      onChange={(e) => setSpecialRequests(e.target.value)}
                      placeholder="High floor, extra pillows, late arrival notes..."
                      className="w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] p-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                    />
                  </div>
                </div>
              </div>

              {/* PAYMENT METHOD */}
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Preferred Payment Method
                </h2>

                <div className="mt-5 space-y-3">
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E2D8C8] bg-white p-3.5 transition hover:border-[#C6A46A] sm:gap-4 sm:p-4">
                    <input
                      type="radio"
                      name="payment"
                      value="bank_transfer"
                      checked={paymentMethod === "bank_transfer"}
                      onChange={() => setPaymentMethod("bank_transfer")}
                      className="mt-1 shrink-0 accent-[#192B35]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#192B35] sm:text-sm">
                        Bank Transfer
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-gray-600 sm:text-xs">
                        Transfer to the hotel bank account and submit your transfer reference.
                      </p>
                    </div>
                  </label>

                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E2D8C8] bg-white p-3.5 transition hover:border-[#C6A46A] sm:gap-4 sm:p-4">
                    <input
                      type="radio"
                      name="payment"
                      value="cash"
                      checked={paymentMethod === "cash"}
                      onChange={() => setPaymentMethod("cash")}
                      className="mt-1 shrink-0 accent-[#192B35]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#192B35] sm:text-sm">
                        Pay at Hotel
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-gray-600 sm:text-xs">
                        Settle payment directly at the reception desk upon check-in.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            </section>

            {/* PRICE SUMMARY */}
            <aside className="min-w-0">
              <div className="rounded-[18px] bg-[#192B35] p-5 text-white shadow-md sm:p-6">
                <p className="text-[10px] font-medium tracking-[0.2em] text-[#E5CC9F]">
                  PRICE SUMMARY
                </p>

                <h2 className="mt-3 font-heading text-xl font-semibold sm:text-2xl">
                  {selectedRoomType?.name ?? "Select Room"}
                </h2>

                <div className="mt-5 space-y-3 border-b border-white/15 pb-5 text-xs sm:text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-white/75">Check-in</span>
                    <span className="font-medium">{formatShortDate(checkInDate)}</span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-white/75">Check-out</span>
                    <span className="font-medium">{formatShortDate(checkOutDate)}</span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-white/75">Rate / Night</span>
                    <span className="font-medium">{formatRupiah(ratePerNight)}</span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-white/75">Duration × Rooms</span>
                    <span className="font-medium">
                      {nights} nights × {roomCount}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-white/75">Guests</span>
                    <span className="font-medium">
                      {adults} adults{children > 0 ? `, ${children} children` : ""}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-white/80 sm:text-sm">Total Amount</span>
                  <span className="font-heading text-xl font-semibold text-[#E5CC9F] sm:text-2xl">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={
                    submitting ||
                    loadingRooms ||
                    checkingAvail ||
                    !selectedRoomType ||
                    nights <= 0 ||
                    insufficientRooms
                  }
                  onClick={handleConfirmBooking}
                  className="mt-6 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#C6A46A] px-4 py-3.5 text-center text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:bg-[#D5B77F] disabled:cursor-not-allowed disabled:opacity-50 sm:mt-8 sm:px-5 sm:py-4"
                >
                  {submitting
                    ? "CREATING RESERVATION..."
                    : insufficientRooms
                      ? "NOT ENOUGH ROOMS AVAILABLE"
                      : "CREATE RESERVATION & PROCEED"}
                </button>
              </div>

              <Link
                href="/dashboard/guest"
                className="mt-4 block text-center text-xs text-gray-600 transition hover:text-[#192B35] sm:mt-5"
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
