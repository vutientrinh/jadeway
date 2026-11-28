# Feature catalog

IDs are stable: tasks, screens and tests reference them (e.g. "implements WAL-03").
**Channels:** W = shopper web, M = shopper mobile, S = seller portal, A = admin/ERP web,
B = bank-sim console, — = backend/job only. **Priority:** Must / Should / Could.
**Phase:** see `roadmap.md` (P0 … P7).

## IAM — Identity & access

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| IAM-01 | Register with phone + password, SMS OTP (sim) | W M | P1 | Must |
| IAM-02 | Login (password), JWT access + refresh tokens, logout | W M S A | P1 | Must |
| IAM-03 | Forgot / reset password with OTP | W M S | P1 | Must |
| IAM-04 | Roles and permissions (RBAC): shopper, seller owner/staff, platform roles | A | P1 | Must |
| IAM-05 | Staff accounts created by admin, forced password change | A | P1 | Must |
| IAM-06 | Device list, new-device OTP, sign out other devices | W M | P4 | Should |
| IAM-07 | Step-up OTP for sensitive actions (SMS sim in P1, smart OTP in P4) | W M S | P1 | Must |
| IAM-08 | Biometric unlock on mobile | M | P4 | Should |
| IAM-09 | Login lockout, rate limiting | — | P1 | Must |

## KYC — Customer & verification

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| KYC-01 | Profile (name, DOB, email, addresses) | W M | P1 | Must |
| KYC-02 | Tier 1 basic info → wallet opened | W M | P1 | Must |
| KYC-03 | eKYC tier 2: ID photos + selfie (sim auto-score) | W M | P4 | Must |
| KYC-04 | KYC review queue (approve/reject with reason) | A | P4 | Must |
| KYC-05 | Watchlist check (sim) | — | P4 | Should |
| KYC-06 | Customer 360 view (profile, KYC, wallet, orders, alerts) | A | P2 | Must |

## WAL — Wallet & ledger (core banking)

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| WAL-01 | Double-entry ledger engine, chart of accounts, balance cache | — | P1 | Must |
| WAL-02 | Wallet home: balance, available, held, quick actions | W M | P1 | Must |
| WAL-03 | Top-up via VietQR (sim) with unique reference | W M B | P1 | Must |
| WAL-04 | Top-up via linked bank direct debit (sim) | W M | P4 | Should |
| WAL-05 | Statement with filters, running balance, CSV/PDF export | W M S | P1 | Must |
| WAL-06 | Transaction detail (status, ledger lines, reference) | W M S A | P1 | Must |
| WAL-07 | Send money to another user in the system (by phone, username or QR), note, recent contacts | W M | P1 | Must |
| WAL-08 | Link / unlink bank account (name match) | W M S | P4 | Must |
| WAL-09 | Withdraw to bank | W M S | P4 | Must |
| WAL-10 | Limits by KYC tier, velocity checks | — | P4 | Must |
| WAL-11 | Ledger explorer: accounts, journal entries, trace a VND | A | P1 | Must |
| WAL-12 | Manual adjustment with maker-checker | A | P4 | Should |
| WAL-13 | My QR / my payment link (receive money) | W M | P1 | Must |
| WAL-14 | Request money from another user (they accept → transfer, or decline) | W M | P4 | Should |
| WAL-15 | Transfer receipt (shareable), transfer history per contact | W M | P1 | Must |

## CAT — Catalog & sellers

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| CAT-01 | Seller onboarding: shop info, owner KYC, bank account, documents | S | P2 | Must |
| CAT-02 | Seller approval / suspension | A | P2 | Must |
| CAT-03 | Categories tree and attributes | A | P2 | Must |
| CAT-04 | Products with variants (SKU), images, price, weight | S A | P2 | Must |
| CAT-05 | Product moderation (approve/reject listing) | A | P2 | Should |
| CAT-06 | Search + filters (category, price, rating, seller) | W M | P2 | Must |
| CAT-07 | Product detail, seller shop page | W M | P2 | Must |
| CAT-08 | Reviews and ratings after completed order | W M S | P7 | Could |
| CAT-09 | Bulk import products (CSV) | S | P5 | Could |

## ORD — Cart, checkout, orders

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| ORD-01 | Cart grouped by seller, saved across devices | W M | P2 | Must |
| ORD-02 | Checkout: address, shipping per seller, voucher, payment method, total | W M | P2 | Must |
| ORD-03 | Checkout saga: reserve stock → payment → confirm / compensate | — | P2 | Must |
| ORD-04 | Order split: parent order + seller orders | — | P2 | Must |
| ORD-05 | My orders list + detail + timeline | W M | P2 | Must |
| ORD-06 | Cancel before shipping (auto refund) | W M S | P2 | Must |
| ORD-07 | Seller order queue: confirm, pack, hand over to carrier | S | P2 | Must |
| ORD-08 | Auto-cancel unpaid / unconfirmed orders (jobs) | — | P2 | Must |
| ORD-09 | Admin order search and intervention | A | P2 | Must |

## PAY — Payments (PSP)

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| PAY-01 | Payment intent API with idempotency (evolves today's payment service) | — | P2 | Must |
| PAY-02 | Pay with wallet (hold → capture to escrow) | W M | P2 | Must |
| PAY-03 | Pay with VietQR (sim) | W M B | P2 | Must |
| PAY-04 | Pay with card (sim) + 3DS OTP | W M B | P4 | Must |
| PAY-05 | Refund (full / partial) to original method | A S | P3 | Must |
| PAY-06 | Payment monitor: list, detail, timeline, events | A | P2 | Must |
| PAY-07 | Saved cards (tokenized, sim) | W M | P4 | Could |
| PAY-08 | Cash on delivery | W M | P7 | Could |

## FUL — Inventory & fulfillment

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| FUL-01 | Stock per SKU: on-hand, reserved, available; movements log | S A | P2 | Must |
| FUL-02 | Reservation with TTL, release on cancel/expire | — | P2 | Must |
| FUL-03 | Shipments via carrier sim, label, tracking events | S W M A | P3 | Must |
| FUL-04 | Delivery confirmation, failed delivery handling | — | P3 | Must |
| FUL-05 | Multi-warehouse, transfers, stock count (first-party) | A | P5 | Must |
| FUL-06 | Low-stock alerts | S A | P5 | Should |

## STL — Settlement & payout

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| STL-01 | Escrow per seller order | — | P2 | Must |
| STL-02 | Escrow release job (delivered + window) with commission & VAT | — | P3 | Must |
| STL-03 | Seller finance: balance, pending escrow, settlements, fees | S | P3 | Must |
| STL-04 | Seller withdrawal / payout via bank-sim | S | P3 | Must |
| STL-05 | Payout approval (maker-checker above threshold) | A | P4 | Must |
| STL-06 | Commission plans per category/seller | A | P3 | Should |
| STL-07 | Card network settlement file import | — | P4 | Should |

## RET — Returns & disputes

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| RET-01 | Return request with reason/photos | W M | P3 | Must |
| RET-02 | Seller accept/reject, return shipment | S | P3 | Must |
| RET-03 | Dispute escalation and support decision | W M A | P3 | Should |

## RSK — Risk, compliance, audit

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| RSK-01 | Audit log of staff actions and config changes | A | P1 | Must |
| RSK-02 | Rule engine on events → alerts / transaction holds | A | P4 | Must |
| RSK-03 | Alert and case management | A | P4 | Must |
| RSK-04 | System config: limits, fees, commission, TTLs (audited) | A | P1 | Must |

## REC — Reconciliation & operations

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| REC-01 | Daily bank-sim statement vs ledger reconciliation, break list | A | P6 | Must |
| REC-02 | Payment vs order consistency check | A | P6 | Should |
| REC-03 | Event monitor: outbox, consumer lag, DLT, replay | A | P0→P6 | Must |
| REC-04 | Metrics, tracing, dashboards (Prometheus/Grafana) | — | P6 | Should |

## ERP — Back-office business

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| ERP-01 | Suppliers | A | P5 | Must |
| ERP-02 | Purchase orders with approval, goods receipt | A | P5 | Must |
| ERP-03 | Supplier invoices and payments (AP) | A | P5 | Should |
| ERP-04 | General ledger auto-posting from events, periods, close | A | P5 | Must |
| ERP-05 | Trial balance, P&L, balance sheet, VAT report | A | P5 | Must |
| ERP-06 | E-invoice (sim) for commission and first-party sales | A S | P5 | Should |
| ERP-07 | Staff, departments, role assignment | A | P5 | Must |
| ERP-08 | Business dashboards: GMV, take rate, top sellers, cohort | A | P5 | Should |

## NOT — Notifications

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| NOT-01 | In-app notification center | W M S A | P3 | Must |
| NOT-02 | Email / SMS / push (sim outbox viewer) | — | P3 | Must |
| NOT-03 | Templates management | A | P3 | Should |

## PRM — Promotions (extensions)

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| PRM-01 | Vouchers (platform- or seller-funded) | W M S A | P7 | Should |
| PRM-02 | Flash sale (high-concurrency stock — Kafka load lesson) | W M A | P7 | Could |
| PRM-03 | Loyalty points | W M | P7 | Could |

## SIM — Simulators

| ID | Feature | Channels | Phase | Prio |
| --- | --- | --- | --- | --- |
| SIM-01 | Bank-sim: customer bank accounts, balances, transfer to VietQR reference | B | P1 | Must |
| SIM-02 | Bank-sim: payout receiving, daily statement file | B | P3 | Must |
| SIM-03 | Card network sim: authorize, 3DS, capture, refund, settlement file | B | P4 | Must |
| SIM-04 | Failure injection: delay, decline, timeout, duplicate callback | B | P1 | Must |
| SIM-05 | Carrier sim: pickup → in transit → delivered/failed, speed control | — | P3 | Must |
| SIM-06 | eKYC sim: score ID/selfie, force pass/fail | — | P4 | Should |
