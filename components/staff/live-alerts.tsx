"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const REFRESH_SECONDS = 20;
const OVERDUE_BEEP_SECONDS = 60;

// Kept outside the component so sound stays on while staff move between
// pages in the same tab. Phones only allow sound after a tap, hence the button.
let audio: AudioContext | null = null;

function beep(times = 2) {
  if (!audio || audio.state !== "running") return;
  for (let i = 0; i < times; i++) {
    const t = audio.currentTime + i * 0.35;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = i % 2 ? 660 : 880;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.32);
  }
}

/**
 * Keeps the orders list live without the staff touching anything:
 * - re-fetches the list from the server every 20 seconds (short polling),
 * - puts the number of new orders in the tab title: "(2) Orders",
 * - beeps when a new order arrives, and every minute while any order has
 *   waited 15+ minutes.
 *
 * Why polling and not Supabase Realtime: a few phones asking every 20s is
 * tiny, and it reuses the same server page and the same security checks.
 * Realtime would need a second, browser-side way of reading orders.
 */
export function LiveAlerts({ waiting, overdue }: { waiting: number; overdue: number }) {
  const router = useRouter();
  const [soundOn, setSoundOn] = useState(() => audio?.state === "running");
  const prevWaiting = useRef<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => router.refresh(), REFRESH_SECONDS * 1000);
    return () => clearInterval(id);
  }, [router]);

  useEffect(() => {
    document.title = waiting > 0 ? `(${waiting}) New orders | Jarms Staff` : "Orders | Jarms Staff";
    if (prevWaiting.current !== null && waiting > prevWaiting.current) beep(3);
    prevWaiting.current = waiting;
  }, [waiting]);

  useEffect(() => {
    if (overdue === 0) return;
    beep(2);
    const id = setInterval(() => beep(2), OVERDUE_BEEP_SECONDS * 1000);
    return () => clearInterval(id);
  }, [overdue]);

  async function turnOnSound() {
    audio ??= new AudioContext();
    await audio.resume();
    setSoundOn(audio.state === "running");
    beep(1);
  }

  return soundOn ? (
    <p className="mb-3 text-center text-xs text-muted">Sound alerts are on. Keep this page open.</p>
  ) : (
    <button
      onClick={turnOnSound}
      className="mb-3 w-full rounded-[16px] border-2 border-dashed border-brand/40 bg-white p-3 text-sm font-semibold text-brand-dark"
    >
      Tap to turn on sound alerts for new orders
    </button>
  );
}
