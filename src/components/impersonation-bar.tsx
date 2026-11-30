import { EyeOff } from "lucide-react";
import { stopImpersonatingAction } from "@/lib/actions/admin";

export function ImpersonationBar({ name }: { name: string }) {
  return (
    <form
      action={stopImpersonatingAction}
      className="fixed inset-x-0 top-0 z-[200] border-b border-black/10 bg-accent px-4 py-2.5 text-accent-ink shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
      style={{ paddingTop: "max(0.625rem, env(safe-area-inset-top))" }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-medium">Viewing as {name}</p>
        <button type="submit" className="inline-flex shrink-0 items-center gap-2 rounded-[10px] bg-black/10 px-3 py-1.5 text-sm font-medium hover:bg-black/15">
          <EyeOff size={16} strokeWidth={1.5} />
          Stop viewing
        </button>
      </div>
    </form>
  );
}
