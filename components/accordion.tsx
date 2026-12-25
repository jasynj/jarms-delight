/**
 * <details>/<summary> is the browser's built-in accordion: it opens and closes
 * with no JavaScript, works with the keyboard, and screen readers understand it.
 */
export function Accordion({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-xl font-normal group-open:hidden">
          +
        </span>
        <span aria-hidden className="hidden text-xl font-normal group-open:inline">
          −
        </span>
      </summary>
      <p className="pb-4 leading-relaxed text-muted">{children}</p>
    </details>
  );
}
