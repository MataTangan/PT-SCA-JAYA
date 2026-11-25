"use client";

import { useEffect, useMemo, useState } from "react";
import HousekeepingSidebar from "@/components/housekeeping/Sidebar";
import HousekeepingTopbar from "@/components/housekeeping/Topbar";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  formatShortDate,
  listHousekeepingTasks,
  updateHousekeepingTask,
  useHotelRefreshSignal,
  type HousekeepingStatus,
  type HousekeepingTaskItem,
} from "@/lib/hotelService";

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "dirty", label: "Dirty" },
  { value: "cleaning", label: "Cleaning" },
  { value: "clean", label: "Clean" },
];

export default function HousekeepingTasks() {
  const refreshSignal = useHotelRefreshSignal();
  const [tasks, setTasks] = useState<HousekeepingTaskItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;

    listHousekeepingTasks()
      .then((rows) => {
        if (!cancelled) {
          setTasks(rows);
          setErrorMsg("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load housekeeping tasks.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const filteredTasks = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesStatus = statusFilter === "all" || t.status === statusFilter;
      const matchesKeyword =
        !keyword ||
        t.roomNumber.toLowerCase().includes(keyword) ||
        t.roomTypeName.toLowerCase().includes(keyword) ||
        (t.notes ?? "").toLowerCase().includes(keyword);
      return matchesStatus && matchesKeyword;
    });
  }, [tasks, statusFilter, search]);

  async function handleUpdateStatus(task: HousekeepingTaskItem, nextStatus: HousekeepingStatus) {
    setBusyId(task.id);
    setErrorMsg("");
    setFeedback("");
    try {
      await updateHousekeepingTask({ taskId: task.id, status: nextStatus });
      const rows = await listHousekeepingTasks();
      setTasks(rows);
      setFeedback(`Room #${task.roomNumber} marked as ${nextStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to update task status.");
    } finally {
      setBusyId(null);
    }
  }

  const totalCount = tasks.length;
  const pendingCount = tasks.filter((t) => t.status === "dirty" || t.status === "cleaning").length;
  const completedCount = tasks.filter((t) => t.status === "clean").length;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <HousekeepingSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <HousekeepingTopbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-6 px-4 pb-8 pt-4 sm:space-y-8 sm:px-6 sm:pb-10 md:px-8 md:pb-16 md:pt-6">
          {/* Header */}
          <section>
            <h1 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
              Room Tasks
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
              Update room cleaning tasks from Dirty to Cleaning and Clean.
            </p>
          </section>

          {feedback && (
            <div
              role="status"
              className="rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-4 py-3 text-xs font-medium text-[#35553A]"
            >
              {feedback}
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

          {/* Summary */}
          <section>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              {[
                { label: "Total Tasks", value: loading ? "..." : totalCount, color: "#C6A46A" },
                {
                  label: "Pending / Cleaning",
                  value: loading ? "..." : pendingCount,
                  color: "#A5B1A0",
                },
                { label: "Clean", value: loading ? "..." : completedCount, color: "#192B35" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] px-4 py-4 sm:rounded-[18px] sm:px-5 sm:py-5"
                  style={{ borderTop: `5px solid ${item.color}` }}
                >
                  <p className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                    {item.value}
                  </p>
                  <p className="mt-2 text-xs text-gray-700 sm:text-sm">{item.label}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Task List */}
          <section className="min-w-0">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Housekeeping Task List
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-gray-600 sm:text-sm">
                  Cleaning status synchronizes directly with Receptionist Check-in checks.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search room or note..."
                  className="h-11 rounded-xl border border-[#E5D9C8] bg-[#FFFDFA] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                />
                <div className="w-full sm:w-48">
                  <SelectDropdown
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={STATUS_FILTER_OPTIONS}
                    ariaLabel="Filter tasks by status"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] sm:rounded-[20px]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] text-left text-xs">
                  <thead className="bg-[#192B35] text-white">
                    <tr>
                      <th className="px-4 py-4 font-medium">Room</th>
                      <th className="px-4 py-4 font-medium">Type &amp; Task</th>
                      <th className="px-4 py-4 font-medium">Notes</th>
                      <th className="px-4 py-4 font-medium">Created</th>
                      <th className="px-4 py-4 font-medium">Status</th>
                      <th className="px-4 py-4 text-right font-medium">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#EFE8DC]">
                    {!loading &&
                      filteredTasks.map((task) => (
                        <tr key={task.id} className="transition hover:bg-[#FAF7F1]">
                          <td className="px-4 py-4">
                            <p className="font-semibold text-[#192B35]">#{task.roomNumber}</p>
                            <p className="text-[11px] text-gray-500">Floor {task.floor}</p>
                          </td>

                          <td className="px-4 py-4">
                            <p className="font-medium text-[#192B35]">{task.roomTypeName}</p>
                            <p className="text-[11px] capitalize text-gray-500">
                              {task.taskType.replace("_", " ")}
                            </p>
                          </td>

                          <td className="px-4 py-4 text-gray-700">{task.notes || "-"}</td>

                          <td className="whitespace-nowrap px-4 py-4 text-gray-600">
                            {formatShortDate(task.createdAt)}
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`inline-block rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
                                task.status === "clean"
                                  ? "bg-[#E2E9E0] text-[#35553A]"
                                  : task.status === "cleaning"
                                    ? "bg-[#F4E7C9] text-[#785E33]"
                                    : "bg-[#F3DAD5] text-[#9F3D31]"
                              }`}
                            >
                              {task.status}
                            </span>
                          </td>

                          <td className="px-4 py-4 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-2">
                              {task.status === "dirty" && (
                                <button
                                  type="button"
                                  disabled={busyId === task.id}
                                  onClick={() => handleUpdateStatus(task, "cleaning")}
                                  className="min-h-[38px] rounded-lg border border-[#C6A46A] px-3 text-xs font-semibold text-[#785E33] hover:bg-[#F4E7C9]"
                                >
                                  Start Cleaning
                                </button>
                              )}
                              {task.status !== "clean" && (
                                <button
                                  type="button"
                                  disabled={busyId === task.id}
                                  onClick={() => handleUpdateStatus(task, "clean")}
                                  className="min-h-[38px] rounded-lg bg-[#192B35] px-3 text-xs font-semibold text-[#E5CC9F] hover:bg-[#2a424f]"
                                >
                                  Mark Clean
                                </button>
                              )}
                              {task.status === "clean" && (
                                <button
                                  type="button"
                                  disabled={busyId === task.id}
                                  onClick={() => handleUpdateStatus(task, "dirty")}
                                  className="min-h-[38px] rounded-lg border border-gray-300 px-3 text-xs font-medium text-gray-700 hover:bg-gray-100"
                                >
                                  Re-flag Dirty
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}

                    {!loading && filteredTasks.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center">
                          <p className="text-sm font-semibold text-[#192B35]">
                            No Housekeeping Tasks Match Filter
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            Tasks appear automatically when guests check out.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Information */}
          <section className="rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:rounded-[18px] sm:p-6">
            <h3 className="font-heading text-base font-semibold text-[#192B35] sm:text-lg">
              Housekeeping Workflow Note
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
              Cleaning tasks are automatically created when Receptionist processes a guest
              check-out. Marking a room Clean immediately unlocks it for the next guest check-in.
            </p>
          </section>

          <footer className="border-t border-[#E2D8C8] pt-5 text-center sm:pt-6">
            <p className="text-[10px] tracking-[0.2em] text-gray-500">
              © 2026 SCA JAYA HOTEL. ALL RIGHTS RESERVED.
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}
