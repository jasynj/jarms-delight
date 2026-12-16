"use client";

import { useEffect, useId, useRef, useState } from "react";

/*
 * Optional "find your street" box above the typed address. Talks only to OUR
 * server (/api/places/...), never to Google directly, so the Google key never
 * reaches the phone. Light on purpose: no map, no Google script, no library.
 *
 * - Searches after 3 letters, 300 ms after typing stops; an older request is
 *   cancelled when a newer one starts, so results never arrive out of order.
 * - One random session token per search (until a place is picked). Google
 *   uses it to bill the whole search as one cheap lookup.
 * - If the server says search is off, or anything fails, the box quietly gets
 *   out of the way: the typed address always works.
 */

type Suggestion = { placeId: string; main: string; secondary: string };
export type PickedPlace = { placeId: string; formattedAddress: string };

const newToken = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
      );

export function AddressSearch({
  picked,
  onPick,
  onClear,
}: {
  picked: PickedPlace | null;
  onPick: (p: PickedPlace) => void;
  onClear: () => void;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [off, setOff] = useState(false);
  const token = useRef<string | null>(null);
  const inflight = useRef<AbortController | null>(null);

  // Debounced search. Runs when the typed text changes.
  useEffect(() => {
    const text = q.trim();
    if (off || text.length < 3) {
      inflight.current?.abort(); // its finally clears "Searching..."
      return;
    }
    const timer = setTimeout(async () => {
      inflight.current?.abort();
      const ctrl = new AbortController();
      inflight.current = ctrl;
      token.current ??= newToken();
      setBusy(true);
      try {
        const res = await fetch("/api/places/autocomplete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ q: text, sessionToken: token.current }),
          signal: ctrl.signal,
        });
        if (res.status === 503) return setOff(true); // no key: hide the search
        if (res.status === 429) {
          setItems([]);
          return setNote("Search is busy. Please type your address below.");
        }
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { suggestions: Suggestion[] };
        setItems(body.suggestions);
        setActive(-1);
        setOpen(true);
        setNote(body.suggestions.length ? null : "No match in Lagos. Just type your address below.");
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setItems([]);
        setNote("Search isn't working right now. Please type your address below.");
      } finally {
        if (inflight.current === ctrl) setBusy(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [q, off]);

  useEffect(() => () => inflight.current?.abort(), []);

  async function choose(s: Suggestion) {
    inflight.current?.abort();
    setOpen(false);
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/places/details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId: s.placeId, sessionToken: token.current ?? newToken() }),
      });
      if (res.status === 503) return setOff(true);
      if (res.status === 422) return setNote("That place isn't in Lagos. We only deliver within Lagos.");
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as PickedPlace;
      token.current = null; // the search is finished; the next one gets a new token
      setQ("");
      setItems([]);
      onPick(d);
    } catch {
      setNote("Couldn't use that place. Please type your address below.");
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || items.length === 0 || q.trim().length < 3) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault(); // don't submit the form
      choose(items[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  if (off) return null;

  if (picked) {
    return (
      <div className="mb-4 rounded-xl border border-[#bfe3cd] bg-[#e8f6ee] p-3 text-sm text-[#1f5a3a]">
        <p className="font-semibold">Found on the map</p>
        <p>{picked.formattedAddress}</p>
        <button type="button" onClick={onClear} className="mt-1 font-semibold underline">
          Search again
        </button>
      </div>
    );
  }

  const listId = `${id}-list`;
  const shown = q.trim().length >= 3 ? items : []; // old results vanish once the text is too short
  return (
    <div className="relative mb-4">
      <label htmlFor={`${id}-q`} className="mb-1.5 block font-semibold">
        Find your street <small className="font-normal text-muted">Optional, helps the rider find you</small>
      </label>
      <input
        id={`${id}-q`}
        type="search"
        role="combobox"
        aria-expanded={open && shown.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-o${active}` : undefined}
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Start typing, e.g. Adebayo Munis Close"
        value={q}
        maxLength={120}
        onChange={(e) => {
          setQ(e.target.value);
          setNote(null);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => items.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="h-12 w-full rounded-xl border border-line bg-white px-3 text-base focus:outline-2 focus:outline-offset-2 focus:outline-brand"
      />
      {busy && <span className="absolute right-3 top-[42px] text-xs text-muted">Searching...</span>}
      {open && shown.length > 0 && (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          {shown.map((s, i) => (
            <li
              key={s.placeId}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={i === active}
              // pointerdown (not click) so the choice lands before the input loses focus
              onPointerDown={(e) => {
                e.preventDefault();
                choose(s);
              }}
              className={`cursor-pointer px-3 py-3 ${i === active ? "bg-[#fff1f8]" : ""} border-b border-line last:border-0`}
            >
              <span className="block font-semibold">{s.main}</span>
              {s.secondary && <span className="block text-sm text-muted">{s.secondary}</span>}
            </li>
          ))}
          <li className="px-3 py-1.5 text-right text-[11px] text-muted" aria-hidden>
            Powered by Google
          </li>
        </ul>
      )}
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}
