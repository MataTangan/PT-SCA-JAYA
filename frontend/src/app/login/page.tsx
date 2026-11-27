"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { signInAccount } from "@/lib/hotelService";
import {
  SEEDED_PASSWORD,
  SEEDED_ROLE_ACCOUNTS,
  findSeededAccountByEmail,
  getDefaultPortalPath,
  isCustomerRole,
  type RoleSlug,
  type SeededRoleAccount,
} from "@/lib/rbac";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const roomTypeId = searchParams.get("roomTypeId");
  const room = searchParams.get("room");
  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");
  const guests = searchParams.get("guests");

  const hasBookingDetails = Boolean(room && checkIn && checkOut && guests);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<RoleSlug | "">("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(true);
  const [copiedRole, setCopiedRole] = useState<RoleSlug | null>(null);
  const showDemoGuide =
    !isSupabaseConfigured() || process.env.NEXT_PUBLIC_ENABLE_DEMO_GUIDE === "true";

  const handlePrefillRole = (item: SeededRoleAccount) => {
    setEmail(item.email);
    setPassword(SEEDED_PASSWORD);
    setSelectedRole(item.role);
    setMessage("");
  };

  const handleCopyEmail = async (item: SeededRoleAccount) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(item.email);
        setCopiedRole(item.role);
        window.setTimeout(() => {
          setCopiedRole((current) => (current === item.role ? null : current));
        }, 2000);
      }
    } catch {
      setCopiedRole(null);
    }
  };

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage("");
    setSubmitting(true);

    try {
      const { session } = await signInAccount(email, password);
      const targetPath = getDefaultPortalPath(session.role);

      if (hasBookingDetails && isCustomerRole(session.role)) {
        const bookingParams = new URLSearchParams({
          room: room || "",
          checkIn: checkIn || "",
          checkOut: checkOut || "",
          guests: guests || "1",
        });
        if (roomTypeId) {
          bookingParams.set("roomTypeId", roomTypeId);
        }
        router.push(`/dashboard/guest/booking?${bookingParams.toString()}`);
        return;
      }

      router.push(targetPath);
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Check your credentials or choose an account from the Role Guide below.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-[#F5F0E8] text-[#343A3D] md:grid-cols-2">
      {/* LEFT SIDE */}
      <section
        className="relative hidden min-h-screen flex-col justify-between bg-cover bg-center p-12 text-white md:flex"
        style={{ backgroundImage: "url('/hero-hotel.png')" }}
      >
        <div className="absolute inset-0 bg-[#192B35]/75" />

        <Link
          href="/"
          className="relative z-10 flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C6A46A]"
        >
          <Image
            src="/logo.png"
            alt="Logo SCA JAYA"
            width={44}
            height={44}
            className="h-11 w-11 object-contain brightness-0 invert"
          />
          <div>
            <p className="font-serif text-2xl font-semibold tracking-wide">SCA JAYA</p>
            <p className="text-[9px] tracking-[0.3em] text-[#E5CC9F]">HOTEL MANAGEMENT</p>
          </div>
        </Link>

        <div className="relative z-10 max-w-lg -translate-y-10 pb-8">
          <p className="mb-4 text-[10px] font-medium tracking-[0.28em] text-[#E5CC9F]">
            WELCOME BACK
          </p>

          <h1 className="font-serif text-5xl font-semibold leading-tight lg:text-6xl">
            Your comfort,
            <br />
            our <span className="italic text-[#E5CC9F]">priority.</span>
          </h1>

          <p className="mt-6 max-w-sm text-sm leading-7 text-white/85">
            Experience comfort and thoughtful hospitality with SCA JAYA. Your journey begins here.
          </p>
        </div>

        <p className="relative z-10 text-[10px] tracking-[0.2em] text-white/70">
          © 2026 SCA JAYA HOTEL
        </p>
      </section>

      {/* RIGHT SIDE */}
      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8 sm:py-12 md:px-12">
        <div className="w-full max-w-md min-w-0">
          {/* MOBILE BRAND */}
          <Link
            href="/"
            className="mb-8 flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#192B35] md:hidden"
          >
            <Image
              src="/logo.png"
              alt="Logo SCA JAYA"
              width={40}
              height={40}
              className="h-10 w-10 object-contain"
            />
            <div>
              <p className="font-serif text-2xl font-semibold text-[#192B35]">SCA JAYA</p>
              <p className="text-[9px] tracking-[0.26em] text-[#785E33]">HOTEL MANAGEMENT</p>
            </div>
          </Link>

          {/* HEADER */}
          <div className="mb-8 sm:mb-9">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.24em] text-[#785E33]">
              YOUR JOURNEY STARTS HERE
            </p>

            <h2 className="font-serif text-4xl font-semibold text-[#192B35] sm:text-5xl">
              Welcome <span className="italic text-[#785E33]">Back.</span>
            </h2>

            <p className="mt-3 text-xs leading-6 text-gray-700 sm:mt-4 sm:text-sm sm:leading-7">
              Sign in to access your SCA JAYA account and manage your stay.
            </p>

            {/* BOOKING SUMMARY */}
            {hasBookingDetails && (
              <div className="mt-6 rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 shadow-sm sm:p-5">
                <p className="text-[10px] font-semibold tracking-[0.2em] text-[#785E33]">
                  YOUR SELECTED STAY
                </p>

                <p className="mt-2.5 break-words font-serif text-lg font-semibold text-[#192B35] sm:text-xl">
                  {room}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 border-t border-[#E2D8C8] pt-4 sm:gap-4">
                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.14em] text-[#785E33]">
                      CHECK IN
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#192B35]">{checkIn}</p>
                  </div>

                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.14em] text-[#785E33]">
                      CHECK OUT
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#192B35]">{checkOut}</p>
                  </div>

                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.14em] text-[#785E33]">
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
                  const nextEmail = e.target.value;
                  setEmail(nextEmail);
                  const matched = findSeededAccountByEmail(nextEmail);
                  setSelectedRole(matched ? matched.role : "");
                  setMessage("");
                }}
                placeholder="Enter your email address"
                required
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-4 text-xs text-[#192B35] outline-none transition placeholder:text-gray-500 focus:border-[#C6A46A] focus-visible:ring-2 focus-visible:ring-[#192B35]/20 sm:h-12 sm:text-sm"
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
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-4 text-xs text-[#192B35] outline-none transition placeholder:text-gray-500 focus:border-[#C6A46A] focus-visible:ring-2 focus-visible:ring-[#192B35]/20 sm:h-12 sm:text-sm"
              />
            </div>

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="rounded px-1 py-1 text-xs font-medium text-[#785E33] transition hover:text-[#192B35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192B35]"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-[#192B35] text-xs font-semibold tracking-[0.18em] text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192B35] disabled:cursor-not-allowed disabled:opacity-70 sm:h-12"
            >
              {submitting ? "SIGNING IN..." : "SIGN IN"}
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

          {/* ROLE LOGIN GUIDE */}
          {showDemoGuide && (
            <section
              aria-labelledby="role-login-guide-heading"
              className="mt-8 rounded-[16px] border border-[#E2D8C8] bg-[#FFFDFA] p-4 sm:p-5"
            >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p
                  id="role-login-guide-heading"
                  className="text-[10px] font-semibold tracking-[0.16em] text-[#785E33]"
                >
                  ROLE LOGIN GUIDE
                </p>
                <p className="mt-1 text-xs leading-5 text-gray-700">
                  All roles sign in at <code className="font-mono text-[#192B35]">/login</code> and
                  redirect to their assigned portal.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsGuideOpen((prev) => !prev)}
                aria-expanded={isGuideOpen}
                aria-controls="role-login-guide-list"
                className="min-h-[44px] shrink-0 rounded-lg border border-[#E2D8C8] bg-[#F5F0E8] px-3 text-xs font-semibold text-[#192B35] transition hover:border-[#C6A46A] hover:bg-[#EFE9DE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192B35]"
              >
                {isGuideOpen ? "Hide" : "Show"}
              </button>
            </div>

            {isGuideOpen && (
              <div
                id="role-login-guide-list"
                className="mt-4 space-y-2.5 border-t border-[#E2D8C8] pt-4"
              >
                {SEEDED_ROLE_ACCOUNTS.map((item) => {
                  const isSelected = selectedRole === item.role;
                  const isCopied = copiedRole === item.role;

                  return (
                    <div
                      key={item.role}
                      className={`rounded-xl border p-3 transition ${
                        isSelected
                          ? "border-[#C6A46A] bg-[#EFE9DE]"
                          : "border-[#E2D8C8] bg-[#F5F0E8]/60"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-semibold text-[#192B35]">{item.label}</span>
                          <span className="text-[11px] text-gray-700">({item.accountName})</span>
                        </div>
                        <span className="font-mono text-[11px] font-medium text-[#785E33]">
                          {item.portalPath}
                        </span>
                      </div>

                      <p className="mt-1.5 break-all font-mono text-xs text-[#192B35]">
                        {item.email} <span className="text-gray-500">/</span> {SEEDED_PASSWORD}
                      </p>

                      <p className="mt-1 text-[11px] leading-4 text-gray-700">{item.accessNote}</p>

                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handlePrefillRole(item)}
                          className={`min-h-[44px] flex-1 rounded-lg border px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192B35] ${
                            isSelected
                              ? "border-[#192B35] bg-[#192B35] text-[#E5CC9F]"
                              : "border-[#E2D8C8] bg-[#FFFDFA] text-[#192B35] hover:border-[#C6A46A] hover:bg-[#EFE9DE]"
                          }`}
                        >
                          {isSelected ? "Selected in form" : "Fill credentials"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyEmail(item)}
                          aria-label={`Copy email for ${item.label}`}
                          className="min-h-[44px] shrink-0 rounded-lg border border-[#E2D8C8] bg-[#FFFDFA] px-3 text-xs font-medium text-[#192B35] transition hover:border-[#C6A46A] hover:bg-[#EFE9DE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192B35]"
                        >
                          {isCopied ? "Copied" : "Copy email"}
                        </button>
                      </div>
                    </div>
                  );
                })}

                <p className="pt-1 text-[11px] leading-5 text-gray-700">
                  Demo seed password for all accounts:{" "}
                  <code className="font-mono font-semibold text-[#192B35]">{SEEDED_PASSWORD}</code>.
                  Staff &amp; admin roles are assigned by Super Admin; new signups default to the{" "}
                  <code className="font-mono text-[#192B35]">user</code> role via{" "}
                  <Link
                    href="/register"
                    className="font-semibold text-[#785E33] underline underline-offset-2 hover:text-[#192B35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192B35]"
                  >
                    /register
                  </Link>
                  .
                </p>
              </div>
            )}
            </section>
          )}

          {/* REGISTER */}
          <p className="mt-7 text-center text-xs text-gray-700 sm:mt-8 sm:text-sm">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#785E33] hover:text-[#192B35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192B35]"
            >
              Create Account
            </Link>
          </p>

          {/* FOOTER */}
          <div className="mt-9 flex items-center justify-center gap-3 sm:mt-11">
            <span className="h-px w-7 bg-[#E2D8C8] sm:w-10" />
            <span className="text-[9px] tracking-[0.18em] text-gray-600">SCA JAYA HOSPITALITY</span>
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
