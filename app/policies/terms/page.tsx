import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

// TODO: ordering, payment, prices, availability, liability.
export const metadata: Metadata = {
  title: "Terms and conditions | Jarms Delight",
};

export default function Page() {
  return <PlaceholderPage title="Terms and conditions" />;
}
