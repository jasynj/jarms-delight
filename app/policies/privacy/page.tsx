import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

// TODO: what we collect (name, phone, address, email for the newsletter), why, who sees it (Paystack, Supabase), how to ask for deletion (NDPA).
export const metadata: Metadata = {
  title: "Privacy policy | Jarms Delight",
};

export default function Page() {
  return <PlaceholderPage title="Privacy policy" />;
}
