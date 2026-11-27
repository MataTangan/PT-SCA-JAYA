"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Sidebar from "@/components/receptionist/Sidebar";
import Topbar from "@/components/receptionist/Topbar";
import Pagination from "@/components/ui/Pagination";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  checkInReservation,
  checkOutReservation,
  formatRupiah,
  formatShortDate,
  listReservations,
  listRooms,
  useHotelRefreshSignal,
  type ReservationItem,
  type RoomUnitItem,
} from "@/lib/hotelService";

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Active & Completed" },
  { value: "confirmed", label: "Awaiting Check-in" },
  { value: "checked_in", label: "Currently Staying" },
  { value: "completed", label: "Completed" },
];

const emptySubscribe = () => () => {};

function getFormattedToday() {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export default function CheckInOutPage() {
  const refreshSignal = useHotelRefreshSignal();
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [rooms, setRooms] = useState<RoomUnitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [actionBusy, setActionBusy] = useState(false);
  const [modalError, setModalError] = useState("");
  const [modalFeedback, setModalFeedback] = useState("");
  const [confirmCheckOutOpen, setConfirmCheckOutOpen] = useState(false);

  const currentDate = useSyncExternalStore(emptySubscribe, getFormattedToday, () => "");

  useEffect(() => {
    let cancelled = false;

    Promise.all([listReservations(), listRooms()])
      .then(([resRows, roomRows]) => {
        if (cancelled) return;
        setReservations(resRows);
        setRooms(roomRows);
        setErrorMsg("");
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load stays and rooms.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  useEffect(() => {
    if (!selectedId) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId]);

  const stayCandidates = useMemo(
    () =>
      reservations.filter(
        (r) => r.status === "confirmed" || r.status === "checked_in" || r.status === "completed",
      ),
    [reservations],
  );

  const filteredStays = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return stayCandidates.filter((stay) => {
      const roomNumbers = stay.allocatedRooms.map((r) => r.roomNumber.toLowerCase()).join(" ");
      const matchesSearch =
        !keyword ||
        stay.reservationCode.toLowerCase().includes(keyword) ||
        stay.guestName.toLowerCase().includes(keyword) ||
        roomNumbers.includes(keyword);
      const matchesStatus = filterStatus === "all" || stay.status === filterStatus;
      return matchesSearch && matchesStatus;
    });
  }, [stayCandidates, search, filterStatus]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredStays.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedStays = filteredStays.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedStay = useMemo(
    () => reservations.find((r) => r.id === selectedId) ?? null,
    [reservations, selectedId],
  );

  const activeRooms = rooms.filter((r) => r.isActive);
  const totalOccupied = activeRooms.filter((r) => r.occupancyStatus === "occupied").length;
  const totalReserved = activeRooms.filter((r) => r.occupancyStatus === "reserved").length;
  const totalAvailable = activeRooms.filter(
    (r) => r.occupancyStatus === "available" && r.housekeepingStatus === "clean",
  ).length;
  const totalDirty = activeRooms.filter((r) => r.housekeepingStatus !== "clean").length;

  async function reloadAll() {
    const [resRows, roomRows] = await Promise.all([listReservations(), listRooms()]);
    setReservations(resRows);
    setRooms(roomRows);
  }

  async function handleCheckIn(id: string) {
    setActionBusy(true);
    setModalError("");
    setModalFeedback("");
    try {
      await checkInReservation(id);
      await reloadAll();
      setModalFeedback("Guest checked in successfully. Physical room marked Occupied.");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Check-in failed.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCheckOut(id: string) {
    setActionBusy(true);
    setModalError("");
    setModalFeedback("");
    try {
      await checkOutReservation(id);
      await reloadAll();
      setConfirmCheckOutOpen(false);
      setModalFeedback(
        "Check-out complete. Physical room marked Dirty and assigned to Housekeeping.",
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Check-out failed.");
    } finally {
      setActionBusy(false);
    }
  }

  function getRoomBadge(room: RoomUnitItem): { label: string; style: string } {
    if (room.housekeepingStatus !== "clean") {
      return {
        label: room.housekeepingStatus === "cleaning" ? "Cleaning" : "Needs Cleaning",
        style: "bg-[#F3DAD5] text-[#9F3D31]",
      };
    }
    if (room.occupancyStatus === "occupied") {
      return { label: "Occupied", style: "bg-[#192B35] text-white" };
    }
    if (room.occupancyStatus === "reserved") {
      return { label: "Reserved", style: "bg-[#C6A46A] text-[#192B35]" };
    }
    return { label: "Available", style: "bg-[#E2E9E0] text-[#35553A]" };
  }

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <Sidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <Topbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-7 px-4 pb-10 pt-5 sm:space-y-8 sm:px-6 md:px-8 md:pb-16 md:pt-6">
          {/* WELCOME SECTION */}
          <section className="min-w-0 rounded-2xl bg-[#192B35] p-5 text-white sm:rounded-3xl sm:p-7">
            <h1 className="font-heading text-2xl font-semibold text-[#E5CC9F] sm:text-3xl">
              Check-in &amp; Check-out
            </h1>
            <p className="mt-1 text-xs text-gray-300 sm:text-sm">{currentDate}</p>

            <h2 className="mt-4 font-heading text-xl font-semibold sm:text-3xl">
              Manage Guest Arrivals and Departures
            </h2>

            <p className="mt-2 max-w-2xl text-xs leading-6 text-white/80 sm:text-sm">
              Check-in requires an allocated clean room. Check-out automatically creates a cleaning
              task for Housekeeping.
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

          {/* RESERVATION LIST */}
          <section className="min-w-0">
            <div className="mb-3">
              <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-3xl">
                Check-in &amp; Check-out List
              </h2>
            </div>

            <div className="min-w-0 overflow-hidden rounded-2xl border border-[#E7E0D5] bg-white shadow-sm sm:rounded-3xl">
              <div className="p-4 sm:p-6">
                {/* SEARCH AND FILTER */}
                <div className="mb-5 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by booking code, guest name, or room number..."
                    className="h-11 w-full min-w-0 flex-1 rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm text-[#192B35] outline-none transition focus:border-[#C6A46A]"
                  />

                  <div className="w-full sm:w-56">
                    <SelectDropdown
                      value={filterStatus}
                      onChange={(val) => {
                        setFilterStatus(val);
                        setPage(1);
                      }}
                      options={STATUS_FILTER_OPTIONS}
                      ariaLabel="Filter check-in and check-out list"
                    />
                  </div>
                </div>

                {/* TABLE */}
                <div className="w-full min-w-0 overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-gray-200 bg-[#FAF8F4] text-[11px] uppercase tracking-wider text-gray-600">
                        <th className="px-4 py-3.5 font-medium">Booking Code</th>
                        <th className="px-4 py-3.5 font-medium">Guest Name</th>
                        <th className="px-4 py-3.5 font-medium">Room Unit</th>
                        <th className="px-4 py-3.5 font-medium">Check-in</th>
                        <th className="px-4 py-3.5 font-medium">Check-out</th>
                        <th className="px-4 py-3.5 font-medium">Status</th>
                        <th className="px-4 py-3.5 text-center font-medium">Actions</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {!loading &&
                        paginatedStays.map((stay) => (
                          <tr key={stay.id} className="transition hover:bg-[#FAF8F4]">
                            <td className="px-4 py-4 font-semibold text-[#192B35]">
                              {stay.reservationCode}
                            </td>

                            <td className="px-4 py-4">
                              <p className="font-medium text-[#192B35]">{stay.guestName}</p>
                              <p className="mt-0.5 text-[11px] text-gray-500">
                                {stay.adults + stay.children} guests
                              </p>
                            </td>

                            <td className="px-4 py-4">
                              <p className="font-medium text-[#192B35]">
                                {stay.allocatedRooms.length > 0
                                  ? stay.allocatedRooms.map((r) => `#${r.roomNumber}`).join(", ")
                                  : "Not Allocated"}
                              </p>
                              <p className="mt-0.5 text-[11px] text-gray-500">
                                {stay.roomTypeName}
                              </p>
                            </td>

                            <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                              {formatShortDate(stay.checkInDate)}
                            </td>

                            <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                              {formatShortDate(stay.checkOutDate)}
                            </td>

                            <td className="px-4 py-4">
                              <span
                                className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${
                                  stay.status === "confirmed"
                                    ? "bg-[#DCE7F2] text-[#284E73]"
                                    : stay.status === "checked_in"
                                      ? "bg-[#E2E9E0] text-[#35553A]"
                                      : "bg-[#EEEAE3] text-[#4C4943]"
                                }`}
                              >
                                {stay.status === "confirmed"
                                  ? "Awaiting Check-in"
                                  : stay.status === "checked_in"
                                    ? "Currently Staying"
                                    : "Completed"}
                              </span>
                            </td>

                            <td className="px-4 py-4 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedId(stay.id);
                                  setModalError("");
                                  setModalFeedback("");
                                  setConfirmCheckOutOpen(false);
                                }}
                                className="min-h-[40px] rounded-lg bg-[#192B35] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#34464E]"
                              >
                                Details
                              </button>
                            </td>
                          </tr>
                        ))}

                      {!loading && filteredStays.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-sm text-gray-500">
                            No confirmed, checked-in, or completed reservations found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {!loading && (
                  <Pagination
                    currentPage={safePage}
                    totalItems={filteredStays.length}
                    pageSize={pageSize}
                    onPageChange={setPage}
                    itemLabel="stays"
                    className="mt-4"
                  />
                )}
              </div>
            </div>
          </section>

          {/* ROOM STATUS INFORMATION */}
          <section className="min-w-0">
            <div className="mb-4">
              <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-3xl">
                Room Status Overview
              </h2>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
              <div className="min-w-0 rounded-xl border border-[#E7E0D5] border-t-4 border-t-[#192B35] bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-600">Occupied</p>
                <p className="mt-1 text-2xl font-semibold text-[#192B35]">{totalOccupied}</p>
              </div>

              <div className="min-w-0 rounded-xl border border-[#E7E0D5] border-t-4 border-t-[#C6A46A] bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-600">Reserved</p>
                <p className="mt-1 text-2xl font-semibold text-[#785E33]">{totalReserved}</p>
              </div>

              <div className="min-w-0 rounded-xl border border-[#E7E0D5] border-t-4 border-t-[#A5B1A0] bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-600">Ready for Use</p>
                <p className="mt-1 text-2xl font-semibold text-[#35553A]">{totalAvailable}</p>
              </div>

              <div className="min-w-0 rounded-xl border border-[#E7E0D5] border-t-4 border-t-[#C9897E] bg-white p-4 shadow-sm">
                <p className="text-xs text-gray-600">Needs Cleaning</p>
                <p className="mt-1 text-2xl font-semibold text-[#9F3D31]">{totalDirty}</p>
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border border-[#E7E0D5] bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {activeRooms.map((room) => {
                  const badge = getRoomBadge(room);
                  return (
                    <div
                      key={room.id}
                      className={`flex min-h-[100px] min-w-0 flex-col items-center justify-center rounded-xl p-3 text-center transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:rounded-2xl ${badge.style}`}
                    >
                      <p className="text-lg font-bold sm:text-xl">{room.roomNumber}</p>
                      <p className="mt-0.5 text-xs opacity-85">{room.roomTypeName}</p>
                      <p className="mt-1.5 text-[11px] font-semibold">{badge.label}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* RESERVATION DETAILS MODAL */}
      {selectedStay && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
          onClick={() => setSelectedId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="my-auto max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:rounded-3xl sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex min-w-0 items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-[#785E33]">
                  Front Desk Check-in / Check-out
                </p>
                <h2 className="mt-2 break-words font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  {selectedStay.guestName}
                </h2>
                <p className="mt-1 text-sm text-gray-500">{selectedStay.reservationCode}</p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl text-gray-500 hover:bg-gray-100"
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            {modalFeedback && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-4 py-3 text-xs font-medium text-[#35553A]"
              >
                {modalFeedback}
              </div>
            )}

            {modalError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {modalError}
              </div>
            )}

            <div className="mt-5 grid min-w-0 grid-cols-1 gap-3 sm:mt-6 sm:grid-cols-2 sm:gap-4">
              <div className="min-w-0 rounded-xl bg-[#F8F6F1] p-4 sm:rounded-2xl sm:p-5">
                <h3 className="mb-3 text-sm font-semibold text-[#192B35]">Guest Information</h3>
                <p className="text-xs text-gray-500">Email</p>
                <p className="mt-1 break-all text-sm text-[#192B35]">{selectedStay.guestEmail}</p>
                <p className="mt-3 text-xs text-gray-500">Phone Number</p>
                <p className="mt-1 text-sm text-[#192B35]">{selectedStay.guestPhone}</p>
                <p className="mt-3 text-xs text-gray-500">Guests</p>
                <p className="mt-1 text-sm text-[#192B35]">
                  {selectedStay.adults} adults
                  {selectedStay.children > 0 ? `, ${selectedStay.children} children` : ""}
                </p>
              </div>

              <div className="min-w-0 rounded-xl bg-[#F8F6F1] p-4 sm:rounded-2xl sm:p-5">
                <h3 className="mb-3 text-sm font-semibold text-[#192B35]">Room Information</h3>
                <p className="text-xs text-gray-500">Room Type</p>
                <p className="mt-1 text-sm font-medium text-[#192B35]">
                  {selectedStay.roomTypeName}
                </p>
                <p className="mt-3 text-xs text-gray-500">Allocated Unit(s)</p>
                <p className="mt-1 text-sm font-semibold text-[#192B35]">
                  {selectedStay.allocatedRooms.length > 0
                    ? selectedStay.allocatedRooms
                        .map((r) => `#${r.roomNumber} (${r.housekeepingStatus})`)
                        .join(", ")
                    : "Not Allocated"}
                </p>
                <p className="mt-3 text-xs text-gray-500">Dates</p>
                <p className="mt-1 text-sm text-[#192B35]">
                  {formatShortDate(selectedStay.checkInDate)} →{" "}
                  {formatShortDate(selectedStay.checkOutDate)}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[#E7E0D5] p-4 sm:mt-6 sm:rounded-2xl sm:p-5">
              <div className="flex justify-between gap-4 text-sm font-semibold text-[#192B35]">
                <span>Total Bill ({selectedStay.nights} nights)</span>
                <span>{formatRupiah(selectedStay.totalAmount)}</span>
              </div>
              <p className="mt-1 text-xs text-gray-600">
                Payment Status:{" "}
                <strong className="capitalize">{selectedStay.payment?.status ?? "unpaid"}</strong>
              </p>
            </div>

            <div className="mt-5">
              {selectedStay.status === "confirmed" && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleCheckIn(selectedStay.id)}
                  className="min-h-[48px] w-full rounded-xl bg-[#192B35] px-5 text-sm font-semibold text-[#E5CC9F] transition hover:bg-[#34464E] disabled:opacity-50"
                >
                  {actionBusy ? "Processing Check-in..." : "Confirm Check-in"}
                </button>
              )}

              {selectedStay.status === "checked_in" &&
                (!confirmCheckOutOpen ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setConfirmCheckOutOpen(true)}
                    className="min-h-[48px] w-full rounded-xl bg-[#C6A46A] px-5 text-sm font-semibold text-[#192B35] transition hover:bg-[#D5B77F]"
                  >
                    Process Check-out
                  </button>
                ) : (
                  <div className="rounded-xl border border-[#E2D8C8] bg-[#FAF7F1] p-4">
                    <p className="text-xs font-semibold text-[#192B35] sm:text-sm">
                      Confirm check-out for {selectedStay.guestName}? Room will be flagged for
                      Housekeeping.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleCheckOut(selectedStay.id)}
                        className="min-h-[44px] flex-1 rounded-xl bg-[#192B35] px-4 text-xs font-semibold text-[#E5CC9F]"
                      >
                        {actionBusy ? "Completing..." : "Complete Check-out"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCheckOutOpen(false)}
                        className="min-h-[44px] flex-1 rounded-xl border border-[#E2D8C8] bg-white px-4 text-xs font-semibold text-[#192B35]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}

              {selectedStay.status === "completed" && (
                <div className="rounded-xl bg-[#EEF5EC] p-4 text-center text-xs font-medium text-[#35553A] sm:text-sm">
                  Check-out is complete. The room is marked as Needs Cleaning and queued for
                  housekeeping.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="mt-3 min-h-[44px] w-full rounded-xl border border-gray-200 px-5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
