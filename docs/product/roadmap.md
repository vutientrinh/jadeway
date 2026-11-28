# Roadmap (PM)

Each phase ends with a **demo you can click through** and a list of things you will have learned.
Phases are sequential for the backend core; web, mobile and ERP tracks run in parallel where the
APIs exist. Rough size assumes the current agent team (1 be-dev, 1 fe-dev, reviewers; mobile-dev
from P3).

| Phase | Name | Goal | Size |
| --- | --- | --- | --- |
| P0 | Payment flow MVP (current) | Order → payment → Kafka → status, admin web on mock API | in progress |
| P1 | Banking foundation | Login, ledger, wallet, top-up, send money, bank simulator | 3–4 weeks |
| P2 | Marketplace core | Sellers, catalog, cart, checkout saga, pay with wallet/QR, escrow | 4–5 weeks |
| P3 | Fulfillment & money out + mobile app | Shipping sim, escrow release, commission, payouts, returns, notifications; shopper mobile app | 4–5 weeks |
| P4 | Banking depth & risk | Card + 3DS, eKYC tiers & limits, withdraw, request money, smart OTP, risk rules, maker-checker | 3–4 weeks |
| P5 | ERP | Warehouses, purchasing, first-party mall, GL accounting, invoices, VAT, reports, staff/HR | 4–6 weeks |
| P6 | Reliability & operations | Reconciliation, DLT replay, observability, chaos tests, load tests | 2–3 weeks |
| P7 | Extensions | Vouchers, flash sale, loyalty, reviews, COD, seller app | open |

## P0 — Payment flow MVP (current work)
- Finish TASK-006 executor, TASK-013 admin UI upgrade; keep the mock API working.
- **Demo:** create order → payment → watch PENDING → PROCESSING → COMPLETED live in the admin web.
- **Learn:** outbox, consumer, inbox dedup, state machine.

## P1 — Banking foundation
- Backend: identity (register/login/JWT/refresh, OTP sim, RBAC), Kafka platform library (envelope,
  outbox relay, inbox, retry/DLT), **ledger engine** (journal, accounts, balances, holds), wallet,
  top-up via VietQR, **P2P send money**, statement, audit log, system config.
- Bank-sim: accounts, transfer to reference, failure injection.
- Web: shopper auth + wallet screens (W-01…04, W-30…34, W-38…40, W-50/51 tier 1); admin ledger
  explorer, wallets, transfers, audit, settings; bank-sim console B-01/02/06.
- **Demo:** two users register → top up 500,000 from bank-sim → A sends 120,000 to B → both
  statements correct → admin traces every VND in the ledger; trial balance = 0 difference.
- **Learn:** double-entry, idempotency keys, duplicate callbacks, why balances come from a ledger.

## P2 — Marketplace core
- Backend: seller onboarding & approval, catalog (categories, products, SKUs), search (DB first,
  OpenSearch later), cart, **checkout saga** (reserve stock → payment intent → confirm /
  compensate), order split, payments with wallet hold/capture and VietQR, escrow per seller order,
  auto-cancel jobs.
- Web: storefront W-10…20, seller portal S-01…07, admin A-02/03/10…15/20.
- **Demo:** two sellers list products → shopper buys from both in one checkout with wallet →
  2 seller orders, escrow 2 lines → second shopper buys the last item at the same time and loses
  cleanly → unpaid QR order expires and releases stock.
- **Learn:** sagas & compensation, concurrency on stock, consistency across services.

## P3 — Fulfillment, money out, mobile
- Backend: carrier sim + shipments, delivery, return window, **escrow release with commission &
  VAT**, seller finance, payouts via bank-sim, returns/refunds, disputes, notifications
  (in-app/email/SMS/push sim).
- Web: W-21/22, S-08…11, A-16/25/26/51. **Mobile app v1:** M-01…03, M-10…21, M-30…32/34/37/38,
  M-50/53.
- **Demo:** order delivered (fast-forward clock) → seller net = gross − 5% − VAT → seller withdraws
  to bank-sim; a return refunds the shopper wallet instantly; same purchase done on the phone with
  push notifications.
- **Learn:** settlement, revenue recognition, refunds after/before release, push & deep links.

## P4 — Banking depth & risk
- Card sim + 3DS, eKYC tier 2 + review queue, limits & velocity by tier, linked banks, withdraw,
  request money, PIN/biometric/smart OTP, device binding, risk rule engine + cases, maker-checker
  (payouts, adjustments, config).
- **Demo:** tier-1 user hits monthly limit → upgrades by eKYC → sends 30M with smart OTP → risk
  holds a suspicious transfer → analyst releases it; card payment with 3DS, settlement file next day.
- **Learn:** KYC/AML basics, authentication strength, four-eyes control.

## P5 — ERP
- Warehouses & transfers, first-party "Mall" products, suppliers, purchase orders & goods receipt,
  AP & 3-way match, GL auto-posting from `JournalPosted` + inventory/COGS, periods & close,
  financial reports, VAT, e-invoice sim, staff/departments/roles, business dashboards.
- **Demo:** buy 100 units from a supplier → receive into warehouse → sell 10 on the marketplace →
  P&L shows revenue, COGS and commission; balance sheet balances.
- **Learn:** how commerce events become accounting; inventory valuation; month-end close.

## P6 — Reliability & operations
- Daily reconciliation with break handling, DLT replay UI, consumer lag, Prometheus/Grafana,
  tracing (OpenTelemetry), Testcontainers suites, chaos scenarios from bank-sim, load test of
  checkout (k6).
- **Demo:** inject duplicate and missing bank callbacks → recon finds and fixes breaks; kill a
  consumer mid-saga → no money lost after restart.

## P7 — Extensions (pick by interest)
Vouchers (platform vs seller funded and their accounting), flash sale with high-concurrency stock,
loyalty points as a second ledger currency, reviews, COD with cash reconciliation, seller mobile
app, recommendations.

## Working agreement
- A phase starts only when the previous phase's demo passes.
- Every feature task names its feature IDs and screen IDs; FE tasks reference the screen tables.
- Contract first: the Lead writes API + event changes into the task before be-dev/fe-dev start.
- Each phase ends with a short retro and an update of this file.
