import { Link } from "@/components/ui/link";

const KITCHEN_URL = "https://thekitchenblog.substack.com/";

export function WipBanner() {
  return (
    <div className="banner-surface relative flex justify-center px-4 text-banner-text">
      <p className="relative max-w-60 py-2 text-center text-sm font-medium text-balance sm:max-w-none">
        Fresh out of the oven. See how it was cooked in{" "}
        <Link href={KITCHEN_URL} external>
          The Kitchen
        </Link>
      </p>
    </div>
  );
}
