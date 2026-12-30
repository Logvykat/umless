"use client";

import { useState, useEffect } from "react";
import { Moon, Sun, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { toggleTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface TopBarProps {
  /** Opaque background, for when dots sit right behind the bar. */
  solid?: boolean;
  /** Translucent and blurred, for when content scrolls behind the bar in its own scroller. */
  frosted?: boolean;
  onHome: () => void;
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
        "top-bar sticky top-0 z-50 flex items-center justify-between px-12",
        isScrolled
          ? "py-5 backdrop-blur-md border-b border-border"
          : "py-5 md:py-8 border-b border-border",
        frosted && "backdrop-blur-md"
      )}
      style={{
        backgroundColor: solid && !frosted ? "var(--background)" : "var(--nav-bg)",
      }}
    >
      <button
        type="button"
        aria-label="Umless, back to home"
        className="flex cursor-pointer items-center gap-2.5 rounded-lg"
        onClick={onHome}
      >
        <Logo className={cn("shrink-0 transition-all duration-[250ms]", isScrolled ? "size-8" : "size-9")} />
        <span className={cn("font-display font-semibold text-foreground transition-all duration-[250ms]", isScrolled ? "text-[15px]" : "text-[17px]")}>
          Umless
        </span>
      </button>

      <div className="flex items-center gap-3">
        <Button
          variant="secondary"
          size="icon-lg"
          className="size-10 rounded-full"
          aria-label="Switch between light and dark"
          onClick={toggleTheme}
        >
          {/* CSS picks the icon: the server can't know the theme. */}
          <Moon className="dark:hidden" />
          <Sun className="hidden dark:block" />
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
