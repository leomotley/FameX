import type { ReactNode } from "react";
import { Tip } from "./tip";

export function IconButton({
  label,
  children,
  className = "",
  type = "submit",
}: {
  label: string;
  children: ReactNode;
  className?: string;
  type?: "submit" | "button";
}) {
  return (
    <Tip label={label}>
      <button type={type} className={`fx-icon-btn ${className}`} aria-label={label}>
        {children}
      </button>
    </Tip>
  );
}
