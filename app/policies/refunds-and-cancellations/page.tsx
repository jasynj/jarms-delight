import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

/*
 * TODO: write this with Jason's mum. One page for everything that can go
 * wrong with an order: problems (wrong, missing or damaged items), changing
 * or cancelling before it's made, and refunds (how, how long, through Paystack).
 * This is fresh, perishable food, so eaten or opened items can't be returned.
 */
export const metadata: Metadata = {
  title: "Refunds and cancellations | Jarms Delight",
};

export default function Page() {
  return <PlaceholderPage title="Refunds and cancellations" />;
}
