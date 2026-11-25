"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import HousekeepingSidebar from "@/components/housekeeping/Sidebar";
import HousekeepingTopbar from "@/components/housekeeping/Topbar";
import {
  listHousekeepingTasks,
  updateHousekeepingTask,
  useHotelRefreshSignal,
  type HousekeepingStatus,
  type HousekeepingTaskItem,
} from "@/lib/hotelService";

export default function HousekeepingDashboard() {
  const refreshSignal = useHotelRefreshSignal();
  const [tasks, setTasks] = useState<HousekeepingTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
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

  async function handleStatusChange(taskId: string, status: HousekeepingStatus) {
    setBusyId(taskId);
    setErrorMsg("");
    try {
      await updateHousekeepingTask({ taskId, status });
      const rows = await listHousekeepingTasks();
      setTasks(rows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update task.");
    } finally {
      setBusyId(null);
    }
  }

  const totalTasks = tasks.length;
  const openTasks = tasks.filter((t) => t.status !== "clean");
  const completedCount = tasks.filter((t) => t.status === "clean").length;

  const summaryCards = [
    {
      label: "Total Tasks",
      value: loading ? "..." : String(totalTasks),
      color: "#C6A46A",
      note: "All housekeeping logs",
    },
    {
      label: "Open / Dirty",
      value: loading ? "..." : String(openTasks.length),
      color: "#A5B1A0",
      note: "Rooms awaiting or in cleaning",
    },
    {
      label: "Completed (Clean)",
      value: loading ? "..." : String(completedCount),
      color: "#192B35",
      note: "Rooms ready for guest check-in",
    },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <HousekeepingSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <HousekeepingTopbar />

        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-6 px-4 pb-8 pt-4 sm:space-y-8 sm:px-6 sm:pb-10 md:px-8 md:pb-16 md:pt-6">
          {/* Welcome Banner */}
          <section className="relative overflow-hidden rounded-[20px] bg-[#192B35] px-5 py-7 text-white shadow-md sm:rounded-[24px] sm:px-9 sm:py-9">
            <div className="relative z-10 max-w-3xl">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#E5CC9F] sm:text-xs">
                SCA JAYA HOTEL
              </p>

              <h1 className="font-heading text-2xl font-semibold sm:text-3xl">
                Welcome, Housekeeping!
              </h1>

              <p className="mt-3 max-w-2xl text-xs leading-relaxed text-white/80 sm:text-sm">
                Manage room cleaning tasks and mark rooms Clean so guests can be checked in by the
                front desk.
              </p>

              <Link
                href="/dashboard/housekeeping/tasks"
                className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#C6A46A] px-5 py-3 text-xs font-semibold text-[#192B35] transition hover:bg-[#D5B77F] sm:mt-6 sm:px-6 sm:text-sm"
              >
                View All Room Tasks
              </Link>
            </div>

            <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-[#C6A46A]/20" />
            <div className="pointer-events-none absolute -right-8 -top-12 h-56 w-56 rounded-full border border-[#C6A46A]/20" />
          </section>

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
            <div className="mb-4 sm:mb-5">
              <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                Task Summary
              </h2>
              <p className="mt-1 text-xs text-gray-600 sm:text-sm">
                Overview of room cleaning activities.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              {summaryCards.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] px-4 py-4 sm:rounded-[18px] sm:px-5 sm:py-5"
                  style={{ borderTop: `5px solid ${item.color}` }}
                >
                  <p className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                    {item.value}
                  </p>
                  <p className="mt-2 text-xs text-gray-700 sm:text-sm">{item.label}</p>
                  <p className="mt-1 text-[11px] text-gray-500 sm:text-xs">{item.note}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Open Tasks */}
          <section>
            <div className="mb-4 flex items-end justify-between gap-2 sm:gap-3">
              <div className="min-w-0">
                <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                  Rooms Needing Attention
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-gray-600 sm:text-sm">
                  Start cleaning or mark completed rooms as Clean.
                </p>
              </div>

              <Link
                href="/dashboard/housekeeping/tasks"
                className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap text-xs font-semibold text-[#785E33] transition hover:underline"
              >
                View All →
              </Link>
            </div>

            {loading ? (
              <div className="h-44 animate-pulse rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA]" />
            ) : openTasks.length === 0 ? (
              <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] px-4 py-10 text-center sm:rounded-[20px] sm:px-6 sm:py-16">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F5F0E8] text-xl text-[#785E33] sm:h-14 sm:w-14 sm:text-2xl">
                  ✦
                </div>

                <h3 className="mt-4 font-heading text-lg font-semibold text-[#192B35] sm:mt-5 sm:text-xl">
                  All Rooms Are Clean
                </h3>

                <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-gray-600 sm:mt-3 sm:text-sm">
                  No dirty or in-progress rooms right now. New checkout cleaning tasks appear here
                  automatically.
                </p>

                <Link
                  href="/dashboard/housekeeping/tasks"
                  className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#C6A46A] px-5 py-3 text-xs font-semibold text-[#192B35] shadow-sm transition hover:bg-[#D5B77F] sm:mt-7 sm:px-6 sm:text-sm"
                >
                  Open Task Board
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {openTasks.map((task) => (
                  <article
                    key={task.id}
                    className="flex flex-col justify-between rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#192B35]">
                          Room #{task.roomNumber} · Floor {task.floor}
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
                            task.status === "cleaning"
                              ? "bg-[#F4E7C9] text-[#785E33]"
                              : "bg-[#F3DAD5] text-[#9F3D31]"
                          }`}
                        >
                          {task.status}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-gray-600">
                        {task.roomTypeName} · {task.taskType.replace("_", " ")}
                      </p>

                      {task.notes && (
                        <p className="mt-2 rounded-lg bg-[#F7F3EC] px-3 py-2 text-xs text-gray-700">
                          {task.notes}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EFE8DC] pt-4">
                      {task.status === "dirty" && (
                        <button
                          type="button"
                          disabled={busyId === task.id}
                          onClick={() => handleStatusChange(task.id, "cleaning")}
                          className="min-h-[44px] flex-1 rounded-xl border border-[#C6A46A] bg-[#FAF7F1] px-4 text-xs font-semibold text-[#192B35] transition hover:bg-[#F4E7C9]"
                        >
                          Start Cleaning
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === task.id}
                        onClick={() => handleStatusChange(task.id, "clean")}
                        className="min-h-[44px] flex-1 rounded-xl bg-[#192B35] px-4 text-xs font-semibold text-[#E5CC9F] transition hover:bg-[#2a424f]"
                      >
                        Mark Clean
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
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
