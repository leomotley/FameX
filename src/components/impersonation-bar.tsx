import { Eye } from "lucide-react";
import { stopImpersonatingAction } from "@/lib/actions/admin";
import { Tip } from "./tip";

export function ImpersonationBar({ name }: { name: string }) {
  const label = `Stop viewing as ${name}`;
  return (
    <form action={stopImpersonatingAction} className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-4 z-[200] md:bottom-6 md:left-auto md:right-6">
      <Tip label={label}>
        <button type="submit" className="fx-btn fx-btn-primary h-12 w-12 rounded-full !p-0 shadow-[0_8px_24px_rgba(0,0,0,0.28)]" aria-label={label}>
          <Eye size={16} strokeWidth={1.5} />
        </button>
      </Tip>
    </form>
  );
}
