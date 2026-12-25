"use client";

import { useEffect, useId, useRef, useState } from "react";

/*
 * The delivery address box: ONE field. The customer types their address and
 * Google suggestions show under it. Picking one fills the box with that
 * address and links the order to the place (place id; the server looks up the
 * coordinates itself). If nothing matches, whatever they typed is the address.
 *
 * Talks only to OUR server (/api/places/...), never to Google directly, so the
 * Google key never reaches the phone. Light on purpose: no map, no Google
 * script, no library.
 *
 * - Searches after 3 letters, 300 ms after typing stops; an older request is
 *   cancelled when a newer one starts, so results never arrive out of order.
 *   Nothing is searched until the customer types (a restored address doesn't
 *   cost a lookup).
 * - One random session token per search (until a place is picked). Google
 *   uses it to bill the whole search as one cheap lookup.
 * - A house number typed before the pick ("10b Adebayo") is kept, because
 *   Google often returns the street without it (see pickedAddress).
 * - If they type again while the picked place is still loading, the late
 *   answer is thrown away: it never overwrites newer text.
 * - After a pick they can add or change a house or flat number. The pick stays
 *   linked while the street or place name from Google is still in the text,
 *   and no searches run. If they change that, the link is dropped and
 *   suggestions come back, so an order never carries the map point of a
 *   different address.
 * - If the server says search is off, or anything fails, it is simply a plain
 *   address box: the typed address always works.
 */

type Suggestion = { placeId: string; main: string; secondary: string };
/** anchor: the street or place name that must stay in the text to keep the link. */
export type LinkedPlace = { placeId: string; anchor: string };

const MAX_SEARCH = 120; // same limit as the server

const newToken = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
      );

const has = (text: string, part: string) => !!part && text.toLowerCase().includes(part.toLowerCase());

const HOUSE_NUMBER = /^\s*((?:no\.?\s*)?\d+\s?[a-z]?)[\s,]+/i;

/**
 * The address that goes in the box after a pick, and the street part that
 * keeps the pick linked. The house number comes from the suggestion they
 * tapped ("10b Adebayo Munis Close"), else from what they typed ("10b Adebayo"),
 * because Google's full address often drops it or rounds "10b" to "10".
 * Google also shortens street names there ("Cl" for "Close"), so the name from
 * the suggestion is used, and a shop or estate name it leaves out is kept in front.
 */
export function pickedAddress(typed: string, main: string, formatted: string) {
  const strip = (t: string) => t.replace(HOUSE_NUMBER, "").trim();
  const name = strip(main);
  const [first, ...rest] = formatted.split(",");
  const firstWord = (t: string) => t.trim().split(/\s+/)[0]?.toLowerCase();
  const street = has(formatted, name)
    ? formatted
    : firstWord(strip(first)) === firstWord(name)
      ? [name, ...rest].join(",") // same street, Google shortened it ("Close" to "Cl"): keep the full name
      : `${name}, ${formatted}`;
  const number = (main.match(HOUSE_NUMBER) ?? typed.match(HOUSE_NUMBER))?.[1].trim();
  const bare = strip(street);
  return {
    address: number ? `${number} ${bare}` : street,
    anchor: bare.split(",")[0].trim() || bare,
  };
}

export function AddressSearch({
  inputId,
  value,
  onChange,
  linked,
  onPick,
  onUnlink,
  searchOn,
  inputClassName,
}: {
  inputId: string;
  value: string;
  onChange: (text: string) => void;
  linked: LinkedPlace | null;
  onPick: (address: string, place: LinkedPlace) => void;
  onUnlink: () => void;
  /** false when the server has no Google key: a plain address box. */
  searchOn: boolean;
  inputClassName: string;
}) {
  const id = useId();
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [off, setOff] = useState(!searchOn);
  const [typed, setTyped] = useState(false); // no lookups for a restored address
  const token = useRef<string | null>(null);
  const inflight = useRef<AbortController | null>(null);
  const edits = useRef(0); // goes up on every keystroke, so a slow pick can tell it is out of date

  const text = value.trim();
  const searching = !off && typed && !linked && text.length >= 3;

  // Debounced search. Runs when the typed text changes.
  useEffect(() => {
    if (!searching) {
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
          body: JSON.stringify({ q: text.slice(0, MAX_SEARCH), sessionToken: token.current }),
          signal: ctrl.signal,
        });
        if (res.status === 503) return setOff(true); // no key: plain box
        if (res.status === 429) {
          setItems([]);
          return setNote("Search is busy. Just type your full address.");
        }
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { suggestions: Suggestion[] };
        setItems(body.suggestions);
        setActive(-1);
        setOpen(true);
        setNote(body.suggestions.length ? null : "Not found on the map. That's fine, just type your full address.");
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setItems([]);
        setNote("Search isn't working right now. Just type your full address.");
      } finally {
        if (inflight.current === ctrl) setBusy(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [text, searching]);

  useEffect(() => () => inflight.current?.abort(), []);

  async function choose(s: Suggestion) {
    inflight.current?.abort();
    const typedText = value;
    const mine = edits.current;
    setOpen(false);
    setItems([]);
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/places/details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId: s.placeId, sessionToken: token.current ?? newToken() }),
      });
      token.current = null; // the search is finished; the next one gets a new token
      if (edits.current !== mine) return; // they typed since: keep their text
      if (res.status === 503) return setOff(true);
      if (res.status === 422) return setNote("That place isn't in Lagos. We only deliver within Lagos.");
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as { placeId: string; formattedAddress: string };
      if (edits.current !== mine) return;
      const { address, anchor } = pickedAddress(typedText, s.main, d.formattedAddress);
      onPick(address, { placeId: d.placeId, anchor });
    } catch {
      if (edits.current === mine) setNote("Couldn't use that place. Just type your full address.");
    } finally {
      setBusy(false);
    }
  }

  function change(next: string) {
    edits.current++;
    setTyped(true);
    setNote(null);
    if (linked && !has(next, linked.anchor)) onUnlink(); // they changed the street: search again
    onChange(next);
  }

  const listId = `${id}-list`;
  const shown = searching ? items : []; // old results vanish once the text is too short or linked
  const listOpen = open && shown.length > 0;

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!listOpen) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % shown.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? shown.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault(); // don't submit the form
      choose(shown[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <input
        id={inputId}
        type="text"
        role={off ? undefined : "combobox"}
        aria-expanded={off ? undefined : listOpen}
        aria-controls={off ? undefined : listId}
        aria-autocomplete={off ? undefined : "list"}
        aria-activedescendant={!off && listOpen && active >= 0 ? `${id}-o${active}` : undefined}
        autoComplete={off ? "street-address" : "off"} // the browser's own list would cover ours
        placeholder={off ? "House number, street and area" : "Start typing, e.g. 12 Adebayo Munis Close"}
        value={value}
        maxLength={300}
        onChange={(e) => change(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => shown.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className={`${inputClassName} ${busy ? "pr-24" : ""}`}
      />
      {busy && <span className="pointer-events-none absolute right-3 top-[15px] text-xs text-muted">Searching...</span>}
      {listOpen && (
        <ul id={listId} role="listbox" aria-label="Address suggestions" className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-line bg-white shadow-lg">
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
      <p aria-live="polite" className={`mt-1.5 text-sm ${linked ? "text-[#1f5a3a]" : "text-muted"}`}>
        {linked ? (
          <>
            <span aria-hidden>✓ </span>Found on the map. Add your house or flat number if it&apos;s missing.
          </>
        ) : (
          note
        )}
      </p>
    </div>
  );
}
