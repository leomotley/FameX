"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsLeftRight, ClipboardList, CreditCard, FileText, Gem, House, Layers, LayoutDashboard, List, LogOut, MessageSquare, MoreHorizontal, Plus, ScrollText, Settings, UserRound, Users, type LucideIcon } from "lucide-react";
import { signOutAction } from "@/lib/actions/auth";
import { playSelect, playTap } from "./claim-fx";
import { FxImg } from "./fx-img";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

function subscribeSidebar(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function sidebarCollapsed() {
  return localStorage.getItem("famex-sidebar") === "collapsed";
}

export function Shell({
  items,
  children,
  labels,
  footer,
  reward,
  account,
  badge,
}: {
  items: { href: string; label: string }[];
  children: React.ReactNode;
  labels: { dark: string; light: string };
  footer?: React.ReactNode;
  reward?: string;
  account?: { name: string; email: string; image?: string | null; role?: string };
  badge?: string;
}) {
  const pathname = usePathname();
  const storedCollapsed = useSyncExternalStore(subscribeSidebar, sidebarCollapsed, () => false);
  const [collapsedOverride, setCollapsedOverride] = useState<boolean | null>(null);
  const collapsed = collapsedOverride ?? storedCollapsed;
  const [more, setMore] = useState(false);
  const [morePath, setMorePath] = useState(pathname);
  if (pathname !== morePath) {
    setMorePath(pathname);
    if (more) setMore(false);
  }
  function toggleSidebar() {
    const next = !collapsed;
    localStorage.setItem("famex-sidebar", next ? "collapsed" : "open");
    setCollapsedOverride(next);
  }
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest("button, a.fx-btn");
      if (!(control instanceof HTMLElement) || control.dataset.sound === "off") return;
      if (control.getAttribute("aria-pressed") != null) playSelect();
      else if (control.classList.contains("fx-btn")) playTap();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);
  const current =
    [...items]
      .sort((a, b) => b.href.length - a.href.length)
      .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.href ?? "";
  const customer = items.some((item) => item.href === "/dashboard");
  const tabHrefs = ["/new-order", "/orders", "/services", "/account"];
  const mobile = items.filter((item) => tabHrefs.includes(item.href));
  const overflow = items.filter((item) => !tabHrefs.includes(item.href));
  return (
    <div className="min-h-dvh max-w-full overflow-x-clip bg-bg">
      <div className="flex min-h-dvh w-full min-w-0">
        <aside className={`relative sticky top-0 z-30 hidden h-dvh shrink-0 flex-col self-start border-r border-line bg-surface p-3 transition-[width] duration-200 md:flex ${collapsed ? "w-16" : "w-64"}`}>
          <Link href={badge ? "/admin" : "/dashboard"} className={`mb-3 flex h-12 items-center rounded-md ${collapsed ? "justify-center" : "gap-2 px-2"}`}>
            <Logo height={24} wordmark={!collapsed} />
            {badge && !collapsed ? <span className="rounded-md bg-bg px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted">{badge}</span> : null}
          </Link>
          <button type="button" data-sound="off" className="group absolute inset-y-0 -right-2 z-40 hidden w-4 cursor-ew-resize md:block" aria-label={collapsed ? "Expand menu" : "Collapse menu"} aria-pressed={collapsed} onClick={toggleSidebar}>
            <span className="absolute left-1/2 top-1/2 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md border border-line bg-bg text-ink opacity-0 shadow-sm group-hover:opacity-100 group-focus-visible:opacity-100">
              <ChevronsLeftRight size={16} strokeWidth={1.5} />
            </span>
          </button>
          <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
            {items
              .filter((item) => !(account && item.href === "/account"))
              .map((item) => (
                <NavLink key={item.href} href={item.href} label={item.label} current={current === item.href} collapsed={collapsed} />
              ))}
          </nav>
          {account ? (
            <AccountMenu account={account} labels={labels} collapsed={collapsed} />
          ) : (
            <div className="mt-2 flex shrink-0 items-center gap-2 px-1">
              <ThemeToggle darkLabel={labels.dark} lightLabel={labels.light} />
              {footer}
            </div>
          )}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className={`sticky top-0 z-30 border-b border-line bg-bg px-4 pt-[env(safe-area-inset-top)] md:hidden ${customer ? "hidden" : ""}`}>
            <div className="flex h-14 items-center gap-3">
              <Link href="/dashboard" className="shrink-0">
                <Logo height={22} />
              </Link>
              {reward ? (
                <p className="min-w-0 flex-1 truncate text-xs text-accent-text">
                  <span className="fx-pulse mr-1.5 inline-block size-1.5 rounded-full bg-accent" aria-hidden="true" />
                  {reward}
                </p>
              ) : (
                <span className="flex-1" />
              )}
              <div className="flex shrink-0 items-center">
                <ThemeToggle darkLabel={labels.dark} lightLabel={labels.light} />
                {footer}
              </div>
            </div>
            {overflow.length > 0 ? (
              <nav className="flex gap-2 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {overflow.map((item) => (
                  <NavLink key={item.href} href={item.href} label={item.label} current={current === item.href} compact />
                ))}
              </nav>
            ) : null}
          </header>
          <main className={`w-full min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8 md:pb-8 ${customer ? "pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]" : "pb-[calc(5.5rem+env(safe-area-inset-bottom))]"}`}>
            <div key={pathname} className="fx-enter">
              {children}
            </div>
          </main>
        </div>
      </div>
      {customer ? <PhoneBar pathname={pathname} more={more} setMore={setMore} account={account} labels={labels} items={items} /> : null}
      {!customer && mobile.length > 0 ? (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:hidden">
          <ul className="grid grid-cols-4">
            {mobile.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current === item.href ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 px-1 py-2 text-[11px] ${current === item.href ? "text-accent-text" : "text-ink-muted"}`}
                >
                  <NavIcon href={item.href} />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}

function PhoneBar({
  pathname,
  more,
  setMore,
  account,
  labels,
  items,
}: {
  pathname: string;
  more: boolean;
  setMore: (value: boolean) => void;
  account?: { name: string; email: string; image?: string | null };
  labels: { dark: string; light: string };
  items: { href: string; label: string }[];
}) {
  const home = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const services = pathname === "/services" || pathname.startsWith("/services/");
  const orders = pathname === "/orders" || pathname.startsWith("/orders/");
  const ordering = pathname === "/new-order" || pathname.startsWith("/new-order/");
  const moreHrefs = ["/mass-order", "/funds", "/referrals", "/support", "/account"];
  const moreOn = moreHrefs.some((href) => pathname === href || pathname.startsWith(`${href}/`));
  const extra = items.filter((item) => moreHrefs.includes(item.href));
  const initial = (account?.name || account?.email || "F").slice(0, 1).toUpperCase();
  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 bg-bg pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="grid grid-cols-5 items-end px-1 pt-1">
          <PhoneTab href="/dashboard" label="Home" current={home} icon={House} />
          <PhoneTab href="/services" label="Services" current={services} icon={Layers} />
          <li className="flex justify-center">
            <Link href="/new-order" aria-current={ordering ? "page" : undefined} className="grid size-14 -translate-y-4 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_8px_20px_rgba(198,255,61,0.28)]">
              <Plus size={26} strokeWidth={2.25} aria-hidden />
              <span className="sr-only">New order</span>
            </Link>
          </li>
          <PhoneTab href="/orders" label="Orders" current={orders} icon={ClipboardList} />
          <li>
            <button type="button" className="relative flex w-full flex-col items-center gap-1 px-1 pb-2 pt-3 text-[11px] text-ink-muted" aria-expanded={more} onClick={() => setMore(true)}>
              {moreOn ? <span aria-hidden className="absolute left-1/2 top-1 h-0.5 w-5 -translate-x-1/2 rounded-full bg-accent" /> : null}
              <MoreHorizontal size={22} strokeWidth={1.5} className={moreOn ? "text-ink" : undefined} aria-hidden />
              <span className={moreOn ? "text-ink" : undefined}>More</span>
            </button>
          </li>
        </ul>
      </nav>
      {more ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button type="button" className="absolute inset-0 bg-black/60" aria-label="Close" onClick={() => setMore(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-[24px] border border-line bg-surface pb-[env(safe-area-inset-bottom)]">
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" />
            {account ? (
              <div className="flex items-center gap-3 border-b border-line px-4 py-4">
                {account.image ? <FxImg src={account.image} alt="" width={40} height={40} className="size-10 rounded-full" /> : <span className="grid size-10 place-items-center rounded-full bg-bg text-sm">{initial}</span>}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{account.name || account.email}</span>
                  <span className="block truncate text-xs text-ink-muted">{account.email}</span>
                </span>
              </div>
            ) : null}
            {extra.map((item) => (
              <Link key={item.href} href={item.href} className="flex items-center gap-3 border-b border-line px-4 py-3.5 text-sm" onClick={() => setMore(false)}>
                <NavIcon href={item.href} />
                {item.label}
              </Link>
            ))}
            <div className="border-b border-line">
              <ThemeToggle darkLabel={labels.dark} lightLabel={labels.light} sheet />
            </div>
            <form action={signOutAction}>
              <button type="submit" className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm">
                <LogOut size={16} strokeWidth={1.5} />
                Sign out
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

function PhoneTab({ href, label, current, icon: Icon }: { href: string; label: string; current: boolean; icon: LucideIcon }) {
  return (
    <li>
      <Link href={href} aria-current={current ? "page" : undefined} className={`relative flex flex-col items-center gap-1 px-1 pb-2 pt-3 text-[11px] ${current ? "text-ink" : "text-ink-muted"}`}>
        {current ? <span aria-hidden className="absolute left-1/2 top-1 h-0.5 w-5 -translate-x-1/2 rounded-full bg-accent" /> : null}
        <Icon size={22} strokeWidth={1.5} aria-hidden />
        {label}
      </Link>
    </li>
  );
}

function NavLink({ href, label, current, compact = false, collapsed = false }: { href: string; label: string; current: boolean; compact?: boolean; collapsed?: boolean }) {
  const [tip, setTip] = useState<{ top: number; left: number } | null>(null);
  function showTip(target: HTMLElement) {
    if (!collapsed) return;
    const rect = target.getBoundingClientRect();
    setTip({ top: rect.top + rect.height / 2, left: rect.right + 8 });
  }
  return (
    <>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        aria-label={collapsed ? label : undefined}
        className={
          compact
            ? `inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border px-3 text-xs ${current ? "border-accent bg-accent-subtle text-ink" : "border-line-strong text-ink-muted"}`
            : `relative flex h-9 items-center rounded-md text-sm ${collapsed ? "justify-center px-0" : "gap-2 px-2"} ${current ? "bg-bg font-medium text-ink" : "text-ink-muted hover:bg-bg hover:text-ink"}`
        }
        onMouseEnter={(event) => showTip(event.currentTarget)}
        onMouseLeave={() => setTip(null)}
        onFocus={(event) => showTip(event.currentTarget)}
        onBlur={() => setTip(null)}
      >
        {current && !compact ? <span aria-hidden className="pointer-events-none absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-accent" /> : null}
        <NavIcon href={href} />
        {collapsed ? null : label}
      </Link>
      {tip ? (
        <span role="tooltip" className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-bg" style={{ top: tip.top, left: tip.left }}>
          {label}
        </span>
      ) : null}
    </>
  );
}

function AccountMenu({
  account,
  labels,
  collapsed = false,
}: {
  account: { name: string; email: string; image?: string | null; role?: string };
  labels: { dark: string; light: string };
  collapsed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState<{ top: number; left: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const initial = (account.name || account.email).slice(0, 1).toUpperCase();
  useEffect(() => {
    if (!open) return;
    function close(event: PointerEvent) {
      if (!(event.target instanceof Node) || !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  function picture() {
    return account.image ? (
      <FxImg src={account.image} alt="" width={32} height={32} className="size-8 shrink-0 rounded-lg" />
    ) : (
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-bg text-sm">{initial}</span>
    );
  }
  return (
    <div className="relative mt-2 shrink-0" ref={root}>
      {open ? (
        <div className="absolute bottom-0 left-full z-30 ml-2 w-56 rounded-xl border border-line bg-bg p-1 shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
          <div className="flex items-center gap-2 px-2 py-2">
            {picture()}
            <span className="min-w-0">
              <span className="block truncate text-sm text-ink">{account.name || account.email}</span>
              <span className="block truncate text-xs text-ink-muted">{account.email}</span>
            </span>
          </div>
          <div className="my-1 h-px bg-line" />
          <Link href="/account" className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface" onClick={() => setOpen(false)}>
            <UserRound size={16} strokeWidth={1.5} />
            Account
          </Link>
          <ThemeToggle darkLabel={labels.dark} lightLabel={labels.light} menu />
          <div className="my-1 h-px bg-line" />
          <form action={signOutAction}>
            <button type="submit" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface">
              <LogOut size={16} strokeWidth={1.5} />
              Sign out
            </button>
          </form>
        </div>
      ) : null}
      <button
        type="button"
        className={`flex items-center rounded-md text-left hover:bg-bg ${collapsed ? "w-full justify-center p-2" : "w-full gap-2 p-2"}`}
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onMouseEnter={(event) => {
          if (!collapsed) return;
          const rect = event.currentTarget.getBoundingClientRect();
          setTip({ top: rect.top + rect.height / 2, left: rect.right + 8 });
        }}
        onMouseLeave={() => setTip(null)}
        onFocus={(event) => {
          if (!collapsed) return;
          const rect = event.currentTarget.getBoundingClientRect();
          setTip({ top: rect.top + rect.height / 2, left: rect.right + 8 });
        }}
        onBlur={() => setTip(null)}
      >
        {picture()}
        {collapsed ? null : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-ink">{account.name || account.email}</span>
              <span className="block truncate text-xs text-ink-muted">{account.email}</span>
            </span>
            <MoreHorizontal size={16} strokeWidth={1.5} className="shrink-0 text-ink-muted" />
          </>
        )}
      </button>
      {tip ? (
        <span role="tooltip" className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-bg" style={{ top: tip.top, left: tip.left }}>
          {account.name || account.email}
        </span>
      ) : null}
    </div>
  );
}

function NavIcon({ href }: { href: string }) {
  const Icon: LucideIcon =
    href === "/admin"
      ? LayoutDashboard
      : href === "/dashboard"
        ? House
        : href === "/new-order"
        ? Plus
        : href === "/mass-order"
          ? List
          : href.endsWith("/orders")
            ? ClipboardList
            : href.endsWith("/services")
              ? Layers
              : href === "/loyalty"
                ? Gem
              : href === "/funds" || href.endsWith("/payments")
                ? CreditCard
                : href === "/referrals" || href.endsWith("/customers")
                  ? Users
                  : href.endsWith("/tickets") || href === "/support"
                    ? MessageSquare
                    : href === "/account"
                      ? UserRound
                      : href.endsWith("/logs")
                        ? ScrollText
                        : href.endsWith("/content")
                          ? FileText
                          : Settings;
  return <Icon size={16} strokeWidth={1.5} aria-hidden />;
}
