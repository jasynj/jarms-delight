/**
 * Where the order is, as a line of icons: done steps are filled, the current
 * one is ringed. The words under each icon carry the meaning, so nothing
 * depends on colour or on recognising a picture.
 */
type Step = { key: string; label: string; now: string; icon: React.ReactNode };

const PAID: Step = { key: "paid", label: "Paid", now: "We've got your order. The kitchen will accept it soon.", icon: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" /> };
const ACCEPTED: Step = { key: "accepted", label: "Accepted", now: "The kitchen has accepted your order.", icon: <path d="M5 12.5l4.5 4.5L19 7.5" /> };
const MAKING: Step = { key: "preparing", label: "Being made", now: "Your order is being made.", icon: <path d="M5 9h14l-1.6 11H6.6zM8 9a4 4 0 0 1 8 0" /> };

const DELIVERY: Step[] = [
  PAID,
  ACCEPTED,
  MAKING,
  {
    key: "out_for_delivery",
    label: "On its way",
    now: "Your order is on its way to you.",
    icon: (
      <>
        <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
        <circle cx="7" cy="17.5" r="1.8" />
        <circle cx="17" cy="17.5" r="1.8" />
      </>
    ),
  },
  { key: "delivered", label: "Delivered", now: "Delivered. Enjoy!", icon: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" /> },
];
const PICKUP: Step[] = [
  PAID,
  ACCEPTED,
  MAKING,
  { key: "ready_for_pickup", label: "Ready", now: "Your order is ready for pickup.", icon: <path d="M6 7h12l1 13H5zM9 7a3 3 0 0 1 6 0" /> },
  { key: "collected", label: "Collected", now: "Collected. Enjoy!", icon: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" /> },
];

export function OrderProgress({ pickup, status, rider }: { pickup: boolean; status: string; rider: string | null }) {
  const steps = pickup ? PICKUP : DELIVERY;
  const current = steps.findIndex((s) => s.key === status);
  return (
    <div className="mt-6 rounded-[14px] bg-offwhite px-2 py-5 min-[481px]:px-5">
      <p className="px-2 text-lg font-bold">{steps[current]?.now}</p>
      {status === "out_for_delivery" && rider && <p className="mt-0.5 px-2 text-sm text-muted">Rider: {rider}</p>}
      <ol className="mt-5 grid grid-cols-5" aria-label="Order progress">
        {steps.map((s, i) => {
          const done = i <= current;
          return (
            <li key={s.key} aria-current={i === current ? "step" : undefined} className="relative flex flex-col items-center gap-2 text-center">
              {i > 0 && (
                <span
                  aria-hidden
                  className={`absolute right-[calc(50%+22px)] top-[17px] h-1 w-[calc(100%-44px)] rounded-full ${done ? "bg-brand" : "bg-line"}`}
                />
              )}
              <span
                aria-hidden
                className={`grid size-[38px] place-items-center rounded-full ${done ? "bg-brand text-white" : "border-2 border-line bg-white text-muted"} ${
                  i === current ? "ring-4 ring-flamingo" : ""
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5">
                  {s.icon}
                </svg>
              </span>
              <span className={`text-xs leading-tight min-[481px]:text-sm ${done ? "font-semibold" : "text-muted"}`}>
                {s.label}
                <span className="sr-only">{i < current ? " (done)" : i === current ? " (current step)" : " (not yet)"}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
