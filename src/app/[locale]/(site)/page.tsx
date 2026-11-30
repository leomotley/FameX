import type { ReactNode } from "react";
import { FxImg } from "@/components/fx-img";
import Link from "next/link";
import Script from "next/script";
import { ArrowUpRight, Check, Clock, Plus, RefreshCw, Zap } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PublicFrame } from "@/components/public-frame";
import { PlatformIcon } from "@/components/platform-icon";
import { getContent, parseFaq } from "@/lib/content";
import { homeReviews } from "@/lib/home-reviews";
import { getOptionalUser } from "@/lib/session";

const platforms = ["Instagram", "TikTok", "YouTube", "X", "Twitch"];

export default async function HomePage() {
  const [content, user, home] = await Promise.all([getContent(), getOptionalUser(), getTranslations("home")]);
  const faq = parseFaq(content.faq);
  const start = user ? "/new-order" : "/sign-up";
  const startLabel = user ? home("primarySignedIn") : "Create account";
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: "FameX", description: "Grow your audience, faster.", inLanguage: "en-GB" },
      ...(faq.length
        ? [
            {
              "@type": "FAQPage",
              mainEntity: faq.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: { "@type": "Answer", text: item.a },
              })),
            },
          ]
        : []),
    ],
  };
  return (
    <PublicFrame>
      <section className="fx-frame flex flex-col items-stretch gap-10 px-6 pb-14 pt-8 md:flex-row md:flex-wrap md:items-center md:gap-14 md:pb-[72px] md:pt-12">
        <div className="min-w-0 flex-1 md:flex-[1_1_460px]">
          <h1 className="font-display text-[clamp(40px,12vw,88px)] font-bold leading-[0.98] tracking-[-0.045em]">Grow your audience, faster.</h1>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap md:mt-10">
            <Link href={start} className="fx-btn fx-btn-primary h-14 w-full px-8 text-base sm:w-auto">
              {startLabel}
            </Link>
            <Link href="#services" className="fx-btn fx-btn-outline h-14 w-full px-7 text-base sm:w-auto">
              See services
            </Link>
          </div>
        </div>
        <HeroGraphic />
      </section>
      <div className="fx-frame border-t border-line px-6">
        <div className="flex flex-wrap">
          <Perk icon={<Zap size={22} strokeWidth={1.75} />} label="Instant start" />
          <Perk icon={<Clock size={22} strokeWidth={1.75} />} label="24/7 support" />
          <Perk icon={<PayPalMark />} label="Pay with PayPal" />
          <Perk icon={<RefreshCw size={22} strokeWidth={1.75} />} label="Refills available" />
        </div>
      </div>
      <div className="fx-frame flex flex-wrap justify-center gap-2 px-6 pb-16 pt-2 sm:gap-3 md:pb-24">
        {platforms.map((name) => (
          <span key={name} className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-medium sm:h-14 sm:gap-3 sm:px-6 sm:text-base">
            <PlatformIcon name={name === "X" ? "Twitter" : name} />
            {name}
          </span>
        ))}
        <span className="inline-flex h-11 items-center rounded-full border border-dashed border-line-strong px-4 text-sm font-medium text-ink-muted sm:h-14 sm:px-6 sm:text-base">and more</span>
      </div>
      <section id="services" className="fx-frame border-t border-line px-6 py-16 md:py-24">
        <h2 className="font-display text-[clamp(32px,4.5vw,52px)] font-bold leading-[1.05] tracking-[-0.035em]">Services</h2>
        <div className="mt-10 grid gap-4 md:mt-14 md:gap-5 lg:grid-cols-3">
          <ServiceTile href="/services?type=followers" title="Followers" art={<FollowerArt />} />
          <ServiceTile href="/services?type=likes" title="Likes" art={<LikesArt />} />
          <ServiceTile href="/services?type=views" title="Views" art={<ViewsArt />} />
        </div>
      </section>
      <section className="fx-frame border-t border-line px-6 py-16 md:py-24">
        <h2 className="font-display text-[clamp(32px,4.5vw,52px)] font-bold leading-[1.05] tracking-[-0.035em]">How it works</h2>
        <div className="mt-10 grid gap-4 md:mt-14 md:gap-5 lg:grid-cols-3">
          <Step number="01" title="Choose a service">
            <div className="flex flex-wrap justify-center gap-2">
              <span className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-ink">Followers</span>
              <span className="inline-flex h-9 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-medium">Likes</span>
              <span className="inline-flex h-9 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-medium">Views</span>
            </div>
          </Step>
          <Step number="02" title="Paste your link">
            <div className="flex h-[52px] w-full max-w-[300px] items-center rounded-[10px] border border-line-strong bg-surface px-4 font-mono text-[15px] text-ink-muted">
              https://
              <span className="ml-0.5 h-5 w-0.5 bg-accent" />
            </div>
          </Step>
          <Step number="03" title="Follow delivery">
            <div className="w-full max-w-[300px]">
              <div className="mb-3 flex items-baseline justify-between">
                <span className="font-mono text-[28px]">62%</span>
                <span className="inline-flex h-[26px] items-center rounded-full bg-accent-subtle px-2.5 text-[13px] font-medium text-accent-text">In progress</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-raised">
                <div className="h-full w-[62%] bg-accent" />
              </div>
            </div>
          </Step>
        </div>
      </section>
      <section id="reviews" className="border-t border-line py-16 md:py-24">
        <div className="fx-frame px-6">
          <h2 className="font-display text-[clamp(32px,4.5vw,52px)] font-bold leading-[1.05] tracking-[-0.035em]">Reviews</h2>
        </div>
        <div className="mt-14 flex flex-col gap-4">
          {homeReviews.map((row, index) => (
            <div key={index} className="fx-marquee-wrap">
              <div className={`fx-marquee flex w-max flex-nowrap items-stretch ${index === 1 ? "fx-marquee-reverse" : ""}`}>
                {[...row, ...row].map((review, card) => (
                  <figure key={`${review.name}-${card}`} className="mr-4 flex w-[min(360px,82vw)] shrink-0 flex-col justify-between gap-6 rounded-[20px] border border-line bg-surface p-6 sm:p-7">
                    <blockquote className="text-[17px] leading-normal">{review.quote}</blockquote>
                    <figcaption className="flex items-center gap-3">
                      {"img" in review ? (
                        <FxImg src={`/reviews/${review.img}`} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-raised text-[15px] font-semibold uppercase">{review.initial}</span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{review.name}</span>
                        <span className="mt-1.5 block text-[13px] text-ink-muted">{review.when}</span>
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section id="api" className="fx-frame flex flex-col gap-8 border-t border-line px-6 py-16 md:flex-row md:items-center md:gap-12 md:py-24">
        <div className="min-w-0 md:flex-1 md:basis-[380px]">
          <h2 className="font-display text-[clamp(32px,4.5vw,52px)] font-bold leading-[1.05] tracking-[-0.035em]">API and MCP</h2>
          <Link href="/api-docs" className="fx-btn fx-btn-outline mt-8">
            Docs
          </Link>
        </div>
        <pre className="min-w-0 overflow-x-auto rounded-[20px] border border-line bg-surface p-5 font-mono text-sm leading-[1.7] text-ink sm:p-7 sm:text-[15px] md:flex-1 md:basis-[420px]">
          <span className="text-accent-text">POST</span> /api/v2{"\n"}
          {"{\n"}
          {'  '}<span className="text-ink-muted">&quot;service&quot;:</span> &quot;followers&quot;,{"\n"}
          {'  '}<span className="text-ink-muted">&quot;quantity&quot;:</span> 2500,{"\n"}
          {'  '}<span className="text-ink-muted">&quot;link&quot;:</span> &quot;https://[profile link]&quot;{"\n"}
          {"}"}
        </pre>
      </section>
      <section className="fx-frame px-6 pb-16 md:pb-24">
        <div className="relative flex min-h-72 flex-col justify-center gap-8 overflow-hidden rounded-[28px] bg-accent px-6 py-10 text-accent-ink sm:px-16 md:min-h-80 md:px-[88px] md:py-12">
          <h2 className="max-w-[68%] font-display text-[clamp(40px,6vw,72px)] font-bold leading-none tracking-[-0.045em] sm:max-w-[640px]">Start today</h2>
          <Link href={start} className="fx-btn h-14 w-fit bg-[#0a0a0a] px-8 text-base text-[#f5f5f2] hover:bg-[#141414]">
            {startLabel}
          </Link>
          <div className="pointer-events-none absolute bottom-0 right-4 flex items-end gap-2 sm:right-8 sm:gap-3 md:right-14">
            <span className="h-12 w-8 rounded-t-[10px] bg-[#0a0a0a]/20 sm:h-[70px] sm:w-14 sm:rounded-t-[14px]" />
            <span className="h-20 w-8 rounded-t-[10px] bg-[#0a0a0a]/35 sm:h-[120px] sm:w-14 sm:rounded-t-[14px]" />
            <span className="h-28 w-8 rounded-t-[10px] bg-[#0a0a0a]/60 sm:h-[170px] sm:w-14 sm:rounded-t-[14px]" />
            <span className="h-36 w-8 rounded-t-[10px] bg-[#0a0a0a] sm:h-[230px] sm:w-14 sm:rounded-t-[14px]" />
          </div>
        </div>
      </section>
      <Script id="famex-ld" type="application/ld+json" strategy="afterInteractive">
        {JSON.stringify(graph)}
      </Script>
    </PublicFrame>
  );
}

function Perk({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex min-w-[46%] flex-1 items-center gap-3 py-5 sm:min-w-[220px] sm:gap-3.5 sm:py-7">
      <span className="grid size-11 place-items-center rounded-[12px] border border-line bg-surface text-accent-text">{icon}</span>
      <span className="font-display text-lg font-semibold tracking-[-0.01em]">{label}</span>
    </div>
  );
}

function PayPalMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2.5" y="5" width="19" height="14" rx="3" />
      <path d="M2.5 10h19" />
    </svg>
  );
}

function HeroGraphic() {
  return (
    <div className="fx-hero min-w-0 flex-1 md:flex-[1_1_460px]">
      <div className="fx-hero-board relative rounded-[24px] bg-[radial-gradient(var(--line)_1.2px,transparent_1.2px)] [background-size:22px_22px]">
      <div className="absolute bottom-0 right-0 flex h-[82%] w-[78%] items-end gap-2.5">
        <span className="h-[30%] flex-1 rounded-t-[20px] border border-b-0 border-line bg-surface-raised" />
        <span className="h-1/2 flex-1 rounded-t-[20px] bg-line-strong" />
        <span className="h-[72%] flex-1 rounded-t-[20px] bg-ink" />
        <span className="h-full flex-1 rounded-t-[20px] bg-accent" />
      </div>
      <span className="absolute grid size-11 place-items-center rounded-full bg-accent-ink text-accent" style={{ right: "calc(25% - 22px)", top: "calc(14% + 20px)" }}>
        <ArrowUpRight size={22} strokeWidth={2} />
      </span>
      <div className="absolute right-5 top-0 w-[168px] rounded-[16px] border border-line bg-surface px-4 py-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.18)]">
        <svg viewBox="0 0 136 56" className="block w-full" aria-hidden>
          <defs>
            <linearGradient id="hero-spark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#C6FF3D" stopOpacity="0.45" />
              <stop offset="1" stopColor="#C6FF3D" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M2 48 L26 40 L46 44 L70 26 L92 30 L134 4 L134 56 L2 56Z" fill="url(#hero-spark)" />
          <path d="M2 48 L26 40 L46 44 L70 26 L92 30 L134 4" fill="none" stroke="var(--accent-text)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="134" cy="4" r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2.5" />
        </svg>
      </div>
      <div className="absolute left-0 top-9 w-[310px] max-w-[92%] rounded-[18px] border border-line bg-surface p-5 shadow-[0_16px_40px_rgba(0,0,0,0.18)]">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-bg">
            <PlatformIcon name="Instagram" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold leading-tight">Instagram followers</div>
            <div className="mt-[5px] font-mono text-xs text-ink-muted">#10482</div>
          </div>
          <span className="inline-flex h-[26px] shrink-0 items-center rounded-full bg-accent-subtle px-2.5 text-[13px] font-medium text-accent-text">In progress</span>
        </div>
        <div className="mt-5 flex items-baseline gap-2">
          <span className="font-mono text-4xl leading-none tracking-[-0.04em]">1,550</span>
          <span className="font-mono text-sm text-ink-muted">/ 2,500</span>
        </div>
        <div className="mt-3.5 h-2 overflow-hidden rounded-full bg-surface-raised">
          <div className="h-full w-[62%] rounded-full bg-accent" />
        </div>
      </div>
      <div className="absolute right-0 top-[214px] flex items-center gap-3 rounded-full border border-line bg-bg py-2.5 pl-2.5 pr-5 shadow-[0_16px_40px_rgba(0,0,0,0.18)]">
        <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-ink">
          <Check size={18} strokeWidth={2.5} />
        </span>
        <span className="font-mono text-lg">+1,240</span>
        <span className="text-[13px] text-ink-muted">followers</span>
      </div>
      <div className="absolute bottom-16 left-2 flex items-center rounded-full border border-line bg-bg py-2 pl-2 pr-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.18)]">
        {["01", "04", "05", "03", "06"].map((id) => (
          <FxImg key={id} src={`/avatars/png/famex-avatar-${id}-${avatarName[id]}.png`} alt="" width={40} height={40} className="-ml-3 size-10 rounded-full object-cover shadow-[0_0_0_3px_var(--bg)] first:ml-0" />
        ))}
        <span className="-ml-3 grid size-10 place-items-center rounded-full bg-accent text-accent-ink shadow-[0_0_0_3px_var(--bg)]">
          <Plus size={18} strokeWidth={2.5} />
        </span>
      </div>
      </div>
    </div>
  );
}

const avatarName: Record<string, string> = { "01": "steps", "03": "grid", "04": "rings", "05": "split", "06": "pinwheel" };

function ServiceTile({ href, title, art }: { href: string; title: string; art: ReactNode }) {
  return (
    <Link href={href} className="relative flex h-[320px] flex-col overflow-hidden rounded-[24px] border border-line bg-surface p-6 text-ink hover:border-accent hover:bg-surface-raised sm:h-[400px] sm:p-7">
      <span className="absolute right-6 top-6 grid size-11 place-items-center rounded-full border border-line-strong bg-bg">
        <ArrowUpRight size={20} strokeWidth={1.75} />
      </span>
      <span className="grid flex-1 place-items-center">{art}</span>
      <span className="font-display text-4xl font-bold tracking-[-0.03em]">{title}</span>
    </Link>
  );
}

function FollowerArt() {
  const faces = [
    ["left-6 top-12 size-[76px]", "02", "blade"],
    ["left-[104px] top-2 size-[92px]", "01", "steps"],
    ["left-[200px] top-12 size-[70px]", "05", "split"],
    ["left-16 top-[124px] size-[60px]", "04", "rings"],
    ["left-[152px] top-[118px] size-[70px]", "06", "pinwheel"],
  ];
  return (
    <span className="relative block h-[220px] w-[310px] max-w-full scale-90 sm:h-[250px] sm:scale-100">
      {faces.map(([place, id, name]) => (
        <FxImg key={id} src={`/avatars/png/famex-avatar-${id}-${name}.png`} alt="" width={40} height={40} className={`absolute rounded-full object-cover shadow-[0_0_0_3px_var(--bg)] ${place}`} />
      ))}
      <span className="absolute left-[104px] top-[200px] inline-flex h-[38px] items-center gap-2 rounded-full bg-accent px-4 font-mono text-base text-accent-ink">
        <Plus size={16} strokeWidth={2.5} />
        2,500
      </span>
    </span>
  );
}

function LikesArt() {
  return (
    <svg viewBox="0 0 320 220" className="h-[230px] w-full" aria-hidden>
      <circle cx="160" cy="110" r="48" fill="none" stroke="var(--line)" strokeWidth="1.5" />
      <circle cx="160" cy="110" r="76" fill="none" stroke="var(--line)" strokeWidth="1.5" opacity="0.8" />
      <circle cx="160" cy="110" r="104" fill="none" stroke="var(--line)" strokeWidth="1.5" opacity="0.55" />
      <path d="M70 92s-10-7-13-13a8 8 0 0 1 13-8 8 8 0 0 1 13 8c-3 6-13 13-13 13z" fill="none" stroke="var(--line-strong)" strokeWidth="1.6" />
      <path d="M250 70s-8-5-10-10a6 6 0 0 1 10-6 6 6 0 0 1 10 6c-2 5-10 10-10 10z" fill="none" stroke="var(--line-strong)" strokeWidth="1.6" />
      <path d="M262 168s-10-6-13-12a8 8 0 0 1 13-8 8 8 0 0 1 13 8c-3 6-13 12-13 12z" fill="none" stroke="var(--line-strong)" strokeWidth="1.6" />
      <path d="M160 150s-28-18-36-36a22 22 0 0 1 36-22 22 22 0 0 1 36 22c-8 18-36 36-36 36z" fill="var(--accent)" />
    </svg>
  );
}

function ViewsArt() {
  return (
    <svg viewBox="0 0 320 220" className="h-[230px] w-full" aria-hidden>
      <rect x="48" y="150" width="26" height="50" rx="8" fill="var(--surface-raised)" />
      <rect x="88" y="120" width="26" height="80" rx="8" fill="var(--line-strong)" />
      <rect x="232" y="90" width="26" height="110" rx="8" fill="var(--ink-muted)" />
      <rect x="272" y="130" width="26" height="70" rx="8" fill="var(--surface-raised)" />
      <circle cx="160" cy="104" r="62" fill="var(--accent)" />
      <path d="M146 80 L146 128 L188 104z" fill="var(--accent-ink)" />
      <circle cx="160" cy="104" r="82" fill="none" stroke="var(--line)" strokeWidth="1.5" />
    </svg>
  );
}

function Step({ number, title, children }: { number: string; title: string; children: ReactNode }) {
  return (
    <article className="flex flex-col gap-7 rounded-[24px] border border-line bg-surface p-6">
      <div className="grid h-[132px] place-items-center rounded-[16px] border border-line bg-bg px-4">{children}</div>
      <div>
        <p className="font-mono text-sm text-accent-text">{number}</p>
        <h3 className="mt-3 font-display text-[28px] font-semibold leading-[1.15] tracking-[-0.02em]">{title}</h3>
      </div>
    </article>
  );
}
