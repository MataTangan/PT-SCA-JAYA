"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  getDefaultPortalPath,
  getRoleDisplayLabel,
  isAdminRole,
  isCustomerRole,
  isSuperAdminRole,
  signOutEverywhere,
  type AuthSession,
} from "@/lib/rbac";

interface AccountDropdownProps {
  session: AuthSession | null;
  variant?: "topbar" | "landing";
  fallbackName?: string;
}

export default function AccountDropdown({
  session,
  variant = "topbar",
  fallbackName = "Account",
}: AccountDropdownProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const displayName = session?.name ?? fallbackName;
  const roleLabel = getRoleDisplayLabel(session?.role ?? "user");
  const initial = displayName.charAt(0).toUpperCase() || "A";
  const defaultPortal = getDefaultPortalPath(session?.role);
  const isAdmin = isAdminRole(session?.role);
  const isSuperAdmin = isSuperAdminRole(session?.role);
  const isCustomer = isCustomerRole(session?.role);

  useEffect(() => {
    if (!open) return;

    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEsc(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOutEverywhere();
      setOpen(false);
      router.push("/login");
    } finally {
      setSigningOut(false);
    }
  }

  const portalLinks = [
    { label: "Dashboard Home", href: defaultPortal },
    ...(isCustomer
      ? [
          { label: "My Reservations", href: "/dashboard/guest/reservations" },
          { label: "Book a Room", href: "/dashboard/guest/booking" },
          { label: "My Profile", href: "/dashboard/guest/profile" },
        ]
      : []),
    ...(isAdmin
      ? [
          { label: "Receptionist Desk", href: "/dashboard/receptionist" },
          { label: "Housekeeping Desk", href: "/dashboard/housekeeping" },
        ]
      : []),
    ...(isSuperAdmin ? [{ label: "Guest Portal", href: "/dashboard/guest" }] : []),
    { label: "Browse Rooms", href: "/rooms" },
    { label: "Public Website", href: "/" },
  ];

  const isLanding = variant === "landing";

  return (
    <div ref={containerRef} className="no-print relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] ${
          isLanding
            ? "border border-white/25 bg-white/10 text-white hover:bg-white/20"
            : "border border-[#E8DED0] bg-white text-[#192B35] hover:border-[#C6A46A] hover:bg-[#FAF7F1]"
        }`}
      >
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
            isLanding ? "bg-[#C6A46A] text-[#192B35]" : "bg-[#192B35] text-white"
          }`}
        >
          {initial}
        </div>

        <div className="hidden min-w-0 sm:block">
          <p
            className={`max-w-[135px] truncate text-xs font-semibold ${
              isLanding ? "text-white" : "text-[#192B35]"
            }`}
          >
            {displayName}
          </p>
          <p
            className={`text-[11px] ${
              isLanding ? "text-[#F0DFB8]" : "text-[#785E33]"
            }`}
          >
            {roleLabel}
          </p>
        </div>

        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""} ${
            isLanding ? "text-white/80" : "text-[#785E33]"
          }`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-[#E2D8C8] bg-[#FFFDFA] p-2 text-[#192B35] shadow-xl"
        >
          <div className="border-b border-[#EFE8DC] px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-[#192B35]">{displayName}</p>
            <p className="truncate text-xs text-[#6B645B]">{session?.email ?? "Demo session"}</p>
            <span className="mt-1.5 inline-block rounded-full bg-[#F4EAD7] px-2.5 py-0.5 text-[11px] font-semibold text-[#785E33]">
              {roleLabel}
            </span>
          </div>

          <div className="my-1.5 space-y-0.5">
            {portalLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex min-h-[40px] items-center rounded-xl px-3 py-2 text-xs font-medium text-[#192B35] transition hover:bg-[#F5F0E8]"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="border-t border-[#EFE8DC] pt-1.5">
            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={handleSignOut}
              className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#9F3D31] transition hover:bg-[#FBEAE7] disabled:opacity-60"
            >
              <span>{signingOut ? "Signing Out..." : "Sign Out"}</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
