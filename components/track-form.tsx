"use client";

import { useActionState } from "react";
import { lookUpOrder, type TrackState } from "@/app/track/actions";

const input =
  "h-12 w-full rounded-xl border border-line bg-white px-3 text-base focus:outline-2 focus:outline-offset-2 focus:outline-brand";

export function TrackForm() {
  const [state, action, pending] = useActionState<TrackState, FormData>(lookUpOrder, { error: null });
  return (
    <form action={action} className="mt-6 space-y-4">
      <div>
        <label htmlFor="t-order" className="mb-1.5 block font-semibold">
          Order number
        </label>
        <input id="t-order" name="orderNumber" inputMode="numeric" autoComplete="off" placeholder="e.g. 1015" defaultValue={state.orderNumber} required className={input} />
      </div>
      <div>
        <label htmlFor="t-phone" className="mb-1.5 block font-semibold">
          Phone number
        </label>
        <input id="t-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" defaultValue={state.phone} required className={input} />
      </div>
      {state.error && (
        <p role="alert" className="rounded-[14px] bg-[#fff1f8] p-3 text-sm font-semibold text-brand-dark">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex h-[54px] w-full items-center justify-center rounded-full bg-brand text-[17px] font-bold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Looking..." : "Find my order"}
      </button>
    </form>
  );
}
