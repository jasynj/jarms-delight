"use client";

import { useSyncExternalStore } from "react";
import { changePlainQty, getSnapshot, plainKey, removeLine, restoreLine } from "@/lib/cart-store";

/**
 * The little message at the bottom of the screen after the cart changes:
 * "Added ... View cart" or "Removed ... Undo". One at a time, newest wins.
 *
 * A tiny store like lib/cart-store.ts, so any button can call showCartMessage
 * without passing callbacks around. <CartToast> in the layout draws it.
 */
export type CartMessage = Readonly<{ id: number; text: string; undo?: () => void }>;
type State = Readonly<{ message: CartMessage | null; open: boolean }>;

const NONE: State = { message: null, open: false };
let state: State = NONE;
let nextId = 1;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

export function showCartMessage(text: string, undo?: () => void) {
  set({ message: { id: nextId++, text, undo }, open: true });
}

/** Keeps the text while it slides away, so it doesn't blank out mid-animation. */
export function hideCartMessage() {
  if (state.open) set({ ...state, open: false });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function useCartMessage() {
  return useSyncExternalStore(subscribe, () => state, () => NONE);
}

/** Removes a line and offers Undo, which puts it back in the same place. */
export function removeLineWithUndo(key: string, title: string) {
  const cart = getSnapshot();
  const index = cart.findIndex((l) => l.key === key);
  if (index === -1) return;
  const line = cart[index];
  removeLine(key);
  showCartMessage(`${title} removed`, () => restoreLine(line, index));
}

/** The quick + and - on menu cards (plain version: no toppings, no note). */
export function changePlainQtyWithMessage(variantId: string, delta: 1 | -1, title: string) {
  const key = plainKey(variantId);
  const before = getSnapshot().find((l) => l.key === key)?.qty ?? 0;
  if (before === 1 && delta === -1) return removeLineWithUndo(key, title);
  if (!changePlainQty(variantId, delta)) {
    showCartMessage("Your cart is full. Please check out or remove something first.");
  } else if (before === 0) {
    showCartMessage(`${title} added`);
  }
}
