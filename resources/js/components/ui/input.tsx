import * as React from "react"

import { cn } from "@/lib/utils"

/*
 * readOnly looks disabled (no caret, no focus ring) but the text can still be
 * selected and is still submitted, unlike disabled.
 * aria-invalid turns the border and ring red. Add data-shake (and change its
 * value or remount) to replay the short shake on a failed submit.
 */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-10 w-full min-w-0 rounded-lg border border-input bg-card px-3 py-1 text-base shadow-xs outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground hover:border-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/25",
        "read-only:cursor-default read-only:caret-transparent read-only:bg-surface read-only:text-muted-foreground read-only:shadow-none read-only:hover:border-input read-only:focus-visible:border-input read-only:focus-visible:ring-0",
        "aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/15 data-[shake]:aria-invalid:animate-shake motion-reduce:animate-none",
        className
      )}
      {...props}
    />
  )
}

export { Input }
