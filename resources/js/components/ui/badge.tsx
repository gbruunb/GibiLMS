import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { cn } from "@/lib/utils"

/*
 * Badges label a thing (role, state, count, source). Soft tones by default;
 * `solid` only for counts that must stand out. A badge never carries meaning
 * through color alone: it always has text, and states add an icon or dot.
 */
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-transparent font-semibold [&>svg]:pointer-events-none [&>svg]:size-3.5 transition-colors",
  {
    variants: {
      variant: {
        default: "bg-primary-soft text-primary-soft-foreground",
        solid: "bg-primary text-primary-foreground",
        neutral: "bg-secondary text-secondary-foreground",
        outline: "border-border-strong bg-card text-foreground",
        success: "bg-status-graded-soft text-status-graded",
        warning: "bg-status-returned-soft text-status-returned",
        danger: "bg-status-missing-soft text-status-missing",
        info: "bg-status-submitted-soft text-status-submitted",
        private: "bg-private-soft text-private",
        // Kept for older call sites.
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-status-missing-soft text-status-missing",
      },
      size: {
        sm: "px-1.5 py-0 text-[11px]",
        default: "px-2 py-0.5 text-xs",
        lg: "px-2.5 py-1 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Badge({
  className,
  variant,
  size,
  dot = false,
  asChild = false,
  children,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean; dot?: boolean }) {
  const Comp = asChild ? Slot : "span"

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    >
      {/* Slot needs a single child, so asChild badges have no dot. */}
      {asChild ? (
        children
      ) : (
        <>
          {dot && (
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-current"
            />
          )}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Badge, badgeVariants }
