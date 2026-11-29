import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAGE_SIZE } from "@/lib/admin-list";

export function SectionPager({ page, total, prev, next }: { page: number; total: number; prev?: string; next?: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-end gap-2 text-sm text-ink-muted">
      {prev ? (
        <Link className="fx-icon-btn" href={prev} aria-label="Previous">
          <ChevronLeft size={16} strokeWidth={1.5} />
        </Link>
      ) : null}
      <span>
        {Math.min(page, pages)} / {pages}
      </span>
      {next ? (
        <Link className="fx-icon-btn" href={next} aria-label="Next">
          <ChevronRight size={16} strokeWidth={1.5} />
        </Link>
      ) : null}
    </div>
  );
}
