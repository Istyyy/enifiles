import * as React from "react";
import { cn } from "@/lib/utils";

export type CardVariant = "default" | "muted" | "highlight";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  interactive?: boolean;
}

const variantClasses: Record<CardVariant, string> = {
  default: "bg-surface border border-border",
  muted: "bg-surface-muted border border-border",
  highlight: "bg-gradient-to-br from-surface to-accent-soft border border-accent/25",
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "default", interactive = false, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-xl shadow-none",
          variantClasses[variant],
          interactive &&
            "transition-all duration-150 hover:border-accent/50 hover:-translate-y-0.5",
          className
        )}
        {...props}
      />
    );
  }
);
Card.displayName = "Card";
