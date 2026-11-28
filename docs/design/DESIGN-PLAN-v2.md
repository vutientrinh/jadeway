# Design plan v2: a global marketplace + wallet, fuller and more polished (web + app)

Lead, 2026-11-23. Inputs: the user's check of web + app after TASK-026/027, a code audit, and external references (§12).
**Status: DESIGN PLAN, in progress.** User decision: finish the design plan first, then implement. No task is dispatched
from this file until the user approves it. Once approved, §11 lists the edits to `DESIGN.md` and the tasks.

## 0. User decisions (2026-11-23)
| # | Question | Decision |
|---|---|---|
| D1 | Product name | **Jadeway** (user choice 2026-11-23). Not "…Pay": the product is e-commerce + wallet |
| D2 | Illustration source | **Use existing free resources first** (unDraw etc.), our own SVG only where nothing fits |
| D3 | Staff on the mobile app | **No admin app.** Staff accounts get a "use the web back office" screen |
| D4 | Order | **Finish the design plan first**, then implement |
| D5 | How global | **(a) Global design:** English + Vietnamese UI, i18n-ready, still VND. Multi-currency is out of scope |
| — | Identity | **Global, not culture-specific.** No Hạ Long / lotus imagery |

## 1. What the user found, checked against the code
| # | Finding | In code | Fixed by |
|---|---|---|---|
| F1 | Shopper web has no theme switch | Toggle only in `AppShell` + `DemoSettings`; `ShopperShell` has none | §4.2 |
| F2 | Page widths differ; storefront locked to 1200 px | `PageContainer` `max-w-[1200px]`; other pages use `max-w-2xl…screen-2xl` ad hoc | §4.1 |
| F3 | Almost no animation | No animation library; ~35 CSS transitions/spinners | §6 |
| F4 | Admin and finance look the same | Web: `ADMIN/FINANCE/SUPPORT` share one shell + nav (`App.tsx:110,153`). App: no role check | §9 |
| F5 | No brand imagery (hero, login, illustrations) | Web `public/` = favicon only; app = Expo template icons + SpaceMono | §2, §5 |
| F6 | App is missing screens | 9 planned screens missing (M-04, M-05, M-21, M-33, M-35, M-36, M-51, M-52, M-53) + settings, add address | §8 |

## 2. Brand
### 2.1 Name: **Jadeway** (decided 2026-11-23)
Criteria: covers shopping **and** money, easy to say in English and Vietnamese, no "pay" suffix, no local place or
symbol, short (≤ 8 letters) for the app icon and the wordmark. Candidates (availability not checked yet, see §2.4):

| Name | Idea |
|---|---|
| **Jadeway** | Keeps the brand colour; "way" = one path to buy, pay and get paid |
| **Bazario** | "Bazaar" is understood in most languages; a marketplace first |
| **Tidely** | Tide = goods and money flowing in and out |
| **Covo** | A cove, a harbour where trade docks; short, works as an icon letter |
| **Merca** | From *mercado/mercato/merchant*; plain and global |

Chosen: **Jadeway**. Code reads it from one constant per app (`src/config/brand.ts`: name, short name, tagline) so it can change in one place. Tagline draft: "Shop and pay, one way." Availability check (§2.4) still to do by the user before any public release.

### 2.2 Brief (replaces DESIGN.md §0 "derived from")
- **Product:** a marketplace with a built-in wallet, escrow until delivery, a seller portal and a back office. Web + mobile.
- **Feel:** **trustworthy, clear, brisk.** Calm surfaces and clear numbers, with products and deals that pop.
- **Source of the look:** the *ledger* (every amount explainable, see the signature) and the *storefront window*
  (product imagery leads the shopping side). No cultural motifs.

### 2.3 Logo and app icon
- **Mark:** a "J" in a rounded square (radius 22 % of the size), drawn from two shapes: a
  shopping-bag outline and a ledger tick, in `primary`. Monochrome version for favicons and the Android monochrome icon.
- **Wordmark:** the display face (§3), weight 700, tracking −0.02em, `foreground` colour.
- **Deliverables:** `logo.svg`, `logo-mono.svg`, `wordmark.svg`, favicon set (16/32/180/512), app icon 1024 (iOS),
  Android adaptive foreground/background/monochrome, splash (mark centred on `background`, both themes).
- Made in-house as SVG (simple geometry), so no paid tools.

### 2.4 Before using a name
Search the name + "app", the App Store / Google Play, a domain lookup and the trademark databases (WIPO Global Brand
Database; for Vietnam the IP Viet portal). The user does this; the Lead can prepare the shortlist.

## 3. Colour and type (changes to DESIGN.md)
- **Colour values stay** (built and contrast-checked). Only the names of the story change: `primary` = **brand teal**
  (was "Hạ Long jade"), `deal` = **accent rose** (was "lotus"). Token names unchanged, so no code churn.
- New: `--brand-gradient` for hero/login/brand panels only: `primary` → `primary` at 70 % lightness shifted 20° in hue.
  Never on cards, buttons or the wallet card.
- **Type:**
  - Display, titles and money: keep **Be Vietnam Pro** (a neutral geometric sans; users never see its name, it covers
    Latin + Vietnamese, and the ledger numerals are built on it).
  - Body: web uses **Noto Sans** as the first fallback for scripts Be Vietnam Pro lacks; mobile keeps the platform font
    (SF Pro / Roboto), which already covers every script.
  - Font stack (web): `"Be Vietnam Pro", "Noto Sans", system-ui, sans-serif`.

## 4. Layout system (web), fixes F1 + F2
### 4.1 One page component
`<Page width="…">` in `frontend/src/components/layout/Page.tsx`. Every route uses it; no page-level `max-w-*` anywhere else.

| Width | Max | Used for |
|---|---|---|
| `full` | none | maps, the seller product editor, data-heavy admin views |
| `wide` | 1440 px | storefront home, search, category, shop, order lists, admin/finance tables, dashboards |
| `content` | 1200 px | product detail, cart, checkout, order detail, wallet home |
| `narrow` | 720 px | auth, settings, account forms, single-purpose flows |

- Side gutter: `clamp(16px, 4vw, 48px)`. Shell headers and footers always use the `wide` container (1440); `wide` pages share
  the header's left edge, `content` and `narrow` pages are centred inside it (Lead decision 2026-11-24, BA S2).
- Exception, shells with a sidebar (seller; user decision 2026-11-26): full-width header, 64 px, sticky; logo left padding =
  sidebar icon inset (24 px at >= 1280; 16 px on the rail and mobile), actions 24 px from the right edge (16 px on mobile);
  content stays centred beside the sidebar; the logo-to-title alignment check applies only to shells without a sidebar.
- Product grid: auto-fill, min card width 168 px (mobile) / 200 px (desktop) → 2 … 6 columns; gap 16 / 24.
- Breakpoints: `sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1536`.
- Checks: 375, 768, 1280, 1920 px; no horizontal scroll; the header logo and the page title share the left edge.

### 4.2 Theme switch
- Shopper header: icon button (sun / moon / monitor) → menu: Light, Dark, System. Same control in the account menu,
  the seller shell and the back-office shell (one shared component).
- Remembered per device; default = System. The switch animates as a cross-fade of the icon only.

### 4.3 Shells
| Shell | Header | Navigation |
|---|---|---|
| Shopper | ≥ 1024: logo · **Categories** · search (grows) · Orders · wallet chip (masked) · bell · cart · avatar; 768–1023: icons only, Orders + Wallet in the avatar menu; < 768: logo + bell, sticky search row with the Categories button. Sticky, no hide-on-scroll | **Categories menu** (mega menu ≥ 1024, full-screen two-pane sheet below); no category bar, no left nav; bottom tabs < 768: Home · Orders · Wallet · Cart · Me (hidden on `/p/*`, `/checkout`, `/pay/*`); footer on every page. Detail: `team/reports/TASK-034-shopper-nav-ba.md` (user decision 2026-11-24) |
| Seller | logo + shop name · notifications · account | left sidebar 240 px, collapses to icons < 1280 px |
| Back office | logo + **role chip** (Admin / Finance / Support) · command palette (⌘K) · account | left sidebar per role (§9) |

## 5. Imagery and illustration (fixes F5)
### 5.1 Style
Flat, geometric, two colours (`primary` + `deal`) on a tinted neutral, 2 px rounded strokes, no outlines on fills,
no text inside images. People (if any) are diverse and simple. Dark mode: same art with the background removed.

### 5.2 Sources (D2: existing free resources first)
| Source | Use | Licence |
|---|---|---|
| **unDraw** | scenes: onboarding, empty states, success, errors | free for commercial use, no attribution; recolour to `primary` |
| **Lucide** (already installed) | all UI icons, web + app | ISC |
| **Lottie free animations** | payment/order success, loading on the splash only | Lottie Simple License (free public animations) |
| Product photos | mock catalogue | keep the generated SVG art, add a light/dark plate fix (B-21) |
| Own SVG | logo, brand gradient shapes for hero and login | ours |

Rules: one unDraw style across the whole product, recoloured to the brand teal; no mixing with other illustration
packs; check each file's licence when it is added and log it in `docs/design/assets.md`.

### 5.3 Asset list (same names on web and app)
- **Hero / campaign banners (web 3, app 3):** abstract brand-gradient background + product cut-outs + headline + CTA.
  Data from a mock `GET /campaigns` (title, subtitle, CTA, link, image, theme), so marketing can change them.
- **Login / register:** web split screen (left: brand gradient + floating UI fragments: a receipt, a balance, a parcel;
  right: the form). App: a header illustration above the form.
- **Onboarding (app) ×3:** Shop from many sellers · Pay with your wallet · Money held safely until delivery.
- **Empty states ×10:** cart, orders, search no-result, notifications, statement, wishlist, addresses, seller products,
  back-office queue, offline.
- **Success ×3:** payment, order placed, transfer sent. **Error ×2:** something went wrong, not found (404).

### 5.4 Where they appear
Home (web hero carousel; app banner strip under the search bar) · auth · onboarding · every empty / success / error
state · the seller onboarding · the back-office empty queues. **Not** on lists, tables, forms or the wallet card.

## 6. Motion system (fixes F3; replaces DESIGN.md §5)
### 6.1 Tokens (web CSS vars + mobile `motion` object)
| Token | Value | Use |
|---|---|---|
| `duration.fast` | 120 ms | press, hover, toggles, icon swaps |
| `duration.base` | 200 ms | enter/exit of menus, toasts, chips; tab content |
| `duration.slow` | 320 ms | sheets, dialogs, page transitions |
| `duration.hero` | 600–900 ms | success moments and the hero carousel only |
| `ease.standard` | `cubic-bezier(.2, 0, 0, 1)` | most motion |
| `ease.exit` | `cubic-bezier(.3, 0, 1, 1)` | leaving |
| `stagger` | 30 ms per item, max 8 items | lists and grids on first load |

### 6.2 Catalogue
| Pattern | Web (Motion for React + View Transitions) | App (Reanimated + Haptics) |
|---|---|---|
| Page / screen change | cross-fade + 8 px rise | native stack push; tabs cross-fade |
| List/grid first load | stagger fade-up | `FadeInDown` stagger |
| Add to cart | product thumb flies to the cart icon; badge bumps | badge bump + light haptic |
| Sheets, dialogs, toasts | slide/scale in, fade out | spring sheet, toast slides from top |
| Skeleton | shimmer sweep | shimmer sweep |
| Wallet balance | count-up on change; eye toggles blur ↔ value | same + selection haptic |
| Hero carousel | 6 s auto-advance, pause on hover/focus, dots | swipeable, snap |
| Success | check draws + rings (or a free Lottie), 900 ms | same + success haptic |
| Press | scale 0.98 + tint | scale 0.97 + tint (done in TASK-027) |

### 6.3 Rules
Motion explains what changed. Nothing animates on scroll except the first appearance of a list. Under reduced motion
everything becomes a 120 ms cross-fade and count-ups show the final value.

## 7. Global readiness (D5 = a)
- **i18n:** web `react-i18next`, app `i18next` + `expo-localization`; namespaces per feature; English default + Vietnamese.
  No string in a component. A language switch in Settings (web + app).
- **Formatting:** dates, numbers and money through `Intl` with the active locale (`MoneyText` / `Money` keep the ledger
  style; the currency stays VND).
- **Layout:** text can grow 40 %; buttons and chips don't truncate the label (they wrap or the row reflows).
  Use logical properties (`ms-/me-`, `ps-/pe-`, `start/end`) so RTL can come later without a redesign.
- **Content:** no idioms, no text in images, icons with labels, phone inputs with a country selector (default +84).

## 8. App screens (fixes F6 + D3)
### 8.1 Staff guard (D3)
After login, if the account has a staff role (`ADMIN`, `FINANCE`, `SUPPORT`): a full screen with the illustration
"This account is for the back office", the web URL, a Copy link button and Sign out. No shopper tabs.

### 8.2 New screens (spec per screen, priority order)
| ID | Screen | Content | Key states |
|---|---|---|---|
| M-52 | Security | change password, payment PIN, biometrics switch, devices list, sign out other devices | biometrics unavailable |
| M-04 | Set PIN / biometric | 6-digit PIN twice → enable Face ID / fingerprint; asked before the first wallet payment | mismatch, locked after 5 tries |
| M-35 | Withdraw | linked bank picker, amount keypad (available shown), fee line, review, PIN, success | below minimum, over limit |
| M-36 | Linked banks | list (bank logo, masked number), Link new (bank → account → name check), Unlink | none linked |
| M-33 | Request money | create (contact, amount, note) + inbox tab (incoming/outgoing, Accept → pay flow, Decline) | expired |
| M-21 | Return request | pick items, reason, up to 3 photos (camera/library), refund to wallet, submit, status | window closed |
| M-53 | Notifications | grouped by day; types: order, wallet, promo; deep links; mark all read; preferences per type | empty |
| M-51 | eKYC (simulated) | ID front, back, selfie with hints → review → pending/approved/rejected | rejected with reason |
| M-05 | Smart OTP | turn on, 6-digit code with a 30 s ring countdown, used for transfers above the limit | device not bound |
| — | Settings | language, theme, notifications, about, legal | — |
| — | Add / edit address | form with country selector, default switch | validation |

Each screen needs a mock endpoint; the contract goes in its task file first ("contract first").

## 9. Back office by role (fixes F4)
Each role has its own home, nav and accent of the role chip. Routes a role can't use are hidden and return 403.

| Role | Home dashboard | Navigation |
|---|---|---|
| **Admin** | users and sellers waiting, moderation queue, system health, recent audit events | Users · Sellers · Products moderation · Categories · Campaigns (banners) · Settings · Audit log |
| **Finance** | today's volume, escrow held, payouts due, reconciliation gaps, refunds pending (big ledger numerals) | Ledger · Wallets · Payouts · Reconciliation · Fees & commission · Refunds · Reports (export) |
| **Support** | open disputes, orders stuck > 48 h, customer lookups | Customers · Orders · Disputes & returns · Wallet lookups (read-only) · Notes |

Shared: command palette (⌘K) for going to an order or customer by ID; tables with saved filters, column chooser,
CSV export; detail pages as a side panel (keeps the list in view).

## 10. Phases (after approval)
| Phase | Scope | Owners | Size |
|---|---|---|---|
| **P0** | Layout system + theme switch (§4) | fe-dev (Page, shells), fe-dev-3 (storefront pages) | 1–2 days |
| **P1** | Brand + imagery: logo, icon, splash, unDraw set, hero, login, empty states (§2, §5) | fe-dev-3 (web), mobile-dev (app) | 2–3 days |
| **P2** | Motion tokens + catalogue (§6) | fe-dev + mobile-dev kits, others on their screens | 2–3 days |
| **P3** | i18n en + vi (§7) | fe-dev (setup) + all web devs; mobile-dev (setup) + mobile devs | 3–4 days |
| **P4** | App: staff guard + new screens (§8) | mobile-dev (M-52, M-04, settings, M-53, M-51, M-05), mobile-dev-3 (M-35, M-36, M-33), mobile-dev-2 (M-21, address) | 4–6 days |
| **P5** | Back office by role (§9) | fe-dev (role shells + dashboards), fe-dev-2 (finance screens) | 3–4 days |

Run at most 3–4 agents at once (RAM was low). Every phase ends with the Lead gate and a user check in the browser.

## 11. On approval
1. Rewrite `DESIGN.md` §0 (brief), §2 names, §3 font stack, §4 layout (link §4 here), §5 motion (link §6), and add the
   imagery section; remove the Hạ Long / lotus story. Keep both copies of the `ui-taste` skill unchanged.
2. Create `docs/design/assets.md` (asset list + licence per file).
3. Write the tasks per phase (`team/tasks/TASK-028…`) and add them to the board.

## 12. References
- Motion for React, layout animations + View Transitions: https://motion.dev/docs/react-layout-animations
- Reanimated entering/exiting + layout transitions: https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/entering-exiting-animations
- unDraw licence: https://undraw.co/license · Lottie free-animation licence: https://lottiefiles.com/free-animations/licence
- Baymard 2026: mobile app UX https://baymard.com/blog/mobile-app-ux-trends · product page https://baymard.com/research-articles/current-state-ecommerce-product-page-ux
- Fintech onboarding patterns: https://www.saasframe.io/blog/fintech-onboarding-ux-examples · Mobbin (wallet/login patterns): https://mobbin.com/
- Back-office reference: https://dribbble.com/shots/23251808-Back-Office-Web-App-UI-UX-Design
