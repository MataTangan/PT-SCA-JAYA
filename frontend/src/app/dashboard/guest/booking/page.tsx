"use client";

import Image from "next/image";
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
  formatServiceCategoryLabel,
  formatServicePricingUnit,
  formatShortDate,
  getRoomTypeAvailability,
  listAdditionalServices,
  listRoomTypes,
  todayIso,
  useHotelRefreshSignal,
  type AdditionalServiceItem,
  type PaymentMethod,
  type RoomTypeAvailabilityItem,
  type RoomTypeItem,
} from "@/lib/hotelService";

const PAYMENT_OPTIONS: { value: PaymentMethod; title: string; subtitle: string }[] = [
  {
    value: "bank_transfer",
    title: "Bank Transfer",
    subtitle: "Transfer to PT SCA JAYA Hotel BCA account and upload your transfer receipt.",
  },
  {
    value: "ewallet",
    title: "E-Wallet / QRIS",
    subtitle: "Pay via QRIS or e-wallet and upload your transaction screenshot.",
  },
  {
    value: "credit_card",
    title: "Credit Card",
    subtitle: "Submit card payment authorization and attach your payment receipt.",
  },
  {
    value: "cash",
    title: "Pay at Hotel (Cash)",
    subtitle: "Attach booking deposit or ID confirmation receipt and settle balance at front desk.",
  },
];

function BookingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const todayStr = todayIso();
  const rawCheckIn = searchParams.get("checkIn") || "";
  const rawCheckOut = searchParams.get("checkOut") || "";
  const safeInitialCheckIn =
    /^\d{4}-\d{2}-\d{2}$/.test(rawCheckIn) && rawCheckIn >= todayStr ? rawCheckIn : todayStr;
  const safeInitialCheckOut =
    /^\d{4}-\d{2}-\d{2}$/.test(rawCheckOut) && rawCheckOut > safeInitialCheckIn
      ? rawCheckOut
      : addDaysIso(safeInitialCheckIn, 2);

  const initialRoomTypeId = searchParams.get("roomTypeId") || "";
  const initialRoomName = searchParams.get("room") || "";
  const initialGuests = Number(searchParams.get("guests") || 1);

  const [roomTypes, setRoomTypes] = useState<RoomTypeItem[]>([]);
  const [additionalServices, setAdditionalServices] = useState<AdditionalServiceItem[]>([]);
  const [selectedServiceQty, setSelectedServiceQty] = useState<Record<string, number>>({});

  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState(initialRoomTypeId);
  const [checkInDate, setCheckInDate] = useState(safeInitialCheckIn);
  const [checkOutDate, setCheckOutDate] = useState(safeInitialCheckOut);
  const [adults, setAdults] = useState(Math.max(1, Number.isFinite(initialGuests) ? initialGuests : 1));
  const [children, setChildren] = useState(0);
  const [roomCount, setRoomCount] = useState(1);
  const [specialRequests, setSpecialRequests] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("bank_transfer");

  const refreshSignal = useHotelRefreshSignal();
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, number> | null>(null);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([listRoomTypes(true), listAdditionalServices(true)])
      .then(([types, services]) => {
        if (cancelled) return;
        setRoomTypes(types);
        setAdditionalServices(services);
        if (types.length > 0) {
          setSelectedRoomTypeId((current) => {
            if (current && types.some((t) => t.id === current)) return current;
            const byId = initialRoomTypeId
              ? types.find((t) => t.id === initialRoomTypeId)
              : undefined;
            const byName = initialRoomName
              ? types.find((t) => t.name.toLowerCase() === initialRoomName.toLowerCase())
              : undefined;
            return byId?.id ?? byName?.id ?? types[0].id;
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Failed to load room categories and services.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRooms(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialRoomName, initialRoomTypeId, refreshSignal]);

  const selectedRoomType = useMemo(
    () => roomTypes.find((rt) => rt.id === selectedRoomTypeId) ?? roomTypes[0] ?? null,
    [roomTypes, selectedRoomTypeId],
  );

  const nights = diffNights(checkInDate, checkOutDate);
  const ratePerNight = selectedRoomType?.ratePerNight ?? 0;
  const roomSubtotal = ratePerNight * nights * roomCount;

  const selectedServiceItems = useMemo(() => {
    const stayNights = Math.max(1, nights);
    return additionalServices
      .filter((svc) => (selectedServiceQty[svc.id] ?? 0) > 0)
      .map((svc) => {
        const qty = selectedServiceQty[svc.id] ?? 0;
        const billedQty = svc.pricingUnit === "per_night" ? qty * stayNights : qty;
        return {
          service: svc,
          requestedQty: qty,
          billedQty,
          subtotal: svc.price * billedQty,
        };
      });
  }, [additionalServices, selectedServiceQty, nights]);

  const servicesSubtotal = useMemo(
    () => selectedServiceItems.reduce((sum, item) => sum + item.subtotal, 0),
    [selectedServiceItems],
  );

  const totalAmount = roomSubtotal + servicesSubtotal;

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

  function toggleService(serviceId: string) {
    setSelectedServiceQty((prev) => {
      const current = prev[serviceId] ?? 0;
      if (current > 0) {
        const next = { ...prev };
        delete next[serviceId];
        return next;
      }
      return { ...prev, [serviceId]: 1 };
    });
  }

  function adjustServiceQty(serviceId: string, delta: number) {
    setSelectedServiceQty((prev) => {
      const current = prev[serviceId] ?? 0;
      const nextVal = Math.min(20, Math.max(0, current + delta));
      if (nextVal === 0) {
        const next = { ...prev };
        delete next[serviceId];
        return next;
      }
      return { ...prev, [serviceId]: nextVal };
    });
  }

  async function handleConfirmBooking() {
    setErrorMsg("");
    if (!selectedRoomType) {
      setErrorMsg("Please choose a room category.");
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
        selectedServices: selectedServiceItems.map((item) => ({
          serviceId: item.service.id,
          quantity: item.requestedQty,
        })),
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
              Select your room category, optional paid add-on services, stay dates, and preferred
              payment method.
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
              {/* SECTION 1: ROOM CATEGORY + PHOTO */}
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-[#785E33]">
                      STEP 1 · ROOM CATEGORY
                    </p>
                    <h2 className="mt-1 font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                      Your Stay Details
                    </h2>
                  </div>
                </div>

                <div className="mt-5 space-y-4">
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold tracking-[0.15em] text-[#785E33]">
                      ROOM CATEGORY
                    </p>
                    <SelectDropdown
                      value={selectedRoomTypeId}
                      onChange={setSelectedRoomTypeId}
                      options={roomTypeOptions}
                      disabled={loadingRooms || roomTypes.length === 0}
                      placeholder={
                        loadingRooms ? "Loading room categories..." : "Choose a room category"
                      }
                      ariaLabel="Select room category"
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
                              ? "Sold out for selected dates. Choose different dates or another room category."
                              : insufficientRooms
                                ? `Only ${availableRoomsCount} room(s) available for these dates (you requested ${roomCount}).`
                                : `${availableRoomsCount} room(s) available for your selected dates.`}
                      </p>
                    )}
                  </div>

                  {/* SELECTED ROOM PHOTO PREVIEW */}
                  {selectedRoomType && (
                    <div className="grid overflow-hidden rounded-2xl border border-[#E2D8C8] bg-[#FAF7F1] sm:grid-cols-[200px_1fr]">
                      <div className="relative h-44 w-full sm:h-full sm:min-h-[168px]">
                        <Image
                          src={selectedRoomType.image}
                          alt={selectedRoomType.name}
                          fill
                          sizes="(max-width: 640px) 100vw, 200px"
                          className="object-cover"
                        />
                        <span className="absolute left-3 top-3 rounded-md bg-[#F5F0E8]/95 px-2.5 py-1 text-[9px] font-semibold tracking-[0.16em] text-[#192B35]">
                          {selectedRoomType.tag}
                        </span>
                      </div>

                      <div className="flex flex-col justify-between p-4">
                        <div>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="font-heading text-lg font-semibold text-[#192B35]">
                              {selectedRoomType.name}
                            </h3>
                            <span className="text-xs font-semibold text-[#785E33]">
                              {formatRupiah(selectedRoomType.ratePerNight)} / night
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-5 text-gray-600">
                            {selectedRoomType.description}
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-[#192B35]">
                            <span>{selectedRoomType.sizeSqm} m²</span>
                            <span>Max {selectedRoomType.capacity} Guests / room</span>
                            <span>
                              {selectedRoomType.bedType.toLowerCase().includes("bed")
                                ? selectedRoomType.bedType
                                : `${selectedRoomType.bedType} Bed`}
                            </span>
                          </div>
                        </div>

                        {selectedRoomType.facilities.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {selectedRoomType.facilities.slice(0, 5).map((fac) => (
                              <span
                                key={fac}
                                className="rounded-full border border-[#E2D8C8] bg-white px-2.5 py-0.5 text-[10px] text-[#192B35]"
                              >
                                {fac}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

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
                        min={todayStr}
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

              {/* SECTION 2: PAID ADDITIONAL SERVICES (SEPARATE FROM ROOM CATEGORY) */}
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                <p className="text-[10px] font-semibold tracking-[0.16em] text-[#785E33]">
                  STEP 2 · PAID ADDITIONAL SERVICES (OPTIONAL)
                </p>
                <h2 className="mt-1 font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Enhance Your Stay
                </h2>
                <p className="mt-1 text-xs leading-5 text-gray-600 sm:text-sm">
                  Room categories include standard accommodation &amp; complimentary facilities.
                  Select paid add-ons such as breakfast, spa, hall rental, or airport transfer below.
                </p>

                {additionalServices.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-[#E2D8C8] bg-[#FAF7F1] px-4 py-3 text-xs text-gray-600">
                    No paid add-on services are currently available.
                  </p>
                ) : (
                  <div className="mt-5 space-y-3">
                    {additionalServices.map((svc) => {
                      const qty = selectedServiceQty[svc.id] ?? 0;
                      const isSelected = qty > 0;
                      const effectiveNights = Math.max(1, nights);
                      const billedCount =
                        svc.pricingUnit === "per_night" ? qty * effectiveNights : qty;

                      return (
                        <div
                          key={svc.id}
                          className={`rounded-xl border p-3.5 transition sm:p-4 ${
                            isSelected
                              ? "border-[#C6A46A] bg-[#FAF4E8]"
                              : "border-[#E2D8C8] bg-white hover:border-[#C6A46A]/60"
                          }`}
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleService(svc.id)}
                                className="mt-1 h-4 w-4 shrink-0 accent-[#192B35]"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-semibold text-[#192B35] sm:text-sm">
                                    {svc.name}
                                  </span>
                                  <span className="rounded-full bg-[#EFE9DE] px-2.5 py-0.5 text-[10px] font-semibold text-[#785E33]">
                                    {formatServiceCategoryLabel(svc.category)}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] leading-relaxed text-gray-600 sm:text-xs">
                                  {svc.description}
                                </p>
                                <p className="mt-1.5 text-xs font-semibold text-[#192B35]">
                                  {formatRupiah(svc.price)}{" "}
                                  <span className="font-normal text-gray-600">
                                    {formatServicePricingUnit(svc.pricingUnit)}
                                  </span>
                                  {isSelected && (
                                    <span className="ml-2 text-[#785E33]">
                                      · Subtotal: {formatRupiah(svc.price * billedCount)}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </label>

                            {isSelected && (
                              <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                                <button
                                  type="button"
                                  aria-label={`Decrease ${svc.name} quantity`}
                                  onClick={() => adjustServiceQty(svc.id, -1)}
                                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2D8C8] bg-white text-sm font-semibold text-[#192B35] hover:bg-[#F5F0E8]"
                                >
                                  −
                                </button>
                                <span className="min-w-[28px] text-center text-xs font-semibold text-[#192B35]">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase ${svc.name} quantity`}
                                  onClick={() => adjustServiceQty(svc.id, 1)}
                                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2D8C8] bg-white text-sm font-semibold text-[#192B35] hover:bg-[#F5F0E8]"
                                >
                                  +
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* SECTION 3: PAYMENT METHOD */}
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-6">
                <p className="text-[10px] font-semibold tracking-[0.16em] text-[#785E33]">
                  STEP 3 · PAYMENT PREFERENCE
                </p>
                <h2 className="mt-1 font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Preferred Payment Method
                </h2>
                <p className="mt-1 text-xs text-gray-600">
                  Payment proof upload is required on the next step for verification.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {PAYMENT_OPTIONS.map((option) => (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition sm:p-4 ${
                        paymentMethod === option.value
                          ? "border-[#C6A46A] bg-[#FAF4E8]"
                          : "border-[#E2D8C8] bg-white hover:border-[#C6A46A]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={option.value}
                        checked={paymentMethod === option.value}
                        onChange={() => setPaymentMethod(option.value)}
                        className="mt-1 shrink-0 accent-[#192B35]"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#192B35] sm:text-sm">
                          {option.title}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-gray-600 sm:text-xs">
                          {option.subtitle}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </section>

            {/* PRICE SUMMARY */}
            <aside className="min-w-0">
              <div className="sticky top-6 rounded-[18px] bg-[#192B35] p-5 text-white shadow-md sm:p-6">
                <p className="text-[10px] font-medium tracking-[0.2em] text-[#E5CC9F]">
                  PRICE SUMMARY
                </p>

                {selectedRoomType && (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-2.5">
                    <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-lg">
                      <Image
                        src={selectedRoomType.image}
                        alt={selectedRoomType.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-heading text-lg font-semibold">
                        {selectedRoomType.name}
                      </h2>
                      <p className="text-[11px] text-white/75">
                        {formatRupiah(ratePerNight)} / night
                      </p>
                    </div>
                  </div>
                )}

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
                    <span className="text-white/75">Duration × Rooms</span>
                    <span className="font-medium">
                      {nights} {nights === 1 ? "night" : "nights"} × {roomCount}{" "}
                      {roomCount === 1 ? "room" : "rooms"}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span className="text-white/75">Guests</span>
                    <span className="font-medium">
                      {adults} {adults === 1 ? "adult" : "adults"}
                      {children > 0 ? `, ${children} ${children === 1 ? "child" : "children"}` : ""}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 border-t border-white/10 pt-3">
                    <span className="text-white/80">Room Subtotal</span>
                    <span className="font-semibold">{formatRupiah(roomSubtotal)}</span>
                  </div>

                  {selectedServiceItems.length > 0 && (
                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <p className="text-[10px] font-medium tracking-[0.16em] text-[#E5CC9F]">
                        ADDITIONAL SERVICES
                      </p>
                      {selectedServiceItems.map((item) => (
                        <div key={item.service.id} className="flex justify-between gap-3 text-xs">
                          <span className="text-white/75">
                            {item.service.name} (×{item.billedQty})
                          </span>
                          <span className="shrink-0 font-medium">
                            {formatRupiah(item.subtotal)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between gap-3 pt-1">
                        <span className="text-white/80">Services Subtotal</span>
                        <span className="font-semibold">{formatRupiah(servicesSubtotal)}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-white/80 sm:text-sm">Grand Total</span>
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
                      : "CREATE RESERVATION & UPLOAD PROOF"}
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
