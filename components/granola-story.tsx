import { Poppins } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { GranolaStoryCarousel } from "@/components/granola-story-carousel";

/*
 * "5 reasons to add granola to your breakfast", rebuilt from our Instagram
 * carousel. Edit the words here. In a title, parts with pink: true show in
 * deep pink. Titles are written in normal case; CSS makes them capitals.
 */

type TitlePart = { text: string; pink?: boolean };
// `whole` shows all of the photo on white instead of cropping it to fill the frame.
type Photo = { src: string; w: number; h: number; alt: string; whole?: boolean };
type Card = {
  tone: "pink" | "white" | "deep";
  pill?: string;
  title: TitlePart[];
  text: string;
  photo: Photo;
  /** Order of the blocks, as on the post. The photo stretches to fill any spare height. */
  layout: "title-text-photo" | "title-photo-text" | "photo-title-text";
  swipeHint?: boolean;
  chips?: { label: string; items: string[] };
  cta?: { href: string; lines: [string, string] };
};

const PHOTOS = {
  stack: { src: "/products/granola-story/boxes-stack.webp", w: 1100, h: 1214, alt: "Six boxes of Jarms Delight granola stacked in a pyramid", whole: true },
  oats: { src: "/products/granola-story/oats-close.webp", w: 835, h: 805, alt: "Granola up close: rolled oats, almonds, raisins and coconut" },
  ingredients: { src: "/products/granola-story/box-ingredients.webp", w: 770, h: 730, alt: "The ingredients list on a Jarms Delight granola box" },
  parfaits: { src: "/products/granola-story/parfait-cups.webp", w: 1100, h: 1181, alt: "Parfait cups topped with granola, cashews and fresh fruit" },
  twoBoxes: { src: "/products/granola-story/two-boxes.webp", w: 1020, h: 930, alt: "Two sizes of Jarms Delight granola boxes" },
} satisfies Record<string, Photo>;

export const GRANOLA_STORY: Card[] = [
  {
    tone: "pink",
    title: [{ text: "5 reasons to add " }, { text: "granola", pink: true }, { text: " to your breakfast" }],
    text: "Your mornings deserve something more delightful.",
    photo: PHOTOS.stack,
    layout: "title-text-photo",
    swipeHint: true,
  },
  {
    tone: "white",
    pill: "Reason 1",
    title: [{ text: "It brings " }, { text: "fibre", pink: true }, { text: " to your breakfast" }],
    text: "Oats contain dietary fibre, which helps support normal digestion.",
    photo: PHOTOS.oats,
    layout: "title-photo-text",
  },
  {
    tone: "white",
    pill: "Reasons 2 and 3",
    title: [{ text: "More than just " }, { text: "crunch", pink: true }],
    text: "Oats, almonds, cashews and dried fruits bring together different nutrients, flavours and textures.",
    photo: PHOTOS.ingredients,
    layout: "title-photo-text",
    chips: {
      label: "What's inside the box",
      items: ["Rolled oats", "Cashew nuts", "Almonds", "Mixed fruits", "Coconut", "Honey"],
    },
  },
  {
    tone: "deep",
    pill: "Reason 4",
    title: [{ text: "So many ways to enjoy it" }],
    text: "Enjoy your granola with yoghurt, milk or fresh fruits for a breakfast you can make your own.",
    photo: PHOTOS.parfaits,
    layout: "photo-title-text",
  },
  {
    tone: "pink",
    pill: "Reason 5",
    title: [{ text: "Make your breakfast " }, { text: "more delightful!", pink: true }],
    text: "Enjoy the goodness of oats, nuts and fruits with Jarms Delight Granola.",
    photo: PHOTOS.twoBoxes,
    layout: "title-text-photo",
    cta: { href: "/menu#granola", lines: ["Ready to try it?", "Order granola"] },
  },
];

// Only this section uses Poppins, so only this section's pages load it.
// next/font serves the files from our own site (no request to Google).
const poppins = Poppins({ subsets: ["latin"], weight: ["500", "700", "800"], display: "swap" });

// Colours taken from the Instagram post.
const TONE = {
  pink: { card: "bg-[#F8E5EC] text-[#222]", pill: "bg-[#CE3478] text-white", accent: "text-[#CE3478]" },
  white: {
    card: "bg-white text-[#222] ring-1 ring-[#f1dbe4] shadow-[0_8px_24px_rgba(206,52,120,0.08)]",
    pill: "bg-[#CE3478] text-white",
    accent: "text-[#CE3478]",
  },
  deep: { card: "bg-[#CE3478] text-white", pill: "bg-white text-[#CE3478]", accent: "text-white" },
} as const;

const PHOTO_SIZES = "(max-width: 480px) 82vw, (max-width: 1000px) 46vw, 340px";

export function GranolaStory() {
  const count = GRANOLA_STORY.length;
  return (
    <section aria-labelledby="granola-story-heading" className="pt-8 min-[481px]:pt-12">
      <h2 id="granola-story-heading" className="text-lg font-bold min-[481px]:text-xl">
        Why granola
      </h2>
      <GranolaStoryCarousel count={count} label="5 reasons to add granola to your breakfast" className={`mt-3.5 ${poppins.className}`}>
        {GRANOLA_STORY.map((card, i) => (
          <StoryCard key={i} card={card} n={i + 1} count={count} />
        ))}
      </GranolaStoryCarousel>
    </section>
  );
}

function StoryCard({ card, n, count }: { card: Card; n: number; count: number }) {
  const t = TONE[card.tone];
  const photoShadow = card.tone === "deep" ? "shadow-[0_12px_26px_rgba(80,10,40,0.35)]" : "shadow-[0_12px_26px_rgba(206,52,120,0.16)]";

  const photoFirst = card.layout === "photo-title-text";
  // The frame starts at the photo's own shape and grows when the card has
  // spare height (all cards in the row are as tall as the tallest one).
  // A padded spacer sets that shape, not CSS aspect-ratio: Safari turns the
  // frame's height into a width, which pushed photos out of their card.
  const photo = (
    <div
      className={`relative min-h-[150px] shrink-0 grow basis-auto overflow-hidden rounded-3xl ${photoShadow} ${photoFirst ? "mb-6 mt-4" : "mt-5"}`}
    >
      <div aria-hidden="true" style={{ paddingBottom: `${(card.photo.h / card.photo.w) * 100}%` }} />
      <Image src={card.photo.src} alt={card.photo.alt} fill sizes={PHOTO_SIZES} className={card.photo.whole ? "bg-white object-contain p-2" : "object-cover"} />
      {card.swipeHint && (
        <span
          aria-hidden="true"
          className="absolute bottom-4 right-4 rounded-full bg-white px-4 py-1.5 text-[15px] font-bold text-[#CE3478] shadow-[0_4px_12px_rgba(0,0,0,0.15)]"
        >
          Swipe ›
        </span>
      )}
    </div>
  );

  const title = (
    <h3
      className={`text-[clamp(26px,10.6cqw,44px)] font-extrabold uppercase leading-[1.02] tracking-[-0.01em] [text-wrap:balance] ${
        card.pill && !photoFirst ? "mt-3" : ""
      }`}
    >
      {card.title.map((p, i) => (
        <span key={i} className={p.pink ? t.accent : undefined}>
          {p.text}
        </span>
      ))}
    </h3>
  );

  const text = <p className={`text-[clamp(15px,5cqw,20px)] font-medium leading-snug ${card.layout === "title-photo-text" ? "mt-5" : "mt-3"}`}>{card.text}</p>;

  const blocks =
    card.layout === "photo-title-text" ? [photo, title, text] : card.layout === "title-photo-text" ? [title, photo, text] : [title, text, photo];

  return (
    <article
      role="group"
      aria-roledescription="slide"
      aria-label={`${n} of ${count}`}
      className={`@container flex aspect-[4/5] w-[86%] flex-none snap-start flex-col rounded-[22px] px-5 pb-6 pt-5 min-[481px]:w-[calc((100%-1rem)/2)] min-[481px]:px-6 min-[1001px]:w-[calc((100%-2rem)/3)] ${t.card}`}
    >
      {card.pill && (
        <span className={`self-start rounded-full px-4 py-1 text-[clamp(12px,3.8cqw,15px)] font-bold ${t.pill}`}>{card.pill}</span>
      )}
      {blocks.map((b, i) => (
        <Fragment key={i}>{b}</Fragment>
      ))}
      {card.chips && (
        <>
          <p className="mt-3 text-[clamp(12px,3.9cqw,15px)] font-medium">{card.chips.label}</p>
          <ul className="mt-2 grid grid-cols-3 gap-2">
            {card.chips.items.map((c) => (
              <li
                key={c}
                className="grid place-items-center rounded-full bg-[#F8E5EC] px-1 py-1.5 text-center text-[clamp(11px,3.7cqw,15px)] font-bold leading-tight text-[#B22A66]"
              >
                {c}
              </li>
            ))}
          </ul>
        </>
      )}
      {card.cta && (
        <Link
          href={card.cta.href}
          className="mt-5 block rounded-2xl bg-[#CE3478] px-4 py-3.5 text-center text-[clamp(15px,5cqw,20px)] font-bold uppercase leading-tight text-white shadow-[0_8px_20px_rgba(206,52,120,0.3)] hover:bg-[#b52a66] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CE3478]"
        >
          {card.cta.lines[0]}
          <br />
          {card.cta.lines[1]}
        </Link>
      )}
    </article>
  );
}
