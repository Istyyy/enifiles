import * as React from "react";
import { cn } from "@/lib/utils";

export type CardVariant = "default" | "muted" | "highlight";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  interactive?: boolean;
}

// Flat surfaces, no border and no shadow: separation comes from the background
// step and whitespace, the same rule the footer uses (FOOTER.md §3).
const variantClasses: Record<CardVariant, string> = {
  default: "bg-surface",
  muted: "bg-surface-muted",
  highlight: "bg-accent-soft",
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "default", interactive = false, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-xl",
          variantClasses[variant],
          interactive && "transition-colors hover:bg-surface-muted",
          className
        )}
        {...props}
      />
    );
  }
);
Card.displayName = "Card";
