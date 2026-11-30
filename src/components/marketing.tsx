"use client";

import { useState } from "react";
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
  const [menuPath, setMenuPath] = useState(pathname);
  if (pathname !== menuPath) {
    setMenuPath(pathname);
    if (open) setOpen(false);
  }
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
      <div className="fx-frame flex items-center justify-between gap-4 px-6 pb-8">
        <p className="text-sm text-ink-muted">© {new Date().getFullYear()} FameX</p>
        <a href="https://discord.gg/famex" className="text-ink-muted hover:text-ink" aria-label="FameX on Discord">
          <svg className="size-5" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M20.317 4.37a19.8 19.8 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.3 18.3 0 0 0-5.487 0 12.6 12.6 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.7 19.7 0 0 0 3.677 4.37a.09.09 0 0 0-.041.03C.533 9.047-.32 13.58.099 18.057a.08.08 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.127c.126-.094.252-.192.372-.292a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .079.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.8 19.8 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.041-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
          </svg>
        </a>
      </div>
    </footer>
  );
}
