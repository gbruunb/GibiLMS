import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        // Slow flat pulse (1.8s); stays still under reduced motion.
        "animate-skeleton rounded-md bg-secondary motion-reduce:animate-none",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
