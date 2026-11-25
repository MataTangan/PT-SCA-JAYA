"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { isSuperAdminRole, useAuthSession } from "@/lib/rbac";

export default function AdminSidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { session } = useAuthSession();
  const superAdmin = isSuperAdminRole(session?.role);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const primaryMenus = [
    { label: "Dashboard", href: "/dashboard/admin" },
    { label: "Room Management", href: "/dashboard/admin/rooms" },
    { label: superAdmin ? "Users & Roles" : "Customer Accounts", href: "/dashboard/admin/users" },
    {
      label: superAdmin ? "Reports & Revenue" : "Occupancy Reports",
      href: "/dashboard/admin/reports",
    },
  ];

  const portalLinks = [
    { label: "Front Desk", href: "/dashboard/receptionist" },
    { label: "Housekeeping", href: "/dashboard/housekeeping" },
    ...(superAdmin ? [{ label: "Guest Portal", href: "/dashboard/guest" }] : []),
  ];

  const menuContent = (
    <>
      <div className="mb-5 flex flex-col items-center">
        <Image
          src="/logo.png"
          alt="Logo SCA JAYA"
          width={90}
          height={90}
          priority
          className="h-24 w-24 object-contain brightness-0 invert"
        />
      </div>

      <div>
        <p className="mb-4 text-[12px] uppercase tracking-widest text-[#E4C78D]">
          {superAdmin ? "Super Admin Panel" : "Admin Panel"}
        </p>

        <nav className="space-y-2" aria-label="Admin navigation">
          {primaryMenus.map((menu) => {
            const active = pathname === menu.href;

            return (
              <Link
                key={menu.href}
                href={menu.href}
                onClick={() => setIsOpen(false)}
                className={`flex min-h-[44px] items-center rounded-xl border-l-4 px-2.5 py-3 text-[13.5px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] ${
                  active
                    ? "border-[#C6A46A] bg-[#34464E] font-semibold text-[#F0DFB8]"
                    : "border-transparent text-white/90 hover:border-[#C6A46A]/60 hover:bg-white/10 hover:text-[#F0DFB8]"
                }`}
              >
                {menu.label}
              </Link>
            );
          })}
        </nav>

        <p className="mb-3 mt-6 text-[10px] uppercase tracking-widest text-white/70">
          Other Portals
        </p>

        <nav className="space-y-1.5" aria-label="Operational portals">
          {portalLinks.map((menu) => (
            <Link
              key={menu.href}
              href={menu.href}
              onClick={() => setIsOpen(false)}
              className="flex min-h-[40px] items-center rounded-xl border-l-4 border-transparent px-2.5 py-2 text-[12.5px] text-white/85 transition-all hover:border-[#C6A46A]/60 hover:bg-white/10 hover:text-[#F0DFB8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A]"
            >
              {menu.label}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );

  return (
    <>
      <aside className="no-print fixed left-0 top-0 z-50 hidden h-screen w-[210px] flex-col overflow-y-auto bg-[#192B35] px-5 py-3 text-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex">
        {menuContent}
      </aside>

      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={isOpen}
        className="no-print fixed left-2.5 top-2 z-[70] flex h-11 w-11 items-center justify-center rounded-xl bg-[#192B35] text-xl text-white shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A] md:hidden"
      >
        ☰
      </button>

      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setIsOpen(false)}
          className="no-print fixed inset-0 z-[80] bg-black/50 md:hidden"
        />
      )}

      <aside
        aria-hidden={!isOpen}
        className={`no-print fixed left-0 top-0 z-[90] flex h-dvh w-[260px] flex-col overflow-y-auto bg-[#192B35] px-5 py-5 text-white shadow-xl transition-transform duration-300 md:hidden ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Close navigation menu"
          className="mb-3 flex h-11 w-11 items-center justify-center self-end rounded-lg text-2xl text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A46A]"
        >
          ×
        </button>

        {menuContent}
      </aside>
    </>
  );
}
