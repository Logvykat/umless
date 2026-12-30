import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/** An icon in a soft circle, as on the feature cards. */
function IconBubble({
  icon: Icon,
  className,
  ...props
}: { icon: LucideIcon } & React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-full bg-icon-bubble shadow-sm-soft",
        className
      )}
      {...props}
    >
      <Icon className="size-6 text-foreground" strokeWidth={1.5} />
    </div>
  )
}

export { IconBubble }
