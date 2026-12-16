/**
 * "Pay via Paystack" box next to the Pay button, so customers know their
 * card details go to Paystack, not to us.
 *
 * Paystack publishes an official "Secured by Paystack" badge with the
 * Nigerian payment-channel logos in its media kit (paystack.com/brand ->
 * Badges -> "SBP Tag - Payment Channels - NG"). Until that file is saved in
 * public/paystack/ (needs Jason's OK to download), this shows plain text and
 * simple generic card and bank icons. We never redraw Paystack's or the card
 * brands' logos. To switch: put the file in public/paystack/ and set
 * BADGE_SRC to its path.
 */
const BADGE_SRC: string | null = null; // e.g. "/paystack/secured-by-paystack-ng.png"

export function PaystackTrust({ className = "" }: { className?: string }) {
  return (
    <div className={`rounded-[14px] border border-[#cfe9da] bg-[#eef8f2] p-3 text-[#1d5e3a] ${className}`}>
      <p className="font-bold">Pay via Paystack</p>
      <div className="mt-2 rounded-[10px] border border-[#cfe9da] bg-white px-3 py-2">
        {BADGE_SRC ? (
          // eslint-disable-next-line @next/next/no-img-element -- tiny local badge, no resizing needed
          <img src={BADGE_SRC} alt="Secured by Paystack. Cards, bank transfer and USSD." className="h-auto w-full" width={385} height={70} />
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <LockIcon />
              Secured by Paystack
            </span>
            <span className="flex items-center gap-1.5 text-[#1d5e3a]" aria-hidden>
              <CardIcon />
              <BankIcon />
              <PhoneIcon />
            </span>
          </div>
        )}
      </div>
      <p className="mt-2 text-[13px] leading-snug">
        Pay securely with your card, bank transfer, USSD, or other available payment options through Paystack.
      </p>
    </div>
  );
}

const svg = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function LockIcon() {
  return (
    <svg {...svg} width={16} height={16} aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
function CardIcon() {
  return (
    <svg {...svg}>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M2.5 10h19M6 15h4" />
    </svg>
  );
}
function BankIcon() {
  return (
    <svg {...svg}>
      <path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />
    </svg>
  );
}
function PhoneIcon() {
  return (
    <svg {...svg}>
      <rect x="7" y="2.5" width="10" height="19" rx="2" />
      <path d="M11 18h2" />
    </svg>
  );
}
