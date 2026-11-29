import { LogOut } from "lucide-react";
import { signOutAction } from "@/lib/actions/auth";

export function SignOutButton({ label }: { label: string }) {
  return (
    <form action={signOutAction}>
      <button className="fx-btn fx-btn-ghost fx-btn-sm inline-flex items-center gap-2" type="submit">
        <LogOut size={16} strokeWidth={1.5} />
        <span className="hidden md:inline">{label}</span>
        <span className="sr-only md:hidden">{label}</span>
      </button>
    </form>
  );
}
