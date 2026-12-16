"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { logOut } from "@/app/staff/actions";
import { AccountIcon, MenuIcon, OrdersIcon, SoldOutIcon } from "@/components/staff/icons";
import { Sheet, sheetItem } from "@/components/staff/sheet";

/**
 * Phone tab bar, fixed to the bottom of the screen (hidden on laptops, which
 * get the sidebar). Big targets for one-handed use in the kitchen.
 * Menu only appears for the owner; the Menu page checks the role again.
 */
export function BottomTabs({
  active,
  newCount,
  isOwner,
  name,
  role,
}: {
  active: "orders" | "stock" | "menu";
  newCount: number;
  isOwner: boolean;
  name: string;
  role: "owner" | "staff";
}) {
  const [account, setAccount] = useState(false);
  const close = useCallback(() => setAccount(false), []);
  const tab = (on: boolean) =>
    `relative flex flex-1 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-semibold ${
      on ? "text-brand-dark" : "text-muted"
    }`;

  return (
    <nav
      aria-label="Staff"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <Link href="/staff" className={tab(active === "orders")} aria-current={active === "orders" ? "page" : undefined}>
        <span className="relative">
          <OrdersIcon />
          {newCount > 0 && (
            <span className="absolute -top-1.5 -right-3 min-w-[18px] rounded-full bg-brand px-1 text-center text-[11px] leading-[18px] font-bold text-white">
              {newCount}
            </span>
          )}
        </span>
        Orders
      </Link>
      <Link href="/staff/stock" className={tab(active === "stock")} aria-current={active === "stock" ? "page" : undefined}>
        <SoldOutIcon />
        Sold out
      </Link>
      {isOwner && (
        <Link href="/staff/menu" className={tab(active === "menu")} aria-current={active === "menu" ? "page" : undefined}>
          <MenuIcon />
          Menu
        </Link>
      )}
      <div className="relative flex flex-1">
        <button
          onClick={() => setAccount(true)}
          aria-haspopup="dialog"
          aria-expanded={account}
          className={tab(false)}
        >
          <AccountIcon />
          Account
        </button>
        <Sheet open={account} onClose={close} label="Account">
          <div className="px-3 pt-1 pb-3">
            <p className="font-bold">{name || "Staff"}</p>
            <p className="text-sm text-muted">{role === "owner" ? "Owner" : "Staff"}</p>
          </div>
          <form action={logOut}>
            <button className={sheetItem("text-brand-dark")}>Log out</button>
          </form>
          <button onClick={close} className={sheetItem("text-muted")}>
            Cancel
          </button>
        </Sheet>
      </div>
    </nav>
  );
}
