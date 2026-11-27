import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F5F0E8] px-5 py-16 text-center text-[#343A3D]">
      <div className="w-full max-w-md rounded-[22px] border border-[#E2D8C8] bg-[#FFFDFA] p-8 shadow-sm sm:p-10">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#192B35]">
          <Image
            src="/logo.png"
            alt="Logo SCA JAYA"
            width={40}
            height={40}
            className="h-10 w-10 object-contain brightness-0 invert"
          />
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#785E33]">
          404 · Page Not Found
        </p>

        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#192B35] sm:text-4xl">
          Lost in <span className="italic text-[#785E33]">Transit.</span>
        </h1>

        <p className="mt-3 text-xs leading-6 text-gray-600 sm:text-sm">
          The page you are looking for does not exist or may have been moved. Return to our home
          page or browse available rooms.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#192B35] px-5 text-xs font-semibold tracking-[0.14em] text-[#E5CC9F] transition hover:bg-[#2a424f]"
          >
            BACK TO HOME
          </Link>
          <Link
            href="/rooms"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#C6A46A] px-5 text-xs font-semibold tracking-[0.14em] text-[#192B35] transition hover:bg-[#D5B77F]"
          >
            BROWSE ROOMS
          </Link>
        </div>
      </div>
    </main>
  );
}
