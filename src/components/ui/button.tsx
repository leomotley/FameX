import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

const variants = {
  primary: "fx-btn fx-btn-primary",
  inverse: "fx-btn fx-btn-inverse",
  outline: "fx-btn fx-btn-outline",
  ghost: "fx-btn fx-btn-ghost",
} as const;

export function Button({
  variant = "primary",
  size = "md",
  className,
  asChild = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: "md" | "sm";
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(variants[variant], size === "sm" && "fx-btn-sm", className)} {...props} />;
}
