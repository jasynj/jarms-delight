/** Small rounded status tags used on tickets and the order page. */

export type PillTone = "new" | "late" | "date" | "making" | "out" | "done" | "muted";

const TONES: Record<PillTone, string> = {
  new: "bg-[#fde3f0] text-brand-dark",
  late: "bg-[#b00045] text-white",
  date: "bg-[#efe6ff] text-[#4b2a8a]",
  making: "bg-gold text-gold-ink",
  out: "bg-[#e2f0ff] text-[#1d4f8a]",
  done: "bg-[#e8f6ee] text-[#1f5a3a]",
  muted: "bg-[#f1ebe8] text-muted",
};

export function Pill({ tone, children }: { tone: PillTone; children: React.ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

/** Status pill for orders that are past "new": in progress or done. */
export function statusPill(
  status: string,
  paymentStatus: string,
  fallback?: string,
): { tone: PillTone; text: string } {
  switch (status) {
    case "paid":
      return { tone: "new", text: "New" };
    case "accepted":
      return { tone: "date", text: "Accepted" };
    case "preparing":
      return { tone: "making", text: "Being made" };
    case "out_for_delivery":
      return { tone: "out", text: "Out for delivery" };
    case "ready_for_pickup":
      return { tone: "out", text: "Ready for pickup" };
    case "delivered":
      return { tone: "done", text: "Delivered" };
    case "collected":
      return { tone: "done", text: "Collected" };
    case "rejected":
      return paymentStatus === "refunded"
        ? { tone: "muted", text: "Rejected · refunded" }
        : { tone: "late", text: "Rejected · NOT refunded yet" };
    default:
      return { tone: "muted", text: fallback ?? status.replaceAll("_", " ") };
  }
}
