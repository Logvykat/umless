import { cn } from "@/lib/utils";

/** Content softens as it leaves the bottom of the screen. The footer sits above it. */
export function BottomBlur({ className }: { className?: string }) {
  const mask = "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,1))";
  return (
    <div
      className={cn("pointer-events-none inset-x-0 bottom-0 z-30 h-24", className)}
      style={{
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(24px)",
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
    />
  );
}
