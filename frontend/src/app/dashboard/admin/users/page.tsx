"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import AdminSidebar from "@/components/admin/Sidebar";
import AdminTopbar from "@/components/admin/Topbar";
import Pagination from "@/components/ui/Pagination";
import SelectDropdown from "@/components/ui/SelectDropdown";
import {
  deleteUserAccount,
  listUsers,
  saveUserAccount,
  useHotelRefreshSignal,
  type UserAccountItem,
} from "@/lib/hotelService";
import {
  canDeleteResources,
  canManageRolesAndPermissions,
  canManageStaffUsers,
  getRoleDisplayLabel,
  isCustomerRole,
  useAuthSession,
  type RoleSlug,
} from "@/lib/rbac";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

type Permission =
  | "dashboard"
  | "reservations"
  | "checkin"
  | "rooms"
  | "users"
  | "roles"
  | "reports"
  | "financial_reports"
  | "housekeeping";

const permissionOptions: { id: Permission; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "reservations", label: "Reservation Management" },
  { id: "checkin", label: "Check-in & Check-out" },
  { id: "rooms", label: "Room Management" },
  { id: "users", label: "Customer Account Management" },
  { id: "roles", label: "Staff & Role Administration" },
  { id: "reports", label: "Operational Reports" },
  { id: "financial_reports", label: "Financial Revenue Reports" },
  { id: "housekeeping", label: "Housekeeping Tasks" },
];

const rolePermissions: Record<RoleSlug, Permission[]> = {
  superadmin: [
    "dashboard",
    "reservations",
    "checkin",
    "rooms",
    "users",
    "roles",
    "reports",
    "financial_reports",
    "housekeeping",
  ],
  admin: [
    "dashboard",
    "reservations",
    "checkin",
    "rooms",
    "users",
    "reports",
    "financial_reports",
    "housekeeping",
  ],
  receptionist: ["dashboard", "reservations", "checkin"],
  housekeeping: ["dashboard", "housekeeping"],
  user: ["dashboard", "reservations"],
  guest: ["dashboard", "reservations"],
};

const roleStyles: Record<RoleSlug, string> = {
  superadmin: "bg-[#192B35] text-[#E5CC9F]",
  admin: "bg-[#E5E9EC] text-[#192B35]",
  receptionist: "bg-[#F4EBD9] text-[#785E33]",
  housekeeping: "bg-[#E7EEE5] text-[#35553A]",
  user: "bg-[#E9EEF3] text-[#2F4E63]",
  guest: "bg-[#F0E8F2] text-[#6B4E75]",
};

const ROLE_FILTER_OPTIONS = [
  { value: "all", label: "All Roles" },
  { value: "superadmin", label: "Super Admin" },
  { value: "admin", label: "Admin" },
  { value: "receptionist", label: "Receptionist" },
  { value: "housekeeping", label: "Housekeeping" },
  { value: "user", label: "User" },
  { value: "guest", label: "Guest" },
];

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const ACCOUNT_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const CUSTOMER_ROLE_OPTIONS = [
  { value: "user", label: "User (Customer)" },
  { value: "guest", label: "Guest (Legacy)" },
];

const ALL_ROLE_OPTIONS = [
  { value: "superadmin", label: "Super Admin" },
  { value: "admin", label: "Admin" },
  { value: "receptionist", label: "Receptionist" },
  { value: "housekeeping", label: "Housekeeping" },
  { value: "user", label: "User (Customer)" },
  { value: "guest", label: "Guest (Legacy)" },
];

export default function AdminUsersPage() {
  const { session } = useAuthSession();
  const refreshSignal = useHotelRefreshSignal();
  const canManageStaff = canManageStaffUsers(session?.role);
  const canManageRoles = canManageRolesAndPermissions(session?.role);
  const canDelete = canDeleteResources(session?.role);
  const supabaseLive = isSupabaseConfigured();

  const [users, setUsers] = useState<UserAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [modalError, setModalError] = useState("");
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccountItem | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    role: "user" as RoleSlug,
    status: "active" as "active" | "inactive",
  });

  useEffect(() => {
    let cancelled = false;

    listUsers()
      .then((rows) => {
        if (!cancelled) {
          setUsers(rows);
          setErrorMsg("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Unable to load user directory.");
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
    if (!showModal) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowModal(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showModal]);

  async function refreshUsers() {
    const rows = await listUsers();
    setUsers(rows);
  }

  const filteredUsers = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch =
        !keyword ||
        user.fullName.toLowerCase().includes(keyword) ||
        user.email.toLowerCase().includes(keyword) ||
        user.phone.toLowerCase().includes(keyword);

      const matchesRole = filterRole === "all" || user.role === filterRole;
      const matchesStatus =
        filterStatus === "all" || (filterStatus === "active" ? user.isActive : !user.isActive);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, filterRole, filterStatus]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeUsers = users.filter((user) => user.isActive).length;
  const inactiveUsers = users.filter((user) => !user.isActive).length;
  const assignableRoleOptions = canManageStaff ? ALL_ROLE_OPTIONS : CUSTOMER_ROLE_OPTIONS;

  function canEditAccount(target: UserAccountItem): boolean {
    if (canManageStaff) return true;
    return isCustomerRole(target.role);
  }

  function openAddModal() {
    setEditingUser(null);
    setModalError("");
    setForm({
      fullName: "",
      email: "",
      phone: "",
      role: "user",
      status: "active",
    });
    setShowModal(true);
  }

  function openEditModal(user: UserAccountItem) {
    if (!canEditAccount(user)) return;
    setEditingUser(user);
    setModalError("");
    setForm({
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.isActive ? "active" : "inactive",
    });
    setShowModal(true);
  }

  async function handleDeleteUser(user: UserAccountItem) {
    if (!canDelete || user.email === session?.email) return;
    setErrorMsg("");
    setFeedback("");
    try {
      await deleteUserAccount(user.id);
      await refreshUsers();
      setConfirmDeleteUserId(null);
      setFeedback(`Account ${user.fullName} deleted.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to delete user account.");
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setModalError("");
    setFeedback("");

    const fullName = form.fullName.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();

    if (!fullName || !email || !phone) {
      setModalError("Full name, email, and phone number are required.");
      return;
    }

    if (!canManageStaff && !isCustomerRole(form.role)) {
      setModalError("Only Super Admin can assign staff or administrator roles.");
      return;
    }

    setSubmitting(true);
    try {
      await saveUserAccount({
        id: editingUser?.id,
        fullName,
        email,
        phone,
        role: form.role,
        isActive: form.status === "active",
      });
      await refreshUsers();
      setShowModal(false);
      setFeedback(editingUser ? `Account ${fullName} updated.` : `Account ${fullName} created.`);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Unable to save user account.");
    } finally {
      setSubmitting(false);
    }
  }

  const effectivePermissions = rolePermissions[form.role] ?? rolePermissions.user;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <AdminSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <AdminTopbar />

        <div className="h-[60px] md:h-[50px]" aria-hidden="true" />

        <main className="w-full min-w-0 px-4 pb-10 pt-6 sm:px-6 md:px-8 md:pb-16 md:pt-8">
          {/* Page Title */}
          <section className="mb-7">
            <h1 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
              {canManageStaff ? "User & Role Management" : "Customer Account Management"}
            </h1>
            <p className="mt-1 text-[13px] text-[#615A50]">
              {canManageStaff
                ? "Full control over customer, staff, admin, and superadmin accounts and role assignments."
                : "View accounts and manage customer (User/Guest) profiles. Staff & Super Admin accounts are restricted to Super Admin."}
            </p>
          </section>

          {feedback && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-4 py-3 text-xs font-medium text-[#35553A]"
            >
              {feedback}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-[#DFB9B3] bg-[#FBEDED] px-4 py-3 text-xs font-medium text-[#8F4339]"
            >
              {errorMsg}
            </div>
          )}

          {/* User Summary */}
          <section className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Total Users", value: loading ? "..." : users.length, color: "#C6A46A" },
              { label: "Active Users", value: loading ? "..." : activeUsers, color: "#A5B1A0" },
              {
                label: "Inactive Users",
                value: loading ? "..." : inactiveUsers,
                color: "#C58A80",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] px-5 py-4"
                style={{ borderTop: `4px solid ${item.color}` }}
              >
                <p className="font-heading text-3xl font-semibold text-[#192B35]">{item.value}</p>
                <p className="mt-2 text-sm text-[#575148]">{item.label}</p>
              </div>
            ))}
          </section>

          {/* User Table */}
          <section className="min-w-0 rounded-[20px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:p-5 md:p-6">
            <div className="mb-6">
              <h2 className="font-heading text-xl font-semibold text-[#192B35]">User Directory</h2>
              <p className="mt-1 text-sm text-[#615A50]">
                User account information and role-based access settings.
              </p>
            </div>

            {/* Search and Filters */}
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <input
                type="text"
                placeholder="Search name, email, or phone number..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2 text-sm text-[#192B35] outline-none focus:border-[#C6A46A] sm:w-[260px]"
              />

              <SelectDropdown
                ariaLabel="Filter by role"
                value={filterRole}
                onChange={(val) => {
                  setFilterRole(val);
                  setPage(1);
                }}
                options={ROLE_FILTER_OPTIONS}
                className="w-full sm:w-[175px]"
              />

              <SelectDropdown
                ariaLabel="Filter by status"
                value={filterStatus}
                onChange={(val) => {
                  setFilterStatus(val);
                  setPage(1);
                }}
                options={STATUS_FILTER_OPTIONS}
                className="w-full sm:w-[165px]"
              />

              <button
                type="button"
                onClick={openAddModal}
                className="min-h-[44px] w-full rounded-xl bg-[#C6A46A] px-5 py-2.5 text-sm font-semibold text-[#192B35] transition hover:bg-[#B8955D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#192B35] sm:ml-auto sm:w-auto"
              >
                {canManageStaff ? "+ Add User" : "+ Add Customer"}
              </button>
            </div>

            {/* Table */}
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[780px] table-fixed text-left text-xs md:min-w-0">
                <thead className="border-b border-[#E2D8C8] text-[10px] uppercase text-[#615A50]">
                  <tr>
                    <th className="w-[6%] px-2 py-3 font-medium">No.</th>
                    <th className="w-[19%] px-2 py-3 font-medium">User Name</th>
                    <th className="w-[24%] px-2 py-3 font-medium">Email</th>
                    <th className="w-[14%] px-2 py-3 font-medium">Phone Number</th>
                    <th className="w-[14%] px-2 py-3 font-medium">Role</th>
                    <th className="w-[10%] px-2 py-3 font-medium">Status</th>
                    <th className="w-[13%] px-2 py-3 text-center font-medium">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-[#6E655A]">
                        Loading users...
                      </td>
                    </tr>
                  ) : paginatedUsers.length > 0 ? (
                    paginatedUsers.map((user, index) => {
                      const editable = canEditAccount(user);
                      const confirming = confirmDeleteUserId === user.id;

                      return (
                        <tr key={user.id} className="border-b border-[#EEEAE3] hover:bg-[#FAF9F6]">
                          <td className="px-2 py-4 text-[#615A50]">
                            {(safePage - 1) * pageSize + index + 1}
                          </td>
                          <td className="break-words px-2 py-4 font-semibold text-[#192B35]">
                            {user.fullName}
                          </td>
                          <td className="break-all px-2 py-4 text-[#575148]">{user.email}</td>
                          <td className="px-2 py-4">{user.phone || "-"}</td>
                          <td className="px-2 py-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium ${roleStyles[user.role]}`}
                            >
                              {getRoleDisplayLabel(user.role)}
                            </span>
                          </td>
                          <td className="px-2 py-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium ${
                                user.isActive
                                  ? "bg-[#E7EEE5] text-[#35553A]"
                                  : "bg-[#F3E2DF] text-[#8F4339]"
                              }`}
                            >
                              {user.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="px-2 py-4 text-center">
                            {editable ? (
                              confirming ? (
                                <div className="flex flex-col items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(user)}
                                    className="font-semibold text-[#8F4339] hover:underline"
                                  >
                                    Confirm Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                    className="text-[11px] text-[#615A50] hover:underline"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(user)}
                                    className="font-medium text-[#785E33] hover:underline"
                                  >
                                    Edit
                                  </button>
                                  {canDelete && user.email !== session?.email && (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserId(user.id)}
                                      className="font-medium text-[#8F4339] hover:underline"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              )
                            ) : (
                              <span className="text-[11px] text-[#6E655A]">Super Admin only</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-[#6E655A]">
                        No users match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={safePage}
              totalItems={filteredUsers.length}
              pageSize={pageSize}
              onPageChange={setPage}
              itemLabel="users"
              className="mt-4"
            />
          </section>
        </main>
      </div>

      {/* Add and Edit User Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-3 sm:p-4"
        >
          <div className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[20px] bg-[#FFFDFA] p-5 shadow-xl sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2
                  id="user-modal-title"
                  className="font-heading text-2xl font-semibold text-[#192B35]"
                >
                  {editingUser ? "Edit User" : canManageStaff ? "Add User" : "Add Customer"}
                </h2>
                <p className="mt-1 text-sm text-[#615A50]">
                  Complete the account information and review role permissions.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-2xl text-[#615A50] hover:bg-[#F5F0E8] hover:text-[#192B35]"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            {!editingUser && supabaseLive && (
              <div className="mb-4 rounded-xl border border-[#E5D5B5] bg-[#FAF4E8] px-4 py-3 text-xs text-[#6F5528]">
                Supabase live mode is active: new accounts register at{" "}
                <code className="font-mono">/register</code> first, after which Super Admin can
                promote or update their role here.
              </div>
            )}

            {modalError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-[#DFB9B3] bg-[#FBEDED] px-3.5 py-2.5 text-xs font-medium text-[#8F4339]"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Account Information */}
              <div>
                <h3 className="mb-3 text-sm font-semibold text-[#192B35]">Account Information</h3>

                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-[#192B35]">
                      Full Name
                    </label>
                    <input
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Enter full name"
                      className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-[#192B35]">Email</label>
                    <input
                      required
                      type="email"
                      disabled={Boolean(editingUser && supabaseLive)}
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="name@email.com"
                      className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A] disabled:bg-[#F5F0E8] disabled:text-[#6E655A]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-[#192B35]">
                      Phone Number
                    </label>
                    <input
                      required
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="Example: 081234567890"
                      className="min-h-[44px] w-full rounded-xl border border-[#DED8CE] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#C6A46A]"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-[#EEEAE3]" />

              {/* Role and Status */}
              <div>
                <h3 className="mb-3 text-sm font-semibold text-[#192B35]">
                  Role and Account Status
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-[#192B35]">
                      User Role
                    </label>
                    <SelectDropdown
                      ariaLabel="Select user role"
                      value={form.role}
                      onChange={(val) => setForm({ ...form, role: val as RoleSlug })}
                      options={assignableRoleOptions}
                      buttonClassName="bg-white border-[#DED8CE]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-[#192B35]">
                      Account Status
                    </label>
                    <SelectDropdown
                      ariaLabel="Select account status"
                      value={form.status}
                      onChange={(val) => setForm({ ...form, status: val as "active" | "inactive" })}
                      options={ACCOUNT_STATUS_OPTIONS}
                      buttonClassName="bg-white border-[#DED8CE]"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-[#EEEAE3]" />

              {/* Access Permissions */}
              <div>
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-[#192B35]">Role Access Capabilities</h3>
                  <p className="mt-1 text-xs text-[#615A50]">
                    {canManageRoles
                      ? "Permissions shown automatically reflect the selected role policy in the backend."
                      : "System permission definitions are read-only for Admin and managed by Super Admin."}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2D8C8] bg-[#FAF9F6] p-4 sm:grid-cols-2">
                  {permissionOptions.map((permission) => {
                    const granted = effectivePermissions.includes(permission.id);
                    return (
                      <div key={permission.id} className="flex items-center gap-3 text-sm">
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-5 w-5 items-center justify-center rounded border text-xs font-bold ${
                            granted
                              ? "border-[#192B35] bg-[#192B35] text-white"
                              : "border-[#D5CEC2] bg-white text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                        <span className={granted ? "text-[#192B35]" : "text-[#8A8277]"}>
                          {permission.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Buttons */}
              <div className="flex flex-col-reverse justify-end gap-3 pt-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="min-h-[44px] rounded-xl border border-[#DED8CE] px-5 py-2.5 text-sm text-[#575148] hover:bg-[#F5F0E8]"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-[#192B35] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#304650] disabled:opacity-60"
                >
                  {submitting ? "Saving..." : editingUser ? "Save Changes" : "Add User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
