# Business rules — money, wallet, ledger, marketplace

> Every rule here is a requirement. Numbers marked *(config)* live in system settings and can be
> changed by an admin with audit log.

## 1. Money

- Currency VND only. Amounts are whole VND, stored as `NUMERIC(19,0)`, transported as decimal strings (`"1790000"`). **No floats anywhere.**
- Every money-moving API takes an `Idempotency-Key` header; the same key + same body returns the
  original result; same key + different body → `409`.
- Rounding: commission and VAT round **half-up to whole VND**; the rounding remainder stays with
  the seller (document it on the settlement line).

## 2. Ledger (core banking)

- Double-entry: each **journal entry** has ≥ 2 lines; sum(debits) = sum(credits); entries are
  **immutable** — corrections are new reversing entries.
- Balances are derived from the ledger (cached balance rows updated in the same DB transaction,
  with optimistic locking / version, and verifiable by replay).
- Each wallet has **ledger balance**, **held amount** and **available = ledger − held**.
  Spending checks `available`. Balance can never go below 0 (except system accounts).

### Chart of accounts (system view)

| Code | Account | Type | Meaning |
| --- | --- | --- | --- |
| 1010 | Platform bank account (at bank-sim) | Asset | Real money backing all wallets |
| 1020 | Card network receivable | Asset | Card payments captured, not yet settled by network |
| 2010 | Shopper wallets (one sub-account per shopper) | Liability | Money we owe shoppers |
| 2020 | Seller wallets (one per seller) | Liability | Money we owe sellers |
| 2030 | Escrow — orders paid, not released | Liability | Shopper money waiting for delivery + return window |
| 2040 | Payouts in transit | Liability | Withdrawals sent to bank-sim, not confirmed |
| 2050 | VAT payable | Liability | VAT on commission and fees |
| 4010 | Commission revenue | Revenue | Platform commission from sellers |
| 4020 | Fee revenue | Revenue | Withdrawal / payment fees |
| 5010 | Payment processing cost | Expense | Card network fees (sim) |
| 5020 | Promotion expense | Expense | Platform-funded vouchers |

### Standard journal entries (examples, 100,000 ₫ order)

| Event | Debit | Credit |
| --- | --- | --- |
| Top-up 100,000 confirmed by bank-sim | 1010 Platform bank 100,000 | 2010 Shopper wallet 100,000 |
| Pay order with wallet | 2010 Shopper wallet 100,000 | 2030 Escrow 100,000 |
| Pay order with card (captured) | 1020 Card receivable 100,000 | 2030 Escrow 100,000 |
| Card network settles (fee 1.5%) | 1010 Bank 98,500 + 5010 Processing cost 1,500 | 1020 Card receivable 100,000 |
| Release escrow (commission 5% + VAT 10% on it) | 2030 Escrow 100,000 | 2020 Seller wallet 94,500 · 4010 Commission 5,000 · 2050 VAT 500 |
| Refund before release | 2030 Escrow 100,000 | 2010 Shopper wallet 100,000 |
| Seller withdraws 94,500 (fee 0) | 2020 Seller wallet 94,500 | 2040 Payouts in transit 94,500 |
| Bank-sim confirms payout | 2040 Payouts in transit 94,500 | 1010 Platform bank 94,500 |
| P2P transfer 50,000 | 2010 Wallet A 50,000 | 2010 Wallet B 50,000 |

Invariant checked by reconciliation: **1010 Platform bank (ledger) = bank-sim statement balance**,
and **sum of all wallet + escrow + in-transit liabilities ≤ platform bank + receivables**.

## 3. Wallet

- Opened automatically when a shopper passes KYC tier 1; seller wallet opened at seller approval.
- Operations: top-up, pay, receive refund, P2P send/receive, withdraw, (seller) receive settlement.
- **Top-up methods** (sim): VietQR bank transfer (user scans QR in bank-sim console with a unique
  reference → bank-sim notifies us), linked bank account direct debit, card top-up.
- Top-up credits 1:1 only after the bank-sim confirmation event (never on the client's word).
- Withdraw only to a **linked bank account in the user's own name** (name match check).
- Statement: every ledger line with date, description, counterparty, amount ±, running balance;
  export CSV/PDF.

## 4. KYC tiers and limits *(config, learning defaults)*

| Tier | How to reach | Wallet max balance | Max per transaction | Total outflow per month |
| --- | --- | --- | --- | --- |
| 0 — Phone verified | Register + SMS OTP | No wallet (card/QR pay only) | — | — |
| 1 — Basic | Full name, DOB, ID number | 5,000,000 ₫ | 2,000,000 ₫ | 20,000,000 ₫ |
| 2 — eKYC | ID card photos + selfie liveness (sim) → auto or manual review | 100,000,000 ₫ | 50,000,000 ₫ | 100,000,000 ₫ |
| Seller (business) | Business registration + owner eKYC + bank account | 2,000,000,000 ₫ | — | — |

- **Step-up OTP** (SMS sim or smart OTP in app) required for: transfers/withdrawals > 2,000,000 ₫,
  new device login, linking/unlinking a bank, changing phone/email/password.
- **Daily velocity**: max 20 outgoing wallet transactions per day per user.
- Login: 5 wrong passwords → lock 15 min; new device → OTP.

## 5. Marketplace order rules

- One checkout → **one parent order** + **one seller order per seller** + **one payment intent** for
  the total. Shipping fee per seller order.
- Stock is **reserved** at checkout (TTL **15 min** *(config)*); unpaid orders auto-cancel and release
  stock when the payment intent expires.
- Price and voucher are **locked** at checkout (snapshot in the order lines).
- Seller must confirm within **24h** *(config)* or the seller order auto-cancels → refund.
- Seller order states:
  `PENDING_PAYMENT → PAID → CONFIRMED → PACKED → SHIPPED → DELIVERED → COMPLETED`
  side exits: `CANCELLED` (before SHIPPED), `RETURN_REQUESTED → RETURNED/REFUNDED`,
  `DELIVERY_FAILED → RETURNED_TO_SELLER → REFUNDED`.
- Parent order state is derived from its seller orders (all completed → COMPLETED, etc.).
- "Confirm received" only records `receivedConfirmedAt`. **COMPLETED** comes from the daily job once the return window has passed (G12).

## 6. Payment intent rules

States: `CREATED → PROCESSING → (REQUIRES_ACTION e.g. OTP/3DS) → SUCCEEDED | FAILED | EXPIRED | CANCELLED`;
after success: `PARTIALLY_REFUNDED`, `REFUNDED`.

- Wallet: create **hold** on the shopper wallet at authorization; capture hold → escrow on success.
- Card (sim): authorize → 3DS OTP (sim) → capture; network settles next day (settlement file).
- VietQR (sim): show QR with amount + unique reference; success when bank-sim reports the transfer;
  expires with the stock reservation. Wrong amount → auto refund to source (learning case).
- Retries never create a second charge (idempotency key per intent attempt).

## 7. Escrow, settlement, payout

- Paid money sits in **escrow per seller order**.
- Release when `COMPLETED` = delivered + return window passed with no open return/dispute.
- Settlement line per seller order: gross item amount + shipping (if seller-paid model) − commission
  − VAT on commission − seller-funded vouchers = **net to seller wallet**.
- Sellers withdraw any time (min 50,000 ₫, fee 0 ₫ *(config)*); payouts above 50,000,000 ₫ need
  finance staff approval (maker-checker).
- Daily **settlement report** per seller and platform-wide.

## 8. Returns, refunds, disputes

- Shopper requests return within the window with reason + photos; seller accepts / rejects in 48h;
  reject → shopper may escalate to a **dispute** decided by platform support.
- Refund goes back to the **original method** (wallet instantly; card via card-sim refund; VietQR to
  wallet by default, with option to bank).
- Refund after escrow release (rare, dispute won late): debit seller wallet (may go to a
  "seller receivable" if insufficient).
- Partial refunds allowed per line item.

## 9. Risk and compliance (learning level)

- Rule engine on events: velocity, large amount (> 20,000,000 ₫ single transfer), new device +
  large transfer, many failed OTPs, name mismatch on withdrawal → **alert / hold transaction for
  review**.
- Watchlist (sim) check on KYC and seller onboarding.
- **Audit log**: every staff action and every config change, immutable, who/when/what/before/after.
- Maker-checker for: large payouts, manual ledger adjustments, limit changes, refunds above a
  threshold.

## 10. ERP rules (summary)

- **Inventory** (first-party + seller stock): movements `RECEIPT / RESERVE / RELEASE / SHIP /
  RETURN / ADJUST / TRANSFER`; on-hand, reserved, available per SKU per warehouse; negative stock
  not allowed.
- **Purchasing** (first-party): supplier → purchase order (draft → approved → sent → partially
  received → received → closed) → goods receipt → supplier invoice → payment to supplier.
- **Accounting**: GL auto-posted from domain events (above chart extended with inventory, COGS,
  AR/AP); periods open/closed; trial balance, P&L, balance sheet; e-invoice (sim) for commission
  invoices to sellers and sales invoices for first-party goods; VAT report.
- **HR / staff**: staff profiles, departments, roles and permissions (RBAC), login audit.
