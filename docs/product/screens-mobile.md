# Mobile screens — shopper app

Stack (proposal): **React Native + Expo + TypeScript**, sharing the API client, Zod schemas and
money/status helpers with the web via `packages/*`. Same business rules and APIs as the web; the
app adds native strengths: push, biometrics, camera (QR, eKYC), deep links, smart OTP.

Navigation: **bottom tabs** — Home · Wallet · Cart · Me.
Modal stacks for checkout, send money, top-up, eKYC. Pull-to-refresh on every list; skeletons;
offline banner; haptics on success; amounts shown large with tabular figures.

Mapping: most screens have a web twin (`W-xx`, see `screens-web.md`) — follow its rules.

## Onboarding & security
| ID | Screen | Content & actions | Web twin | Phase |
| --- | --- | --- | --- | --- |
| M-01 | Splash / intro | 3 intro slides first launch only | — | P3 |
| M-02 | Register → OTP → set password | Phone, OTP autofill from SMS, password | W-01/02 | P3 |
| M-03 | Login | Password or biometric (after first login), new-device OTP | W-03 | P3 |
| M-04 | Set PIN / biometric | 6-digit PIN for payments; enable Face ID / fingerprint | — | P4 |
| M-05 | Smart OTP | In-app OTP generator after device binding; replaces SMS for step-up | W-02 | P4 |

## Home & shopping
| ID | Screen | Content & actions | Web twin | Phase |
| --- | --- | --- | --- | --- |
| M-10 | Home | Search bar, **wallet balance chip** (tap → Wallet), quick actions (Scan QR, Top up, Send), banners, categories, deals, recommendations | W-10 | P3 |
| M-11 | Search & results | Recent searches, suggestions, results grid, filter bottom sheet, sort | W-11 | P3 |
| M-12 | Categories | Two-pane category browser; pushed screen opened from Home "See all" (no tab) | W-12 | P3 |
| M-13 | Product detail | Image carousel (swipe, zoom), price, variant bottom sheet, seller card, reviews; sticky bar: Chat, Add to cart, Buy now | W-13 | P3 |
| M-14 | Shop page | Seller header, products, categories | W-14 | P3 |
| M-15 | Cart | Grouped by seller, swipe to delete, select, sticky total + Checkout | W-15 | P3 |
| M-16 | Checkout | Address, per-seller shipping, voucher, payment method (wallet default when enough balance), total; **Place order → PIN/biometric** for wallet | W-16 | P3 |
| M-17 | Payment step | VietQR (open banking app deep link / show QR), card 3DS web view, live status | W-17 | P3 |
| M-18 | Order success | Order numbers, total, track button | W-18 | P3 |
| M-19 | My orders (tabs) | To pay, To ship, Shipping, Delivered, Returns | W-19 | P3 |
| M-20 | Order detail & tracking | Timeline, map-less tracking steps, actions (cancel, confirm received, return) | W-20 | P3 |
| M-21 | Return request | Pick items, reason, **camera** photos, refund destination | W-21 | P3 |

## Wallet (banking)
| ID | Screen | Content & actions | Web twin | Phase |
| --- | --- | --- | --- | --- |
| M-30 | Wallet home | Big balance (tap eye to hide), available/held, tier + monthly limit bar, actions grid: Top up, Send, Request, Withdraw, My QR, Statement; recent transactions | W-30 | P3 |
| M-31 | Scan QR | Camera; recognises user QR (→ send), dynamic QR with amount (→ confirm), VietQR top-up | — | P3 |
| M-32 | Send money | Recipient (contacts from app history, phone, scan) → amount keypad (shows available & limit left) → note → review → PIN/biometric (+ smart OTP > 2M) → success screen with receipt | W-33/34 | P3 |
| M-33 | Request money | Create request; inbox of incoming requests with Accept/Decline | W-35 | P4 |
| M-34 | Top up | Amount presets → method → VietQR / linked bank → live status | W-31/32 | P3 |
| M-35 | Withdraw | Linked bank, amount, fee, PIN | W-36 | P4 |
| M-36 | Linked banks | List, link new, unlink | W-37 | P4 |
| M-37 | Statement & transaction detail | Month sections, filter chips, search; detail with share receipt | W-38/39 | P3 |
| M-38 | My QR | Static QR, set amount for dynamic QR, share | W-40 | P3 |

## Account
| ID | Screen | Content & actions | Web twin | Phase |
| --- | --- | --- | --- | --- |
| M-50 | Me | Avatar, tier badge, shortcuts: orders, wallet, addresses, verify, security, notifications, help, language, logout | W-50 | P3 |
| M-51 | eKYC | Guided camera capture: ID front, back (auto edge detect hint), selfie with liveness prompt (sim), review & submit, status | W-51 | P4 |
| M-52 | Security | Change password/PIN, biometrics, devices, smart OTP | W-52 | P4 |
| M-53 | Notifications | Push history, deep link to target, preferences | W-53 | P3 |

## Push notifications (deep links)
Order paid / shipped / delivered, payment failed, money received (`Bạn vừa nhận 50.000 ₫ từ …`),
top-up completed, request received, return updates, KYC result, security alerts (new device).

## Seller app (later, P7 — "Could")
Lite version of the seller portal: order queue with confirm/hand over, scan packing barcode, chat,
wallet & withdraw, notifications.
