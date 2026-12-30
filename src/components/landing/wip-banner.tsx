import { ArrowUpRight } from "lucide-react";

const KITCHEN_URL = "https://thekitchenblog.substack.com/";

export function WipBanner() {
  return (
    <div className="banner-surface relative flex justify-center px-4 text-banner-text">
      <p className="relative max-w-60 py-2 text-center text-sm font-medium text-balance sm:max-w-none">
        Fresh out of the oven. See how it was cooked in{" "}
        <a
          href={KITCHEN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 whitespace-nowrap underline decoration-current/40 underline-offset-4 transition-colors hover:decoration-current"
        >
          The Kitchen
          <ArrowUpRight aria-hidden className="size-4 shrink-0" />
        </a>
      </p>
    </div>
  );
}
