import Link from "next/link";
import { INSTAGRAM_HANDLE, KITCHEN_ADDRESS, PICKUP_TEXT, WHATSAPP_DISPLAY, whatsappLink } from "@/lib/contact";

// Plum footer. The page layout (flex column + flex-1 main) keeps it at the
// bottom of the window even when the page content is short.
export function SiteFooter() {
  return (
    <footer className="site-chrome bg-plum text-white">
      <div className="mx-auto grid w-full max-w-[1100px] grid-cols-1 gap-5 px-3 py-8 min-[481px]:grid-cols-2 min-[481px]:gap-6 min-[481px]:px-4 min-[721px]:grid-cols-4 min-[721px]:gap-8 min-[721px]:pb-11 min-[721px]:pt-10">
        <FooterColumn title="Jarms Delight">
          <p>Greek yogurt, parfaits, granola and bread.</p>
          <p>Made fresh in Lagos.</p>
        </FooterColumn>
        <FooterColumn title="Delivery">
          <p>Across Lagos, Mon to Sat, 8am to 5pm</p>
          <p>Or pick up: {PICKUP_TEXT}.</p>
          <p>Kitchen: {KITCHEN_ADDRESS}</p>
        </FooterColumn>
        <FooterColumn title="Contact">
          <a href={whatsappLink()} className="hover:text-white hover:underline">
            WhatsApp {WHATSAPP_DISPLAY}
          </a>
          <a href={`https://instagram.com/${INSTAGRAM_HANDLE}`} className="hover:text-white hover:underline">
            Instagram @{INSTAGRAM_HANDLE}
          </a>
        </FooterColumn>
        <FooterColumn title="Pages">
          <Link href="/" className="hover:text-white hover:underline">Home</Link>
          <Link href="/menu" className="hover:text-white hover:underline">Menu</Link>
          <Link href="/track" className="hover:text-white hover:underline">Track my order</Link>
          <Link href="/about" className="hover:text-white hover:underline">About</Link>
          <Link href="/contact" className="hover:text-white hover:underline">Contact and FAQ</Link>
        </FooterColumn>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-bold">{title}</h2>
      <div className="flex flex-col gap-2 text-[13px] text-pink-100 [&>*]:block">{children}</div>
    </div>
  );
}
