/**
 * "What customers say" on the homepage.
 *
 * SAMPLE REVIEWS. These are made up for the design and must be replaced with
 * real ones (with the customer's permission, e.g. from WhatsApp or Instagram)
 * before launch. Showing invented reviews to real customers is misleading.
 *
 * Safety switch: while REVIEWS_ARE_SAMPLE is true, the section is HIDDEN in
 * production builds and shown with a "sample" note in development. To go
 * live: replace the list below with real reviews, then set it to false.
 */
export const REVIEWS_ARE_SAMPLE = true;

export type Review = {
  name: string; // first name + initial, e.g. "Adaeze O."
  detail: string; // area and what they ordered
  text: string;
  stars: 1 | 2 | 3 | 4 | 5;
};

export const REVIEWS: Review[] = [
  {
    name: "Adaeze O.",
    detail: "Lekki · Parfait 330 ml",
    text: "The parfait tastes so fresh, and the fruit and granola stay crunchy. It came well packed and still cold.",
    stars: 5,
  },
  {
    name: "Tunde B.",
    detail: "Gbagada · Greek yoghurt 1 L",
    text: "Thick and creamy, not too sour. My kids finish the 1 litre in two days, so I now order every week.",
    stars: 5,
  },
  {
    name: "Funmi A.",
    detail: "Events order",
    text: "We ordered parfait cups for our church programme. Everything was ready on time and the guests loved it.",
    stars: 5,
  },
];

/** Shown only when this is true (see the switch above). */
export function showReviews() {
  return !(REVIEWS_ARE_SAMPLE && process.env.NODE_ENV === "production");
}
