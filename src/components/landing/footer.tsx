"use client";

import { useScrollReveal } from "@/hooks/useScrollReveal";
import { DitheredWordmark } from "./dithered-wordmark";
import { Link } from "@/components/ui/link";

const PORTFOLIO_URL = "https://kateryna-logvynenko.notion.site/";
const ABOUT_URL = "https://thekitchenblog.substack.com/"; // ← swap for actual post URL

const NAV_LINKS: { label: string; href: string; external: boolean; active: boolean }[] = [
  { label: "About", href: ABOUT_URL, external: true, active: true },
  { label: "Feedback", href: "#", external: false, active: false },
  { label: "Privacy", href: "#", external: false, active: false },
];

export function Footer() {
  const { ref, isRevealed } = useScrollReveal({ threshold: 0.2 });

  return (
    <footer
      ref={ref}
      className={`relative z-40 border-t border-footer-border bg-footer-bg text-on-dark overflow-hidden${isRevealed ? " is-revealed" : ""}`}
    >
      <div className="flex flex-col items-center pt-[64px] pb-[64px] reveal-unit">
        <div className="w-full max-w-[1100px] px-7 md:px-0 flex flex-col gap-[32px]">

          {/* Links + Made with row */}
          <div className="flex flex-col items-center gap-2 md:flex-row md:items-center md:justify-between">
            <nav className="flex items-center gap-2 flex-wrap justify-center md:justify-start">
              {NAV_LINKS.map(({ label, href, external, active }) => (
                <Link
                  key={label}
                  variant="nav"
                  href={href}
                  external={external}
                  disabled={!active}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <span className="text-base opacity-30 hidden md:flex md:items-center">
              Built with Claude & coffee by{" "}
              <Link variant="nav" href={PORTFOLIO_URL} external className="-ml-1.5">
                Kate
              </Link>
            </span>
          </div>

          {/* Ghost wordmark — hidden on mobile */}
          <div className="hidden md:block">
            <DitheredWordmark text="Umless" className="font-sans font-semibold text-wordmark-dot" />
          </div>

        </div>
      </div>
    </footer>
  );
}