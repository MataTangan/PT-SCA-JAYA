"use client";

import Image from "next/image";
import AccountDropdown from "@/components/ui/AccountDropdown";
import { isSuperAdminRole, useAuthSession } from "@/lib/rbac";

export default function AdminTopbar() {
  const { session } = useAuthSession();
  const superAdmin = isSuperAdminRole(session?.role);

  return (
    <header className="no-print fixed left-0 right-0 top-0 z-40 flex h-[60px] w-full items-center justify-between border-b border-[#EAE7E1] bg-white px-3 shadow-sm sm:px-5 md:left-[210px] md:h-[56px] md:w-[calc(100%-210px)] md:pl-4 md:pr-7">
      <div className="flex min-w-0 items-center gap-2 pl-12 md:pl-0">
        <Image
          src="/logo.png"
          alt="Logo SCA JAYA"
          width={100}
          height={100}
          className="h-9 w-9 shrink-0 object-contain md:h-11 md:w-11"
          quality={100}
        />

        <h2 className="truncate text-sm font-semibold text-[#192B35] sm:text-base md:text-lg">
          {superAdmin ? "Super Admin Dashboard" : "Admin Operations"}
        </h2>
      </div>

      <AccountDropdown
        session={session}
        variant="topbar"
        fallbackName={superAdmin ? "Super Admin" : "Administrator"}
      />
    </header>
  );
}
