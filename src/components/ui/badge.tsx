import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "accent"
  | "outline"
  | "success"
  | "danger"
  | "warning";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

// Micro labels use the mono uppercase voice introduced by the footer.
// No border, no glow: the background tint carries the state.
const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-surface-muted text-foreground",
  accent: "bg-accent-soft text-accent-hover",
  outline: "bg-transparent text-muted-foreground ring-1 ring-inset ring-border",
  success: "bg-success-bg text-success",
  danger: "bg-danger-bg text-danger",
  warning: "bg-warning-bg text-warning",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps): React.ReactElement {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-xs font-medium uppercase leading-none",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
}
