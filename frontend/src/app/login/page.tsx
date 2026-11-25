"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

const roleRoutes = {
  admin: "/dashboard/admin",
  receptionist: "/dashboard/receptionist",
  housekeeping: "/dashboard/housekeeping",
  guest: "/dashboard/guest",
} as const;

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const room = searchParams.get("room");
  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");
  const guests = searchParams.get("guests");

  const hasBookingDetails = room && checkIn && checkOut && guests;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<keyof typeof roleRoutes | "">("");
  const [message, setMessage] = useState("");

  const demoAccounts = {
    admin: "admin@scajaya.com",
    receptionist: "receptionist@scajaya.com",
    housekeeping: "housekeeping@scajaya.com",
  };

  const handleFastLogin = (role: keyof typeof demoAccounts) => {
    setEmail(demoAccounts[role]);
    setPassword("demo-password");
    setSelectedRole(role);
    setMessage("");
  };

  const handleGuestLogin = () => {
    setEmail("guest@scajaya.com");
    setPassword("demo-password");
    setSelectedRole("guest");
    setMessage("");
  };

  const handleLogin = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (selectedRole) {
      router.push(roleRoutes[selectedRole]);
      return;
    }

    setMessage(
      "Authentication backend is not yet connected. Select a demo role below to preview a dashboard.",
    );
  };

  return (
    <main className="grid min-h-screen bg-[#F5F0E8] text-[#343A3D] md:grid-cols-2">
      {/* LEFT SIDE */}
      <section
        className="relative hidden min-h-screen flex-col justify-between bg-cover bg-center p-12 text-white md:flex"
        style={{ backgroundImage: "url('/hero-hotel.png')" }}
      >
        <div className="absolute inset-0 bg-[#192B35]/75" />

        <Link href="/" className="relative z-10 flex items-center gap-3">
          <Image
            src="/logo.png"
            alt="Logo SCA JAYA"
            width={44}
            height={44}
            className="h-11 w-11 object-contain brightness-0 invert"
          />
          <div>
            <p className="font-serif text-2xl font-semibold tracking-wide">SCA JAYA</p>
            <p className="text-[9px] tracking-[0.3em] text-[#C6A46A]">HOTEL MANAGEMENT</p>
          </div>
        </Link>

        <div className="relative z-10 max-w-lg -translate-y-10 pb-8">
          <p className="mb-4 text-[10px] font-medium tracking-[0.28em] text-[#C6A46A]">
            WELCOME BACK
          </p>

          <h1 className="font-serif text-5xl font-semibold leading-tight lg:text-6xl">
            Your comfort,
            <br />
            our <span className="italic text-[#E5CC9F]">priority.</span>
          </h1>

          <p className="mt-6 max-w-sm text-sm leading-7 text-white/80">
            Experience comfort and thoughtful hospitality with SCA JAYA. Your journey begins here.
          </p>
        </div>

        <p className="relative z-10 text-[10px] tracking-[0.2em] text-white/60">
          © 2026 SCA JAYA HOTEL
        </p>
      </section>

      {/* RIGHT SIDE */}
      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8 sm:py-12 md:px-12">
        <div className="w-full max-w-md">
          {/* MOBILE BRAND */}
          <Link href="/" className="mb-8 flex items-center gap-3 md:hidden">
            <Image
              src="/logo.png"
              alt="Logo SCA JAYA"
              width={40}
              height={40}
              className="h-10 w-10 object-contain"
            />
            <div>
              <p className="font-serif text-2xl font-semibold text-[#192B35]">SCA JAYA</p>
              <p className="text-[9px] tracking-[0.26em] text-[#9A7B48]">HOTEL MANAGEMENT</p>
            </div>
          </Link>

          {/* HEADER */}
          <div className="mb-8 sm:mb-9">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.24em] text-[#9A7B48]">
              YOUR JOURNEY STARTS HERE
            </p>

            <h2 className="font-serif text-4xl font-semibold text-[#192B35] sm:text-5xl">
              Welcome <span className="italic text-[#9A7B48]">Back.</span>
            </h2>

            <p className="mt-3 text-xs leading-6 text-gray-600 sm:mt-4 sm:text-sm sm:leading-7">
              Sign in to access your SCA JAYA account and manage your stay.
            </p>

            {/* BOOKING SUMMARY */}
            {hasBookingDetails && (
              <div className="mt-6 rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-5">
                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#9A7B48]">
                  YOUR SELECTED STAY
                </p>

                <p className="mt-2.5 break-words font-serif text-lg font-semibold text-[#192B35] sm:text-xl">
                  {room}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-[#E2D8C8] pt-4 sm:gap-4">
                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.14em] text-[#9A7B48]">
                      CHECK IN
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#192B35]">{checkIn}</p>
                  </div>

                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.14em] text-[#9A7B48]">
                      CHECK OUT
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#192B35]">{checkOut}</p>
                  </div>

                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.14em] text-[#9A7B48]">
                      GUESTS
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#192B35]">
                      {guests} {guests === "1" ? "Guest" : "Guests"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* LOGIN FORM */}
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label
                htmlFor="login-email"
                className="mb-2 block text-[10px] font-semibold tracking-[0.14em] text-[#192B35]"
              >
                EMAIL ADDRESS
              </label>

              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setSelectedRole("");
                  setMessage("");
                }}
                placeholder="Enter your email address"
                required
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-4 text-xs text-[#192B35] outline-none transition placeholder:text-gray-400 focus:border-[#C6A46A] sm:h-12 sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-2 block text-[10px] font-semibold tracking-[0.14em] text-[#192B35]"
              >
                PASSWORD
              </label>

              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setMessage("");
                }}
                placeholder="Enter your password"
                required
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-4 text-xs text-[#192B35] outline-none transition placeholder:text-gray-400 focus:border-[#C6A46A] sm:h-12 sm:text-sm"
              />
            </div>

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#9A7B48] transition hover:text-[#192B35]"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              className="h-11 w-full rounded-xl bg-[#192B35] text-xs font-semibold tracking-[0.18em] text-[#C6A46A] transition hover:bg-[#C6A46A] hover:text-[#192B35] sm:h-12"
            >
              SIGN IN
            </button>

            {message && (
              <p
                role="status"
                className="rounded-xl border border-[#E2D8C8] bg-[#EFE9DE] p-3.5 text-center text-xs leading-6 text-[#192B35]"
              >
                {message}
              </p>
            )}
          </form>

          {/* FAST LOGIN */}
          <div className="mt-8">
            <div className="flex items-center justify-center gap-3">
              <span className="h-px flex-1 bg-[#E2D8C8]" />
              <span className="whitespace-nowrap text-center text-[10px] font-semibold tracking-[0.16em] text-[#9A7B48]">
                QUICK LOGIN FOR DEMO
              </span>
              <span className="h-px flex-1 bg-[#E2D8C8]" />
            </div>

            <p className="mt-3 text-center text-xs text-gray-600">
              Select a role to prefill demo credentials and preview its portal
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleFastLogin("admin")}
                className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition ${
                  selectedRole === "admin"
                    ? "border-[#C6A46A] bg-[#EFE9DE]"
                    : "border-[#E2D8C8] bg-[#FFFDFA] hover:border-[#C6A46A] hover:bg-[#F5F0E8]"
                }`}
              >
                <p className="text-[11px] font-semibold tracking-[0.1em] text-[#192B35]">ADMIN</p>
                <p className="mt-1 text-[11px] text-gray-500">Dashboard</p>
              </button>

              <button
                type="button"
                onClick={() => handleFastLogin("receptionist")}
                className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition ${
                  selectedRole === "receptionist"
                    ? "border-[#C6A46A] bg-[#EFE9DE]"
                    : "border-[#E2D8C8] bg-[#FFFDFA] hover:border-[#C6A46A] hover:bg-[#F5F0E8]"
                }`}
              >
                <p className="text-[11px] font-semibold tracking-[0.08em] text-[#192B35]">
                  RECEPTION
                </p>
                <p className="mt-1 text-[11px] text-gray-500">Front Desk</p>
              </button>

              <button
                type="button"
                onClick={() => handleFastLogin("housekeeping")}
                className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition ${
                  selectedRole === "housekeeping"
                    ? "border-[#C6A46A] bg-[#EFE9DE]"
                    : "border-[#E2D8C8] bg-[#FFFDFA] hover:border-[#C6A46A] hover:bg-[#F5F0E8]"
                }`}
              >
                <p className="text-[11px] font-semibold tracking-[0.05em] text-[#192B35]">
                  HOUSEKEEPING
                </p>
                <p className="mt-1 text-[11px] text-gray-500">Room Ops</p>
              </button>

              <button
                type="button"
                onClick={handleGuestLogin}
                className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition ${
                  selectedRole === "guest"
                    ? "border-[#C6A46A] bg-[#EFE9DE]"
                    : "border-[#E2D8C8] bg-[#FFFDFA] hover:border-[#C6A46A] hover:bg-[#F5F0E8]"
                }`}
              >
                <p className="text-[11px] font-semibold tracking-[0.1em] text-[#192B35]">GUEST</p>
                <p className="mt-1 text-[11px] text-gray-500">Guest Portal</p>
              </button>
            </div>
          </div>

          {/* REGISTER */}
          <p className="mt-7 text-center text-xs text-gray-600 sm:mt-8 sm:text-sm">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-semibold text-[#9A7B48] hover:text-[#192B35]">
              Create Account
            </Link>
          </p>

          {/* FOOTER */}
          <div className="mt-9 flex items-center justify-center gap-3 sm:mt-11">
            <span className="h-px w-7 bg-[#E2D8C8] sm:w-10" />
            <span className="text-[9px] tracking-[0.18em] text-gray-500">SCA JAYA HOSPITALITY</span>
            <span className="h-px w-7 bg-[#E2D8C8] sm:w-10" />
          </div>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#F5F0E8]" />}>
      <LoginContent />
    </Suspense>
  );
}
