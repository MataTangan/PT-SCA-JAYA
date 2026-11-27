"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import HousekeepingSidebar from "@/components/housekeeping/Sidebar";
import HousekeepingTopbar from "@/components/housekeeping/Topbar";
import Pagination from "@/components/ui/Pagination";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  createHousekeepingTask,
  formatShortDate,
  listHousekeepingTasks,
  listRooms,
  updateHousekeepingTask,
  useHotelRefreshSignal,
  type HousekeepingStatus,
  type HousekeepingTaskItem,
  type HousekeepingTaskType,
  type RoomUnitItem,
} from "@/lib/hotelService";
import { isStaffRole, useAuthSession } from "@/lib/rbac";

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "dirty", label: "Dirty" },
  { value: "cleaning", label: "Cleaning" },
  { value: "clean", label: "Clean" },
];

const TASK_TYPE_OPTIONS: { value: HousekeepingTaskType; label: string }[] = [
  { value: "checkout_clean", label: "Check-out Clean" },
  { value: "stayover_clean", label: "Stayover Clean" },
  { value: "deep_clean", label: "Deep Clean" },
  { value: "inspection", label: "Room Inspection" },
];

export default function HousekeepingTasks() {
  const { session } = useAuthSession();
  const canCreateTasks = isStaffRole(session?.role);
  const refreshSignal = useHotelRefreshSignal();
  const [tasks, setTasks] = useState<HousekeepingTaskItem[]>([]);
  const [rooms, setRooms] = useState<RoomUnitItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTaskRoomId, setNewTaskRoomId] = useState("");
  const [newTaskType, setNewTaskType] = useState<HousekeepingTaskType>("stayover_clean");
  const [newTaskNotes, setNewTaskNotes] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([listHousekeepingTasks(), listRooms()])
      .then(([taskRows, roomRows]) => {
        if (!cancelled) {
          setTasks(taskRows);
          setRooms(roomRows);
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

  useEffect(() => {
    if (!showCreateModal) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setShowCreateModal(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreateModal]);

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

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTasks = filteredTasks.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeRooms = useMemo(() => rooms.filter((r) => r.isActive), [rooms]);
  const roomOptions = useMemo(
    () =>
      activeRooms.map((r) => ({
        value: r.id,
        label: `Room #${r.roomNumber} · ${r.roomTypeName}`,
        hint: `Floor ${r.floor}`,
      })),
    [activeRooms],
  );

  async function reloadData() {
    const [taskRows, roomRows] = await Promise.all([listHousekeepingTasks(), listRooms()]);
    setTasks(taskRows);
    setRooms(roomRows);
  }

  async function handleUpdateStatus(task: HousekeepingTaskItem, nextStatus: HousekeepingStatus) {
    setBusyId(task.id);
    setErrorMsg("");
    setFeedback("");
    try {
      await updateHousekeepingTask({ taskId: task.id, status: nextStatus });
      await reloadData();
      setFeedback(`Room #${task.roomNumber} marked as ${nextStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to update task status.");
    } finally {
      setBusyId(null);
    }
  }

  function openCreateTaskModal() {
    setModalError("");
    setNewTaskRoomId(activeRooms[0]?.id ?? "");
    setNewTaskType("stayover_clean");
    setNewTaskNotes("");
    setShowCreateModal(true);
  }

  async function handleCreateTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newTaskRoomId) {
      setModalError("Please select a room unit.");
      return;
    }
    setCreatingTask(true);
    setModalError("");
    setFeedback("");
    try {
      await createHousekeepingTask({
        roomId: newTaskRoomId,
        taskType: newTaskType,
        notes: newTaskNotes,
      });
      await reloadData();
      setShowCreateModal(false);
      setPage(1);
      setFeedback("New cleaning task created and room status updated to Dirty.");
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Unable to create cleaning task.");
    } finally {
      setCreatingTask(false);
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
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
                Room Tasks
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
                Update room cleaning tasks from Dirty to Cleaning and Clean.
              </p>
            </div>

            {canCreateTasks && (
              <button
                type="button"
                disabled={activeRooms.length === 0}
                onClick={openCreateTaskModal}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#C6A46A] px-5 text-xs font-semibold text-[#192B35] transition hover:bg-[#B8955D] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              >
                + Create Cleaning Task
              </button>
            )}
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
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search room or note..."
                  className="h-11 rounded-xl border border-[#E5D9C8] bg-[#FFFDFA] px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                />
                <div className="w-full sm:w-48">
                  <SelectDropdown
                    value={statusFilter}
                    onChange={(val) => {
                      setStatusFilter(val);
                      setPage(1);
                    }}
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
                      paginatedTasks.map((task) => (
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

              {!loading && (
                <div className="px-4 pb-4 sm:px-5">
                  <Pagination
                    currentPage={safePage}
                    totalItems={filteredTasks.length}
                    pageSize={pageSize}
                    onPageChange={setPage}
                    itemLabel="tasks"
                  />
                </div>
              )}
            </div>
          </section>

          {/* All Room Units Status */}
          <section className="min-w-0">
            <div className="mb-4">
              <h2 className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl">
                All Room Units Status
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-gray-600 sm:text-sm">
                Live occupancy and cleanliness status across every active hotel room.
              </p>
            </div>

            <div className="rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:p-5">
              {activeRooms.length === 0 ? (
                <p className="py-6 text-center text-xs text-gray-500">No active rooms found.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {activeRooms.map((room) => {
                    const hkBadge =
                      room.housekeepingStatus === "clean"
                        ? "bg-[#E2E9E0] text-[#35553A]"
                        : room.housekeepingStatus === "cleaning"
                          ? "bg-[#F4E7C9] text-[#785E33]"
                          : "bg-[#F3DAD5] text-[#9F3D31]";
                    return (
                      <div
                        key={room.id}
                        className="rounded-xl border border-[#E2D8C8] bg-white p-3 text-center"
                      >
                        <p className="text-base font-bold text-[#192B35]">#{room.roomNumber}</p>
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          Floor {room.floor} · {room.roomTypeName}
                        </p>
                        <div className="mt-2 flex flex-col gap-1">
                          <span className="rounded-full bg-[#F5F0E8] px-2 py-0.5 text-[10px] font-medium capitalize text-[#192B35]">
                            {room.occupancyStatus}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${hkBadge}`}
                          >
                            {room.housekeepingStatus}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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

      {/* CREATE CLEANING TASK MODAL */}
      {canCreateTasks && showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hk-create-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/45 p-3 sm:p-4"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="my-auto w-full max-w-md rounded-[20px] bg-[#FFFDFA] p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2
                  id="hk-create-modal-title"
                  className="font-heading text-xl font-semibold text-[#192B35] sm:text-2xl"
                >
                  Create Cleaning Task
                </h2>
                <p className="mt-1 text-xs text-gray-600">
                  Flag a room for cleaning or inspection.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-2xl text-gray-500 hover:bg-[#F5F0E8]"
              >
                ×
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#192B35]">Room Unit</p>
                <SelectDropdown
                  value={newTaskRoomId}
                  onChange={setNewTaskRoomId}
                  options={roomOptions}
                  ariaLabel="Select room unit"
                  buttonClassName="bg-white border-[#DED8CE]"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-[#192B35]">Task Type</p>
                <SelectDropdown
                  value={newTaskType}
                  onChange={(val) => setNewTaskType(val as HousekeepingTaskType)}
                  options={TASK_TYPE_OPTIONS}
                  ariaLabel="Select task type"
                  buttonClassName="bg-white border-[#DED8CE]"
                />
              </div>

              <div>
                <label
                  htmlFor="hk-task-notes"
                  className="mb-1.5 block text-xs font-medium text-[#192B35]"
                >
                  Notes (Optional)
                </label>
                <textarea
                  id="hk-task-notes"
                  rows={3}
                  value={newTaskNotes}
                  onChange={(e) => setNewTaskNotes(e.target.value)}
                  placeholder="e.g. Guest requested fresh towels and deep clean..."
                  className="w-full rounded-xl border border-[#DED8CE] bg-white p-3 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="flex flex-col-reverse justify-end gap-2 pt-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="min-h-[44px] rounded-xl border border-[#DED8CE] px-4 text-xs font-medium text-[#575148] hover:bg-[#F5F0E8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTask}
                  className="min-h-[44px] rounded-xl bg-[#192B35] px-5 text-xs font-semibold text-[#E5CC9F] transition hover:bg-[#2a424f] disabled:opacity-60"
                >
                  {creatingTask ? "Creating..." : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
