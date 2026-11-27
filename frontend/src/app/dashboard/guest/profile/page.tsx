"use client";

import { useEffect, useState, type FormEvent } from "react";
import GuestSidebar from "@/components/guest/Sidebar";
import GuestTopbar from "@/components/guest/Topbar";
import {
  getCurrentUserProfile,
  updateOwnPassword,
  updateOwnProfile,
  type UserAccountItem,
} from "@/lib/hotelService";
import { getRoleDisplayLabel } from "@/lib/rbac";

export default function GuestProfile() {
  const [profile, setProfile] = useState<UserAccountItem | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getCurrentUserProfile()
      .then((user) => {
        if (cancelled) return;
        setProfile(user);
        setFullName(user?.fullName ?? "");
        setPhone(user?.phone ?? "");
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Unable to load profile.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setFeedback("");
    setErrorMsg("");
    setSaving(true);
    try {
      const updated = await updateOwnProfile({ fullName, phone });
      setProfile((prev) =>
        prev ? { ...prev, fullName: updated.name, phone: updated.phone ?? "" } : prev,
      );
      setFeedback("Your profile details have been saved.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordFeedback("");
    setPasswordError("");

    if (newPassword.length < 8) {
      setPasswordError("New password must contain at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await updateOwnPassword({
        currentPassword: currentPassword || undefined,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback("Your password has been updated.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Unable to update password.");
    } finally {
      setSavingPassword(false);
    }
  }

  const initial = (fullName || profile?.fullName || "G").charAt(0).toUpperCase();

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F5F0E8] text-[#343A3D]">
      <GuestSidebar />

      <div className="min-h-screen min-w-0 w-full md:ml-[210px] md:w-[calc(100%-210px)]">
        <GuestTopbar />
        <div className="h-[60px] md:h-[56px]" aria-hidden="true" />

        <main className="w-full min-w-0 space-y-6 px-4 pb-8 pt-4 sm:space-y-8 sm:px-6 md:space-y-7 md:px-8 md:pb-16 md:pt-6">
          {/* PAGE HEADER */}
          <section>
            <h1 className="font-heading text-2xl font-semibold text-[#192B35] sm:text-3xl">
              My Profile
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">
              View and update your account details.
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

          {/* PROFILE INFORMATION */}
          <section className="min-w-0 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:rounded-[20px] sm:p-7">
            <div className="flex flex-col items-center border-b border-[#E2D8C8] pb-6 sm:flex-row sm:gap-5 sm:pb-7">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#192B35] font-heading text-2xl font-semibold text-[#E5CC9F] sm:h-20 sm:w-20 sm:text-3xl">
                {initial}
              </div>

              <div className="mt-3 text-center sm:mt-0 sm:text-left">
                <h2 className="font-heading text-xl font-semibold text-[#192B35]">
                  {loading ? "Loading..." : profile?.fullName || "Guest"}
                </h2>
                <p className="mt-1 text-xs text-gray-600 sm:text-sm">
                  {profile?.email || "SCA JAYA Hotel Member"}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="pt-5 sm:pt-6">
              <h3 className="font-heading text-lg font-semibold text-[#192B35]">
                Personal Information
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-600 sm:text-sm">
                Keep your contact details accurate so Front Desk can reach you about your booking.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:mt-6 sm:grid-cols-2 sm:gap-5">
                <div className="min-w-0">
                  <label
                    htmlFor="profile-fullname"
                    className="mb-2 block text-xs font-medium text-[#192B35] sm:text-sm"
                  >
                    Full Name
                  </label>
                  <input
                    id="profile-fullname"
                    type="text"
                    required
                    disabled={loading}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                  />
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="profile-phone"
                    className="mb-2 block text-xs font-medium text-[#192B35] sm:text-sm"
                  >
                    Phone Number
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    disabled={loading}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                  />
                </div>

                <div className="min-w-0 sm:col-span-2">
                  <p className="mb-2 text-xs font-medium text-gray-600 sm:text-sm">Email Address</p>
                  <div className="break-words rounded-xl border border-[#E2D8C8] bg-[#F5F0E8]/60 px-3.5 py-3 text-sm text-gray-700">
                    {profile?.email ?? "-"}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={loading || saving}
                  className="min-h-[44px] rounded-xl bg-[#192B35] px-6 text-xs font-semibold tracking-wider text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35] disabled:opacity-60"
                >
                  {saving ? "SAVING..." : "SAVE CHANGES"}
                </button>
              </div>
            </form>
          </section>

          {/* ACCOUNT INFORMATION */}
          <section className="min-w-0 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:rounded-[20px] sm:p-7">
            <h3 className="font-heading text-lg font-semibold text-[#192B35]">
              Account Information
            </h3>

            <div className="mt-5 flex items-center justify-between gap-3 border-b border-[#E2D8C8] pb-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#192B35] sm:text-sm">Account Type</p>
                <p className="mt-1 text-[11px] leading-relaxed text-gray-600 sm:text-xs">
                  User role in the SCA JAYA system
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#F5F0E8] px-3 py-1.5 text-[11px] font-semibold text-[#192B35] sm:px-4 sm:py-2 sm:text-xs">
                {getRoleDisplayLabel(profile?.role)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 pt-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#192B35] sm:text-sm">Account Status</p>
                <p className="mt-1 text-[11px] leading-relaxed text-gray-600 sm:text-xs">
                  Your membership status
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#E8EFE7] px-3 py-1.5 text-[11px] font-semibold text-[#35553A] sm:px-4 sm:py-2 sm:text-xs">
                {profile?.isActive === false ? "Inactive" : "Active"}
              </span>
            </div>
          </section>

          {/* CHANGE PASSWORD */}
          <section className="min-w-0 rounded-[18px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:rounded-[20px] sm:p-7">
            <h3 className="font-heading text-lg font-semibold text-[#192B35]">Change Password</h3>
            <p className="mt-1 text-xs leading-relaxed text-gray-600 sm:text-sm">
              Update your account password (minimum 8 characters).
            </p>

            {passwordFeedback && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-[#C9DEC6] bg-[#EEF5EC] px-4 py-3 text-xs font-medium text-[#35553A]"
              >
                {passwordFeedback}
              </div>
            )}

            {passwordError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
              >
                {passwordError}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="min-w-0">
                <label
                  htmlFor="profile-current-pw"
                  className="mb-2 block text-xs font-medium text-[#192B35] sm:text-sm"
                >
                  Current Password
                </label>
                <input
                  id="profile-current-pw"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="profile-new-pw"
                  className="mb-2 block text-xs font-medium text-[#192B35] sm:text-sm"
                >
                  New Password
                </label>
                <input
                  id="profile-new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="profile-confirm-pw"
                  className="mb-2 block text-xs font-medium text-[#192B35] sm:text-sm"
                >
                  Confirm New Password
                </label>
                <input
                  id="profile-confirm-pw"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-sm text-[#192B35] outline-none focus:border-[#C6A46A]"
                />
              </div>

              <div className="flex justify-end sm:col-span-3">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="min-h-[44px] rounded-xl bg-[#192B35] px-6 text-xs font-semibold tracking-wider text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35] disabled:opacity-60"
                >
                  {savingPassword ? "UPDATING..." : "UPDATE PASSWORD"}
                </button>
              </div>
            </form>
          </section>

          {/* FOOTER */}
          <footer className="border-t border-[#E2D8C8] pt-5 text-center sm:pt-6">
            <p className="text-[10px] tracking-[0.18em] text-gray-500">
              © 2026 SCA JAYA HOTEL. ALL RIGHTS RESERVED.
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}
