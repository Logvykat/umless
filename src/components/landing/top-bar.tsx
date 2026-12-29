"use client";

import { useState, useEffect } from "react";
import { Moon, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

interface TopBarProps {
  /** Opaque background, for when dots sit right behind the bar. */
  solid?: boolean;
}

export function TopBar({ solid = false }: TopBarProps) {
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
          : "py-5 md:py-8 border-b border-border"
      )}
      style={{
        backgroundColor: solid ? "var(--background)" : "var(--nav-bg)",
      }}
    >
      <div className="flex items-center gap-2.5">
        <Logo className={cn("shrink-0 transition-all duration-[250ms]", isScrolled ? "size-8" : "size-9")} />
        <span className={cn("font-display font-semibold text-foreground transition-all duration-[250ms]", isScrolled ? "text-[15px]" : "text-[17px]")}>
          Umless
        </span>
      </div>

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
