"use client";

import { Link } from "@/components/ui/link";

const KITCHEN_URL = "https://thekitchenblog.substack.com/";

export function WipBanner() {
  return (
    <div className="w-full bg-banner-bg px-4 py-2 flex items-center justify-center text-sm text-on-dark">
      <span>Still cooking — speech analysis is in early testing.</span>
      <Link className="text-sm px-1" href={KITCHEN_URL} external variant="nav">
        The Kitchen
      </Link>
    </div>
  );
}