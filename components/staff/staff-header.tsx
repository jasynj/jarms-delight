import Link from "next/link";
import { logOut } from "@/app/staff/actions";

/** Top bar for staff pages. Big tap targets: it's used on phones in a kitchen. */
export function StaffHeader({ active }: { active: "orders" | "stock" | "menu" }) {
  const tab = (on: boolean) =>
    `rounded-full px-4 py-2 text-sm font-semibold ${on ? "bg-white text-plum" : "text-white/90 hover:bg-white/10"}`;
  return (
    <header className="sticky top-0 z-20 bg-plum text-white">
      <div className="mx-auto flex w-full max-w-[900px] items-center gap-2 px-3 py-2.5">
        <span className="mr-auto font-bold">Jarms Staff</span>
        <Link href="/staff" className={tab(active === "orders")}>
          Orders
        </Link>
        <Link href="/staff/stock" className={tab(active === "stock")}>
          Sold out
        </Link>
        <Link href="/staff/menu" className={tab(active === "menu")}>
          Menu
        </Link>
        <form action={logOut}>
          <button className="rounded-full px-3 py-2 text-sm text-white/80 hover:bg-white/10">Log out</button>
        </form>
      </div>
    </header>
  );
}
