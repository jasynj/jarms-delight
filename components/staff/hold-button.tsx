"use client";

import { useEffect, useRef, useState } from "react";

const HOLD_MS = 900;

/**
 * Press and hold to confirm, for steps where a wrong tap is costly (rejecting
 * or undoing an order). The fill shows how long to keep holding; letting go
 * early cancels, and a quick tap explains what to do.
 *
 * Holding isn't possible with a keyboard or screen reader, so those get a
 * normal "are you sure?" box instead (their clicks have detail === 0).
 */
export function HoldButton({
  onConfirm,
  question,
  disabled = false,
  className,
  fillClassName,
  children,
}: {
  onConfirm: () => void;
  question: string; // for keyboard and screen reader users
  disabled?: boolean;
  className: string;
  fillClassName: string;
  children: React.ReactNode;
}) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancel() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }
  useEffect(() => cancel, []);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0 || disabled) return;
        setHint(false);
        setHolding(true);
        timer.current = setTimeout(() => {
          cancel();
          onConfirm();
        }, HOLD_MS);
      }}
      onPointerUp={() => {
        if (timer.current) setHint(true); // let go too early
        cancel();
      }}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()} // a long press would open the phone's own menu
      onClick={(e) => {
        if (e.detail === 0 && confirm(question)) onConfirm();
      }}
      className={`relative isolate touch-manipulation select-none overflow-hidden [-webkit-touch-callout:none] ${className}`}
    >
      <span
        aria-hidden
        style={{ transitionDuration: holding ? `${HOLD_MS}ms` : "150ms" }}
        className={`absolute inset-0 -z-10 origin-left transition-transform ease-linear ${holding ? "scale-x-100" : "scale-x-0"} ${fillClassName}`}
      />
      {hint && !disabled ? "Keep holding to confirm" : children}
    </button>
  );
}
