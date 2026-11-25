"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { requestPasswordRecovery } from "@/lib/hotelService";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setSubmitting(true);
    try {
      const responseMsg = await requestPasswordRecovery(email);
      setMessage(responseMsg);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not send password recovery link.");
    } finally {
      setSubmitting(false);
    }
  }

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
            <p className="text-[9px] tracking-[0.3em] text-[#E5CC9F]">HOTEL MANAGEMENT</p>
          </div>
        </Link>

        <div className="relative z-10 max-w-lg -translate-y-10 pb-8">
          <p className="mb-4 text-[10px] font-medium tracking-[0.28em] text-[#E5CC9F]">
            ACCOUNT RECOVERY
          </p>

          <h1 className="font-serif text-5xl font-semibold leading-tight lg:text-6xl">
            A fresh start,
            <br />
            <span className="italic text-[#E5CC9F]">just one step away.</span>
          </h1>

          <p className="mt-6 max-w-sm text-sm leading-7 text-white/85">
            Do not worry. We will help you get back to your SCA JAYA account and continue your
            journey.
          </p>
        </div>

        <p className="relative z-10 text-[10px] tracking-[0.2em] text-white/70">
          © 2026 SCA JAYA HOTEL
        </p>
      </section>

      {/* RIGHT SIDE */}
      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8 sm:py-12 md:px-12">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-9 flex items-center gap-3 md:hidden">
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

          <div className="mb-8 sm:mb-10">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.24em] text-[#785E33]">
              PASSWORD RECOVERY
            </p>

            <h2 className="font-serif text-4xl font-semibold text-[#192B35] sm:text-5xl">
              Forgot <span className="italic text-[#785E33]">Password?</span>
            </h2>

            <p className="mt-3 text-xs leading-6 text-gray-700 sm:mt-4 sm:text-sm sm:leading-7">
              Enter the email address associated with your account. We will help you recover access
              to your account.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-2 block text-[10px] font-semibold tracking-[0.14em] text-[#192B35]"
              >
                EMAIL ADDRESS
              </label>

              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-xs text-[#192B35] outline-none transition placeholder:text-gray-500 focus:border-[#C6A46A] sm:h-12 sm:px-4 sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-[#192B35] text-xs font-semibold tracking-[0.18em] text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35] disabled:cursor-not-allowed disabled:opacity-70 sm:h-12"
            >
              {submitting ? "SENDING..." : "SEND RESET LINK"}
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

          <p className="mt-8 text-center text-xs text-gray-700 sm:mt-10 sm:text-sm">
            Remember your password?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#785E33] transition hover:text-[#192B35]"
            >
              Back to Login
            </Link>
          </p>

          <div className="mt-8 border-t border-[#E2D8C8] pt-5 text-center sm:mt-12 sm:pt-6">
            <p className="text-[9px] tracking-[0.2em] text-gray-600">SCA JAYA HOSPITALITY</p>
          </div>
        </div>
      </section>
    </main>
  );
}
