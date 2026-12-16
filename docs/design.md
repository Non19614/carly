# Carly Design System & Reference Study (`docs/DESIGN.md`)

> **Provenance & Clean-Room Rule:** `/Users/mac/Desktop/Hackathons/capybara` is **someone else's project**, studied strictly as a design reference for rhythm, typographic scale, hairline structure, single-column phone-first restraint, and easing. **Zero code, CSS, copy, images, fonts, or icons are copied from the reference.** Every stylesheet, token, layout rule, and component in Carly (`web/index.html`, `web/styles.css`, `web/main.js`) is implemented from scratch.

---

## Part 1 — Extracted Design System from Reference (`capybara`)

### 1.1 Philosophy & Colour Tokens (Reference)
The reference uses an "ink on paper, hairline rules, and one accent in as few places as possible" discipline ("if two accent things compete for attention on one screen, one of them is wrong"):

| Role | Reference Token | Reference Hex | Usage in Reference |
| --- | --- | --- | --- |
| Primary Ink | `--color-ink` | `#182028` | Headlines, primary button fill, active pill fill |
| Paper Canvas | `--color-paper` | `#ffffff` | Page background |
| Soft Surface | `--color-surface` | `#f7f6f4` | Inactive pills, subtle notice boxes |
| Hairline Rule | `--color-line` | `#e7e3de` | `1px` section dividers, input underlines, header border |
| Muted Ink | `--color-muted` | `#5f6670` | Secondary copy, metadata, italic heading completions |
| Accent | `--color-accent` | `#9c5b2e` / `#f7efe8` | Eyebrow labels, sparse action links |
| Positive / Caution / Danger | `--color-positive` / `caution` / `danger` | `#0f7a54` / `#b54708` / `#d92d20` | Semantic status text & pale tints |

### 1.2 Type Scale & Fonts (Reference)
- **Font family:** `Inter` loaded via `next/font/google` (`--font-inter`), falling back to `ui-sans-serif, system-ui, -apple-system, sans-serif`.
- **Body:** `15px`, `line-height: 1.5`, `-webkit-font-smoothing: antialiased`.
- **Numeric discipline:** `.tabular` (`font-variant-numeric: tabular-nums; font-feature-settings: "tnum"`) on every financial amount and address so figures never jitter.
- **Scale:**
  - Hero `h1`: `clamp(2.25rem, 5vw, 3.5rem)`, `font-weight: 600`, `line-height: 1.04`, `letter-spacing: -0.035em`, `max-width: 15ch` (with a muted italic completion phrase).
  - Section `h2`: `clamp(1.75rem, 4vw, 2.75rem)`, `font-weight: 600`, `line-height: 1.08`, `letter-spacing: -0.03em`.
  - App view heading: `22px–28px`, `font-weight: 600`, `tracking: -0.02em to -0.03em`.
  - Large numeric input: `40px–44px`, `font-weight: 600`, `tracking: -0.03em`.
  - Eyebrow label: `13px`, `font-weight: 500`.
  - Body / buttons: `15px` (`14px` for secondary nav/pills, `13px` for micro-meta).

### 1.3 Spacing, Radii & Shadows (Reference)
- **Spacing rhythm:** `4px` base grid; nav `px-6 py-3.5` (`24px / 14px`); landing sections `max-w-5xl` (`1024px`) with `py-16 sm:py-20 md:py-24`; app views centred in `max-w-md` (`448px`) with `px-6 pt-10 pb-24` and **no device bezel**.
- **Radii:** `--radius-card: 14px`, `--radius-control: 10px`, `9999px` on compact selector pills.
- **Shadows:** **None** on cards, inputs, or buttons — depth comes purely from surface contrast and `1px` hairline rules.

### 1.4 Motion & Easing (Reference)
- **Standard easing:** `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)` for crisp deceleration.
- **Interactive transitions:** Fast opacity/color transitions (`hover:opacity-90`, `transition-colors`).
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` disables all ambient animation.

### 1.5 Component Inventory & Homepage Structure (Reference)
- **Nav:** Sticky header (`h ~61px`), `1px` bottom border, brand mark left, single quiet link right.
- **Buttons:** Primary solid `--color-ink` button (`py-3.5 px-6`, `10px` radius, `>= 44px` touch target); secondary ghost/text link; compact `rounded-full` preset pills (`25%`, `50%`, `Max`).
- **Cards & Inputs:** Flat borderless/hairline blocks; large underline-only numeric input; `<dl>` key-value rows with `justify-between`.
- **Mobile layout rules:** Single centred column (`max-w-md`), full-width primary CTA, generous touch targets, zero horizontal overflow.
- **Homepage structure:** `Nav` → full-viewport `Hero` (headline + 1-line subline + 1 primary CTA) → `Problem` → `Steps` → `Why` → `Proof` → `Agent/Integration` → `Outro` → `Footer`.

### 1.6 Reference Screenshots (Best 6 Screens)

| # | Screen | Capture |
| --- | --- | --- |
| 1 | Landing Hero | ![Ref 01 Hero](screenshots/ref/01-hero.png) |
| 2 | Problem Section | ![Ref 02 Problem](screenshots/ref/02-problem.png) |
| 3 | Steps Section | ![Ref 03 Steps](screenshots/ref/03-steps.png) |
| 4 | Proof Section | ![Ref 04 Proof](screenshots/ref/04-proof.png) |
| 5 | App Connect (Single Column) | ![Ref 05 App Connect](screenshots/ref/05-app-connect.png) |
| 6 | App Dashboard (`max-w-md` Phone-First Column) | ![Ref 06 App Dashboard](screenshots/ref/06-app-dashboard.png) |

### 1.7 Font & Asset Licence Audit
| Asset in Reference | Licence | Reusable? | Used in Carly? |
| --- | --- | --- | --- |
| `Inter` font (Rasmus Andersson) | SIL Open Font License 1.1 (OFL-1.1) | Yes (if self-hosted under OFL) | **No** — Carly uses native system sans (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`) and system monospace (`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`) so zero third-party font files are fetched or bundled (100% COOP/COEP safe). |
| Capybara mascot / riverbank illustrations (`brand/`, `public/poses/`) | Custom artwork belonging to the reference author (no permissive asset licence) | **No** | **No** — zero illustrations or icons copied. |
| Reference CSS / React components | Author's repository code (not ours) | **No** | **No** — reimplemented from scratch in vanilla CSS/JS for Carly's paper dispatch slip metaphor. |

---

## Part 2 — Carly's From-Scratch Design System

### 2.1 COOP / COEP Self-Hosting Rule
Carly serves `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` so `@nervosnetwork/fiber-js` WASM can run `SharedArrayBuffer` in the browser. Therefore **zero external font CDNs, external images, or cross-origin assets** are permitted. All CSS, paper-grain inline SVG data URI, and client-generated QR data URLs are 100% same-origin/self-contained.

### 2.2 Carly Tokens (Paper Dispatch Slip — Built From Scratch)
- **Surfaces & Ink:** `--paper: #f4efe6` (warm off-white paper canvas), `--slip: #fffdf8` (dispatch slip stock), `--inset: #ece6d9` (stub & dispatch-fee box), `--rule: #d4ccbd` (hairline), `--ink: #141311` (black ink, >15:1 contrast), `--ink-muted: #575249` (>= 6.5:1 WCAG AA contrast).
- **One Signal Colour:** `--stamp: #b91c1c` (vermilion rubber-stamp ink; `--stamp-tint: rgba(185, 28, 28, 0.07)`, `--stamp-border: rgba(185, 28, 28, 0.45)`). Zero gradients.
- **Easing & Motion:** `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`, durations `<= 140ms`, fully disabled under `@media (prefers-reduced-motion: reduce)`.
- **Tabular Figures:** `.tabular` (`font-variant-numeric: tabular-nums`) on all Naira amounts, CKB figures, timings, and counts.
- **Touch Targets:** Every interactive control (`button`, `.btn`, `.tab`, `.slip-state-btn`, `summary`, `input`, `select`) has `min-height: 44px`.

### 2.3 Responsive Layout Architecture
1. **Buyer & Seller Flows (`#/`, `#/pay/:orderId`, `#/seller/:orderId`, `#/create`):**
   - **`< 480 px` (Phone-first full-bleed):** Full-width edge-to-edge layout (`padding: 0`), slip fills viewport width cleanly with zero horizontal overflow (`390 px` tested in Chrome & WebKit).
   - **`480 px – 1099 px`:** Single centred column (`max-width: 408 px`), no device bezel.
   - **`>= 1100 px` (Desktop with Judge Side Panel):** Two-column grid — centred `408 px` phone-first buyer/seller column paired with a sticky `320 px` **`"Judges: start here"`** side panel (5-minute path, live links to `#/how-it-works`, `#/verify`, `#/benchmarks`, `#/create`, and the Real vs Demo disclosure).
2. **Judge Wide Layouts (`#/verify`, `#/benchmarks`, `#/how-it-works`, `#/replay`):**
   - Separate wide container (`max-width: 1080 px`) using the exact same paper/ink/vermilion tokens, with readable horizontal-scroll-safe tables, tabular metrics, and a structured hash-chain event display.

### 2.4 Buyer-Screen Language & Slip State Invariants
- **Five-second hero (`#/`):** Headline `"Your money waits until your parcel arrives."`, subline `"Pay a seller you've never met. You hold the release code."`, one dispatch-slip visual with perforated tear-off stub, one primary button `"Try a test order"`.
- **Banned words on buyer screens (`#/` and `#/pay/:orderId`):** `"channel"`, `"hold invoice"`, `"CKB"`, `"Fiber"` must never appear anywhere in the rendered DOM text of buyer screens (including topbar and side panel).
- **Slip states:**
  - **Locked:** steel staple attached, stub attached, `LOCKED` rubber stamp.
  - **Released:** stub torn off/detached, `RELEASED` rubber stamp.
  - **Refunded / Expired:** `VOID` rubber stamp with amount returned.
  - **Dispatch deposit:** boxed line `"Seller's dispatch fee, refundable until dispatch"`.
  - **Honesty touches:** corner `TEST MODE` rubber stamp + `"Paid from a demo wallet. Switch to your own wallet in settings."`
