"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

interface SelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly DropdownOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  disabled?: boolean;
}

export default function SelectDropdown({
  value,
  onChange,
  options,
  placeholder = "Select option",
  ariaLabel,
  className = "",
  buttonClassName = "",
  menuClassName = "",
  disabled = false,
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function openMenu() {
    if (disabled) return;
    const currentIndex = Math.max(
      0,
      options.findIndex((opt) => opt.value === value && !opt.disabled),
    );
    setHighlightedIndex(currentIndex);
    setOpen(true);
  }

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      let next = highlightedIndex;
      for (let i = 0; i < options.length; i += 1) {
        next = (next + step + options.length) % options.length;
        if (!options[next]?.disabled) {
          setHighlightedIndex(next);
          break;
        }
      }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else {
        const picked = options[highlightedIndex];
        if (picked && !picked.disabled) {
          onChange(picked.value);
          setOpen(false);
        }
      }
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#E5D9C8] bg-[#F7F3EC] px-3.5 py-2 text-left text-sm font-medium text-[#192B35] outline-none transition hover:border-[#C6A46A] focus-visible:ring-2 focus-visible:ring-[#C6A46A] disabled:cursor-not-allowed disabled:opacity-60 ${buttonClassName}`}
      >
        <span className="truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 text-[#785E33] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel ?? placeholder}
          className={`absolute left-0 right-0 z-50 mt-1.5 max-h-64 min-w-[180px] overflow-y-auto rounded-xl border border-[#E2D8C8] bg-[#FFFDFA] p-1.5 shadow-xl ${menuClassName}`}
        >
          {options.map((option, idx) => {
            const isSelected = option.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected}
              >
                <button
                  type="button"
                  disabled={option.disabled}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => {
                    if (option.disabled) return;
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                    option.disabled
                      ? "cursor-not-allowed text-gray-400"
                      : isSelected
                        ? "bg-[#192B35] font-semibold text-white"
                        : isHighlighted
                          ? "bg-[#F5F0E8] text-[#192B35]"
                          : "text-[#192B35] hover:bg-[#F5F0E8]"
                  }`}
                >
                  <span className="min-w-0 truncate">
                    {option.label}
                    {option.hint && (
                      <span
                        className={`ml-2 text-xs ${
                          isSelected ? "text-[#F0DFB8]" : "text-[#6D6559]"
                        }`}
                      >
                        {option.hint}
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <span className="shrink-0 text-xs text-[#F0DFB8]" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
