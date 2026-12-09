# DESIGN.md — Jadeway brand + token plan (web + mobile)

> Owner: Lead · Decided 2026-11-09 (user asked to apply the `ui-taste` skill to web and mobile).
> **v2 2026-11-23 (user approved `docs/design/DESIGN-PLAN-v2.md`):** product name **Jadeway**, a global product (no cultural
> motifs), English + Vietnamese UI, page-layout system, imagery and motion systems. The plan holds the full specs; this file the rules.
> **v3 2026-12-09 (user asked for controls that feel less generated):** radius scale 6/10/16/full,
> light control borders, hover/pressed/focus states and the controls spec in §4.1.
> This file is the single source for colour, type, radius, elevation and the signature element.
> It **supersedes** the early token files (removed 2026-12-05) and the colour/type parts of the
> `payment-design-system` skill (Inter/Geist, slate + blue). Component names, status rules, money
> rules and screen rules from that skill still apply.
>
> Component rules kept from the early component library: status uses a label and an icon; every
> control is keyboard-operable with visible focus; money is right-aligned in tables with tabular
> figures; table pagination is server-driven; a dialog returns focus to its trigger; a toast never
> steals focus; a status timeline comes from server history, never from inferred transitions.

## 0. Brief

- **Product:** **Jadeway**, a marketplace with a built-in e-wallet for a global audience (UI in English + Vietnamese; currency VND for now, 1 VND in = 1 VND balance),
  escrow until delivery, a seller portal and a back-office ERP. Web + Expo mobile.
- **Audience & context:** shoppers on a phone between other things (fast, thumb-driven, need to trust
  where their money is); sellers and ops staff at a desk (dense tables, long sessions).
- **Feel (adjective trio):** **trustworthy, clear, brisk.** It's a bank and a shop at once. Calm
  surfaces and clear numbers, with deals that stand out.
- **What we derived it from:** the *ledger* ("every amount that moves must be explainable") and the *storefront
  window* (product imagery leads the shopping side). No cultural or place motifs: the product is global.

## 1. Signature — the ledger numerals

The ONE memorable element is **how money is set**. Every amount uses *Be Vietnam Pro* with tabular
figures, a tight weight contrast, and the currency mark set smaller and muted after the number:

```
  1.250.000 ₫        ← number: semibold, tabular, foreground
            ^ ₫ at 0.7em, text-muted, 2px gap
 −250.000 ₫          ← outgoing: foreground with a leading U+2212 minus (not red)
 +250.000 ₫          ← incoming / refund: success colour
```

- Balances (wallet home, statement header, checkout total) are the largest type on their screen
  (`display` token). Nothing else on that screen is larger.
- Amounts align right in tables and lists and never wrap. If space is short, the label shrinks, not
  the amount.
- Implement it once: web `MoneyText` (`frontend/src/components`), mobile `Money` (`apps/src/ui`).
  Screens never format money themselves.

Everything else stays quiet: no glass, no shadow under every card. The brand gradient and illustrations appear
only where §8 allows them (hero, auth, onboarding, empty/success/error states), never on lists, tables, forms or the wallet card.

## 2. Colour (OKLCH source → hex; contrast measured, not guessed)

Neutrals are tinted toward the primary hue (h ≈ 195–215, chroma 0.002–0.022).
Token names keep the existing shadcn / mobile names so components do not change, only values.

| Token (web CSS var / mobile key) | Role | Light | Dark |
| --- | --- | --- | --- |
| `--background` / `background` | app bg | `#f6fbfb` oklch(.985 .005 195) | `#0c1416` oklch(.185 .013 215) |
| `--card` / `card` | surface | `#fdfefe` oklch(.997 .002 195) | `#131c1f` oklch(.22 .015 215) |
| `--popover` / `surfaceRaised` | menus, sheets, dialogs | `#ffffff` | `#1a2528` oklch(.255 .016 215) |
| `--muted` / `muted` | sunken fills, skeletons, table header | `#eaf2f2` oklch(.955 .009 195) | `#1e2a2d` oklch(.275 .017 215) |
| `--foreground` / `foreground` | text | `#132124` oklch(.235 .02 215) — 15.9:1 | `#e9f0f0` oklch(.95 .007 200) — 16.1:1 |
| `--muted-foreground` / `mutedForeground` | secondary text | `#4d5e63` oklch(.47 .022 215) — 6.5:1 | `#a5b5b6` oklch(.76 .018 205) — 8.7:1 |
| `--border` / `border` | dividers, card edges | `#d1dcdc` oklch(.885 .012 200) | `#313f41` oklch(.355 .018 210) |
| `--input` / `input` | form-control borders (≥3:1) | `#798a8c` oklch(.62 .02 205) — 3.5:1 | `#5f6f72` oklch(.53 .02 210) — 3.3:1 |
| `--primary` / `primary` | **Brand teal**: actions, links, selection | `#006967` oklch(.47 .085 192) — 6.2:1 | `#5dc9c0` oklch(.77 .10 188) — 9.4:1 |
| `--primary-foreground` / `primaryForeground` | text on primary | `#f9fdfc` — 6.3:1 on primary | `#031a1b` — 9.1:1 on primary |
| `--ring` / `ring` | focus ring (2px, offset 2) | `#008384` oklch(.55 .10 195) | `#5dc9c0` |
| `--deal` / `deal` | **Accent rose**: sale price, discount %, flash-deal label only | `#c32e53` oklch(.545 .185 12) — 5.3:1 | `#ef8191` oklch(.73 .135 12) — 7.3:1 |
| `--deal-muted` / `dealMuted` | discount chip background | `#ffe7e9` (deal text on it 4.6:1) | `#472026` (5.5:1) |
| `--success` / `success` | completed, paid, incoming money | `#217541` oklch(.50 .115 152) | `#75ca8e` oklch(.77 .12 152) |
| `--warning` / `warning` | pending, needs attention | `#945f0e` oklch(.53 .11 70) | `#eabc6e` oklch(.82 .11 80) |
| `--destructive` / `destructive` | failed, delete, errors | `#ba2b28` oklch(.52 .18 27) | `#f3827a` oklch(.73 .14 25) |
| `--refunded` / `statusRefunded` | refunded only | `#754481` oklch(.47 .11 320) | `#c89cd2` oklch(.75 .09 320) |

Status tokens map to the semantics above: pending → warning; processing / payment-processing →
primary; completed / paid → success; failed / payment-failed → destructive; refunded → refunded;
cancelled → muted-foreground. Status is always **icon + label**, never colour alone.

Rules:
- Surface split: ~75% neutrals, primary for actions only, **deal is the only accent** and only on
  price/discount UI in the storefront and mobile shopping. The admin, seller portal and wallet do not
  use `deal`.
- Dark mode is designed: surfaces get lighter as they go up (bg → card → popover); there are no shadows in
  dark mode. Primary is lighter and less saturated.
- No raw hex, no Tailwind palette classes (`blue-600`, `slate-500`, `gray-*`, `red-*`, …) and no
  `bg-white`/`text-black` in components. Only the tokens.
- 10% tints are allowed through `color-mix(in oklch, var(--x) 10%, transparent)` on web and
  `withAlpha(token, 0.1)` on mobile, e.g. a selected row or a status chip background.

## 3. Typography

- **Family:** **Be Vietnam Pro** (neutral geometric sans, Latin + Vietnamese, open source), used for UI
  and display on web. On mobile it is used for display, titles and money; body text may stay on the
  platform font (SF Pro / Roboto) per `ui-taste` §6.
  - Web: `@fontsource/be-vietnam-pro` (weights 400, 500, 600, 700, self-hosted, no CDN). Stack:
    `"Be Vietnam Pro", "Noto Sans", system-ui, sans-serif` (Noto Sans covers scripts Be Vietnam Pro lacks).
  - Mobile: `@expo-google-fonts/be-vietnam-pro`, loaded in the root layout before the splash hides.
- **Mono** (order numbers, IDs, reference codes only): `JetBrains Mono` on web (`@fontsource/jetbrains-mono`
  400) and `Platform.select({ ios: 'Menlo', default: 'monospace' })` on mobile.
- Money and all numbers in tables use `font-variant-numeric: tabular-nums` (`fontVariant: ['tabular-nums']`).
- Scale (ratio 1.25, from body 16):

| Token | Web px / line-height | Mobile pt | Weight | Tracking |
| --- | --- | --- | --- | --- |
| `display` | 40 / 1.1 | 34 | 700 | −0.02em |
| `h1` | 31 / 1.15 | 28 | 700 | −0.015em |
| `h2` | 25 / 1.2 | 22 | 600 | −0.01em |
| `h3` | 20 / 1.25 | 18 | 600 | 0 |
| `body` | 16 / 1.5 | 16 | 400 | 0 |
| `small` | 14 / 1.45 | 14 | 400 | 0 |
| `caption` | 12.8 / 1.4 | 12 | 500 | 0.01em |

- Dense admin tables may use `small` (14) for cells, but body copy and form inputs are 16
  (16 also stops iOS zooming into inputs).
- Do not use: a coloured or italic word in a headline, all-caps tracked eyebrow labels on every section,
  or a `→` on every link.

## 4. Layout, radius, elevation

- Spacing: 4-based scale `0 2 4 8 12 16 20 24 32 40 48 64`. Mobile screen padding 16; admin sidebar 240.
- **Web page widths:** every route uses `<Page width="full|wide|content|narrow">` (none / 1440 / 1200 / 720 px), side gutter
  `clamp(16px, 4vw, 48px)`, header and footer on the same container. No page-level `max-w-*` elsewhere. Spec: plan §4. Exception: sidebar shells (seller) use a full-width header (plan §4.1).
- **Radius by hierarchy (v3, 2026-12-09):** `sm 6` (badges, checkboxes, table-cell controls) · `md 10` (buttons,
  inputs, selects, menus) · `lg 16` (cards, sheets, dialogs, product images) · `full` (avatars, chips, filter
  tabs, the cart badge). Web: `--radius-sm/md/lg`; mobile: `radius.sm/md/lg/full`. Only these four; no
  `rounded-xl`, `rounded-2xl` or bare `rounded`.
- **Elevation (3 levels max):** 0 = border only (cards, list groups, the default), plus `--shadow-xs` on
  controls (§4.1) · 1 = popover/menu (`0 4px 16px oklch(.235 .02 215 / .10)`) · 2 = dialog/sheet
  (`0 12px 32px oklch(.235 .02 215 / .16)`). Dark mode: no shadows; use the lighter `popover` surface and a border.
- Not everything is a card: lists are full-bleed rows with dividers (orders, statement, notifications);
  tables stay tables; only things you can pick up or act on as a unit (product, address, payment method)
  are cards.
- Buttons and fields: see §4.1.

### 4.1 Controls (v3, 2026-12-09)

Goal: controls that feel like a real, well-made product: light borders, soft rounding, and a clear
hover → pressed → focus sequence. The user asked for this after the v2 controls read as flat, heavy-outlined boxes.

**New tokens** (web `index.css`, mobile `tokens.ts`; same values):

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `--field` | input / select / secondary-button fill | `#ffffff` | `#101a1c` |
| `--control-border` | resting border of secondary buttons, segmented controls | `#c3d0d1` (1.6:1) | `#3b4a4d` |
| `--field-border` | resting border of inputs, selects, textareas | `#a3b4b5` (2.1:1 on field) | `#46575a` (2.3:1) |
| `--control-border-hover` | hovered border (buttons and fields) | `#798a8c` (3.6:1) | `#5f6f72` (3.3:1) |
| `--primary-hover` | primary button hover | `#005b59` | `#78d4cc` |
| `--primary-active` | primary button pressed | `#004f4d` | `#4ab8af` |
| `--primary-soft` | soft button / selected tab fill | `color-mix(in oklch, var(--primary) 10%, var(--field))` | same formula |
| `--shadow-xs` | lift for fields and secondary buttons | `0 1px 2px oklch(.235 .02 215 / .08)` | `0 0 0 0 transparent` (no shadow) |
| `--focus-ring` | focus shadow: soft blur along the border, **no spread, no hard edge** (v3.2) | `0 0 4px color-mix(in oklch, var(--ring) 35%, transparent)` | `0 0 4px color-mix(in oklch, var(--ring) 45%, transparent)` |
| `--error-ring` | same for invalid fields | `0 0 4px color-mix(in oklch, var(--destructive) 35%, transparent)` | `0 0 4px color-mix(in oklch, var(--destructive) 45%, transparent)` |

**Focus (v3.1, user feedback 2026-12-09: the v3 ring read as a double outline):**
- **The rule (user decision 2026-12-09, v3.2):** focus and error are a border colour change plus a small soft
  shadow along that border (`--focus-ring` / `--error-ring`: 4 px blur, 0 spread). Never a solid band, a second
  border, an outline or a gap.
- **Fields:**
  - On focus, the border changes to `ring` and gets `--focus-ring`.
  - Invalid gets a `destructive` border, `--error-ring` and the message under the field. A field that is both
    invalid and focused stays red.
  - The `ring` border is 4.6:1 (light) and 8.9:1 (dark) against the field.
- **Buttons, IconButtons and segments:** keyboard focus only (`:focus-visible`), which a mouse click doesn't trigger.
  - Secondary buttons get the `ring` border and `--focus-ring`.
  - Primary, soft and destructive buttons (no border) get only `--focus-ring`. The primary keeps its inset highlight.

The `--input` token (3.5:1) is kept only for checkbox and radio outlines.

**FE Lead decision on contrast (final, 2026-12-09):**
- **Buttons** don't need a 3:1 border, because their text label identifies them. Secondary buttons use the light
  `--control-border`.
- **Fields** rest at 2.1:1 (`--field-border`), with a white fill, a shadow and a visible label above. They reach
  3:1+ on hover and focus. The same border is used inside cards and dialogs (white on white), so forms look
  the same everywhere.

**Buttons** (one `Button` component, web + mobile; no hand-made `<button className=…>` outside `components/ui`):

| Variant | Rest | Hover (web) | Pressed |
| --- | --- | --- | --- |
| `primary` | `primary` fill, `primary-foreground` text, `inset 0 1px 0 rgb(255 255 255 / .12)` + `--shadow-xs` | `--primary-hover` | `--primary-active`, translateY(1px), no shadow |
| `secondary` | `--field` fill, `--control-border`, `--shadow-xs` | `muted` fill, `--control-border-hover` | `muted` fill, translateY(1px), no shadow |
| `soft` (new) | `--primary-soft` fill, `primary` text, no border | primary 16% mix | primary 22% mix |
| `ghost` | transparent | `muted` | primary 8% mix |
| `destructive` | `destructive` fill, only inside a confirm dialog | darker by mixing 12% foreground | translateY(1px) |
| `link` | `primary` text, no underline | underline | — |

- Sizes: `sm` 32 px / 14 px text, `md` 40 / 14 (default), `lg` 48 / 16 (checkout, auth, mobile). Mobile
  minimum 48. Padding x: 12 / 16 / 20. Icon gap 8. `IconButton`: square, same heights, `aria-label` required.
- Weight 500 (600 for `lg` primary). Sentence case. No `→` after the label.
- Disabled: 50% opacity, no hover, `cursor-not-allowed`. Loading: spinner replaces the leading icon,
  label stays, width does not change, `aria-busy`.
- Transitions: `background-color, border-color, box-shadow, transform` 120 ms standard easing.
- One primary button per view area. In product cards the action is `soft` (not an outlined box).

**Fields** (`Input`, `Select`, `Textarea`, `SearchInput`, `MoneyInput`; all share one field style):
- Height 40 (`lg` 48 on mobile and auth), radius `md`, `--field` fill, `--field-border`, `--shadow-xs`,
  16 px text, placeholder `muted-foreground`.
- Hover: `--control-border-hover`. Focus: border `ring` + `--focus-ring`, no outline jump.
  Invalid (`aria-invalid`): border `destructive` + destructive halo; the message sits under the field
  with an icon. Disabled: `muted` fill, no shadow. Read-only: `muted` fill, normal text colour.
- Label above (14 / 500), hint under (12.8, muted). Leading icon slot (search, phone country) and
  trailing slot (clear, unit `₫`, show password).
- `SearchInput` always has the leading search icon.

**Selection controls:** filter tabs and status queues use a `SegmentedControl` (`muted` track, selected
segment `--field` fill + `--shadow-xs`, radius full); `QueueTabs` with a count.
**Sliding indicator (user request 2026-12-09):**
- The selected pill is one indicator element that slides to the new segment, moving and resizing to its
  width, rather than each segment painting its own background.
- Motion: `base 200 ms`, standard easing, animating only `transform` and `width` (no layout shift).
- The label colour of the old and new segment cross-fades in 120 ms.
- On first render and on window resize the pill is placed without animation.
- With `prefers-reduced-motion` it moves instantly.
- Keyboard arrows move it the same way. The count chip stays inside its segment.
- The same indicator is used for the web `QueueTabs` and, in TASK-050, the mobile segmented control (Reanimated). Checkbox and radio 18 px,
radius `sm` / full, `--input` outline, `primary` when checked. Switch 36 × 20.

**Menus, dropdowns and popovers (user request 2026-12-09)** apply to `DropdownMenu`, `PopoverPanel`, the
`SearchCombobox` list and the DataTable column chooser.

- **Theme:** a floating panel takes the theme of the control that opened it (its nearest `.light` / `.dark`
  scope), not the page's. The panel is portalled, so it must copy that scope onto itself.
- **Panel:**
  - `popover` surface, 1 px `border`, radius `md`, padding 4, min-width 200, max-width min(90vw, 20rem).
  - Elevation 1 (`--elevation-1`; the panel is a menu, not a dialog). 8 px from the trigger.
- **Items:**
  - Full width, radius `sm`, height 36 (44 when `pointer: coarse`), padding x 10, text 14 `foreground`, a 16 px
    icon in `muted-foreground`.
  - Hover and keyboard highlight use the `muted` fill (no outline). A destructive item uses `destructive` text and
    sits last, after a divider.
  - Disabled items are at 50% and are skipped by the arrow keys.
- **Structure:**
  - Optional group label (caption, `muted-foreground`, padding 6 10) and a 1 px `border` divider with 4 px margin.
  - A selected single choice shows a trailing check icon. Multi-choice uses a checkbox row: the whole row is
    clickable, with the checkbox at the start.
- **Trigger:**
  - A `Button` or `IconButton`, never a hand-made one.
  - While open, the trigger keeps its hover look (`data-state=open`), and a trailing chevron rotates 180°.
- **Motion:**
  - Opening is a fade plus a scale from .97 to 1 (from the side nearest the trigger), 120 ms standard easing.
    Closing is a fade, 80 ms exit easing.
  - With reduced motion: fade only.
- **Column chooser:**
  - Rows show the column's header text, never its id.
  - A footer action "Show all" resets the columns.
  - The trigger reads "Columns" with a chevron. When columns are hidden, a count chip shows how many are
    visible, e.g. `3/5`. row hover `muted` at 60 %; the whole row opens the detail (a trailing chevron icon
for affordance) instead of an underlined "Open" link in every row. One scroll container per page: no
inner scrollbar on a table that sits in a scrolling page; header stays sticky.

**Type in components:** use only the scale tokens (`text-display … text-caption`) or `text-sm` / `text-xs`
for dense UI. No `text-2xl`, `text-3xl`, `text-4xl` or `text-[Npx]`.

Key screen wireframe (mobile wallet home, the identity screen):

```
┌──────────────────────────────┐
│ Wallet                    🔔 │  h2
│                              │
│ Available balance        👁  │  small, muted
│ 12.480.000 ₫                 │  display, ledger numerals (signature)
│ ▓▓▓▓▓▓░░░░ 4.2M of 10M today │  limit bar: primary fill on muted
│                              │
│ [⊕Top up][↗Send][⌗Scan][▦QR] │  icon + label, 48pt, primary icons
│──────────────────────────────│
│ Today                        │  caption, muted
│ ↙ Refund · Order 2611-0042   +250.000 ₫ │ success
│ ↗ Sent to Lan Phạm           −90.000 ₫  │ foreground
│ ...full-bleed rows, dividers, no cards  │
└──────────────────────────────┘
```

## 5. Motion (v2)

- Tokens: `fast 120 ms` (press, hover, toggles) · `base 200 ms` (menus, toasts, tab content) · `slow 320 ms`
  (sheets, dialogs, page transitions) · `hero 600–900 ms` (success moments, hero carousel only).
  Easing `standard cubic-bezier(.2,0,0,1)`, `exit cubic-bezier(.3,0,1,1)`; list stagger 30 ms, max 8 items.
- Web: Motion for React (`motion`) + the View Transitions API for route changes. Mobile: Reanimated + `expo-haptics`.
- Catalogue (plan §6.2): page cross-fade, list stagger on first load, add-to-cart fly + badge bump, sheet/dialog/toast
  enter-exit, skeleton shimmer, balance count-up, hero carousel, success moments (payment, order, transfer).
- Motion explains what changed; nothing animates on scroll except a list's first appearance.
- Respect `prefers-reduced-motion` (web) and `AccessibilityInfo.isReduceMotionEnabled` / Reanimated
  `useReducedMotion` (mobile): 120 ms cross-fades only; count-ups show the final value.

## 6. Plan review ("would this plan fit an unrelated app?")

- The first draft was "deep blue + Inter + slate". That fits any SaaS and is exactly what the current
  code ships. **Changed:** blue → brand teal; slate → teal-tinted neutrals; Inter/system-ui → Be Vietnam
  Pro; generic cards → ledger numerals as the signature; sale red → accent rose, only on deal UI.
- Removed: a planned teal→rose gradient on the wallet card. It carries no information.
- v2 (2026-11-23): the Hạ Long / lotus story was dropped for a global product; colour values were kept.

## 7. Where tokens live

- Web: `frontend/src/index.css` (`:root` / `.dark` + `@theme inline`). Owner: **fe-dev**.
- Mobile: `apps/src/theme/tokens.ts` + `theme.ts` + `tailwind.config.js`. Owner: **mobile-dev**.
- The two must hold the same values. If you change one, change the other in the same task and update
  this table.
- Brand name: `src/config/brand.ts` in each app (`name: "Jadeway"`, short name, tagline). Never hard-code the name.

## 8. Brand, imagery and illustration (v2)

- **Logo:** a "J" in a rounded square (radius 22 %), built from a shopping-bag outline and a ledger tick, in `primary`;
  monochrome version for favicons and the Android monochrome icon. Wordmark: Be Vietnam Pro 700, −0.02em.
- **Brand gradient** (`--brand-gradient` / `brandGradient`): `primary` → a lighter, 20° hue-shifted teal. Only on the hero,
  auth brand panel, onboarding and splash.
- **Illustrations:** flat, geometric, one brand colour (`primary`; unDraw scenes have one accent, accepted 2026-11-24) on a tinted neutral, 2 px rounded strokes, no text in
  images, people diverse and simple. Source: **unDraw** recoloured to brand teal (one style only); Lucide for icons;
  free Lottie (Lottie Simple License) for success/loading moments only; own SVG for the logo and gradient shapes.
- **Where:** home hero / banner strip (data from mock `GET /campaigns`), auth, onboarding, every empty / success / error
  state, seller onboarding, back-office empty queues. **Not** on lists, tables, forms or the wallet card.
- Every asset file and its licence is logged in `docs/design/assets.md`.

## 9. Global readiness (v2)

- All UI text through i18n: web `react-i18next`, mobile `i18next` + `expo-localization`; English default + Vietnamese;
  a language switch in Settings. No literal UI strings in components.
- Dates, numbers and money through `Intl` with the active locale (`MoneyText` / `Money` keep the ledger style; currency VND).
- Layouts survive +40 % text length; use logical start/end spacing (RTL-ready); icons carry labels; phone inputs have a
  country selector (default +84).

## 10. Roles

- Web shells: shopper, seller, back office. The back office is split by role (**Admin**, **Finance**, **Support**): own
  home dashboard, nav and role chip; routes a role cannot use are hidden and blocked (plan §9).
- Mobile is the shopper app only. Staff accounts see a "use the web back office" screen (plan §8.1).
