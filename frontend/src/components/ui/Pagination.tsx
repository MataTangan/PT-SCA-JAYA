"use client";

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  className?: string;
}

function buildPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) {
    pages.push("ellipsis");
  }

  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }

  if (right < total - 1) {
    pages.push("ellipsis");
  }

  pages.push(total);
  return pages;
}

export default function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = "items",
  className = "",
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);
  const pages = buildPageNumbers(safePage, totalPages);

  return (
    <div
      className={`no-print flex flex-col items-center justify-between gap-3 border-t border-[#EAE2D6] pt-4 text-xs text-[#615A50] sm:flex-row ${className}`}
    >
      <p>
        {totalItems === 0
          ? `Showing 0 ${itemLabel}`
          : `Showing ${start}–${end} of ${totalItems} ${itemLabel}`}
      </p>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="min-h-[38px] rounded-lg border border-[#E2D8C8] bg-white px-3 font-medium text-[#192B35] transition hover:border-[#C6A46A] hover:bg-[#FAF7F1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Previous
          </button>

          {pages.map((item, idx) =>
            item === "ellipsis" ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-[#8A8277]" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === safePage ? "page" : undefined}
                onClick={() => onPageChange(item)}
                className={`min-h-[38px] min-w-[38px] rounded-lg border px-2.5 font-semibold transition ${
                  item === safePage
                    ? "border-[#192B35] bg-[#192B35] text-[#E5CC9F]"
                    : "border-[#E2D8C8] bg-white text-[#192B35] hover:border-[#C6A46A] hover:bg-[#FAF7F1]"
                }`}
              >
                {item}
              </button>
            ),
          )}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="min-h-[38px] rounded-lg border border-[#E2D8C8] bg-white px-3 font-medium text-[#192B35] transition hover:border-[#C6A46A] hover:bg-[#FAF7F1] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
