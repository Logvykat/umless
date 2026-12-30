"use client";

import { Mail } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { DitheredWordmark } from "./dithered-wordmark";
import { Link } from "@/components/ui/link";
import { PrivacyDialog } from "./privacy-dialog";

const PORTFOLIO_URL = "https://kateryna-logvynenko.notion.site/";
const ABOUT_URL = "https://thekitchenblog.substack.com/"; // ← swap for actual post URL

/** Set outside the public repo. Without it the feedback link stays hidden. */
const FEEDBACK_EMAIL = process.env.NEXT_PUBLIC_FEEDBACK_EMAIL;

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
              <Link variant="nav" href={ABOUT_URL} external>
                About
              </Link>
              <PrivacyDialog />
              {/* An email rather than a form, which would need a server. */}
              {FEEDBACK_EMAIL && (
                <Link
                  variant="nav"
                  href={`mailto:${FEEDBACK_EMAIL}?subject=Umless%20feedback`}
                  title={`Email ${FEEDBACK_EMAIL}`}
                >
                  Feedback
                  <Mail aria-hidden className="size-4 shrink-0" />
                </Link>
              )}
            </nav>
            <span className="text-base opacity-60 hidden md:flex md:items-center">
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