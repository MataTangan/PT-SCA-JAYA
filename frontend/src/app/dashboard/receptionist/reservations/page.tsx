"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/receptionist/Sidebar";
import Topbar from "@/components/receptionist/Topbar";
import Pagination from "@/components/ui/Pagination";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  allocateRoom,
  cancelReservation,
  confirmReservation,
  findAvailablePhysicalRooms,
  formatRupiah,
  formatShortDate,
  getPaymentProofSignedUrl,
  listReservations,
  releaseRoom,
  useHotelRefreshSignal,
  verifyPaymentStatus,
  type ReservationItem,
  type ReservationStatus,
  type RoomUnitItem,
} from "@/lib/hotelService";

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "checked_in", label: "Checked In" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const statusStyles: Record<ReservationStatus, string> = {
  confirmed: "bg-[#E2E9E0] text-[#35553A]",
  pending: "bg-[#F4E7C9] text-[#785E33]",
  checked_in: "bg-[#DCE7F2] text-[#284E73]",
  cancelled: "bg-[#F3DAD5] text-[#9F3D31]",
  completed: "bg-[#EEEAE3] text-[#4C4943]",
};

export default function ReservationPage() {
  const refreshSignal = useHotelRefreshSignal();
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [checkInDate, setCheckInDate] = useState("");
  const [page, setPage] = useState(1);

  // Modal & allocation state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [availableRooms, setAvailableRooms] = useState<RoomUnitItem[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [modalFeedback, setModalFeedback] = useState("");
  const [modalError, setModalError] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState("");

  useEffect(() => {
    let cancelled = false;

    listReservations()
      .then((rows) => {
        if (!cancelled) {
          setReservations(rows);
          setErrorMsg("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load reservations.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const selectedReservation = useMemo(
    () => reservations.find((r) => r.id === selectedId) ?? null,
    [reservations, selectedId],
  );

  useEffect(() => {
    if (!selectedReservation) {
      return;
    }

    let cancelled = false;

    findAvailablePhysicalRooms({
      roomTypeId: selectedReservation.roomTypeId,
      checkInDate: selectedReservation.checkInDate,
      checkOutDate: selectedReservation.checkOutDate,
    })
      .then((rooms) => {
        if (!cancelled) {
          setAvailableRooms(rooms);
          if (selectedReservation.allocatedRooms[0]) {
            setSelectedRoomId(selectedReservation.allocatedRooms[0].roomId);
          } else if (rooms[0]) {
            setSelectedRoomId(rooms[0].id);
          } else {
            setSelectedRoomId("");
          }
        }
      })
      .catch(() => {
        if (!cancelled) setAvailableRooms([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingRooms(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedReservation]);

  useEffect(() => {
    if (!selectedId) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId]);

  const filteredReservations = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return reservations.filter((reservation) => {
      const matchesSearch =
        !keyword ||
        reservation.reservationCode.toLowerCase().includes(keyword) ||
        reservation.guestName.toLowerCase().includes(keyword) ||
        reservation.guestEmail.toLowerCase().includes(keyword);
      const matchesStatus = statusFilter === "all" || reservation.status === statusFilter;
      const matchesDate = !checkInDate || reservation.checkInDate === checkInDate;
      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [reservations, search, statusFilter, checkInDate]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredReservations.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedReservations = filteredReservations.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const selectedVisitHistory = useMemo(() => {
    if (!selectedReservation) return [];
    return reservations.filter(
      (r) =>
        r.id !== selectedReservation.id &&
        (r.guestId === selectedReservation.guestId ||
          r.guestEmail.toLowerCase() === selectedReservation.guestEmail.toLowerCase()),
    );
  }, [reservations, selectedReservation]);

  function openDetail(item: ReservationItem) {
    setSelectedId(item.id);
    setSelectedRoomId(item.allocatedRooms[0]?.roomId ?? "");
    setModalFeedback("");
    setModalError("");
    setConfirmCancel(false);
    setShowReceipt(false);
    setReceiptUrl(null);
    setReceiptLoading(false);
    setReceiptError("");
  }

  async function handleToggleReceiptView() {
    const proofPath = selectedReservation?.payment?.proofPath;
    if (!proofPath) return;

    if (showReceipt) {
      setShowReceipt(false);
      return;
    }

    setShowReceipt(true);
    setReceiptLoading(true);
    setReceiptError("");
    setReceiptUrl(null);
    try {
      const signed = await getPaymentProofSignedUrl(proofPath);
      setReceiptUrl(signed);
    } catch (err) {
      setReceiptError(
        err instanceof Error ? err.message : "Unable to load uploaded receipt.",
      );
    } finally {
      setReceiptLoading(false);
    }
  }

  async function reloadList() {
    const rows = await listReservations();
    setReservations(rows);
  }

  async function handleConfirmReservation() {
    if (!selectedReservation) return;
    setActionBusy(true);
    setModalError("");
    setModalFeedback("");
    try {
      await confirmReservation(selectedReservation.id);
      await reloadList();
      setModalFeedback("Reservation status updated to Confirmed.");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not confirm reservation.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAllocateRoom() {
    if (!selectedReservation || !selectedRoomId) return;
    setActionBusy(true);
    setModalError("");
    setModalFeedback("");
    try {
      await allocateRoom({
        reservationId: selectedReservation.id,
        roomId: selectedRoomId,
      });
      const projectedCount = Math.min(
        selectedReservation.roomCount,
        selectedReservation.allocatedRooms.length + 1,
      );
      if (selectedReservation.status === "pending" && projectedCount >= selectedReservation.roomCount) {
        await confirmReservation(selectedReservation.id).catch(() => undefined);
      }
      await reloadList();
      setModalFeedback("Physical room unit allocated successfully.");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not allocate room.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleReleaseRoom(allocationId: string) {
    setActionBusy(true);
    setModalError("");
    setModalFeedback("");
    try {
      await releaseRoom(allocationId, "Released by receptionist");
      await reloadList();
      setModalFeedback("Room allocation released.");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not release room.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleTogglePayment() {
    if (!selectedReservation?.payment) return;
    const nextStatus = selectedReservation.payment.status === "paid" ? "unpaid" : "paid";
    setActionBusy(true);
    setModalError("");
    setModalFeedback("");
    try {
      await verifyPaymentStatus({
        paymentId: selectedReservation.payment.id,
        status: nextStatus,
        method: selectedReservation.payment.method ?? "cash",
      });
      await reloadList();
      setModalFeedback(
        nextStatus === "paid"
          ? "Payment verified and marked as Paid."
          : "Payment status reverted to Unpaid.",
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to update payment status.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCancelReservation() {
    if (!selectedReservation) return;
    setActionBusy(true);
    setModalError("");
    setModalFeedback("");
    try {
      await cancelReservation(selectedReservation.id, "Cancelled by receptionist");
      await reloadList();
      setConfirmCancel(false);
      setModalFeedback("Reservation has been cancelled.");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to cancel reservation.");
    } finally {
      setActionBusy(false);
    }
  }

  const total = reservations.length;
  const pendingCount = reservations.filter((r) => r.status === "pending").length;
  const confirmedCount = reservations.filter((r) => r.status === "confirmed").length;
  const checkedInCount = reservations.filter((r) => r.status === "checked_in").length;

  const summaryCards = [
    { label: "Total Reservations", value: total, accent: "border-t-[#C6A46A]" },
    { label: "Awaiting Confirmation", value: pendingCount, accent: "border-t-[#A5B1A0]" },
    { label: "Confirmed", value: confirmedCount, accent: "border-t-[#192B35]" },
    { label: "Currently Staying", value: checkedInCount, accent: "border-t-[#C9897E]" },
  ];

  const roomOptions = availableRooms.map((unit) => ({
    value: unit.id,
    label: `Room #${unit.roomNumber} · Floor ${unit.floor}`,
    hint: unit.housekeepingStatus === "clean" ? "Clean" : unit.housekeepingStatus,
  }));

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <Sidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <Topbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-7 px-4 pb-10 pt-5 sm:px-6 md:px-8 md:pb-16 md:pt-6">
          {/* PAGE HEADING */}
          <section>
            <h1 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl md:text-4xl">
              Reservation Management
            </h1>
            <p className="mt-2 text-xs text-gray-600 sm:text-sm">
              Confirm bookings, allocate room units, verify payments, and review guest stays.
            </p>
          </section>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {/* SUMMARY CARDS */}
          <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {summaryCards.map((item) => (
              <div
                key={item.label}
                className={`min-w-0 rounded-xl border border-[#E5D9C7] border-t-[5px] bg-[#FFFEFC] p-4 shadow-sm sm:rounded-2xl sm:p-5 ${item.accent}`}
              >
                <p className="text-xs font-bold text-gray-700 sm:text-sm">{item.label}</p>
                <h2 className="mt-3 text-2xl font-bold text-[#192B35] sm:mt-4 sm:text-3xl">
                  {loading ? "..." : item.value}
                </h2>
              </div>
            ))}
          </section>

          {/* RESERVATION LIST */}
          <section className="min-w-0 space-y-3">
            <h2 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
              Reservation List
            </h2>

            <div className="min-w-0 overflow-hidden rounded-xl border border-[#E5D9C7] bg-white shadow-sm sm:rounded-2xl">
              {/* SEARCH AND FILTER */}
              <div className="grid grid-cols-1 gap-3 border-b border-gray-100 p-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_auto] lg:items-end md:p-6">
                <div className="min-w-0">
                  <label
                    htmlFor="rec-search"
                    className="mb-1.5 block text-xs font-semibold text-gray-700"
                  >
                    Search Reservations
                  </label>
                  <input
                    id="rec-search"
                    type="text"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Code, guest name, or email..."
                    className="h-11 w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none transition focus:border-[#C6A46A]"
                  />
                </div>

                <div className="min-w-0">
                  <p className="mb-1.5 text-xs font-semibold text-gray-700">Reservation Status</p>
                  <SelectDropdown
                    value={statusFilter}
                    onChange={(val) => {
                      setStatusFilter(val);
                      setPage(1);
                    }}
                    options={STATUS_FILTER_OPTIONS}
                    ariaLabel="Filter by reservation status"
                  />
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="rec-date"
                    className="mb-1.5 block text-xs font-semibold text-gray-700"
                  >
                    Check-in Date
                  </label>
                  <input
                    id="rec-date"
                    type="date"
                    value={checkInDate}
                    onChange={(event) => {
                      setCheckInDate(event.target.value);
                      setPage(1);
                    }}
                    className="h-11 w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                    setCheckInDate("");
                    setPage(1);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#E2D8C8] px-4 text-xs font-semibold text-[#192B35] transition hover:bg-[#F5F0E8] lg:w-auto"
                >
                  Reset Filters
                </button>
              </div>

              {/* TABLE */}
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-[#E2D8C8] bg-[#FAF8F4] text-[11px] uppercase text-gray-600">
                    <tr>
                      <th className="px-4 py-3.5 font-medium">Code &amp; Guest</th>
                      <th className="px-4 py-3.5 font-medium">Room Type &amp; Unit</th>
                      <th className="px-4 py-3.5 font-medium">Stay Dates</th>
                      <th className="px-4 py-3.5 font-medium">Total</th>
                      <th className="px-4 py-3.5 font-medium">Status</th>
                      <th className="px-4 py-3.5 font-medium">Payment</th>
                      <th className="px-4 py-3.5 text-center font-medium">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {!loading &&
                      paginatedReservations.map((reservation) => (
                        <tr key={reservation.id} className="transition hover:bg-[#FAF8F4]">
                          <td className="px-4 py-4">
                            <p className="font-semibold text-[#192B35]">
                              {reservation.reservationCode}
                            </p>
                            <p className="mt-0.5 text-xs text-gray-600">{reservation.guestName}</p>
                          </td>

                          <td className="px-4 py-4">
                            <p className="font-medium text-gray-800">{reservation.roomTypeName}</p>
                            <p className="mt-0.5 text-[11px] text-gray-500">
                              {reservation.allocatedRooms.length > 0
                                ? `Unit ${reservation.allocatedRooms
                                    .map((r) => `#${r.roomNumber}`)
                                    .join(", ")}`
                                : "Unassigned"}
                            </p>
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                            {formatShortDate(reservation.checkInDate)} →{" "}
                            {formatShortDate(reservation.checkOutDate)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 font-semibold text-[#192B35]">
                            {formatRupiah(reservation.totalAmount)}
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
                                statusStyles[reservation.status]
                              }`}
                            >
                              {reservation.status.replace("_", " ")}
                            </span>
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`text-xs font-semibold capitalize ${
                                reservation.payment?.status === "paid"
                                  ? "text-[#35553A]"
                                  : "text-[#9F3D31]"
                              }`}
                            >
                              {reservation.payment?.status ?? "unpaid"}
                            </span>
                          </td>

                          <td className="px-4 py-4 text-center">
                            <button
                              type="button"
                              onClick={() => openDetail(reservation)}
                              className="min-h-[40px] rounded-lg border border-[#C6A46A] px-4 py-1.5 text-xs font-semibold text-[#785E33] transition hover:bg-[#C6A46A] hover:text-[#192B35]"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))}

                    {!loading && filteredReservations.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center">
                          <p className="font-medium text-gray-600">No reservations found.</p>
                          <p className="mt-1 text-xs text-gray-500">
                            Try changing your search keyword or filters.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-4 pb-4 sm:px-6">
                <Pagination
                  currentPage={safePage}
                  totalItems={filteredReservations.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  itemLabel="reservations"
                />
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* DETAIL RESERVATION MODAL */}
      {selectedReservation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-5"
          onClick={() => setSelectedId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rec-modal-title"
            className="my-auto max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-gray-100 bg-white p-4 sm:p-6">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#785E33] sm:text-xs">
                  Reservation Management
                </p>
                <h2
                  id="rec-modal-title"
                  className="mt-1 font-heading text-xl font-semibold text-[#192B35] sm:text-2xl"
                >
                  {selectedReservation.reservationCode}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl text-gray-500 hover:bg-gray-100"
                aria-label="Close reservation details"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">
              {modalFeedback && (
                <div
                  role="status"
                  className="rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-4 py-3 text-xs font-medium text-[#35553A]"
                >
                  {modalFeedback}
                </div>
              )}

              {modalError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                >
                  {modalError}
                </div>
              )}

              {/* GUEST & BOOKING INFO */}
              <div className="grid grid-cols-1 gap-4 rounded-xl bg-[#FAF8F4] p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">Guest</p>
                  <p className="mt-1 text-sm font-semibold text-[#192B35]">
                    {selectedReservation.guestName}
                  </p>
                  <p className="text-xs text-gray-600">{selectedReservation.guestEmail}</p>
                  <p className="text-xs text-gray-600">{selectedReservation.guestPhone}</p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Stay &amp; Status</p>
                  <p className="mt-1 text-sm font-semibold text-[#192B35]">
                    {selectedReservation.roomTypeName} ({selectedReservation.nights} nights)
                  </p>
                  <p className="text-xs text-gray-600">
                    {formatShortDate(selectedReservation.checkInDate)} →{" "}
                    {formatShortDate(selectedReservation.checkOutDate)}
                  </p>
                  <span
                    className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      statusStyles[selectedReservation.status]
                    }`}
                  >
                    {selectedReservation.status.replace("_", " ")}
                  </span>
                </div>
              </div>

              {/* RESERVATION WORKFLOW ACTIONS */}
              <div className="flex flex-wrap gap-2">
                {selectedReservation.status === "pending" && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleConfirmReservation}
                    className="min-h-[44px] rounded-xl bg-[#192B35] px-4 text-xs font-semibold text-[#E5CC9F] transition hover:bg-[#2a424f] disabled:opacity-50"
                  >
                    Confirm Reservation
                  </button>
                )}

                {(selectedReservation.status === "pending" ||
                  selectedReservation.status === "confirmed") &&
                  (!confirmCancel ? (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setConfirmCancel(true)}
                      className="min-h-[44px] rounded-xl border border-[#E2B5AF] bg-[#FDF4F3] px-4 text-xs font-semibold text-[#9F3D31] hover:bg-[#F9E3E0]"
                    >
                      Cancel Booking
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2B5AF] bg-[#FDF4F3] px-3 py-2">
                      <span className="text-xs font-semibold text-[#9F3D31]">Confirm cancel?</span>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleCancelReservation}
                        className="min-h-[36px] rounded-lg bg-[#9F3D31] px-3 text-xs font-semibold text-white"
                      >
                        Yes, Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(false)}
                        className="min-h-[36px] rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700"
                      >
                        Keep
                      </button>
                    </div>
                  ))}
              </div>

              {/* ROOM ALLOCATION */}
              <section>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#192B35]">Room Allocation</h3>
                  <span className="rounded-full bg-[#F4E7C9] px-3 py-0.5 text-[11px] font-semibold text-[#785E33]">
                    Allocated {selectedReservation.allocatedRooms.length} /{" "}
                    {selectedReservation.roomCount} room(s)
                  </span>
                </div>

                <div className="rounded-xl bg-[#FAF8F4] p-4">
                  {selectedReservation.allocatedRooms.length > 0 && (
                    <div className="mb-3 space-y-2">
                      {selectedReservation.allocatedRooms.map((alloc) => (
                        <div
                          key={alloc.allocationId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2D8C8] bg-white px-3 py-2 text-xs"
                        >
                          <span>
                            Allocated Unit: <strong>#{alloc.roomNumber}</strong> (Floor{" "}
                            {alloc.floor}
                            {" · "}
                            Housekeeping:{" "}
                            <strong className="capitalize">{alloc.housekeepingStatus}</strong>)
                          </span>
                          {(selectedReservation.status === "pending" ||
                            selectedReservation.status === "confirmed") && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleReleaseRoom(alloc.allocationId)}
                              className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-[#9F3D31] hover:bg-red-50"
                            >
                              Release
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {(selectedReservation.status === "pending" ||
                    selectedReservation.status === "confirmed") && (
                    <div className="space-y-3">
                      <SelectDropdown
                        value={selectedRoomId}
                        onChange={setSelectedRoomId}
                        options={roomOptions}
                        disabled={loadingRooms || roomOptions.length === 0}
                        placeholder={
                          loadingRooms
                            ? "Checking available units..."
                            : roomOptions.length === 0
                              ? "No available room units"
                              : "Select physical room"
                        }
                        ariaLabel="Select physical room unit"
                      />

                      <button
                        type="button"
                        disabled={actionBusy || !selectedRoomId}
                        onClick={handleAllocateRoom}
                        className="min-h-[44px] w-full rounded-xl bg-[#192B35] px-4 text-xs font-semibold text-white transition hover:bg-[#34464E] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {actionBusy ? "Processing..." : "Allocate Selected Room"}
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* PAYMENT VERIFICATION */}
              <section className="rounded-xl border border-[#E2D8C8] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#192B35]">Payment Verification</h3>
                    <p className="mt-1 text-xs text-gray-600">
                      Room:{" "}
                      <strong>
                        {formatRupiah(
                          selectedReservation.ratePerNight *
                            selectedReservation.nights *
                            selectedReservation.roomCount,
                        )}
                      </strong>
                      {selectedReservation.servicesTotal > 0 && (
                        <>
                          {" "}
                          · Add-ons:{" "}
                          <strong>{formatRupiah(selectedReservation.servicesTotal)}</strong>
                        </>
                      )}{" "}
                      · Grand Total:{" "}
                      <strong>{formatRupiah(selectedReservation.totalAmount)}</strong> · Method:{" "}
                      <span className="capitalize">
                        {selectedReservation.payment?.method?.replace("_", " ") ?? "Pending"}
                      </span>
                    </p>
                    {selectedReservation.additionalServices.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selectedReservation.additionalServices.map((svc) => (
                          <span
                            key={svc.id}
                            className="rounded-full border border-[#E2D8C8] bg-[#FAF7F1] px-2.5 py-0.5 text-[11px] text-[#192B35]"
                          >
                            {svc.serviceName} ×{svc.quantity} ({formatRupiah(svc.subtotal)})
                          </span>
                        ))}
                      </div>
                    )}
                    {selectedReservation.payment?.notes && (
                      <p className="mt-1 text-xs text-gray-500">
                        Reference: {selectedReservation.payment.notes}
                      </p>
                    )}
                    {selectedReservation.payment?.proofPath && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={handleToggleReceiptView}
                          className="text-xs font-semibold text-[#785E33] underline underline-offset-2 hover:text-[#192B35]"
                        >
                          {showReceipt ? "Hide Uploaded Receipt" : "View Uploaded Receipt"}
                        </button>
                      </div>
                    )}
                  </div>

                  {selectedReservation.payment && (
                    <button
                      type="button"
                      disabled={actionBusy || selectedReservation.status === "cancelled"}
                      onClick={handleTogglePayment}
                      className={`min-h-[44px] rounded-xl px-4 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                        selectedReservation.payment.status === "paid"
                          ? "border border-[#E2D8C8] bg-[#FAF7F1] text-[#192B35] hover:bg-[#F3DAD5] hover:text-[#9F3D31]"
                          : "bg-[#C6A46A] text-[#192B35] hover:bg-[#D5B77F]"
                      }`}
                    >
                      {selectedReservation.payment.status === "paid"
                        ? "Paid (Revert to Unpaid)"
                        : "Verify & Mark as Paid"}
                    </button>
                  )}
                </div>

                {showReceipt && selectedReservation.payment?.proofPath && (
                  <div className="mt-4 rounded-xl border border-[#E2D8C8] bg-[#FAF8F4] p-3">
                    <p className="mb-2 text-[11px] font-semibold text-[#785E33]">
                      Uploaded Transfer Receipt
                    </p>
                    {receiptLoading ? (
                      <p className="text-xs text-gray-600">Loading receipt from storage...</p>
                    ) : receiptError ? (
                      <p role="alert" className="text-xs text-[#9F3D31]">
                        {receiptError}
                      </p>
                    ) : receiptUrl ? (
                      selectedReservation.payment.proofPath.toLowerCase().endsWith(".pdf") ? (
                        <a
                          href={receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center rounded-xl bg-[#192B35] px-4 text-xs font-semibold text-[#E5CC9F] transition hover:bg-[#304650]"
                        >
                          Open PDF Receipt in New Tab →
                        </a>
                      ) : (
                        <Image
                          src={receiptUrl}
                          alt="Uploaded payment receipt"
                          width={480}
                          height={320}
                          unoptimized
                          className="max-h-72 w-auto rounded-lg border border-[#E2D8C8] object-contain"
                        />
                      )
                    ) : (
                      <p className="text-xs text-gray-600">
                        Demo mode active — receipt metadata recorded at{" "}
                        <code className="rounded bg-[#EFE9DE] px-1.5 py-0.5 text-[11px]">
                          {selectedReservation.payment.proofPath}
                        </code>
                        . Connect Supabase Storage to preview private receipt files.
                      </p>
                    )}
                  </div>
                )}
              </section>

              {/* VISIT HISTORY */}
              <section>
                <h3 className="mb-3 text-sm font-semibold text-[#192B35]">Guest Visit History</h3>
                {selectedVisitHistory.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-gray-100">
                    <table className="w-full min-w-[440px] text-left text-xs">
                      <thead className="bg-[#FAF8F4] text-gray-600">
                        <tr>
                          <th className="px-4 py-2.5">Dates</th>
                          <th className="px-4 py-2.5">Room Type</th>
                          <th className="px-4 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {selectedVisitHistory.map((history) => (
                          <tr key={history.id}>
                            <td className="whitespace-nowrap px-4 py-2.5 text-gray-600">
                              {formatShortDate(history.checkInDate)}
                            </td>
                            <td className="px-4 py-2.5 text-gray-800">{history.roomTypeName}</td>
                            <td className="px-4 py-2.5 capitalize">{history.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-gray-500">
                    No previous visits recorded for this guest.
                  </p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
