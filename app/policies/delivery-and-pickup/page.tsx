import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

// TODO: delivery areas, fees, days and hours, pickup places (see lib/contact.ts).
export const metadata: Metadata = {
  title: "Delivery and pickup | Jarms Delight",
};

export default function Page() {
  return <PlaceholderPage title="Delivery and pickup" />;
}
