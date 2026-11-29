# FameX

FameX (short for Fame Exchange) is a marketplace for buying social media followers. The brand is monochrome and confident: black, white and one electric lime accent. It should feel like a fintech product, fast and trustworthy, not like a fan-site or a growth-hack coupon page.

## Content fundamentals

The full rules are in the Writing style section, based on the Apple Style Guide (June 2026). The essentials:

- **Voice:** plain, direct and a little cool. Short sentences, contractions, and "you" rather than "users". British spelling (colour, organisation); the guide is US English, so only the spelling and day-first dates differ.
- **Say what happens.** "Delivered over 3 to 5 days" beats "Blazing-fast results". State delivery windows, refill terms and prices up front, and only promise what the service delivers.
- **Numbers are the hero.** Show counts and prices large, in the Data style (`stat`, `figure`). Numerals for quantities and prices; commas from five digits (10,000); "percent" in running text.
- **Case:** sentence case everywhere, including buttons. No ALL CAPS, no emoji, no "please", and no exclamation marks.
- **Examples:** "Choose a package", "Add to order", "Delivery starts within an hour", "Paste your profile link".

## Visual foundations

- **Colour:** roughly 90% monochrome (`bg`, `surface`, `surface-raised`, `ink`, `ink-muted`, `line`) and no more than 10% accent. Use `accent` once per view for the main action or the key number. It is always a fill with `accent-ink` on top. For accent-coloured text or thin icons use `accent-text`, which switches to deep olive in light mode. Dark is the default theme; light is a clean white alternative.
- **Type:** Inter Tight for display and headings (tight tracking, bold), Inter for text, JetBrains Mono for figures. All three are on Google Fonts. Display sizes use `letterSpacing` -0.03em to -0.04em.
- **Layout:** 4px base unit (`space-1` to `space-16`). Generous whitespace; cards use `space-6` padding and `radius-lg`. Buttons and inputs use `radius-md`. Badges and avatars use `radius-pill`.
- **Surfaces:** flat. Cards are `surface` with a 1px `line` border. No gradients and no drop shadows, except `shadow-raised` on menus and modals.
- **Selection and state:** a selected card gets an `accent` 2px border and an `accent-subtle` fill. Hover lifts a surface one step (`surface` to `surface-raised`).
- **Focus:** 2px `focus` ring with 2px offset on every interactive element.
- **Motion:** quick and quiet. 150ms ease-out for hovers and selection, no bounce, no looping animation.
- **Imagery:** product UI and large numerals, not stock photos. If a platform name is needed, set it in text; do not reproduce third-party logos.

## Iconography

Outline icons on a 24px grid, 1.5px stroke, round caps and joins, drawn in `ink` (or `ink-muted` when quiet). Accent appears only on the single active icon. No filled or multicolour icons.

## Logo

The mark is the Woven: a lime rounded square holding a black X made of two tapered blades (thin at the base, heavy at the top). One blade passes in front of the other, with a thin lime gap cut into the one behind, so the X reads as two strands crossing. The wordmark "FameX" is Inter Tight Bold in `ink`; lime lives only in the tile and the gap. Keep clear space equal to the height of the X. Below 24px, use the mark without the wordmark. This is a design direction built from the system rather than a finished identity: have a designer refine the tapers and the gap before it goes on anything public.

## Components

Logo, Button, Badge, PackageCard and Input are the first set. Styles live in `components/bundle.css` and read only from tokens.

## Rules of thumb

1. One accent per view.
2. Text on accent is always `accent-ink`.
3. Control borders use `line-strong`, never `line`.
4. Numbers in mono, words in sans.
5. If a screen looks busy, remove colour before removing space.
