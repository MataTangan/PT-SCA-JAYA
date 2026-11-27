"use client";

import { useEffect, useMemo, useState } from "react";
import AdminSidebar from "@/components/admin/Sidebar";
import AdminTopbar from "@/components/admin/Topbar";
import Pagination from "@/components/ui/Pagination";
import SelectDropdown from "@/components/ui/SelectDropdown";
import { downloadCsv, formatExportTimestamp, type CsvColumn } from "@/lib/exportReport";
import {
  formatRupiah,
  formatShortDate,
  getOccupancyReport,
  getRevenueReport,
  todayIso,
  useHotelRefreshSignal,
  type OccupancyDayRow,
  type OccupancyReportData,
  type ReservationItem,
  type RevenueReportData,
} from "@/lib/hotelService";
import { canViewFinancialReports, getRoleDisplayLabel, useAuthSession } from "@/lib/rbac";

type Tab = "occupancy" | "transactions";

const PAYMENT_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Unpaid" },
];

const OCCUPANCY_CSV_COLUMNS: CsvColumn<OccupancyDayRow>[] = [
  { header: "Date", value: (row) => row.date },
  { header: "Occupied Rooms", value: (row) => row.occupied },
  { header: "Reserved Rooms", value: (row) => row.reserved },
  { header: "Available Rooms", value: (row) => row.available },
  { header: "Occupancy (%)", value: (row) => row.occupancyPct },
];

const TRANSACTION_CSV_COLUMNS: CsvColumn<ReservationItem>[] = [
  { header: "Reservation Code", value: (row) => row.reservationCode },
  { header: "Guest Name", value: (row) => row.guestName },
  { header: "Guest Email", value: (row) => row.guestEmail },
  { header: "Room Type", value: (row) => row.roomTypeName },
  { header: "Check-in", value: (row) => row.checkInDate },
  { header: "Check-out", value: (row) => row.checkOutDate },
  { header: "Reservation Status", value: (row) => row.status },
  { header: "Payment Method", value: (row) => row.payment?.method ?? "-" },
  { header: "Payment Status", value: (row) => row.payment?.status ?? "unpaid" },
  {
    header: "Paid At",
    value: (row) => (row.payment?.paidAt ? row.payment.paidAt.slice(0, 10) : "-"),
  },
  { header: "Total Amount (IDR)", value: (row) => row.totalAmount },
];

function getMonthStart(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

function formatReservationStatus(status: ReservationItem["status"]): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "confirmed":
      return "Confirmed";
    case "checked_in":
      return "Checked In";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
  }
}

export default function AdminReportsPage() {
  const { session } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();
  const canViewFinancials = canViewFinancialReports(session?.role);

  const [activeTab, setActiveTab] = useState<Tab>("occupancy");
  const effectiveTab: Tab =
    activeTab === "transactions" && !canViewFinancials ? "occupancy" : activeTab;

  const [startDate, setStartDate] = useState(getMonthStart);
  const [endDate, setEndDate] = useState(todayIso);

  const [appliedStart, setAppliedStart] = useState(getMonthStart);
  const [appliedEnd, setAppliedEnd] = useState(todayIso);

  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [occPage, setOccPage] = useState(1);
  const [txPage, setTxPage] = useState(1);
  const [dateError, setDateError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [exportStatus, setExportStatus] = useState("");
  const [loading, setLoading] = useState(true);

  const [occupancyReport, setOccupancyReport] = useState<OccupancyReportData | null>(null);
  const [revenueReport, setRevenueReport] = useState<RevenueReportData | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadReports = async () => {
      try {
        const occPromise = getOccupancyReport({ from: appliedStart, to: appliedEnd });
        const revPromise = canViewFinancials
          ? getRevenueReport({ from: appliedStart, to: appliedEnd })
          : Promise.resolve(null);

        const [occ, rev] = await Promise.all([occPromise, revPromise]);
        if (cancelled) return;
        setOccupancyReport(occ);
        setRevenueReport(rev);
        setLoadError("");
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Unable to load report data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadReports();
    return () => {
      cancelled = true;
    };
  }, [appliedStart, appliedEnd, canViewFinancials, refreshSignal]);

  const filteredOccupancyRows = useMemo(() => {
    const rows = occupancyReport?.dailyRows ?? [];
    const keyword = search.trim();
    if (!keyword) return rows;
    return rows.filter((item) => item.date.includes(keyword));
  }, [occupancyReport, search]);

  const filteredTransactions = useMemo(() => {
    const rows = revenueReport?.transactions ?? [];
    const keyword = search.trim().toLowerCase();
    return rows.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.reservationCode.toLowerCase().includes(keyword) ||
        item.guestName.toLowerCase().includes(keyword) ||
        item.roomTypeName.toLowerCase().includes(keyword);

      const isPaid = item.payment?.status === "paid";
      const matchesPayment =
        paymentFilter === "all" || (paymentFilter === "paid" ? isPaid : !isPaid);

      return matchesSearch && matchesPayment;
    });
  }, [revenueReport, search, paymentFilter]);

  const transactionSummary = useMemo(() => {
    const paidRows = filteredTransactions.filter((item) => item.payment?.status === "paid");
    const unpaidRows = filteredTransactions.filter((item) => item.payment?.status !== "paid");
    return {
      total: filteredTransactions.length,
      paid: paidRows.reduce((sum, item) => sum + item.totalAmount, 0),
      unpaid: unpaidRows.reduce((sum, item) => sum + item.totalAmount, 0),
    };
  }, [filteredTransactions]);

  const occPageSize = 10;
  const totalOccPages = Math.max(1, Math.ceil(filteredOccupancyRows.length / occPageSize));
  const safeOccPage = Math.min(occPage, totalOccPages);
  const paginatedOccupancyRows = filteredOccupancyRows.slice(
    (safeOccPage - 1) * occPageSize,
    safeOccPage * occPageSize,
  );

  const txPageSize = 5;
  const totalTxPages = Math.max(1, Math.ceil(filteredTransactions.length / txPageSize));
  const safeTxPage = Math.min(txPage, totalTxPages);
  const paginatedTransactions = filteredTransactions.slice(
    (safeTxPage - 1) * txPageSize,
    safeTxPage * txPageSize,
  );

  function applyDateFilter() {
    if (!startDate || !endDate) {
      setDateError("Start and end dates are required.");
      return;
    }
    if (startDate > endDate) {
      setDateError("The start date cannot be later than the end date.");
      return;
    }

    setDateError("");
    setExportStatus("");
    setLoading(true);
    setOccPage(1);
    setTxPage(1);
    setAppliedStart(startDate);
    setAppliedEnd(endDate);
  }

  function handleExportCsv() {
    const timestamp = formatExportTimestamp();
    if (effectiveTab === "transactions" && canViewFinancials) {
      if (filteredTransactions.length === 0) return;
      const filename = `financial-transactions_${appliedStart}_${appliedEnd}_${timestamp}.csv`;
      downloadCsv(filename, filteredTransactions, TRANSACTION_CSV_COLUMNS);
      setExportStatus(`Exported ${filteredTransactions.length} transaction rows to ${filename}.`);
      return;
    }

    if (filteredOccupancyRows.length === 0) return;
    const filename = `occupancy-report_${appliedStart}_${appliedEnd}_${timestamp}.csv`;
    downloadCsv(filename, filteredOccupancyRows, OCCUPANCY_CSV_COLUMNS);
    setExportStatus(
      `Exported ${filteredOccupancyRows.length} daily occupancy rows to ${filename}.`,
    );
  }

  function handlePrintReport() {
    if (typeof window === "undefined") return;
    window.print();
  }

  const canExportCurrentTab =
    !loading &&
    (effectiveTab === "transactions"
      ? canViewFinancials && filteredTransactions.length > 0
      : filteredOccupancyRows.length > 0);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <AdminSidebar />

      <div className="print-main-shell min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <AdminTopbar />

        <div className="no-print h-[60px] md:h-[50px]" aria-hidden="true" />

        <main className="w-full min-w-0 px-4 pb-6 pt-5 sm:px-6 md:px-6 md:pt-6 lg:px-8">
          <div className="print-card min-w-0 rounded-2xl border border-[#E8DED0] bg-[#FFFDFA] px-3 pb-5 pt-4 sm:px-5 lg:px-7">
            {/* Print-Only Formal Header */}
            <header className="print-only mb-5 border-b border-[#D8CFC1] pb-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#785E33]">
                SCA JAYA HOTEL · OFFICIAL REPORT
              </p>
              <h1 className="mt-1 text-2xl font-bold text-[#192B35]">
                {effectiveTab === "transactions"
                  ? "Financial Revenue & Transactions Report"
                  : "Room Occupancy Operational Report"}
              </h1>
              <div className="mt-2 flex flex-wrap gap-6 text-xs text-[#4A433A]">
                <span>
                  Period: {formatShortDate(appliedStart)} to {formatShortDate(appliedEnd)}
                </span>
                <span>
                  Prepared by: {session?.name ?? "Administrator"} (
                  {getRoleDisplayLabel(session?.role)})
                </span>
                <span>Generated: {formatShortDate(todayIso())}</span>
              </div>
            </header>

            {/* Page Intro & Export Actions */}
            <div className="no-print mb-5 flex flex-col justify-between gap-4 border-b border-[#EEEAE3] pb-4 lg:flex-row lg:items-center">
              <div>
                <h1 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                  Hotel Reports &amp; Exports
                </h1>
                <p className="mt-1 text-xs text-[#615A50] sm:text-sm">
                  {canViewFinancials
                    ? "Analyze occupancy and financial revenue, then export clean CSV or print-ready PDF reports."
                    : "Review operational occupancy across dates and export CSV or print-ready PDF reports."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={!canExportCurrentTab}
                  className="min-h-[44px] rounded-xl bg-[#192B35] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2A4250] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                >
                  Export CSV
                </button>

                <button
                  type="button"
                  onClick={handlePrintReport}
                  disabled={loading}
                  className="min-h-[44px] rounded-xl border border-[#C6A46A] bg-[#FAF4E8] px-4 py-2 text-xs font-semibold text-[#192B35] transition hover:bg-[#F2E5CE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                >
                  Print / Export PDF
                </button>
              </div>
            </div>

            {exportStatus && (
              <div
                role="status"
                className="no-print mb-4 rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-4 py-2.5 text-xs font-medium text-[#35553A]"
              >
                {exportStatus}
              </div>
            )}

            {loadError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-[#DFB9B3] bg-[#FBEDED] px-4 py-3 text-xs font-medium text-[#8F4339]"
              >
                {loadError}
              </div>
            )}

            {/* Date Range Filter */}
            <div className="no-print mb-4 grid grid-cols-1 items-end gap-3 sm:flex sm:flex-wrap">
              <div className="flex min-w-0 flex-col gap-1">
                <label className="text-xs font-medium text-[#575148]">From</label>
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3 text-sm text-[#192B35] outline-none focus:border-[#C6A46A] sm:w-[165px]"
                />
              </div>

              <div className="flex min-w-0 flex-col gap-1">
                <label className="text-xs font-medium text-[#575148]">To</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3 text-sm text-[#192B35] outline-none focus:border-[#C6A46A] sm:w-[165px]"
                />
              </div>

              <button
                type="button"
                onClick={applyDateFilter}
                className="min-h-[44px] w-full rounded-xl bg-[#C6A46A] px-5 text-sm font-semibold text-[#192B35] transition hover:bg-[#B8955D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#192B35] sm:w-auto"
              >
                Apply Period
              </button>
            </div>

            {dateError && (
              <p role="alert" className="no-print mb-4 text-xs font-medium text-[#8F4339]">
                {dateError}
              </p>
            )}

            {/* Report Tabs */}
            <div className="no-print mb-5 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("occupancy");
                  setSearch("");
                  setOccPage(1);
                  setExportStatus("");
                }}
                className={`min-h-[44px] rounded-xl border px-4 py-2.5 text-sm font-semibold transition sm:px-5 ${
                  effectiveTab === "occupancy"
                    ? "border-[#192B35] bg-[#192B35] text-white"
                    : "border-[#E5D9C8] bg-white text-[#192B35] hover:bg-[#F7F3EC]"
                }`}
              >
                Room Occupancy
              </button>

              {canViewFinancials ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("transactions");
                    setSearch("");
                    setTxPage(1);
                    setExportStatus("");
                  }}
                  className={`min-h-[44px] rounded-xl border px-4 py-2.5 text-sm font-semibold transition sm:px-5 ${
                    effectiveTab === "transactions"
                      ? "border-[#192B35] bg-[#192B35] text-white"
                      : "border-[#E5D9C8] bg-white text-[#192B35] hover:bg-[#F7F3EC]"
                  }`}
                >
                  Transactions &amp; Payments (Financial)
                </button>
              ) : (
                <span className="inline-flex min-h-[44px] items-center rounded-xl border border-dashed border-[#E2D8C8] bg-[#FAF7F1] px-4 py-2.5 text-xs font-medium text-[#615A50]">
                  Financial Revenue Reports (Super Admin Only)
                </span>
              )}
            </div>

            {/* OCCUPANCY TAB */}
            {effectiveTab === "occupancy" && (
              <>
                <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 md:gap-4">
                  <div className="rounded-2xl border border-[#E8DED0] border-t-[5px] border-t-[#C6A46A] bg-white p-4 sm:p-5">
                    <p className="text-3xl font-semibold text-[#192B35]">
                      {loading ? "..." : `${occupancyReport?.occupancyRate ?? 0}%`}
                    </p>
                    <p className="mt-1 text-sm text-[#615A50]">Average Occupancy</p>
                  </div>

                  <div className="rounded-2xl border border-[#E8DED0] border-t-[5px] border-t-[#A5B1A0] bg-white p-4 sm:p-5">
                    <p className="text-3xl font-semibold text-[#192B35]">
                      {loading ? "..." : (occupancyReport?.days ?? 0)}
                    </p>
                    <p className="mt-1 text-sm text-[#615A50]">Days in Period</p>
                  </div>

                  <div className="rounded-2xl border border-[#E8DED0] border-t-[5px] border-t-[#192B35] bg-white p-4 sm:col-span-2 sm:p-5 md:col-span-1">
                    <p className="text-3xl font-semibold text-[#192B35]">
                      {loading ? "..." : (occupancyReport?.totalRooms ?? 0)}
                    </p>
                    <p className="mt-1 text-sm text-[#615A50]">Active Rooms</p>
                  </div>
                </div>

                {/* Search */}
                <div className="no-print mb-4 flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    placeholder="Filter by date (YYYY-MM-DD)..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setOccPage(1);
                    }}
                    className="min-h-[44px] w-full max-w-none rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm outline-none focus:border-[#C6A46A] sm:max-w-[280px]"
                  />
                </div>

                {/* Occupancy Table */}
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[650px] table-fixed text-left text-xs md:min-w-0">
                    <thead className="border-b border-[#E5D9C8] text-xs uppercase text-[#615A50]">
                      <tr>
                        <th className="w-[24%] px-3 py-4 font-medium">Date</th>
                        <th className="w-[15%] px-3 py-4 font-medium">Occupied</th>
                        <th className="w-[18%] px-3 py-4 font-medium">Reserved</th>
                        <th className="w-[18%] px-3 py-4 font-medium">Available</th>
                        <th className="w-[25%] px-3 py-4 font-medium">Occupancy</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#E8DED0]">
                      {loading ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-10 text-center text-[#6E655A]">
                            Calculating occupancy report...
                          </td>
                        </tr>
                      ) : paginatedOccupancyRows.length > 0 ? (
                        paginatedOccupancyRows.map((item) => (
                          <tr key={item.date} className="transition hover:bg-[#FAF7F1]">
                            <td className="px-3 py-4 font-medium text-[#192B35]">{item.date}</td>
                            <td className="px-3 py-4 text-[#192B35]">{item.occupied}</td>
                            <td className="px-3 py-4 text-[#192B35]">{item.reserved}</td>
                            <td className="px-3 py-4 text-[#192B35]">{item.available}</td>
                            <td className="px-3 py-4 text-[#192B35]">{item.occupancyPct}%</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-3 py-10 text-center text-[#6E655A]">
                            No occupancy data matches this period.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {!loading && (
                  <Pagination
                    currentPage={safeOccPage}
                    totalItems={filteredOccupancyRows.length}
                    pageSize={occPageSize}
                    onPageChange={setOccPage}
                    itemLabel="days"
                    className="mt-4"
                  />
                )}
              </>
            )}

            {/* TRANSACTIONS TAB (Super Admin only) */}
            {effectiveTab === "transactions" && canViewFinancials && (
              <>
                <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 md:gap-4">
                  <div className="rounded-2xl border border-[#E8DED0] border-t-[5px] border-t-[#C6A46A] bg-white p-4 sm:p-5">
                    <p className="text-3xl font-semibold text-[#192B35]">
                      {loading ? "..." : transactionSummary.total}
                    </p>
                    <p className="mt-1 text-sm text-[#615A50]">Filtered Transactions</p>
                  </div>

                  <div className="rounded-2xl border border-[#E8DED0] border-t-[5px] border-t-[#A5B1A0] bg-white p-4 sm:p-5">
                    <p className="break-words text-2xl font-semibold text-[#192B35]">
                      {loading ? "..." : formatRupiah(transactionSummary.paid)}
                    </p>
                    <p className="mt-1 text-sm text-[#615A50]">Paid Revenue</p>
                  </div>

                  <div className="rounded-2xl border border-[#E8DED0] border-t-[5px] border-t-[#192B35] bg-white p-4 sm:col-span-2 sm:p-5 md:col-span-1">
                    <p className="break-words text-2xl font-semibold text-[#192B35]">
                      {loading ? "..." : formatRupiah(transactionSummary.unpaid)}
                    </p>
                    <p className="mt-1 text-sm text-[#615A50]">Unpaid Receivables</p>
                  </div>
                </div>

                {/* Search and Payment Filter */}
                <div className="no-print mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <input
                    type="text"
                    placeholder="Search reservation code, guest, or room type..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setTxPage(1);
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 text-sm outline-none focus:border-[#C6A46A] sm:w-[290px]"
                  />

                  <SelectDropdown
                    ariaLabel="Filter payment status"
                    value={paymentFilter}
                    onChange={(val) => {
                      setPaymentFilter(val);
                      setTxPage(1);
                    }}
                    options={PAYMENT_FILTER_OPTIONS}
                    className="w-full sm:w-[190px]"
                  />
                </div>

                {/* Transaction Table */}
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[900px] table-fixed text-left text-xs md:min-w-0">
                    <thead className="border-b border-[#E5D9C8] text-xs uppercase text-[#615A50]">
                      <tr>
                        <th className="w-[14%] px-3 py-4 font-medium">Code</th>
                        <th className="w-[17%] px-3 py-4 font-medium">Guest</th>
                        <th className="w-[12%] px-3 py-4 font-medium">Room Type</th>
                        <th className="w-[21%] px-3 py-4 font-medium">Stay Dates</th>
                        <th className="w-[12%] px-3 py-4 font-medium">Status</th>
                        <th className="w-[10%] px-3 py-4 font-medium">Payment</th>
                        <th className="w-[14%] px-3 py-4 font-medium">Total</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#E8DED0]">
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="px-3 py-10 text-center text-[#6E655A]">
                            Loading financial transactions...
                          </td>
                        </tr>
                      ) : paginatedTransactions.length > 0 ? (
                        paginatedTransactions.map((item) => {
                          const isPaid = item.payment?.status === "paid";
                          return (
                            <tr key={item.id} className="transition hover:bg-[#FAF7F1]">
                              <td className="px-3 py-4 font-medium text-[#192B35]">
                                {item.reservationCode}
                              </td>
                              <td className="px-3 py-4 text-[#192B35]">{item.guestName}</td>
                              <td className="px-3 py-4 text-[#192B35]">{item.roomTypeName}</td>
                              <td className="px-3 py-4 text-[#192B35]">
                                {item.checkInDate} → {item.checkOutDate}
                              </td>
                              <td className="px-3 py-4">
                                <span
                                  className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                                    item.status === "checked_in"
                                      ? "bg-[#E2E9E0] text-[#35553A]"
                                      : item.status === "confirmed" || item.status === "pending"
                                        ? "bg-[#F4E7C9] text-[#785E33]"
                                        : "bg-[#EEEAE3] text-[#575148]"
                                  }`}
                                >
                                  {formatReservationStatus(item.status)}
                                </span>
                              </td>
                              <td className="px-3 py-4">
                                <span
                                  className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                                    isPaid
                                      ? "bg-[#E2E9E0] text-[#35553A]"
                                      : "bg-[#F3DAD5] text-[#8F4339]"
                                  }`}
                                >
                                  {isPaid ? "Paid" : "Unpaid"}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-3 py-4 font-medium text-[#192B35]">
                                {formatRupiah(item.totalAmount)}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-3 py-10 text-center text-[#6E655A]">
                            No transactions found for this period.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {!loading && (
                  <Pagination
                    currentPage={safeTxPage}
                    totalItems={filteredTransactions.length}
                    pageSize={txPageSize}
                    onPageChange={setTxPage}
                    itemLabel="transactions"
                    className="mt-4"
                  />
                )}
              </>
            )}

            <div className="mt-5 border-t border-[#E8DED0] pt-4">
              <p className="text-xs text-[#6E655A]">
                Report Period: {formatShortDate(appliedStart)} to {formatShortDate(appliedEnd)}
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
