/**
 * Contact checks shared by the checkout form and the server, so the two can
 * never disagree. The form uses them to decide if a step may be ticked off;
 * the server (app/checkout/actions.ts) runs them again before taking money.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isEmail = (raw: string) => EMAIL.test(raw.trim());

/** Nigerian mobile: 0803..., 803..., +234803..., spaces/dashes allowed -> "+234803..." */
export function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, "");
  const m = digits.match(/^(?:\+?234|0)?([789][01]\d{8})$/);
  return m ? `+234${m[1]}` : null;
}
