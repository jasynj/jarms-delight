import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { cache, Suspense } from "react";
import { logOut } from "@/app/staff/actions";
import { AccountIcon, MenuIcon, OrdersIcon, SoldOutIcon } from "@/components/staff/icons";
import { BottomTabs } from "@/components/staff/bottom-tabs";
import { getStaff } from "@/lib/staff-auth";
import { getStoreHours } from "@/lib/store-data";
import { isOpenNow } from "@/lib/store-hours";
import { createStaffClient } from "@/lib/supabase/server";

export type StaffSection = "orders" | "stock" | "menu";

/*
 * The frame around every staff page except login:
 * - phones (below lg): white header (logo, page title, Open/Closed) and a
 *   tab bar fixed to the bottom of the screen,
 * - laptops (lg and up): a sidebar on the left and the page beside it.
 *
 * The frame itself has no private data, so it shows instantly. The parts that
 * need the login (name, role, how many new orders) sit inside <Suspense> and
 * fill in a moment later. Each PAGE still calls requireStaff() itself: the
 * frame is not what keeps people out.
 */
export function StaffShell({
  active,
  title,
  children,
}: {
  active: StaffSection;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-white px-3 py-5 lg:flex">
        <Link href="/staff" className="mb-6 flex items-center gap-2.5 px-2">
          <Logo />
          <span className="font-extrabold text-brand-dark">Jarms Delight</span>
        </Link>
        <Suspense fallback={<SideNav active={active} nav={null} />}>
          <SideNavData active={active} />
        </Suspense>
      </aside>

      <header className="sticky top-0 z-20 border-b border-line bg-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center gap-2.5 px-4 lg:px-6">
          <span className="lg:hidden">
            <Logo />
          </span>
          <h1 className="truncate text-lg font-bold">{title}</h1>
          <Suspense fallback={null}>
            <OpenBadge />
          </Suspense>
        </div>
      </header>

      {/* Bottom padding keeps the last thing on the page clear of the tab bar. */}
      <div className="flex flex-1 flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</div>

      <Suspense fallback={<BottomTabs active={active} newCount={0} isOwner={false} name="" role="staff" />}>
        <BottomTabsData active={active} />
      </Suspense>
    </div>
  );
}

function Logo() {
  return (
    <span className="flex size-9 flex-none items-center justify-center overflow-hidden rounded-full border border-line bg-white">
      <Image src="/brand/logo-mark.webp" alt="" width={96} height={88} className="h-7 w-auto" />
    </span>
  );
}

type Nav = { name: string; role: "owner" | "staff"; newCount: number };

/** Read once per request, however many parts of the frame ask. */
const loadNav = cache(async (): Promise<Nav | null> => {
  await connection();
  const staff = await getStaff();
  if (!staff) return null;
  // Through the staff login, so RLS decides what can be counted.
  const supabase = await createStaffClient();
  const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid");
  return { name: staff.name, role: staff.role, newCount: count ?? 0 };
});

async function OpenBadge() {
  await connection();
  let open = false;
  try {
    open = isOpenNow(await getStoreHours(), new Date());
  } catch {
    return null; // hours couldn't load: show nothing rather than a wrong badge
  }
  return (
    <span
      className={`ml-auto rounded-full px-2.5 py-1 text-xs font-bold ${
        open ? "bg-[#e8f6ee] text-[#1f7a4d]" : "bg-[#f1ebe8] text-muted"
      }`}
    >
      {open ? "Open" : "Closed"}
    </span>
  );
}

async function SideNavData({ active }: { active: StaffSection }) {
  return <SideNav active={active} nav={await loadNav()} />;
}

async function BottomTabsData({ active }: { active: StaffSection }) {
  const nav = await loadNav();
  return (
    <BottomTabs
      active={active}
      newCount={nav?.newCount ?? 0}
      isOwner={nav?.role === "owner"}
      name={nav?.name ?? ""}
      role={nav?.role ?? "staff"}
    />
  );
}

function SideNav({ active, nav }: { active: StaffSection; nav: Nav | null }) {
  const item = (on: boolean) =>
    `flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm ${
      on ? "bg-[#fde3f0] font-bold text-brand-dark" : "font-medium text-ink hover:bg-[#faf6f4]"
    }`;
  return (
    <>
      <nav aria-label="Staff" className="flex flex-col gap-0.5">
        <Link href="/staff" className={item(active === "orders")} aria-current={active === "orders" ? "page" : undefined}>
          <OrdersIcon />
          <span className="mr-auto">Orders</span>
          {!!nav?.newCount && (
            <span className="rounded-full bg-brand px-2 text-xs font-bold text-white">{nav.newCount}</span>
          )}
        </Link>
        <Link href="/staff/stock" className={item(active === "stock")} aria-current={active === "stock" ? "page" : undefined}>
          <SoldOutIcon />
          Sold out
        </Link>
        {nav?.role === "owner" && (
          <>
            <p className="mx-3 mt-5 mb-1 text-[11px] font-semibold tracking-wider text-muted uppercase">Owner</p>
            <Link href="/staff/menu" className={item(active === "menu")} aria-current={active === "menu" ? "page" : undefined}>
              <MenuIcon />
              Menu and prices
            </Link>
          </>
        )}
      </nav>
      {nav && (
        <div className="mt-auto flex items-center gap-3 border-t border-line px-2 pt-4">
          <AccountIcon className="flex-none text-muted" />
          <div className="min-w-0 text-sm">
            <p className="truncate font-bold">{nav.name}</p>
            <div className="text-muted">
              {nav.role === "owner" ? "Owner" : "Staff"} ·{" "}
              <form action={logOut} className="inline">
                <button className="font-semibold text-brand-dark hover:underline">Log out</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
