/**
 * Remembers this browser's latest unpaid payment attempt (its tracking token),
 * so pressing Pay again cancels it on the server and starts a fresh one.
 * Browser only; safe to import from client components.
 */
const KEY = "jarms-last-attempt";

export function lastAttempt(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function rememberAttempt(token: string) {
  try {
    localStorage.setItem(KEY, token);
  } catch {}
}

export function forgetAttempt() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
