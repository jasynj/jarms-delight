"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addProduct, addSize, setActive, setPrice, uploadPhoto, type MenuResult } from "@/app/staff/menu/actions";
import { formatNaira } from "@/lib/money";
import { parseNairaToKobo } from "@/lib/parse-naira";
import { productImage } from "@/lib/product-images";

/*
 * Owner menu editor. This component never decides a price: it shows a
 * preview of what was typed, and the server parses and checks it again.
 */

export type EditorProduct = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  image_url: string | null;
  is_active: boolean;
  allows_toppings: boolean;
  variants: { id: string; label: string; price_kobo: number; is_active: boolean; is_available: boolean; slug: string }[];
};
export type EditorTopping = { id: string; name: string; price_kobo: number; is_active: boolean; is_available: boolean };
export type LogRow = { id: string; entity_name: string; field: string; old_value: string | null; new_value: string | null; created_at: string };

const CATEGORIES = [
  { id: "parfait", label: "Parfaits" },
  { id: "yogurt", label: "Yogurt" },
  { id: "granola", label: "Granola" },
  { id: "bread", label: "Bread" },
];

const card = "rounded-[16px] bg-white p-4 shadow-[0_1px_3px_rgba(43,32,36,0.1)]";
const input = "w-full rounded-[12px] border border-line px-3 py-2.5 text-base";
const btn = "rounded-full px-4 py-2 text-sm font-bold disabled:opacity-60";

/** Runs a save, shows the result, refreshes the page data. */
function useSave() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<MenuResult | null>(null);
  const save = (fn: () => Promise<MenuResult>, after?: (r: MenuResult) => void) => {
    setMsg(null);
    start(async () => {
      let r: MenuResult;
      try {
        r = await fn();
      } catch {
        r = { ok: false, message: "Couldn't reach the server. Check your connection." };
      }
      setMsg(r);
      after?.(r);
      router.refresh();
    });
  };
  const note = msg && (
    <p role={msg.ok ? "status" : "alert"} className={`mt-2 text-sm ${msg.ok ? "text-[#1f5a3a]" : "font-semibold text-brand-dark"}`}>
      {msg.message}
    </p>
  );
  return { pending, save, note };
}

export function MenuEditor({ products, toppings, log }: { products: EditorProduct[]; toppings: EditorTopping[]; log: LogRow[] }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Price changes show on the menu within seconds. Orders already paid keep the price they were paid at. Nothing is
        ever deleted: hide items instead.
      </p>
      <AddProduct />
      {products.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
      <section className={card}>
        <h2 className="font-bold">Parfait toppings</h2>
        <ul className="mt-1 divide-y divide-line">
          {toppings.map((t) => (
            <li key={t.id} className="py-3">
              <PriceRow kind="topping" id={t.id} name={t.name} priceKobo={t.price_kobo} />
              <ActiveToggle kind="topping" id={t.id} active={t.is_active} />
            </li>
          ))}
        </ul>
      </section>
      <RecentChanges log={log} />
    </div>
  );
}

function AddProduct() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [allowsToppings, setAllowsToppings] = useState(false);
  const { pending, save, note } = useSave();

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className={`${btn} w-full bg-brand py-3 text-white hover:bg-brand-dark`}>
        + Add a new product
      </button>
    );
  }
  return (
    <section className={card}>
      <h2 className="font-bold">New product</h2>
      <p className="mt-1 text-sm text-muted">It starts hidden. Add a size and a photo, then press Show on menu.</p>
      <div className="mt-3 space-y-2">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Name, e.g. Banana bread" className={input} aria-label="Product name" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={input} aria-label="Category">
          <option value="">Category (menu tab)</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} rows={2} placeholder="Short description (optional)" className={input} aria-label="Description" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={allowsToppings} onChange={(e) => setAllowsToppings(e.target.checked)} className="size-5 accent-brand" />
          Customers can add toppings
        </label>
        <div className="flex gap-2">
          <button
            disabled={pending}
            onClick={() =>
              save(
                () => addProduct({ name, category, description, allowsToppings }),
                (r) => {
                  if (r.ok) {
                    setName("");
                    setDescription("");
                    setOpen(false);
                  }
                },
              )
            }
            className={`${btn} bg-brand text-white`}
          >
            {pending ? "Saving..." : "Add product"}
          </button>
          <button onClick={() => setOpen(false)} className={`${btn} text-muted`}>
            Cancel
          </button>
        </div>
        {note}
      </div>
    </section>
  );
}

function ProductCard({ p }: { p: EditorProduct }) {
  const image = productImage({ imageUrl: p.image_url, category: p.category });
  return (
    <section className={`${card} ${p.is_active ? "" : "border-2 border-dashed border-line"}`}>
      <div className="flex items-start gap-3">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element -- small staff-only thumbnail
          <img src={image} alt="" width={64} height={64} className="size-16 flex-none rounded-[10px] bg-offwhite object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">
            {p.name} <span className="text-sm font-normal text-muted">· {CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category}</span>
          </h2>
          <p className={`text-sm font-semibold ${p.is_active ? "text-[#1f5a3a]" : "text-muted"}`}>
            {p.is_active ? "On the menu" : "Hidden from customers"}
          </p>
          {!p.image_url && <p className="text-xs text-muted">Using the standard {p.category} photo</p>}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <ActiveToggle kind="product" id={p.id} active={p.is_active} inline />
        <PhotoUpload productId={p.id} />
      </div>

      <h3 className="mt-3 border-t-2 border-dashed border-line pt-3 text-sm font-semibold">Sizes</h3>
      <ul className="divide-y divide-line">
        {p.variants.map((v) => (
          <li key={v.id} className={`py-3 ${v.is_active ? "" : "opacity-70"}`}>
            <PriceRow kind="size" id={v.id} name={`${p.name} ${v.label}`} priceKobo={v.price_kobo} />
            <div className="flex items-center justify-between gap-2">
              <ActiveToggle kind="size" id={v.id} active={v.is_active} />
              {v.is_active && p.is_active && (
                <a href={`/menu/${v.slug}`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-dark underline">
                  View page
                </a>
              )}
            </div>
          </li>
        ))}
        {p.variants.length === 0 && <li className="py-2 text-sm text-muted">No sizes yet.</li>}
      </ul>
      <AddSize productId={p.id} productName={p.name} />
    </section>
  );
}

/** "Parfait 330 ml  ₦3,500  [Change price]" with a confirm step before saving. */
function PriceRow({ kind, id, name, priceKobo }: { kind: "size" | "topping"; id: string; name: string; priceKobo: number }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const { pending, save, note } = useSave();
  const newKobo = parseNairaToKobo(typed);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold">{name}</span>
        <span className="flex items-center gap-2">
          <span>{formatNaira(priceKobo)}</span>
          {!editing && (
            <button onClick={() => setEditing(true)} className={`${btn} border border-line`}>
              Change price
            </button>
          )}
        </span>
      </div>
      {editing && !confirming && (
        <div className="mt-2 flex gap-2">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            inputMode="numeric"
            placeholder="New price in naira, e.g. 4000"
            aria-label={`New price for ${name}`}
            className={input}
          />
          <button
            onClick={() => setConfirming(true)}
            disabled={newKobo === null || newKobo === priceKobo}
            className={`${btn} bg-brand text-white`}
          >
            Next
          </button>
          <button onClick={() => (setEditing(false), setTyped(""))} className={`${btn} text-muted`}>
            Cancel
          </button>
        </div>
      )}
      {editing && !confirming && typed && newKobo === null && (
        <p className="mt-1 text-sm text-brand-dark">Whole naira only, between ₦100 and ₦500,000.</p>
      )}
      {confirming && newKobo !== null && (
        <div className="mt-2 rounded-[10px] bg-gold p-3 text-sm text-gold-ink">
          <p className="font-bold">
            {name}: {formatNaira(priceKobo)} → {formatNaira(newKobo)}
          </p>
          <p>Customers see the new price straight away. Paid orders keep their old price.</p>
          <div className="mt-2 flex gap-2">
            <button
              disabled={pending}
              onClick={() =>
                save(
                  () => setPrice({ kind, id, price: typed }),
                  (r) => {
                    setConfirming(false);
                    if (r.ok) {
                      setEditing(false);
                      setTyped("");
                    }
                  },
                )
              }
              className={`${btn} bg-plum text-white`}
            >
              {pending ? "Saving..." : "Yes, change it"}
            </button>
            <button onClick={() => setConfirming(false)} className={`${btn} text-gold-ink`}>
              Go back
            </button>
          </div>
        </div>
      )}
      {note}
    </div>
  );
}

function ActiveToggle({ kind, id, active, inline = false }: { kind: "product" | "size" | "topping"; id: string; active: boolean; inline?: boolean }) {
  const { pending, save, note } = useSave();
  const label = active ? (kind === "product" ? "Hide from menu" : "Hide") : kind === "product" ? "Show on menu" : "Show";
  return (
    <div className={inline ? "" : "mt-1"}>
      <button
        disabled={pending}
        onClick={() => save(() => setActive({ kind, id, active: !active }))}
        className={`${btn} ${active ? "border border-line text-ink" : "bg-[#e8f6ee] text-[#1f5a3a]"}`}
      >
        {pending ? "Saving..." : label}
      </button>
      {note}
    </div>
  );
}

function AddSize({ productId, productName }: { productId: string; productName: string }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [price, setPriceText] = useState("");
  const [confirming, setConfirming] = useState(false);
  const { pending, save, note } = useSave();
  const kobo = parseNairaToKobo(price);

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="mt-2 text-sm font-semibold text-brand-dark underline">
        + Add a size
      </button>
    );
  }
  return (
    <div className="mt-2 space-y-2 rounded-[10px] bg-offwhite p-3">
      <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder="Size, e.g. 330 ml or Small loaf" aria-label="Size name" className={input} />
      <input value={price} onChange={(e) => setPriceText(e.target.value)} inputMode="numeric" placeholder="Price in naira, e.g. 3500" aria-label="Price in naira" className={input} />
      {price && kobo === null && <p className="text-sm text-brand-dark">Whole naira only, between ₦100 and ₦500,000.</p>}
      {confirming && kobo !== null ? (
        <div className="rounded-[10px] bg-gold p-3 text-sm text-gold-ink">
          <p className="font-bold">
            Add {productName} {label.trim()} at {formatNaira(kobo)}?
          </p>
          <div className="mt-2 flex gap-2">
            <button
              disabled={pending}
              onClick={() =>
                save(
                  () => addSize({ productId, label, price }),
                  (r) => {
                    setConfirming(false);
                    if (r.ok) {
                      setLabel("");
                      setPriceText("");
                      setOpen(false);
                    }
                  },
                )
              }
              className={`${btn} bg-plum text-white`}
            >
              {pending ? "Saving..." : "Yes, add it"}
            </button>
            <button onClick={() => setConfirming(false)} className={`${btn} text-gold-ink`}>
              Go back
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button disabled={!label.trim() || kobo === null} onClick={() => setConfirming(true)} className={`${btn} bg-brand text-white`}>
            Next
          </button>
          <button onClick={() => setOpen(false)} className={`${btn} text-muted`}>
            Cancel
          </button>
        </div>
      )}
      {note}
    </div>
  );
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO = 5 * 1024 * 1024;

/**
 * Shrinks the photo in the browser before sending it (phone photos are often
 * 3 to 5 MB; Vercel refuses uploads over 4.5 MB). The server checks the file
 * again and makes its own 800px WebP, so this is only to keep uploads quick.
 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.88));
    return blob ?? file;
  } catch {
    return file; // the server will say if it can't read it
  }
}

function PhotoUpload({ productId }: { productId: string }) {
  const { pending, save, note } = useSave();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <label className={`${btn} inline-block cursor-pointer border border-line ${pending ? "opacity-60" : ""}`}>
        {pending ? "Uploading..." : "Change photo"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={pending}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            setError(null);
            if (!file) return;
            if (!PHOTO_TYPES.includes(file.type)) return setError("Use a JPG, PNG or WebP photo.");
            if (file.size > MAX_PHOTO) return setError("That photo is over 5 MB. Choose a smaller one.");
            const small = await shrink(file);
            const form = new FormData();
            form.set("productId", productId);
            form.set("photo", small, "photo.jpg");
            save(() => uploadPhoto(form));
          }}
        />
      </label>
      {error && <p className="mt-1 text-sm font-semibold text-brand-dark">{error}</p>}
      {note}
    </div>
  );
}

function RecentChanges({ log }: { log: LogRow[] }) {
  if (log.length === 0) return null;
  const when = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const show = (field: string, v: string | null) =>
    v === null ? "nothing" : field === "price_kobo" || (field === "created" && /^\d+$/.test(v)) ? formatNaira(Number(v)) : field === "is_active" ? (v === "true" ? "shown" : "hidden") : field === "image_url" ? "new photo" : v;
  return (
    <section className={card}>
      <h2 className="font-bold">Recent changes</h2>
      <ul className="mt-2 space-y-1.5 text-sm">
        {log.map((l) => (
          <li key={l.id}>
            <span className="text-muted">{when.format(new Date(l.created_at))} (Lagos)</span>
            <br />
            {l.field === "created"
              ? `Added ${l.entity_name}${l.new_value && /^\d+$/.test(l.new_value) ? ` at ${show(l.field, l.new_value)}` : ""}`
              : l.field === "image_url"
                ? `New photo for ${l.entity_name}`
                : `${l.entity_name}: ${show(l.field, l.old_value)} → ${show(l.field, l.new_value)}`}
          </li>
        ))}
      </ul>
    </section>
  );
}
