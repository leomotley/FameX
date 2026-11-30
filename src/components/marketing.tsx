"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

export function MarketingHeader({
  signedIn,
  labels,
}: {
  signedIn: boolean;
  labels: { services: string; api: string; signIn: string; create: string; newOrder: string; dark: string; light: string };
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  return (
    <header className="sticky top-0 z-40 bg-bg">
      <div className="fx-frame flex items-center justify-between gap-2 px-4 py-4 md:gap-4 md:px-6 md:py-5">
        <Link href="/" className="shrink-0" aria-label="FameX home">
          <span className="md:hidden">
            <Logo height={36} />
          </span>
          <span className="hidden md:inline-flex">
            <Logo height={40} />
          </span>
        </Link>
        <nav className="hidden items-center gap-2 md:flex" aria-label="Main">
          <Link href="/services" className={`inline-flex h-12 items-center rounded-[10px] px-6 text-[15px] font-medium hover:bg-surface-raised ${pathname === "/services" ? "text-accent-text" : "text-ink"}`}>
            {labels.services}
          </Link>
          <Link href="/loyalty" className={`inline-flex h-12 items-center rounded-[10px] px-6 text-[15px] font-medium hover:bg-surface-raised ${pathname === "/loyalty" ? "text-accent-text" : "text-ink"}`}>
            Loyalty
          </Link>
          <Link href="/#reviews" className="inline-flex h-12 items-center rounded-[10px] px-6 text-[15px] font-medium text-ink hover:bg-surface-raised">
            Reviews
          </Link>
          <Link href="/api-docs" className="inline-flex h-12 items-center rounded-[10px] px-6 text-[15px] font-medium text-ink hover:bg-surface-raised">
            API and MCP
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          {signedIn ? (
            <Link href="/new-order" className="fx-btn fx-btn-primary fx-wide-only h-12 px-6">
              {labels.newOrder}
            </Link>
          ) : (
            <>
              <Link href="/sign-in" className="fx-wide-only h-12 items-center rounded-[10px] px-6 text-[15px] font-medium text-ink hover:bg-surface-raised">
                {labels.signIn}
              </Link>
              <Link href="/sign-up" className="fx-btn fx-btn-primary fx-wide-only h-12 px-6">
                {labels.create}
              </Link>
            </>
          )}
          <ThemeToggle darkLabel={labels.dark} lightLabel={labels.light} boxed />
          <button type="button" className="fx-icon-btn fx-narrow-only" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="fx-frame fx-narrow-only grid px-6 pb-6" aria-label="Main">
          {[
            [labels.services, "/services"],
            ["Loyalty", "/loyalty"],
            ["Reviews", "/#reviews"],
            ["API and MCP", "/api-docs"],
          ].map(([label, href]) => (
            <Link key={href} href={href} className="flex items-center justify-between border-b border-line py-4 text-lg font-semibold tracking-[-0.02em]" onClick={() => setOpen(false)}>
              {label}
              <ArrowUpRight size={18} strokeWidth={1.75} />
            </Link>
          ))}
          {signedIn ? (
            <Link href="/new-order" className="fx-btn fx-btn-primary mt-6 h-12 w-full" onClick={() => setOpen(false)}>
              {labels.newOrder}
            </Link>
          ) : (
            <>
              <Link href="/sign-up" className="fx-btn fx-btn-primary mt-6 h-12 w-full" onClick={() => setOpen(false)}>
                {labels.create}
              </Link>
              <Link href="/sign-in" className="fx-btn fx-btn-outline mt-3 h-12 w-full" onClick={() => setOpen(false)}>
                {labels.signIn}
              </Link>
            </>
          )}
        </nav>
      ) : null}
    </header>
  );
}

export function MarketingFooter({ terms, privacy, refunds, use, cookies }: { terms: string; privacy: string; refunds: string; use: string; cookies: string }) {
  return (
    <footer className="border-t border-line">
      <div className="fx-frame grid gap-10 px-6 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <Logo height={28} />
        <div>
          <p className="text-sm text-ink">Product</p>
          <div className="mt-3 grid gap-2 text-sm text-ink-muted">
            <Link href="/services">Services</Link>
            <Link href="/loyalty">Loyalty</Link>
            <Link href="/#reviews">Reviews</Link>
            <Link href="/api-docs">API and MCP</Link>
            <Link href="/sign-in">Sign in</Link>
            <Link href="/sign-up">Create account</Link>
          </div>
        </div>
        <div>
          <p className="text-sm text-ink">Policies</p>
          <div className="mt-3 grid gap-2 text-sm text-ink-muted">
            <Link href="/terms">{terms}</Link>
            <Link href="/privacy">{privacy}</Link>
            <Link href="/refunds">{refunds}</Link>
            <Link href="/acceptable-use">{use}</Link>
            <Link href="/cookies">{cookies}</Link>
          </div>
        </div>
      </div>
      <p className="fx-frame px-6 pb-8 text-sm text-ink-muted">© {new Date().getFullYear()} FameX</p>
    </footer>
  );
}
