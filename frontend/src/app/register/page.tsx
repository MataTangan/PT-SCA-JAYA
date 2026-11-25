"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signUpAccount } from "@/lib/hotelService";
import { getDefaultPortalPath } from "@/lib/rbac";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match. Please try again.");
      return;
    }

    setSubmitting(true);
    try {
      const { needsEmailConfirmation } = await signUpAccount({
        fullName,
        email,
        phone,
        password,
      });

      if (needsEmailConfirmation) {
        setMessage(
          "Account created. Please check your email inbox to confirm your address before signing in.",
        );
        return;
      }

      router.push(getDefaultPortalPath("user"));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not create account.");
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

        <div className="relative z-10 max-w-lg -translate-y-12 pb-8">
          <p className="mb-4 text-[10px] font-medium tracking-[0.28em] text-[#E5CC9F]">
            JOIN OUR HOSPITALITY
          </p>

          <h1 className="font-serif text-5xl font-semibold leading-tight lg:text-6xl">
            Begin Your
            <br />
            <span className="italic text-[#E5CC9F]">Stay With Us</span>
          </h1>

          <p className="mt-6 max-w-sm text-sm leading-7 text-white/85">
            Create your account and enjoy a thoughtful hotel reservation experience with SCA JAYA.
          </p>
        </div>

        <p className="relative z-10 text-[10px] tracking-[0.2em] text-white/70">
          © 2026 SCA JAYA HOTEL
        </p>
      </section>

      {/* RIGHT SIDE */}
      <section className="flex min-h-screen items-center justify-center px-5 py-9 sm:px-8 sm:py-10 md:px-12">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-7 flex items-center gap-3 md:hidden">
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

          <div className="mb-7 sm:mb-8">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.24em] text-[#785E33]">
              YOUR JOURNEY STARTS HERE
            </p>

            <h2 className="font-serif text-4xl font-semibold text-[#192B35] sm:text-5xl">
              Create <span className="italic text-[#785E33]">Account.</span>
            </h2>

            <p className="mt-3 text-xs leading-6 text-gray-700 sm:mt-4 sm:text-sm sm:leading-7">
              Register to start your comfortable stay with us.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reg-fullname"
                className="mb-2 block text-[10px] font-semibold tracking-[0.14em] text-[#192B35]"
              >
                FULL NAME
              </label>
              <input
                id="reg-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-xs text-[#192B35] outline-none transition placeholder:text-gray-500 focus:border-[#C6A46A] sm:h-12 sm:px-4 sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-2 block text-[10px] font-semibold tracking-[0.14em] text-[#192B35]"
              >
                EMAIL ADDRESS
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-xs text-[#192B35] outline-none transition placeholder:text-gray-500 focus:border-[#C6A46A] sm:h-12 sm:px-4 sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="mb-2 block text-[10px] font-semibold tracking-[0.14em] text-[#192B35]"
              >
                PHONE NUMBER
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter your phone number"
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-xs text-[#192B35] outline-none transition placeholder:text-gray-500 focus:border-[#C6A46A] sm:h-12 sm:px-4 sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-2 block text-[10px] font-semibold tracking-[0.14em] text-[#192B35]"
              >
                PASSWORD
              </label>
              <input
                id="reg-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password (min 8 chars)"
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-xs text-[#192B35] outline-none transition placeholder:text-gray-500 focus:border-[#C6A46A] sm:h-12 sm:px-4 sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="reg-confirm-password"
                className="mb-2 block text-[10px] font-semibold tracking-[0.14em] text-[#192B35]"
              >
                CONFIRM PASSWORD
              </label>
              <input
                id="reg-confirm-password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                className="h-11 w-full rounded-xl border border-[#E2D8C8] bg-white px-3.5 text-xs text-[#192B35] outline-none transition placeholder:text-gray-500 focus:border-[#C6A46A] sm:h-12 sm:px-4 sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-[#192B35] text-xs font-semibold tracking-[0.18em] text-[#E5CC9F] transition hover:bg-[#C6A46A] hover:text-[#192B35] disabled:cursor-not-allowed disabled:opacity-70 sm:h-12"
            >
              {submitting ? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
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

          <p className="mt-6 text-center text-xs text-gray-700 sm:mt-7 sm:text-sm">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#785E33] transition hover:text-[#192B35]"
            >
              Sign In
            </Link>
          </p>

          <div className="mt-8 border-t border-[#E2D8C8] pt-5 text-center sm:mt-10 sm:pt-6">
            <p className="text-[9px] tracking-[0.2em] text-gray-600">SCA JAYA HOSPITALITY</p>
          </div>
        </div>
      </section>
    </main>
  );
}
