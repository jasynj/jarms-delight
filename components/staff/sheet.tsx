"use client";

import { useEffect, useRef } from "react";

/*
 * A small menu that is a bottom sheet on phones and a popover on bigger
 * screens. Put it inside a `relative` box next to the button that opens it.
 *
 * - Tap outside (the backdrop) or press Escape to close.
 * - When it opens, the first button inside gets focus; when it closes, focus
 *   goes back to the button that opened it (keyboard users don't get lost).
 * - Up/Down arrows move between the buttons and links inside.
 */
export function Sheet({
  open,
  onClose,
  label,
  children,
  placement = "above-right",
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
  placement?: "above-right" | "above-left";
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const items = () =>
      Array.from(panel.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], textarea, input") ?? []);
    items()[0]?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const list = items();
      const at = list.indexOf(document.activeElement as HTMLElement);
      if (at === -1 || list[at].tagName === "TEXTAREA" || list[at].tagName === "INPUT") return;
      e.preventDefault();
      list[(at + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length]?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink/30 md:bg-transparent" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-label={label}
        className={`fixed inset-x-0 bottom-0 z-50 rounded-t-[20px] bg-white p-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(43,32,36,0.18)] md:absolute md:inset-x-auto md:bottom-full md:mb-2 md:w-72 md:rounded-[16px] md:pb-2 md:shadow-[0_10px_30px_rgba(43,32,36,0.18)] ${
          placement === "above-right" ? "md:right-0" : "md:left-0"
        }`}
      >
        <div className="mx-auto mt-1 mb-2 h-1 w-10 rounded-full bg-line md:hidden" aria-hidden="true" />
        {children}
      </div>
    </>
  );
}

/** One row in a Sheet. Pass a text colour to override the default ink. */
export const sheetItem = (color = "text-ink") =>
  `flex w-full items-center gap-3 rounded-[12px] px-3 py-3 text-left text-[15px] font-semibold ${color} hover:bg-[#faf6f4] focus-visible:bg-[#faf6f4] focus-visible:outline-none disabled:opacity-60`;
