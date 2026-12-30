import { cn } from "@/lib/utils";

/** The title of a landing page section. */
export function SectionTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn(
        "text-center font-display text-heading-2 leading-none font-semibold tracking-[-1px]",
        className,
      )}
      {...props}
    />
  );
}
