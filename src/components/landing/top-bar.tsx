"use client";

import { useState, useEffect } from "react";
import { Moon, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

interface TopBarProps {
  /** Opaque background, for when dots sit right behind the bar. */
  solid?: boolean;
  /** Translucent and blurred, for when content scrolls behind the bar in its own scroller. */
  frosted?: boolean;
  /** Turns the logo into a way back to the landing page. */
  onHome?: () => void;
}

export function TopBar({ solid = false, frosted = false, onHome }: TopBarProps) {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          setIsScrolled(window.scrollY > 0);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={cn(
        "sticky top-0 z-50 flex items-center justify-between px-12 transition-all duration-[250ms] ease-out",
        isScrolled
          ? "py-5 backdrop-blur-md border-b border-border"
          : "py-5 md:py-8 border-b border-border",
        frosted && "backdrop-blur-md"
      )}
      style={{
        backgroundColor: solid && !frosted ? "var(--background)" : "var(--nav-bg)",
      }}
    >
      <Brand onHome={onHome}>
        <Logo className={cn("shrink-0 transition-all duration-[250ms]", isScrolled ? "size-8" : "size-9")} />
        <span className={cn("font-display font-semibold text-foreground transition-all duration-[250ms]", isScrolled ? "text-[15px]" : "text-[17px]")}>
          Umless
        </span>
      </Brand>

      <div className="flex items-center gap-3">
        <Button
          variant="secondary"
          size="icon-lg"
          className="size-10 rounded-full"
          aria-label="Toggle theme (coming soon)"
          disabled
        >
          <Moon />
        </Button>

        <Button
          variant="secondary"
          size="lg"
          className="h-10 rounded-full px-4"
          disabled
        >
          Share
          <ArrowUpRight />
        </Button>
      </div>
    </nav>
  );
}

function Brand({ onHome, children }: { onHome?: () => void; children: React.ReactNode }) {
  const className = "flex items-center gap-2.5";
  if (!onHome) return <div className={className}>{children}</div>;
  return (
    <button
      type="button"
      aria-label="Umless, back to home"
      className={cn(className, "cursor-pointer rounded-lg")}
      onClick={onHome}
    >
      {children}
    </button>
  );
}
