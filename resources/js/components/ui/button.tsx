import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { cn } from "@/lib/utils"

/*
 * Every button has four visible states (docs/design-system.md section 4):
 * rest, hover (color shift and, for filled buttons, a slightly deeper shadow),
 * press (sinks 1px and scales to 98%), and focus (3px ring). Disabled buttons
 * stay put and lose the effects.
 */
const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold outline-none transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out active:translate-y-px active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 focus-visible:ring-[3px] focus-visible:ring-ring/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 motion-reduce:transition-none motion-reduce:active:transform-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs hover:bg-primary-hover hover:shadow-md active:shadow-xs",
        destructive:
          "bg-destructive text-white shadow-xs hover:bg-destructive-hover hover:shadow-md active:shadow-xs focus-visible:ring-destructive/40",
        outline:
          "border border-border-strong bg-card text-foreground shadow-xs hover:border-primary/50 hover:bg-primary-soft hover:text-primary-soft-foreground active:bg-primary-soft",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground active:bg-border",
        soft: "bg-primary-soft text-primary-soft-foreground hover:bg-primary/15 active:bg-primary/20",
        ghost:
          "text-foreground hover:bg-accent hover:text-accent-foreground active:bg-border/70",
        link: "h-auto px-0 text-primary underline-offset-4 hover:underline active:translate-y-0 active:scale-100",
      },
      size: {
        default: "h-10 px-4 has-[>svg]:px-3.5",
        sm: "h-8 rounded-md px-3 text-xs has-[>svg]:px-2.5",
        lg: "h-11 px-6 text-base has-[>svg]:px-5",
        icon: "size-10",
        "icon-sm": "size-8 rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
